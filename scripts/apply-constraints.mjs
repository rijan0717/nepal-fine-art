import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import "dotenv/config";
import pg from "pg";

/**
 * Applies prisma/sql/integrity-constraints.sql.
 *
 * Prisma's schema language cannot express CHECK constraints or partial unique
 * indexes, and those are exactly what enforce the "never sell an original
 * twice" guarantee (proposal section 10.5). They are therefore applied as a
 * separate, idempotent step after migrations.
 *
 * The file is written to be safe to run repeatedly: every statement drops
 * before it creates.
 */

const here = dirname(fileURLToPath(import.meta.url));
const sqlPath = join(here, "..", "prisma", "sql", "integrity-constraints.sql");

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error(
    "DATABASE_URL is not set. Copy .env.example to .env, then start the local " +
      "database with `npm run db:up`.",
  );
  process.exit(1);
}

const sql = readFileSync(sqlPath, "utf8");
const client = new pg.Client({ connectionString });

try {
  await client.connect();
  // One transaction: either every constraint is in place, or none is.
  await client.query("BEGIN");
  await client.query(sql);
  await client.query("COMMIT");

  const { rows } = await client.query(`
    SELECT conname AS name FROM pg_constraint
    WHERE conname LIKE 'artwork_%' OR conname LIKE 'order_%'
       OR conname LIKE 'payment_%' OR conname LIKE 'reservation_%'
       OR conname LIKE 'variant_%'
    UNION ALL
    SELECT indexname FROM pg_indexes
    WHERE indexname IN ('one_active_reservation_per_original',
                        'one_order_line_per_original')
    ORDER BY name
  `);

  console.log(`Applied ${rows.length} integrity constraints:`);
  for (const r of rows) console.log(`  - ${r.name}`);
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Failed to apply integrity constraints:\n", error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
