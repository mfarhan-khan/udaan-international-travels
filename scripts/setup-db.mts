/**
 * Creates (or updates) the tables in Supabase from db/schema.sql.
 *   ./start.sh setup-db
 */
import fs from "node:fs";
import path from "node:path";
import { closeDb, db } from "../src/lib/db.ts";

const file = path.join(import.meta.dirname, "..", "db", "schema.sql");
await db().unsafe(fs.readFileSync(file, "utf8"));
const tables = await db()`select table_name from information_schema.tables where table_schema = 'public' order by 1`;
console.log("Database ready. Tables:", tables.map((t) => t.table_name).join(", "));
await closeDb();
