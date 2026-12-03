"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import ImageExtension from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";

/**
 * The body editor.
 *
 * Deliberately familiar: someone who writes in Word should be able to use
 * this without being taught. That means the toolbar is visible rather than
 * hidden behind slash commands, the keyboard shortcuts are the ones they
 * already know, and paste from Word produces clean HTML rather than a wall
 * of `mso-` styling.
 *
 * The editor writes into a hidden input so the surrounding form posts it
 * like any other field — no JSON body, no separate save button, and the
 * form works the same way every other form in this admin does.
 */

const TEXT_COLOURS = [
  { label: "Default", value: "" },
  { label: "Ink", value: "#1c1a17" },
  { label: "Muted", value: "#5d564c" },
  { label: "Red", value: "#9c2b2b" },
  { label: "Green", value: "#2f5d3a" },
  { label: "Blue", value: "#27476b" },
  { label: "Gold", value: "#8a6a1f" },
];

const HIGHLIGHTS = [
  { label: "None", value: "" },
  { label: "Yellow", value: "#fdf2b8" },
  { label: "Green", value: "#d8ecd6" },
  { label: "Blue", value: "#d6e4f2" },
  { label: "Pink", value: "#f6dce4" },
];

export function RichTextEditor({
  name,
  initialHtml,
  placeholder = "Write here…",
}: {
  name: string;
  initialHtml?: string;
  placeholder?: string;
}) {
  const [html, setHtml] = useState(initialHtml ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    // Tiptap renders on the client only. Without this, Next's SSR pass and
    // the first client render disagree and React throws a hydration error.
    immediatelyRender: false,
    extensions: [
      // StarterKit already brings underline, bold, italic, strike, lists,
      // blockquote, history and the rest. Registering underline again
      // produces a duplicate-extension warning and two sets of keymaps.
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        // Configured separately below, so StarterKit's own link is off.
        link: false,
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        // Matches what the sanitiser will allow through on save; anything
        // else is stripped server-side anyway, so refusing it here just
        // avoids a surprise.
        protocols: ["http", "https", "mailto"],
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      }),
      ImageExtension.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({ placeholder }),
    ],
    content: initialHtml ?? "",
    editorProps: {
      attributes: {
        class: "cms-prose focus:outline-none min-h-[22rem] px-4 py-3",
      },
    },
    onUpdate: ({ editor: e }) => setHtml(e.getHTML()),
  });

  // Tiptap's own paste handling already drops most of Word's noise, and
  // the server sanitises whatever survives. This only catches the case
  // Tiptap keeps: Word's conditional comments and `mso-` style blocks.
  useEffect(() => {
    if (!editor) return;

    const onPaste = (event: ClipboardEvent) => {
      const pasted = event.clipboardData?.getData("text/html");
      if (!pasted || !/mso-|<o:p|urn:schemas-microsoft-com/i.test(pasted)) return;

      event.preventDefault();
      const cleaned = pasted
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<\/?o:[^>]*>/gi, "")
        .replace(/<\/?w:[^>]*>/gi, "")
        .replace(/style="[^"]*mso-[^"]*"/gi, "")
        .replace(/class="?Mso[^"\s>]*"?/gi, "");

      editor.commands.insertContent(cleaned);
    };

    const dom = editor.view.dom;
    dom.addEventListener("paste", onPaste);
    return () => dom.removeEventListener("paste", onPaste);
  }, [editor]);

  const uploadImage = useCallback(
    async (file: File) => {
      if (!editor) return;
      setUploadError(null);
      setUploading(true);

      try {
        const body = new FormData();
        body.append("file", file);
        const response = await fetch("/api/upload", { method: "POST", body });

        if (!response.ok) {
          const detail = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          setUploadError(detail.error ?? "That image could not be uploaded.");
          return;
        }

        const { url } = (await response.json()) as { url: string };
        editor.chain().focus().setImage({ src: url, alt: "" }).run();
      } catch {
        setUploadError("That image could not be uploaded.");
      } finally {
        setUploading(false);
      }
    },
    [editor],
  );

  if (!editor) {
    return (
      <div className="border border-line bg-paper min-h-[26rem]" aria-busy="true" />
    );
  }

  return (
    <div className="border border-line bg-paper">
      <Toolbar
        editor={editor}
        uploading={uploading}
        onPickImage={() => imageInput.current?.click()}
      />

      <input
        ref={imageInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void uploadImage(file);
          // Reset, so picking the same file twice still fires a change.
          event.target.value = "";
        }}
      />

      {uploadError && (
        <p role="alert" className="border-t border-line px-4 py-2 text-xs text-danger">
          {uploadError}
        </p>
      )}

      <EditorContent editor={editor} />

      {/* The form posts this, exactly like a textarea would. */}
      <input type="hidden" name={name} value={html} readOnly />
    </div>
  );
}

