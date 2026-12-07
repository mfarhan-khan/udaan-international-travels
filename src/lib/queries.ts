import { requireOwner } from "./auth";
import { sql } from "./db";
import { addDays, today } from "./format";

export type Customer = { id: number; name: string; phone: string | null; notes: string | null };
export type Vendor = { id: number; name: string; phone: string | null; notes: string | null };

export type BookingRow = {
  id: number;
  booking_date: string;
  type: "ticket" | "umrah";
  pnr: string | null;
  option_date: string | null;
  sale_price: number;
  cost: number;
  slip_amount: number | null;
  remarks: string | null;
  customer_id: number;
  customer_name: string;
  customer_phone: string | null;
  vendor_id: number;
  vendor_name: string;
  charge: number;
  net_cost: number;
  received: number;
  paid_vendor: number;
  refunded: boolean;
  reissued: boolean;
  route: string | null;
  first_flight: string | null;
  passenger_names: string | null;
  /** "QR-619|Q;QR-1168|Q" in flight order */
  flights: string | null;
};

export type Passenger = {
  id: number;
  name: string;
  passport_no: string | null;
  dob: string | null;
  passport_expiry: string | null;
  ticket_no: string | null;
};

export type Segment = {
  id: number;
  flight_no: string | null;
  class: string | null;
  flight_date: string | null;
  origin: string | null;
  destination: string | null;
  dep_time: string | null;
  arr_time: string | null;
  status: string | null;
};

export type Adjustment = {
  id: number;
  booking_id: number;
  kind: "reissue" | "refund";
  adj_date: string;
  customer_amount: number;
  vendor_amount: number;
  note: string | null;
};

export type Payment = {
  id: number;
  pay_date: string;
  party: "customer" | "vendor";
  customer_id: number | null;
  vendor_id: number | null;
  booking_id: number | null;
  direction: "in" | "out";
  amount: number;
  method: string;
  note: string | null;
  customer_name?: string | null;
  vendor_name?: string | null;
  pnr?: string | null;
};

const BOOKING_SELECT = `
SELECT b.*, c.name AS customer_name, c.phone AS customer_phone, v.name AS vendor_name,
  t.charge, t.net_cost, t.received, t.paid_vendor, t.refunded, t.reissued,
  (SELECT origin FROM segments s WHERE s.booking_id = b.id ORDER BY position, id LIMIT 1)
    || COALESCE((SELECT ' → ' || string_agg(COALESCE(destination, ''), ' → ' ORDER BY position, id) FROM segments s WHERE s.booking_id = b.id), '') AS route,
  (SELECT MIN(flight_date) FROM segments s WHERE s.booking_id = b.id) AS first_flight,
  (SELECT string_agg(name, ', ' ORDER BY position, id) FROM passengers p WHERE p.booking_id = b.id) AS passenger_names,
  (SELECT string_agg(COALESCE(flight_no, '') || '|' || COALESCE(class, ''), ';' ORDER BY position, id) FROM segments s WHERE s.booking_id = b.id) AS flights
FROM bookings b
JOIN customers c ON c.id = b.customer_id
JOIN vendors v ON v.id = b.vendor_id
JOIN booking_totals t ON t.booking_id = b.id
`;

export async function listBookings(opts: { q?: string; filter?: string; customerId?: number; vendorId?: number; limit?: number } = {}) {
  await requireOwner();
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.q) {
    const like = `%${opts.q.trim()}%`;
    where.push(`(c.name ILIKE ? OR c.phone ILIKE ? OR b.pnr ILIKE ? OR v.name ILIKE ?
      OR EXISTS (SELECT 1 FROM passengers p WHERE p.booking_id = b.id AND (p.name ILIKE ? OR p.ticket_no ILIKE ? OR p.passport_no ILIKE ?)))`);
    params.push(like, like, like, like, like, like, like);
  }
  if (opts.filter === "due") where.push("t.charge - t.received > 0");
  if (opts.filter === "refund") where.push("t.charge - t.received < 0");
  if (opts.filter === "umrah") where.push("b.type = 'umrah'");
  if (opts.customerId) { where.push("b.customer_id = ?"); params.push(opts.customerId); }
  if (opts.vendorId) { where.push("b.vendor_id = ?"); params.push(opts.vendorId); }
  const text = `${BOOKING_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY b.booking_date DESC, b.id DESC ${opts.limit ? `LIMIT ${Number(opts.limit)}` : ""}`;
  return await sql(text).all(...params) as unknown as BookingRow[];
}

