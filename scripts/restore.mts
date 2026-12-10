/**
 * Puts a backup file (from the Dashboard "Backup" button) back into the database.
 * WARNING: replaces everything currently in the database.
 *   ./start.sh restore path/to/udaan-backup-YYYY-MM-DD.json
 */
import fs from "node:fs";
import { closeDb, sql, tx } from "../src/lib/db.ts";

const file = process.argv[2];
if (!file) {
  console.log("Usage: ./start.sh restore path/to/udaan-backup.json");
  process.exit(1);
}
const backup = JSON.parse(fs.readFileSync(file, "utf8")) as { app?: string; tables: Record<string, Record<string, unknown>[]> };
if (backup.app !== "udaan") throw new Error("This is not an Udaan backup file.");

// parents before children
const ORDER = ["customers", "vendors", "bookings", "passengers", "segments", "adjustments", "payments", "expenses", "loan_people", "loan_entries", "settings"];
// tables without a numeric id column
const NO_ID = new Set(["settings"]);

await tx(async () => {
  await sql(`TRUNCATE ${[...ORDER].reverse().join(", ")} RESTART IDENTITY`).run();
  for (const table of ORDER) {
    const rows = backup.tables[table] ?? [];
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const cols = Object.keys(chunk[0]);
      const one = `(${cols.map(() => "?").join(",")})`;
      const params = chunk.flatMap((r) => cols.map((c) => (r[c] ?? null) as string | number | null));
      await sql(`INSERT INTO ${table} (${cols.join(", ")}) ${NO_ID.has(table) ? "" : "OVERRIDING SYSTEM VALUE"} VALUES ${chunk.map(() => one).join(", ")}`).run(...params);
    }
    // next new id continues after the restored ones
    if (!NO_ID.has(table)) await sql(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 0) + 1, false)`).run();
    console.log(`${table}: ${rows.length}`);
  }
});
console.log("Restore finished.");
await closeDb();
