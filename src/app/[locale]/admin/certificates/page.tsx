import { requireRole } from "@/lib/auth/guards";
import { listCertificates } from "@/lib/certificates/service";
import { CertificateRow } from "@/components/admin/certificate-row";

export const metadata = { title: "Certificates", robots: { index: false } };

/**
 * Every certificate the gallery has issued.
 *
 * Read-only apart from withdrawing one, which is deliberate: certificates
 * are issued automatically when a sale completes, so there is no "new
 * certificate" button to get out of step with the orders.
 */
export default async function AdminCertificatesPage() {
  const user = await requireRole("EDITOR");
  const rows = await listCertificates();

  const live = rows.filter((r) => !r.revokedAt).length;

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Certificates</h1>
      <p className="text-sm text-ink-muted mb-8">
        {rows.length} issued · {live} live. Buyers check these at{" "}
        <span className="font-mono text-xs">/verify</span>. Issued
        automatically when an order&rsquo;s payment is confirmed.
      </p>

      {rows.length === 0 ? (
        <div className="border border-line p-12 text-center text-ink-muted">
          No certificates yet. One is issued for each artwork when an
          order&rsquo;s payment is confirmed.
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th scope="col" className="py-2 font-normal text-ink-faint">Code</th>
              <th scope="col" className="py-2 font-normal text-ink-faint">Artwork</th>
              <th scope="col" className="py-2 font-normal text-ink-faint">Issued</th>
              <th scope="col" className="py-2 font-normal text-ink-faint">Status</th>
              <th scope="col" className="py-2 font-normal text-ink-faint sr-only">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <CertificateRow
                key={row.id}
                id={row.id}
                code={row.code}
                artworkTitle={row.artworkTitle}
                issuedAt={row.issuedAt.toLocaleDateString("en-GB")}
                revoked={row.revokedAt !== null}
                canRevoke={user.role === "ADMIN"}
              />
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export const instant = false;