function Toolbar({
  editor,
  uploading,
  onPickImage,
}: {
  editor: Editor;
  uploading: boolean;
  onPickImage: () => void;
}) {
  const setLink = useCallback(() => {
    const previous = editor.getAttributes("link").href as string | undefined;
    // A prompt rather than a modal: a browser dialog blocks the page, but
    // this is the admin, it is one field, and a bespoke modal here would
    // be more code than the problem deserves.
    const url = window.prompt("Link URL", previous ?? "https://");

    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-line px-2 py-2">
      <Group>
        <Btn
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          label="Undo"
        >
          ↶
        </Btn>
        <Btn
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          label="Redo"
        >
          ↷
        </Btn>
      </Group>

      <Group>
        <select
          aria-label="Text style"
          className="border border-line bg-paper px-2 py-1 text-sm text-ink"
          value={
            editor.isActive("heading", { level: 1 })
              ? "h1"
              : editor.isActive("heading", { level: 2 })
                ? "h2"
                : editor.isActive("heading", { level: 3 })
                  ? "h3"
                  : editor.isActive("heading", { level: 4 })
                    ? "h4"
                    : "p"
          }
          onChange={(event) => {
            const value = event.target.value;
            const chain = editor.chain().focus();
            if (value === "p") chain.setParagraph().run();
            else
              chain
                .toggleHeading({ level: Number(value.slice(1)) as 1 | 2 | 3 | 4 })
                .run();
          }}
        >
          <option value="p">Body text</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="h4">Heading 4</option>
        </select>
      </Group>

      <Group>
        <Btn
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
          label="Bold"
        >
          <strong>B</strong>
        </Btn>
        <Btn
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
          label="Italic"
        >
          <em>I</em>
        </Btn>
        <Btn
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          active={editor.isActive("underline")}
          label="Underline"
        >
          <span className="underline">U</span>
        </Btn>
        <Btn
          onClick={() => editor.chain().focus().toggleStrike().run()}
          active={editor.isActive("strike")}
          label="Strikethrough"
        >
          <span className="line-through">S</span>
        </Btn>
      </Group>

      <Group>
        <select
          aria-label="Text colour"
          className="border border-line bg-paper px-2 py-1 text-sm text-ink"
          value={(editor.getAttributes("textStyle").color as string) ?? ""}
          onChange={(event) => {
            const value = event.target.value;
            if (value) editor.chain().focus().setColor(value).run();
            else editor.chain().focus().unsetColor().run();
          }}
        >
          {TEXT_COLOURS.map((c) => (
            <option key={c.label} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Highlight colour"
          className="border border-line bg-paper px-2 py-1 text-sm text-ink"
          value={(editor.getAttributes("highlight").color as string) ?? ""}
          onChange={(event) => {
            const value = event.target.value;
            if (value)
              editor.chain().focus().setHighlight({ color: value }).run();
            else editor.chain().focus().unsetHighlight().run();
          }}
        >
          {HIGHLIGHTS.map((h) => (
            <option key={h.label} value={h.value}>
              {h.label === "None" ? "No highlight" : h.label}
            </option>
          ))}
        </select>
      </Group>

      <Group>
        {(["left", "center", "right", "justify"] as const).map((align) => (
          <Btn
            key={align}
            onClick={() => editor.chain().focus().setTextAlign(align).run()}
            active={editor.isActive({ textAlign: align })}
            label={`Align ${align}`}
          >
            {align === "left" ? "⬅" : align === "center" ? "↔" : align === "right" ? "➡" : "☰"}
          </Btn>
        ))}
      </Group>

      <Group>
        <Btn
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
          label="Bullet list"
        >
          •
        </Btn>
        <Btn
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
          label="Numbered list"
        >
          1.
        </Btn>
        <Btn
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          active={editor.isActive("blockquote")}
          label="Quote"
        >
          ❝
        </Btn>
        <Btn
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          label="Horizontal rule"
        >
          —
        </Btn>
      </Group>

      <Group>
        <Btn onClick={setLink} active={editor.isActive("link")} label="Link">
          🔗
        </Btn>
        <Btn onClick={onPickImage} disabled={uploading} label="Insert image">
          {uploading ? "…" : "🖼"}
        </Btn>
      </Group>

      <Group last>
        <Btn
          onClick={() =>
            editor.chain().focus().unsetAllMarks().clearNodes().run()
          }
          label="Clear formatting"
        >
          ⌫
        </Btn>
      </Group>
    </div>
  );
}

function Group({
  children,
  last,
}: {
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-1 ${last ? "" : "border-r border-line pr-1.5 mr-1"}`}
    >
      {children}
    </div>
  );
}

function Btn({
  children,
  onClick,
  active,
  disabled,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`min-w-8 px-2 py-1 text-sm transition-colors disabled:opacity-30 ${
        active
          ? "bg-ink text-paper"
          : "text-ink-muted hover:bg-paper-deep hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
