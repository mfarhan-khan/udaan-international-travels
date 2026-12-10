import { requireOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { today } from "@/lib/format";

const TABLES = ["customers", "vendors", "bookings", "passengers", "segments", "adjustments", "payments", "expenses", "loan_people", "loan_entries", "settings"] as const;

/** Downloads every record as one JSON file. Restore with: ./start.sh restore <file> */
export async function GET() {
  await requireOwner();
  const data: Record<string, unknown[]> = {};
  await Promise.all(TABLES.map(async (t) => (data[t] = await sql(`SELECT * FROM ${t} ORDER BY 1`).all())));
  const body = JSON.stringify({ app: "udaan", version: 1, exported_at: new Date().toISOString(), tables: data }, null, 1);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="udaan-backup-${today()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
