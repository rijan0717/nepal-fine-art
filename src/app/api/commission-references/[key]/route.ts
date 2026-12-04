import { connection, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/guards";
import { readCommissionReference } from "@/lib/inquiries/references";

/**
 * Serves a commission reference photograph to gallery staff.
 *
 * These live outside the web root precisely so that no static URL reaches
 * them — they are photographs of a stranger's home sent with a brief. This
 * is the only way in and it checks the role first. `requireRole` answers
 * 404 rather than 403, so a prober cannot tell a real key from a wrong one.
 *
 * EDITOR rather than ADMIN: answering commission enquiries is editorial
 * work, and the enquiry inbox is already open to that role. Served as an
 * attachment, never rendered inline in this origin.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  await connection();
  await requireRole("EDITOR");

  const { key } = await params;
  const file = await readCommissionReference(key);
  if (!file) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Disposition": `attachment; filename="reference-${key}"`,
      // One person's private photograph, behind a role check: never cached
      // by a shared proxy.
      "Cache-Control": "private, no-store",
    },
  });
}
