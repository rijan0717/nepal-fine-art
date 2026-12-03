import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Prisma client for the CMS.
 *
 * This is a SECOND datastore. The catalogue, orders and accounts live in
 * MongoDB through Mongoose (`src/lib/db`); only editorial content is here.
 * Nothing in this schema references the catalogue, which is what keeps the
 * split from becoming a problem — there is no query that would want to join
 * across the two.
 *
 * Cached on globalThis for the same reason the Mongoose connection is: in
 * development Next re-evaluates modules on every edit, and a fresh client
 * per reload exhausts the connection handles within a few minutes.
 */

const globalForPrisma = globalThis as unknown as {
  cmsPrisma?: PrismaClient;
};

function createClient(): PrismaClient {
  // Must agree with prisma.config.ts, which supplies the same default to
  // the CLI. If these two disagree, migrations are applied to one file and
  // the app reads another — and the symptom is an empty, "working" CMS.
  const url = process.env.CMS_DATABASE_URL ?? "file:./prisma/cms.db";

  return new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url }),
  });
}

export const cmsDb: PrismaClient = globalForPrisma.cmsPrisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.cmsPrisma = cmsDb;
}
