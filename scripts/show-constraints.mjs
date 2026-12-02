import "dotenv/config";
import pg from "pg";

/**
 * Read-only listing of the integrity constraints currently in the database.
 *
 * Deliberately read-only. The companion script that tries to VIOLATE each
 * constraint cannot run against the PGlite instance `prisma dev` provides:
 * PGlite aborts the whole process on a constraint violation rather than just
 * the transaction. Run that one against a real PostgreSQL.
 */

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const checks = await client.query(`
  SELECT conname, pg_get_constraintdef(oid) AS def
  FROM pg_constraint
  WHERE contype = 'c'
    AND connamespace = 'public'::regnamespace
  ORDER BY conname
`);

const indexes = await client.query(`
  SELECT indexname, indexdef
  FROM pg_indexes
  WHERE schemaname = 'public' AND indexdef LIKE '%WHERE%'
  ORDER BY indexname
`);

console.log("\nCHECK constraints\n");
for (const r of checks.rows) {
  console.log(`  ${r.conname}`);
  console.log(`    ${r.def}`);
}

console.log("\nPartial unique indexes\n");
for (const r of indexes.rows) {
  console.log(`  ${r.indexname}`);
  console.log(`    ${r.indexdef}`);
}

console.log(
  `\n${checks.rows.length} check constraints, ${indexes.rows.length} partial indexes.\n`,
);

await client.end();
