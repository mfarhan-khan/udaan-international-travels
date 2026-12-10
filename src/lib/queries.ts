import { requireOwner } from "./auth";
import { sql } from "./db";
import { addDays, today } from "./format";
import { EXPENSE_CATEGORIES, OTHER_INCOME } from "./expenses";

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
  payment?: Payment;
  adjustment?: Adjustment;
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
      date: a.adj_date, seq: 100000 + a.id, kind: a.kind, adjustment: a,
      title: a.kind === "reissue" ? "Reissue charge" : "Refund credit",
      detail: [a.pnr ? `PNR ${a.pnr}` : null, a.note].filter(Boolean).join(" · "),
      bookingId: a.booking_id,
      plus: a.kind === "reissue" ? a.customer_amount : 0,
      minus: a.kind === "refund" ? a.customer_amount : 0,
    });
  }
  for (const p of pays) {
    rows.push({
      date: p.pay_date, seq: 200000 + p.id, kind: "payment", paymentId: p.id, payment: p,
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
      date: a.adj_date, seq: 100000 + a.id, kind: a.kind, adjustment: a,
      title: a.kind === "reissue" ? "Reissue cost" : "Refund from vendor",
      detail: [a.pnr ? `PNR ${a.pnr}` : null, a.note].filter(Boolean).join(" · "),
      bookingId: a.booking_id,
      plus: a.kind === "reissue" ? a.vendor_amount : 0,
      minus: a.kind === "refund" ? a.vendor_amount : 0,
    });
  }
  for (const p of pays) {
    rows.push({
      date: p.pay_date, seq: 200000 + p.id, kind: "payment", paymentId: p.id, payment: p,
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

export async function listPayments(opts: { party?: string; from?: string; to?: string; method?: string; q?: string } = {}) {
  await requireOwner();
  const where: string[] = [];
  const params: string[] = [];
  if (opts.party === "customer" || opts.party === "vendor") { where.push("p.party = ?"); params.push(opts.party); }
  if (opts.from) { where.push("p.pay_date >= ?"); params.push(opts.from); }
  if (opts.to) { where.push("p.pay_date <= ?"); params.push(opts.to); }
  if (opts.method) { where.push("p.method = ?"); params.push(opts.method); }
  if (opts.q?.trim()) {
    const like = `%${opts.q.trim()}%`;
    where.push("(c.name ILIKE ? OR c.phone ILIKE ? OR v.name ILIKE ? OR b.pnr ILIKE ? OR p.note ILIKE ? OR p.method ILIKE ? OR p.amount::text LIKE ?)");
    params.push(like, like, like, like, like, like, `%${opts.q.replace(/[,\s]/g, "")}%`);
  }
  return (await sql(`
    SELECT p.*, c.name AS customer_name, v.name AS vendor_name, b.pnr, p.created_at AS ts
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
  const officeQ = sql(`
    SELECT COALESCE(SUM(CASE WHEN direction = 'out' AND category = ANY(?::text[]) THEN amount
                             WHEN direction = 'in' AND category = ? THEN -amount ELSE 0 END), 0) AS v
    FROM expenses WHERE entry_date >= ?`).get(`{${EXPENSE_CATEGORIES.map((c) => `"${c}"`).join(",")}}`, OTHER_INCOME, monthStart);
  const cashQ = sql(`SELECT COALESCE(SUM(CASE direction WHEN 'in' THEN amount ELSE -amount END),0) AS v FROM payments WHERE pay_date = ?`).get(t);
  const upcomingQ = sql(`
    SELECT s.*, b.pnr, b.id AS booking_id, c.name AS customer_name,
      (SELECT string_agg(name, ', ' ORDER BY position, id) FROM passengers p WHERE p.booking_id = b.id) AS passenger_names
    FROM segments s JOIN bookings b ON b.id = s.booking_id JOIN customers c ON c.id = b.customer_id
    WHERE s.flight_date BETWEEN ? AND ?
      AND NOT EXISTS (SELECT 1 FROM adjustments a WHERE a.booking_id = b.id AND a.kind = 'refund')
    ORDER BY s.flight_date, s.dep_time LIMIT 10`).all(t, addDays(t, 7));
  const [customers, vendors, month, cashIn, upcoming, recent, office, sinceStart] = (await Promise.all([
    listCustomers(), listVendors(), monthQ, cashQ, upcomingQ, listBookings({ limit: 6 }), officeQ, profitSinceStart(),
  ])) as unknown as [Awaited<ReturnType<typeof listCustomers>>, Awaited<ReturnType<typeof listVendors>>, { n: number; sales: number; profit: number }, { v: number }, (Segment & { pnr: string | null; booking_id: number; customer_name: string; passenger_names: string | null })[], BookingRow[], { v: number }, Awaited<ReturnType<typeof profitSinceStart>>];
  const dueCustomers = customers.filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 6);
  return {
    customersOwe: sum(customers.filter((c) => c.balance > 0).map((c) => c.balance)),
    owedToCustomers: sum(customers.filter((c) => c.balance < 0).map((c) => -c.balance)),
    oweVendors: sum(vendors.filter((v) => v.balance > 0).map((v) => v.balance)),
    vendorsOwe: sum(vendors.filter((v) => v.balance < 0).map((v) => -v.balance)),
    month,
    /** office expenses minus other income, this month */
    officeNet: office.v,
    netProfit: month.profit - office.v,
    sinceStart,
    cashToday: cashIn.v,
    upcoming,
    dueCustomers,
    recent,
  };
}

export type BookEntry = {
  key: string;
  date: string;
  direction: "in" | "out";
  amount: number;
  method: string;
  note: string | null;
  /** "customer" | "vendor" for ticket payments, "office" for expenses, "loan" for money lent or borrowed */
  source: "customer" | "vendor" | "office" | "loan";
  title: string;
  href: string | null;
  bookingId: number | null;
  pnr: string | null;
  expenseId: number | null;
  loanEntryId: number | null;
  /** payment id for customer / vendor rows */
  paymentId: number | null;
  /** expense category, or the person's name for loans */
  category: string | null;
  personId: number | null;
  balance: number;
};

/** Every rupee in and out (ticket payments, office entries, loans), with profit for the period. */
export async function accounts(opts: { from: string; to: string }) {
  await requireOwner();
  const { from, to } = opts;
  // all money in / out as one list; for loans, category = person's name and customer_id = person's id
  const MOVES = `
    SELECT 'p' AS src, p.id, p.pay_date AS d, p.direction, p.amount, p.method, p.note, p.party AS source, NULL AS category,
      p.customer_id, p.vendor_id, p.booking_id, c.name AS customer_name, v.name AS vendor_name, b.pnr, p.created_at AS ts
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN vendors v ON v.id = p.vendor_id
    LEFT JOIN bookings b ON b.id = p.booking_id
    UNION ALL
    SELECT 'e', e.id, e.entry_date, e.direction, e.amount, e.method, e.note, 'office', e.category,
      NULL, NULL, NULL, NULL, NULL, NULL, e.created_at
    FROM expenses e
    UNION ALL
    SELECT 'l', l.id, l.entry_date, l.direction, l.amount, l.method, l.note, 'loan', lp.name,
      l.person_id, NULL, NULL, NULL, NULL, NULL, l.created_at
    FROM loan_entries l JOIN loan_people lp ON lp.id = l.person_id`;
  const NET = "COALESCE(SUM(CASE direction WHEN 'in' THEN amount ELSE -amount END), 0)";
  type Move = {
    src: "p" | "e" | "l"; id: number; d: string; direction: "in" | "out"; amount: number; method: string; note: string | null;
    source: "customer" | "vendor" | "office" | "loan"; category: string | null;
    customer_id: number | null; vendor_id: number | null; booking_id: number | null;
    customer_name: string | null; vendor_name: string | null; pnr: string | null;
  };
  const [byMethod, opening, moves, period, byCategory, sinceStart, loans] = (await Promise.all([
    sql(`SELECT method, ${NET} AS total FROM (${MOVES}) m GROUP BY method ORDER BY method`).all(),
    sql(`SELECT ${NET} AS v FROM (${MOVES}) m WHERE d < ?`).get(from),
    sql(`SELECT * FROM (${MOVES}) m WHERE d BETWEEN ? AND ? ORDER BY d, ts, id`).all(from, to),
    profitBetween(from, to),
    sql(`SELECT category, direction, SUM(amount) AS total, COUNT(*) AS n FROM expenses
         WHERE entry_date BETWEEN ? AND ? GROUP BY category, direction ORDER BY total DESC`).all(from, to),
    profitSinceStart(),
    loanTotals(),
  ])) as unknown as [
    { method: string; total: number }[],
    { v: number },
    Move[],
    Awaited<ReturnType<typeof profitBetween>>,
    { category: string; direction: "in" | "out"; total: number; n: number }[],
    Awaited<ReturnType<typeof profitSinceStart>>,
    Awaited<ReturnType<typeof loanTotals>>,
  ];

  let bal = opening.v;
  const book: BookEntry[] = moves.map((m) => {
    bal += m.direction === "in" ? m.amount : -m.amount;
    let title: string;
    let href: string | null = null;
    if (m.source === "customer") {
      title = m.direction === "in" ? `From ${m.customer_name}` : `Refund to ${m.customer_name}`;
      href = `/customers/${m.customer_id}`;
    } else if (m.source === "vendor") {
      title = m.direction === "out" ? `Paid ${m.vendor_name}` : `Returned by ${m.vendor_name}`;
      href = `/vendors/${m.vendor_id}`;
    } else if (m.source === "loan") {
      title = m.direction === "out" ? `Gave to ${m.category}` : `Received from ${m.category}`;
      href = `/loans/${m.customer_id}`;
    } else {
      title = m.category ?? "Office";
    }
    return {
      key: `${m.src}${m.id}`, date: m.d, direction: m.direction, amount: m.amount, method: m.method, note: m.note,
      source: m.source, title, href, bookingId: m.booking_id, pnr: m.pnr,
      expenseId: m.src === "e" ? m.id : null, loanEntryId: m.src === "l" ? m.id : null, paymentId: m.src === "p" ? m.id : null,
      category: m.category, personId: m.src === "l" ? m.customer_id : null, balance: bal,
    };
  });

  const inPeriod = book.reduce((a, e) => a + (e.direction === "in" ? e.amount : 0), 0);
  const outPeriod = book.reduce((a, e) => a + (e.direction === "out" ? e.amount : 0), 0);

  return {
    inHand: byMethod.reduce((a, r) => a + r.total, 0),
    byMethod: byMethod.filter((r) => r.total !== 0),
    opening: opening.v,
    closing: bal,
    inPeriod,
    outPeriod,
    book,
    tickets: period.bookings,
    ticketProfit: period.ticketProfit,
    otherIncome: period.otherIncome,
    officeExpenses: period.expenses,
    netProfit: period.profit,
    expensesByCategory: byCategory.filter((r) => r.direction === "out"),
    moneyInByCategory: byCategory.filter((r) => r.direction === "in"),
    sinceStart,
    loans,
  };
}

/** The date profit is counted from (set on the Accounts page). */
export async function getProfitStart() {
  const row = (await sql("SELECT value FROM settings WHERE key = 'profit_start'").get()) as { value: string } | undefined;
  return row?.value ?? today();
}

const EXPENSE_LIST = `{${EXPENSE_CATEGORIES.map((c) => `"${c}"`).join(",")}}`;

/** Ticket profit + other income - office expenses, between two dates (inclusive). Loans never count. */
async function profitBetween(from: string, to: string) {
  const [ticket, office] = (await Promise.all([
    sql(`SELECT COUNT(*) AS n, COALESCE(SUM(t.charge - t.net_cost), 0) AS v
         FROM bookings b JOIN booking_totals t ON t.booking_id = b.id WHERE b.booking_date BETWEEN ? AND ?`).get(from, to),
    sql(`SELECT
           COALESCE(SUM(CASE WHEN direction = 'in' AND category = ? THEN amount ELSE 0 END), 0) AS income,
           COALESCE(SUM(CASE WHEN direction = 'out' AND category = ANY(?::text[]) THEN amount ELSE 0 END), 0) AS expenses
         FROM expenses WHERE entry_date BETWEEN ? AND ?`).get(OTHER_INCOME, EXPENSE_LIST, from, to),
  ])) as unknown as [{ n: number; v: number }, { income: number; expenses: number }];
  return {
    bookings: ticket.n,
    ticketProfit: ticket.v,
    otherIncome: office.income,
    expenses: office.expenses,
    profit: ticket.v + office.income - office.expenses,
  };
}

/** Total profit from the start date until today. */
export async function profitSinceStart() {
  await requireOwner();
  const start = await getProfitStart();
  const t = today();
  return { start, ...(await profitBetween(start, t > start ? t : start)) };
}

export type LoanPerson = { id: number; name: string; phone: string | null; notes: string | null };

/** Positive balance = they owe you; negative = you owe them. */
const LOAN_BALANCE = `COALESCE((SELECT SUM(CASE l.direction WHEN 'out' THEN l.amount ELSE -l.amount END) FROM loan_entries l WHERE l.person_id = lp.id), 0)`;

export async function loanTotals() {
  await requireOwner();
  const rows = (await sql(`SELECT ${LOAN_BALANCE} AS balance FROM loan_people lp`).all()) as unknown as { balance: number }[];
  return {
    owedToYou: rows.filter((r) => r.balance > 0).reduce((a, r) => a + r.balance, 0),
    youOwe: rows.filter((r) => r.balance < 0).reduce((a, r) => a - r.balance, 0),
  };
}

export async function listLoanPeople() {
  await requireOwner();
  return (await sql(`
    SELECT lp.*, ${LOAN_BALANCE} AS balance,
      (SELECT COUNT(*) FROM loan_entries l WHERE l.person_id = lp.id) AS entries,
      (SELECT MAX(entry_date) FROM loan_entries l WHERE l.person_id = lp.id) AS last_date
    FROM loan_people lp
    ORDER BY last_date DESC NULLS LAST, lp.id DESC`).all()) as unknown as (LoanPerson & { balance: number; entries: number; last_date: string | null })[];
}

export type LoanEntry = { id: number; entry_date: string; direction: "in" | "out"; amount: number; method: string; note: string | null; balance: number };

export async function loanLedger(personId: number) {
  await requireOwner();
  const [person, rows] = (await Promise.all([
    sql("SELECT * FROM loan_people WHERE id = ?").get(personId),
    sql("SELECT * FROM loan_entries WHERE person_id = ? ORDER BY entry_date, id").all(personId),
  ])) as unknown as [LoanPerson | undefined, Omit<LoanEntry, "balance">[]];
  if (!person) return null;
  let bal = 0;
  const entries: LoanEntry[] = rows.map((r) => {
    bal += r.direction === "out" ? r.amount : -r.amount;
    return { ...r, balance: bal };
  });
  return {
    person,
    entries,
    balance: bal,
    given: rows.filter((r) => r.direction === "out").reduce((a, r) => a + r.amount, 0),
    received: rows.filter((r) => r.direction === "in").reduce((a, r) => a + r.amount, 0),
  };
}