export async function getBooking(id: number) {
  await requireOwner();
  // one round trip: the queries run side by side
  const [booking, passengers, segments, adjustments, payments] = (await Promise.all([
    sql(`${BOOKING_SELECT} WHERE b.id = ?`).get(id),
    sql("SELECT * FROM passengers WHERE booking_id = ? ORDER BY position, id").all(id),
    sql("SELECT * FROM segments WHERE booking_id = ? ORDER BY position, id").all(id),
    sql("SELECT * FROM adjustments WHERE booking_id = ? ORDER BY adj_date, id").all(id),
    sql("SELECT * FROM payments WHERE booking_id = ? ORDER BY pay_date, id").all(id),
  ])) as unknown as [BookingRow | undefined, Passenger[], Segment[], Adjustment[], Payment[]];
  if (!booking) return null;
  return { booking, passengers, segments, adjustments, payments };
}

export async function listVendors() {
  await requireOwner();
  return (await sql(`
    SELECT v.*,
      COALESCE((SELECT SUM(t.net_cost) FROM bookings b JOIN booking_totals t ON t.booking_id = b.id WHERE b.vendor_id = v.id), 0)
      - COALESCE((SELECT SUM(CASE direction WHEN 'out' THEN amount ELSE -amount END) FROM payments p WHERE p.party = 'vendor' AND p.vendor_id = v.id), 0) AS balance,
      (SELECT COUNT(*) FROM bookings b WHERE b.vendor_id = v.id) AS tickets
    FROM vendors v ORDER BY lower(v.name)`).all()) as unknown as (Vendor & { balance: number; tickets: number })[];
}

export async function listCustomers(q?: string) {
  await requireOwner();
  const params: string[] = [];
  let where = "";
  if (q) {
    where = "WHERE c.name ILIKE ? OR c.phone ILIKE ?";
    params.push(`%${q}%`, `%${q}%`);
  }
  return (await sql(`
    SELECT c.*,
      COALESCE((SELECT SUM(t.charge) FROM bookings b JOIN booking_totals t ON t.booking_id = b.id WHERE b.customer_id = c.id), 0)
      - COALESCE((SELECT SUM(CASE direction WHEN 'in' THEN amount ELSE -amount END) FROM payments p WHERE p.party = 'customer' AND p.customer_id = c.id), 0) AS balance,
      (SELECT COUNT(*) FROM bookings b WHERE b.customer_id = c.id) AS bookings,
      (SELECT MAX(booking_date) FROM bookings b WHERE b.customer_id = c.id) AS last_booking
    FROM customers c ${where}
    ORDER BY last_booking DESC NULLS LAST, c.id DESC`).all(...params)) as unknown as (Customer & { balance: number; bookings: number; last_booking: string | null })[];
}

export type LedgerEntry = {
  date: string;
  seq: number;
  kind: "booking" | "reissue" | "refund" | "payment";
  title: string;
  detail: string;
  bookingId: number | null;
  paymentId?: number;
  plus: number;  // increases balance (customer owes more / we owe vendor more)
  minus: number; // decreases balance
  balance: number;
};

function runBalance(rows: Omit<LedgerEntry, "balance">[]) {
  rows.sort((a, b) => (a.date === b.date ? a.seq - b.seq : a.date < b.date ? -1 : 1));
  let bal = 0;
  return rows.map((r) => {
    bal += r.plus - r.minus;
    return { ...r, balance: bal };
  });
}

function bookingLabel(pnr: string | null, route: string | null) {
  return [pnr ? `PNR ${pnr}` : null, route].filter(Boolean).join(" · ");
}

