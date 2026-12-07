import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * Money is stored as whole PKR (integers).
 * Dates are stored as ISO strings: YYYY-MM-DD.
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
const SCHEMA = `
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS customers_phone ON customers(phone);

CREATE TABLE IF NOT EXISTS vendors (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  booking_date TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'ticket' CHECK (type IN ('ticket','umrah')),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  pnr TEXT,
  option_date TEXT,
  sale_price INTEGER NOT NULL DEFAULT 0,
  cost INTEGER NOT NULL DEFAULT 0,
  slip_amount INTEGER,
  remarks TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS bookings_customer ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS bookings_vendor ON bookings(vendor_id);

CREATE TABLE IF NOT EXISTS passengers (
  id INTEGER PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  passport_no TEXT,
  dob TEXT,
  passport_expiry TEXT,
  ticket_no TEXT
);
CREATE INDEX IF NOT EXISTS passengers_booking ON passengers(booking_id);

CREATE TABLE IF NOT EXISTS segments (
  id INTEGER PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  flight_no TEXT,
  class TEXT,
  flight_date TEXT,
  origin TEXT,
  destination TEXT,
  dep_time TEXT,
  arr_time TEXT,
  status TEXT
);
CREATE INDEX IF NOT EXISTS segments_booking ON segments(booking_id);

CREATE TABLE IF NOT EXISTS adjustments (
  id INTEGER PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('reissue','refund')),
  adj_date TEXT NOT NULL,
  customer_amount INTEGER NOT NULL DEFAULT 0,
  vendor_amount INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS adjustments_booking ON adjustments(booking_id);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY,
  pay_date TEXT NOT NULL,
  party TEXT NOT NULL CHECK (party IN ('customer','vendor')),
  customer_id INTEGER REFERENCES customers(id),
  vendor_id INTEGER REFERENCES vendors(id),
  booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL DEFAULT 'Cash',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS payments_vendor ON payments(vendor_id);
CREATE INDEX IF NOT EXISTS payments_booking ON payments(booking_id);

DROP VIEW IF EXISTS booking_totals;
CREATE VIEW booking_totals AS
SELECT
  b.id AS booking_id,
  b.sale_price + COALESCE((SELECT SUM(CASE a.kind WHEN 'reissue' THEN a.customer_amount ELSE -a.customer_amount END)
                           FROM adjustments a WHERE a.booking_id = b.id), 0) AS charge,
  b.cost + COALESCE((SELECT SUM(CASE a.kind WHEN 'reissue' THEN a.vendor_amount ELSE -a.vendor_amount END)
                     FROM adjustments a WHERE a.booking_id = b.id), 0) AS net_cost,
  COALESCE((SELECT SUM(CASE p.direction WHEN 'in' THEN p.amount ELSE -p.amount END)
            FROM payments p WHERE p.booking_id = b.id AND p.party = 'customer'), 0) AS received,
  COALESCE((SELECT SUM(CASE p.direction WHEN 'out' THEN p.amount ELSE -p.amount END)
            FROM payments p WHERE p.booking_id = b.id AND p.party = 'vendor'), 0) AS paid_vendor,
  EXISTS (SELECT 1 FROM adjustments a WHERE a.booking_id = b.id AND a.kind = 'refund') AS refunded,
  EXISTS (SELECT 1 FROM adjustments a WHERE a.booking_id = b.id AND a.kind = 'reissue') AS reissued
FROM bookings b;
`;

function open() {
  const dir = process.env.UDAAN_DATA_DIR ?? path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "udaan.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  return db;
}

const g = globalThis as unknown as { __udaanDb?: DatabaseSync };
export const db: DatabaseSync = g.__udaanDb ?? (g.__udaanDb = open());

/** Run several statements atomically. */
export function tx<T>(fn: () => T): T {
  db.exec("BEGIN");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

type Param = string | number | null;

/** Prepared query that returns plain objects (node:sqlite rows have a null prototype). */
export function sql(text: string) {
  const stmt = db.prepare(text);
  return {
    all: (...params: Param[]) => stmt.all(...params).map((r) => ({ ...r })),
    get: (...params: Param[]) => {
      const r = stmt.get(...params);
      return r ? { ...r } : undefined;
    },
  };
}
