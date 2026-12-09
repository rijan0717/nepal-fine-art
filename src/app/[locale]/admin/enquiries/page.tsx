/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { connectDb, Inquiry } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import {
  deleteInquiryAction,
  setInquiryStatusAction,
} from "@/lib/inquiries/admin-actions";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import type { InquiryStatus } from "@/lib/orders/types";

export const metadata = { title: "Enquiries", robots: { index: false } };

const TYPE_LABEL: Record<string, string> = {
  PRICE_REQUEST: "Price request",
  OFFER: "Offer",
  COMMISSION: "Commission",
  GENERAL: "General",
};

const STATUS_STYLE: Record<string, string> = {
  NEW: "text-accent-ink border-accent",
  IN_PROGRESS: "text-ink border-ink",
  QUOTED: "text-ink border-line-strong",
  ACCEPTED: "text-available border-available",
  DECLINED: "text-ink-faint border-line",
  CLOSED: "text-ink-faint border-line",
};

const NEXT: InquiryStatus[] = [
  "NEW",
  "IN_PROGRESS",
  "QUOTED",
  "ACCEPTED",
  "DECLINED",
  "CLOSED",
];

export default async function AdminEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("ADMIN");
  await connectDb();
  const { status } = await searchParams;

  const enquiries: any[] = await Inquiry.find(
    status ? { status: status as InquiryStatus } : {},
  )
    .populate("artwork", "titleEn")
    .sort({ status: 1, createdAt: -1 })
    .limit(100)
    .lean();

  const newCount = await Inquiry.countDocuments({ status: "NEW" });

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Enquiries</h1>
      <p className="text-sm text-ink-muted mb-8">
        {enquiries.length} shown · {newCount} awaiting a reply
      </p>

      <nav aria-label="Filter" className="mb-6 flex flex-wrap gap-2">
        <Link
          href="/admin/enquiries"
          className={`border px-3 py-1.5 text-sm ${!status ? "border-ink text-ink" : "border-line text-ink-muted"}`}
        >
          All
        </Link>
        {NEXT.map((s) => (
          <Link
            key={s}
            href={`/admin/enquiries?status=${s}`}
            className={`border px-3 py-1.5 text-sm ${status === s ? "border-ink text-ink" : "border-line text-ink-muted"}`}
          >
            {s.replace("_", " ").toLowerCase()}
          </Link>
        ))}
      </nav>

      {enquiries.length === 0 ? (
        <div className="border border-line bg-paper p-10 text-center">
          <p className="text-ink-muted">Nothing here.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {enquiries.map((e: any) => (
            <li key={String(e._id)} className="border border-line bg-paper p-5">
              <div className="flex items-start justify-between gap-6 mb-3">
                <div>
                  <p className="text-ink">
                    {e.name}{" "}
                    <a
                      href={`mailto:${e.email}`}
                      className="text-ink-muted text-sm underline underline-offset-4"
                    >
                      {e.email}
                    </a>
                  </p>
                  <p className="text-xs text-ink-faint mt-0.5">
                    {TYPE_LABEL[e.type]}
                    {e.phone ? ` · ${e.phone}` : ""} ·{" "}
                    {new Date(e.createdAt).toLocaleString("en-GB")}
                    {e.artwork ? ` · ${e.artwork.titleEn}` : ""}
                  </p>
                </div>
                <span className={`text-xs border px-2 py-1 whitespace-nowrap ${STATUS_STYLE[e.status]}`}>
                  {e.status.replace("_", " ")}
                </span>
              </div>

              {e.offerNpr && (
                <p className="text-ink mb-2 tabular-nums">
                  Offered: Rs {Number(e.offerNpr).toLocaleString("en-IN")}
                </p>
              )}

              {e.message && (
                <p className="text-sm text-ink-muted whitespace-pre-wrap mb-4">
                  {e.message}
                </p>
              )}

              <div className="mb-2">
                <ConfirmDelete
                  action={deleteInquiryAction.bind(null, String(e._id))}
                  label="Delete this enquiry"
                  question="Delete this enquiry permanently?"
                />
              </div>

              <form action={setInquiryStatusAction} className="flex items-center gap-2">
                <input type="hidden" name="id" value={String(e._id)} />
                <label htmlFor={`st-${String(e._id)}`} className="sr-only">
                  Change status
                </label>
                <select
                  id={`st-${String(e._id)}`}
                  name="status"
                  defaultValue={e.status}
                  className="border border-line bg-paper px-2 py-1.5 text-sm"
                >
                  {NEXT.map((s) => (
                    <option key={s} value={s}>
                      {s.replace("_", " ").toLowerCase()}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="border border-line-strong px-3 py-1.5 text-sm hover:border-ink transition-colors"
                >
                  Update
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