export async function customerLedger(customerId: number) {
  await requireOwner();
  const [customer, bookings, adjs, pays] = (await Promise.all([
    sql("SELECT * FROM customers WHERE id = ?").get(customerId),
    listBookings({ customerId }),
    sql(`SELECT a.*, b.pnr FROM adjustments a JOIN bookings b ON b.id = a.booking_id WHERE b.customer_id = ?`).all(customerId),
    sql(`SELECT p.*, b.pnr FROM payments p LEFT JOIN bookings b ON b.id = p.booking_id WHERE p.party = 'customer' AND p.customer_id = ?`).all(customerId),
  ])) as unknown as [Customer | undefined, BookingRow[], (Adjustment & { pnr: string | null })[], Payment[]];
  if (!customer) return null;
  const rows: Omit<LedgerEntry, "balance">[] = [];
  let seq = 0;
  for (const b of bookings) {
    rows.push({ date: b.booking_date, seq: seq++, kind: "booking", title: b.type === "umrah" ? "Umrah ticket" : "Ticket", detail: bookingLabel(b.pnr, b.route), bookingId: b.id, plus: b.sale_price, minus: 0 });
  }
  for (const a of adjs) {
    if (!a.customer_amount) continue;
    rows.push({
      date: a.adj_date, seq: 100000 + a.id, kind: a.kind,
      title: a.kind === "reissue" ? "Reissue charge" : "Refund credit",
      detail: [a.pnr ? `PNR ${a.pnr}` : null, a.note].filter(Boolean).join(" · "),
      bookingId: a.booking_id,
      plus: a.kind === "reissue" ? a.customer_amount : 0,
      minus: a.kind === "refund" ? a.customer_amount : 0,
    });
  }
  for (const p of pays) {
    rows.push({
      date: p.pay_date, seq: 200000 + p.id, kind: "payment", paymentId: p.id,
      title: p.direction === "in" ? `Received · ${p.method}` : `Refund paid · ${p.method}`,
      detail: [p.pnr ? `PNR ${p.pnr}` : null, p.note].filter(Boolean).join(" · "),
      bookingId: p.booking_id,
      plus: p.direction === "out" ? p.amount : 0,
      minus: p.direction === "in" ? p.amount : 0,
    });
  }
  const entries = runBalance(rows);
  return { customer, bookings, entries, balance: entries.at(-1)?.balance ?? 0 };
}

export async function vendorLedger(vendorId: number) {
  await requireOwner();
  const [vendor, bookings, adjs, pays] = (await Promise.all([
    sql("SELECT * FROM vendors WHERE id = ?").get(vendorId),
    listBookings({ vendorId }),
    sql(`SELECT a.*, b.pnr FROM adjustments a JOIN bookings b ON b.id = a.booking_id WHERE b.vendor_id = ?`).all(vendorId),
    sql(`SELECT p.*, b.pnr FROM payments p LEFT JOIN bookings b ON b.id = p.booking_id WHERE p.party = 'vendor' AND p.vendor_id = ?`).all(vendorId),
  ])) as unknown as [Vendor | undefined, BookingRow[], (Adjustment & { pnr: string | null })[], Payment[]];
  if (!vendor) return null;
  const rows: Omit<LedgerEntry, "balance">[] = [];
  let seq = 0;
  for (const b of bookings) {
    rows.push({ date: b.booking_date, seq: seq++, kind: "booking", title: `Ticket · ${b.passenger_names ?? b.customer_name}`, detail: bookingLabel(b.pnr, b.route), bookingId: b.id, plus: b.cost, minus: 0 });
  }
  for (const a of adjs) {
    if (!a.vendor_amount) continue;
    rows.push({
      date: a.adj_date, seq: 100000 + a.id, kind: a.kind,
      title: a.kind === "reissue" ? "Reissue cost" : "Refund from vendor",
      detail: [a.pnr ? `PNR ${a.pnr}` : null, a.note].filter(Boolean).join(" · "),
      bookingId: a.booking_id,
      plus: a.kind === "reissue" ? a.vendor_amount : 0,
      minus: a.kind === "refund" ? a.vendor_amount : 0,
    });
  }
  for (const p of pays) {
    rows.push({
      date: p.pay_date, seq: 200000 + p.id, kind: "payment", paymentId: p.id,
      title: p.direction === "out" ? `Paid · ${p.method}` : `Money returned · ${p.method}`,
      detail: [p.pnr ? `PNR ${p.pnr}` : null, p.note].filter(Boolean).join(" · "),
      bookingId: p.booking_id,
      plus: p.direction === "in" ? p.amount : 0,
      minus: p.direction === "out" ? p.amount : 0,
    });
  }
  const entries = runBalance(rows);
  return { vendor, bookings, entries, balance: entries.at(-1)?.balance ?? 0 };
}

