
/**
 * Renders editor HTML.
 *
 * `dangerouslySetInnerHTML` is unavoidable for rich text, and it is only
 * safe because `sanitiseBody` ran before this was stored — never on the
 * way out. Sanitising here instead would mean every new render path had to
 * remember to do it, and one that forgot would be a stored-XSS hole.
 *
 * The prose styling lives in globals.css under `.cms-prose`, shared with
 * the editor, so what an author sees while writing is what a reader gets.
 */
export function ContentBody({ html }: { html: string }) {
  return (
    <div
      className="cms-prose"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
