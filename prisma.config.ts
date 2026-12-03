import "dotenv/config";
import { defineConfig, env } from "prisma/config";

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
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("CMS_DATABASE_URL") ?? "file:./prisma/cms.db",
  },
});
