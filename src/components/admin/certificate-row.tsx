"use client";

import { useState, useTransition } from "react";
import {
  deleteCertificateAction,
  setCertificateRevokedAction,
} from "@/lib/certificates/actions";
import { ConfirmDelete } from "./confirm-delete";

/**
 * One certificate in the admin list.
 *
 * Withdrawing asks for a second click rather than a `confirm()` dialog.
 * This is a statement about provenance that a future buyer may rely on,
 * so it deserves deliberation — and a browser modal blocks every
 * subsequent event, which is its own problem.
 */
export function CertificateRow({
  id,
  code,
  artworkTitle,
  issuedAt,
  revoked,
  canRevoke,
}: {
  id: string;
  code: string;
  artworkTitle: string;
  issuedAt: string;
  revoked: boolean;
  canRevoke: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState(revoked);

  function set(next: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await setCertificateRevokedAction(id, next);
      if (result.error) setError(result.error);
      else {
        setState(next);
        setConfirming(false);
      }
    });
  }

  return (
    <tr className="border-b border-line align-top">
      <td className="py-3 pr-4">
        <a
          href={`/verify/${code}`}
          className="font-mono text-xs text-ink hover:underline underline-offset-4"
        >
          {code}
        </a>
      </td>
      <td className="py-3 pr-4 text-ink">{artworkTitle}</td>
      <td className="py-3 pr-4 text-ink-muted tabular-nums">{issuedAt}</td>
      <td className="py-3 pr-4">
        <span className={state ? "text-danger" : "text-available"}>
          {state ? "Withdrawn" : "Live"}
        </span>
      </td>
      <td className="py-3 text-right text-xs">
        {error && (
          <span role="alert" className="text-danger mr-3">
            {error}
          </span>
        )}

        {!canRevoke ? (
          <span className="text-ink-faint">—</span>
        ) : state ? (
          <span className="inline-flex items-center gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() => set(false)}
              className="text-ink-muted hover:text-ink underline underline-offset-4 disabled:opacity-50"
            >
              Restore
            </button>
            {/* Only once it is withdrawn. A live certificate's code is
                printed on a card in a buyer's hand, and deleting it turns
                that card into a lookup that fails with no explanation. */}
            <ConfirmDelete
              action={() => deleteCertificateAction(id)}
              label="Delete"
              question="Delete this withdrawn certificate?"
            />
          </span>
        ) : confirming ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => set(true)}
              className="text-danger underline underline-offset-4 mr-3 disabled:opacity-50"
            >
              Withdraw it
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="text-ink-faint underline underline-offset-4"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="text-ink-faint hover:text-danger underline underline-offset-4"
          >
            Withdraw
          </button>
        )}
      </td>
    </tr>
  );
}
