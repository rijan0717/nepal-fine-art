import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma CLI configuration for the blog and pages CMS.
 *
 * Prisma 7 moved the connection URL out of schema.prisma and into here for
 * the CLI, and behind a driver adapter for the client. The runtime default
 * lives in src/lib/cms/prisma.ts and must agree with this one — both point
 * at prisma/cms.db unless CMS_DATABASE_URL says otherwise.
 *
 * `dotenv/config` is imported because the CLI does not read .env.local on
 * its own the way Next does.
 *
 * NOT `env("CMS_DATABASE_URL")`: Prisma's own helper THROWS when the
 * variable is absent, so `?? "file:./prisma/cms.db"` never ran and
 * `prisma generate` failed outright without it — including the
 * `postinstall` that is supposed to keep the generated client current.
 * The symptom is not an error anyone reads: the stale client stays on disk
 * and the next build dies inside a WASM compile, or inside a native module
 * that "did not self-register", with the real cause nowhere in the message.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.CMS_DATABASE_URL ?? "file:./prisma/cms.db",
  },
});
