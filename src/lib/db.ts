import { AsyncLocalStorage } from "node:async_hooks";
import postgres from "postgres";

/**
 * The database lives in Supabase (Postgres). The schema is in db/schema.sql.
 *
 * Money is stored as whole PKR (integers).
 * Dates are stored as ISO text: YYYY-MM-DD (times as HH:MM).
 *
 * Ledger rules
 *  Customer balance (they owe us) = charges - received
 *    charges = sale_price + reissue.customer_amount - refund.customer_amount
 *    received = payments in - payments out (refunds paid back)
 *  Vendor balance (we owe them)   = cost - paid
 *    cost = cost + reissue.vendor_amount - refund.vendor_amount
 *    paid = payments out - payments in (money the vendor returned)
 *  Negative balance means the other way round (we owe customer / vendor owes us).
 */
const MAX_CONNECTIONS = 5;

function open() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Put it in .env.local (see README).");
  return postgres(url, {
    prepare: false, // required by Supabase's transaction pooler
    max: MAX_CONNECTIONS,
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
    types: {
      // SUM/COUNT come back as int8/numeric; our amounts always fit in a JS number
      wholeNumber: { from: [20, 1700], parse: (x: string) => Number(x) },
      // keep timestamps as plain text, like the rest of our dates
      timestampText: { from: [1114, 1184], parse: (x: string) => x },
    },
  });
}

type Pg = ReturnType<typeof open>;
const g = globalThis as unknown as { __udaanPg?: Pg };

/** The current connection pool (replaced if its connections get stuck). */
export function db(): Pg {
  return (g.__udaanPg ??= open());
}

/** Close all connections (for scripts, so they can exit). */
export async function closeDb() {
  await g.__udaanPg?.end({ timeout: 5 });
  g.__udaanPg = undefined;
}

/** Throw away a pool whose connections have stopped answering; the next query opens fresh ones. */
function resetPool() {
  const old = g.__udaanPg;
  g.__udaanPg = undefined;
  old?.end({ timeout: 0 }).catch(() => {});
}

const txStore = new AsyncLocalStorage<postgres.TransactionSql>();

/** Run several statements atomically. Every sql() call inside uses the same transaction. */
export async function tx<T>(fn: () => Promise<T>): Promise<T> {
  return (await db().begin((t) => txStore.run(t as postgres.TransactionSql, fn))) as T;
}

type Param = string | number | null;
type Row = Record<string, unknown>;

/** Turn SQLite-style "?" placeholders into Postgres "$1, $2, ...". */
function numbered(text: string) {
  let i = 0;
  return text.replace(/\?/g, () => `$${++i}`);
}

/**
 * postgres.js sends extra queries down a busy connection ("pipelining") once every
 * connection is in use, and Supabase's pooler stalls on that. So never run more
 * queries at once than there are connections.
 */
let running = 0;
const waiting: (() => void)[] = [];
const QUERY_TIMEOUT_MS = 20_000;

async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_CONNECTIONS) await new Promise<void>((resolve) => waiting.push(resolve));
  running++;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      // e.g. the internet dropped mid-query and the connection went silent
      console.error("Database query timed out; reconnecting.");
      resetPool();
      reject(new Error("The database took too long to answer. Please try again."));
    }, QUERY_TIMEOUT_MS);
  });
  try {
    return await Promise.race([fn(), timeout]);
  } finally {
    clearTimeout(timer);
    running--;
    waiting.shift()?.();
  }
}

/** A query with "?" placeholders that returns plain objects. */
export function sql(text: string) {
  const query = numbered(text);
  const run = async (params: Param[]) => {
    const inTx = txStore.getStore();
    const exec = async () => {
      const rows = await (inTx ?? db()).unsafe(query, params as postgres.ParameterOrJSON<never>[]);
      return rows.map((r) => ({ ...(r as Row) }));
    };
    // a transaction already holds its own connection and runs one query at a time
    return inTx ? exec() : slot(exec);
  };
  return {
    all: (...params: Param[]) => run(params),
    get: async (...params: Param[]) => (await run(params))[0],
    run: async (...params: Param[]) => {
      await run(params);
    },
  };
}
