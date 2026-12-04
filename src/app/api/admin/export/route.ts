import { connection, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/guards";
import { connectDb, Artwork, Order, User } from "@/lib/db";
import { STATUS_LABEL } from "@/lib/orders/state-machine";
import type { OrderStatus } from "@/lib/orders/types";

/**
 * CSV for a spreadsheet.
 *
 * ADMIN only, even for the artwork export. The order and customer files
 * are plainly personal data; the artwork file is a complete price list of
 * everything the gallery owns, including drafts, which is not editorial
 * information either.
 *
 * `requireRole` answers 404 rather than 403, so this endpoint does not
 * confirm its own existence to anybody who is not already staff.
 *
 * Capped at 5,000 rows. A gallery will not reach that for years, and the
 * cap is what stops one request from reading an entire collection into
 * memory and serialising it.
 */

const MAX_ROWS = 5000;

/**
 * One CSV field.
 *
 * The leading apostrophe on anything starting with =, +, - or @ is not
 * decoration: Excel and Sheets treat those as formulas, so a customer
 * called `=cmd|...` in a name field becomes a command the moment somebody
 * opens the file. It is the one injection a CSV export is actually prone
 * to, and it happens outside the application where no CSP can help.
 */
function field(value: unknown): string {
  if (value === null || value === undefined) return "";

  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;

  // RFC 4180: quote everything that could contain a delimiter, and double
  // any quote inside.
  if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;

  return text;
}

function csv(rows: unknown[][]): string {
  // A BOM, so Excel on Windows opens Devanagari as UTF-8 rather than as
  // mojibake. Without it every Nepali title in this file is unreadable.
  return "﻿" + rows.map((row) => row.map(field).join(",")).join("\r\n");
}

function filename(kind: string): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${kind}-${date}.csv`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function GET(request: Request) {
  await connection();
  await requireRole("ADMIN");

  const kind = new URL(request.url).searchParams.get("type") ?? "";
  await connectDb();

  let rows: unknown[][];

  switch (kind) {
    case "orders": {
      const orders: any[] = await Order.find({ deletedAt: null })
        .populate("user", "email")
        .sort({ placedAt: -1 })
        .limit(MAX_ROWS)
        .lean();

      rows = [
        [
          "Order",
          "Placed",
          "Status",
          "Payment",
          "Customer",
          "Email",
          "Phone",
          "District",
          "Items",
          "Subtotal NPR",
          "Shipping NPR",
          "Total NPR",
        ],
        ...orders.map((o) => [
          o.orderNo,
          new Date(o.placedAt).toISOString().slice(0, 10),
          STATUS_LABEL[o.status as OrderStatus] ?? o.status,
          o.paymentStatus,
          o.shippingAddress?.fullName ?? "",
          o.user?.email ?? o.guestEmail ?? "",
          o.shippingAddress?.phone ?? "",
          o.shippingAddress?.district ?? "",
          o.items?.length ?? 0,
          o.subtotalNpr,
          o.shippingNpr,
          o.totalNpr,
        ]),
      ];
      break;
    }

    case "artworks": {
      const artworks: any[] = await Artwork.find({ deletedAt: null })
        .populate("category", "nameEn")
        .sort({ updatedAt: -1 })
        .limit(MAX_ROWS)
        .lean();

      rows = [
        [
          "Title (English)",
          "Title (Nepali)",
          "Slug",
          "Status",
          "Type",
          "Category",
          "Price NPR",
          "Quantity",
          "Width cm",
          "Height cm",
          "Year",
          "Photographs",
          "Published",
        ],
        ...artworks.map((a) => [
          a.titleEn,
          a.titleNe ?? "",
          a.slugEn,
          a.status,
          a.type,
          a.category?.nameEn ?? "",
          a.priceNpr ?? "",
          a.quantity,
          a.widthCm ?? "",
          a.heightCm ?? "",
          a.year ?? "",
          a.images?.length ?? 0,
          a.publishedAt ? new Date(a.publishedAt).toISOString().slice(0, 10) : "",
        ]),
      ];
      break;
    }

    case "customers": {
      const users: any[] = await User.find({ deletedAt: null })
        .select("name email role emailVerifiedAt createdAt addresses")
        .sort({ createdAt: -1 })
        .limit(MAX_ROWS)
        .lean();

      rows = [
        ["Name", "Email", "Role", "Verified", "Phone", "District", "Joined"],
        ...users.map((u) => {
          const address =
            (u.addresses ?? []).find((a: any) => a.isDefault) ??
            (u.addresses ?? [])[0];
          return [
            u.name,
            u.email,
            u.role,
            u.emailVerifiedAt ? "yes" : "no",
            address?.phone ?? "",
            address?.district ?? "",
            new Date(u.createdAt).toISOString().slice(0, 10),
          ];
        }),
      ];
      break;
    }

    default:
      return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename(kind)}"`,
      // One person's export of the gallery's commercial data, behind a
      // role check: never cached by a shared proxy.
      "Cache-Control": "private, no-store",
    },
  });
}