export async function listPayments(opts: { party?: string; from?: string; to?: string; method?: string } = {}) {
  await requireOwner();
  const where: string[] = [];
  const params: string[] = [];
  if (opts.party === "customer" || opts.party === "vendor") { where.push("p.party = ?"); params.push(opts.party); }
  if (opts.from) { where.push("p.pay_date >= ?"); params.push(opts.from); }
  if (opts.to) { where.push("p.pay_date <= ?"); params.push(opts.to); }
  if (opts.method) { where.push("p.method = ?"); params.push(opts.method); }
  return (await sql(`
    SELECT p.*, c.name AS customer_name, v.name AS vendor_name, b.pnr
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN vendors v ON v.id = p.vendor_id
    LEFT JOIN bookings b ON b.id = p.booking_id
    ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY p.pay_date DESC, p.id DESC LIMIT 500`).all(...params)) as unknown as Payment[];
}

export async function dashboard() {
  await requireOwner();
  const t = today();
  const monthStart = t.slice(0, 8) + "01";
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const monthQ = sql(`
    SELECT COUNT(*) AS n, COALESCE(SUM(t.charge),0) AS sales, COALESCE(SUM(t.charge - t.net_cost),0) AS profit
    FROM bookings b JOIN booking_totals t ON t.booking_id = b.id WHERE b.booking_date >= ?`).get(monthStart);
  const cashQ = sql(`SELECT COALESCE(SUM(CASE direction WHEN 'in' THEN amount ELSE -amount END),0) AS v FROM payments WHERE pay_date = ?`).get(t);
  const upcomingQ = sql(`
    SELECT s.*, b.pnr, b.id AS booking_id, c.name AS customer_name,
      (SELECT string_agg(name, ', ' ORDER BY position, id) FROM passengers p WHERE p.booking_id = b.id) AS passenger_names
    FROM segments s JOIN bookings b ON b.id = s.booking_id JOIN customers c ON c.id = b.customer_id
    WHERE s.flight_date BETWEEN ? AND ?
      AND NOT EXISTS (SELECT 1 FROM adjustments a WHERE a.booking_id = b.id AND a.kind = 'refund')
    ORDER BY s.flight_date, s.dep_time LIMIT 10`).all(t, addDays(t, 7));
  const [customers, vendors, month, cashIn, upcoming, recent] = (await Promise.all([
    listCustomers(), listVendors(), monthQ, cashQ, upcomingQ, listBookings({ limit: 6 }),
  ])) as unknown as [Awaited<ReturnType<typeof listCustomers>>, Awaited<ReturnType<typeof listVendors>>, { n: number; sales: number; profit: number }, { v: number }, (Segment & { pnr: string | null; booking_id: number; customer_name: string; passenger_names: string | null })[], BookingRow[]];
  const dueCustomers = customers.filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 6);
  return {
    customersOwe: sum(customers.filter((c) => c.balance > 0).map((c) => c.balance)),
    owedToCustomers: sum(customers.filter((c) => c.balance < 0).map((c) => -c.balance)),
    oweVendors: sum(vendors.filter((v) => v.balance > 0).map((v) => v.balance)),
    vendorsOwe: sum(vendors.filter((v) => v.balance < 0).map((v) => -v.balance)),
    month,
    cashToday: cashIn.v,
    upcoming,
    dueCustomers,
    recent,
  };
}
