/**
 * Fills the database with realistic sample data (all names/numbers are made up).
 *   ./start.sh seed          -> only if the database is empty
 *   ./start.sh seed --reset  -> wipe everything first, then load samples
 * Dates are relative to today, so "flying this week" always has something.
 */
import { closeDb, sql, tx } from "../src/lib/db.ts";

const reset = process.argv.includes("--reset");
const count = ((await sql("SELECT COUNT(*) AS n FROM bookings").get()) as { n: number }).n;
if (count > 0 && !reset) {
  console.log(`Database already has ${count} bookings. Run with --reset to replace them with sample data.`);
  await closeDb();
  process.exit(0);
}

const iso = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);
};

type Pax = [name: string, passport: string, dob: string, expiry: string, ticket: string];
type Seg = [flight: string, cls: string, dayOffset: number, from: string, to: string, dep: string, arr: string];
type Pay = { day: number; amount: number; method?: string; dir?: "in" | "out"; note?: string };
type Booking = {
  day: number; // booking date offset from today
  customer: [name: string, phone: string];
  vendor: string;
  type?: "ticket" | "umrah";
  pnr: string;
  sale: number;
  cost: number;
  pax: Pax[];
  segs: Seg[];
  customerPays?: Pay[];
  vendorPays?: Pay[];
  reissue?: { day: number; customer: number; vendor: number; note: string };
  refund?: { day: number; customer: number; vendor: number; note: string };
  remarks?: string;
};

const VENDORS = [
  ["Haris TVL", "0300 1110001", "Main supplier for Qatar & Saudia. Weekly settlement."],
  ["Al-Madina Travels", "0300 1110002", "Umrah group fares."],
  ["Sky Link Travel", "0300 1110003", null],
  ["Faisal Air Services", "0300 1110004", "Pay before issue."],
] as const;

const BOOKINGS: Booking[] = [
  {
    day: -15, customer: ["Muhammad Saeed", "0324 5000101"], vendor: "Haris TVL", pnr: "DAEMMJ", sale: 90000, cost: 84000,
    pax: [["SAEED/MUHAMMAD MR", "ME5971351", "1986-09-04", "2034-10-23", "157-4858440378"]],
    segs: [["QR-619", "Q", 2, "MUX", "DOH", "13:30", "15:15"], ["QR-1168", "Q", 2, "DOH", "RUH", "19:50", "21:20"]],
    customerPays: [{ day: -15, amount: 50000, note: "Advance" }],
  },
  {
    day: -12, customer: ["Abdul Rehman", "0301 5000102"], vendor: "Haris TVL", pnr: "KX7P2Q", sale: 78000, cost: 73500,
    pax: [["REHMAN/ABDUL MR", "AK4410982", "1979-02-11", "2031-05-30", "065-2210044871"]],
    segs: [["SV-737", "V", 4, "LHE", "JED", "04:15", "07:30"]],
    customerPays: [{ day: -12, amount: 78000, note: "Full payment" }],
  },
  {
    day: -10, customer: ["Imran Khan Niazi", "0333 5000103"], vendor: "Sky Link Travel", pnr: "PL9WZT", sale: 245000, cost: 231000,
    remarks: "Family of 3. Wife's passport renewal pending.",
    pax: [
      ["NIAZI/IMRAN KHAN MR", "BN7765120", "1984-07-19", "2030-01-12", "214-5512003311"],
      ["NIAZI/SADIA MRS", "BN7765121", "1989-03-02", "2027-02-01", "214-5512003312"],
      ["NIAZI/HAMZA MSTR", "BN7765122", "2016-11-23", "2029-08-14", "214-5512003313"],
    ],
    segs: [["PK-741", "Y", 6, "ISB", "MED", "09:00", "12:10"], ["PK-742", "Y", 27, "MED", "ISB", "13:40", "20:30"]],
    customerPays: [{ day: -10, amount: 100000, note: "Advance" }, { day: -3, amount: 60000, method: "Bank Transfer" }],
  },
  {
    day: -9, customer: ["Ghulam Mustafa", "0345 5000104"], vendor: "Al-Madina Travels", type: "umrah", pnr: "UMR4K8", sale: 185000, cost: 172000,
    pax: [["MUSTAFA/GHULAM MR", "CR3320914", "1961-12-01", "2028-06-09", "157-4858441902"], ["BIBI/RASHIDA MRS", "CR3320915", "1964-04-17", "2028-06-09", "157-4858441903"]],
    segs: [["SV-735", "N", 9, "MUX", "JED", "02:10", "05:20"], ["SV-734", "N", 24, "JED", "MUX", "18:30", "01:15"]],
    customerPays: [{ day: -9, amount: 185000, method: "Bank Transfer", note: "Paid by son from Riyadh" }],
  },
  {
    day: -8, customer: ["Zahid Hussain", "0300 5000105"], vendor: "Haris TVL", pnr: "QT5NMB", sale: 82000, cost: 76500,
    pax: [["HUSSAIN/ZAHID MR", "AJ1092384", "1992-05-25", "2032-03-03", "157-4858441177"]],
    segs: [["QR-611", "N", 11, "MUX", "DOH", "03:40", "05:30"], ["QR-1186", "N", 11, "DOH", "DMM", "07:45", "08:50"]],
    customerPays: [{ day: -8, amount: 30000 }],
    reissue: { day: -2, customer: 8000, vendor: 6500, note: "Date changed to later flight" },
  },
  {
    day: -7, customer: ["Naveed Akhtar", "0302 5000106"], vendor: "Faisal Air Services", pnr: "FZ8L3R", sale: 69000, cost: 64000,
    pax: [["AKHTAR/NAVEED MR", "DM5583021", "1995-10-10", "2033-09-21", "141-2233118845"]],
    segs: [["FZ-332", "T", 1, "MUX", "DXB", "21:10", "23:40"]],
    customerPays: [{ day: -7, amount: 69000, method: "JazzCash" }],
    vendorPays: [{ day: -7, amount: 64000, method: "Bank Transfer", note: "Paid before issue" }],
  },
  {
    day: -6, customer: ["Shahid Mehmood", "0313 5000107"], vendor: "Haris TVL", pnr: "RC2VYD", sale: 88000, cost: 83000,
    pax: [["MEHMOOD/SHAHID MR", "EP6620419", "1988-01-30", "2030-12-17", "157-4858441520"]],
    segs: [["QR-619", "Q", 14, "MUX", "DOH", "13:30", "15:15"], ["QR-1168", "Q", 14, "DOH", "RUH", "19:50", "21:20"]],
    customerPays: [{ day: -6, amount: 40000 }],
    refund: { day: -1, customer: 70000, vendor: 72000, note: "Visa rejected, ticket refunded" },
  },
  {
    day: -5, customer: ["Bilal Ahmed", "0321 5000108"], vendor: "Sky Link Travel", pnr: "GH6TQW", sale: 72000, cost: 68000,
    pax: [["AHMED/BILAL MR", "FK2290387", "1999-06-14", "2034-02-28", "214-5512004470"]],
    segs: [["PK-759", "Y", 5, "LHE", "RUH", "10:25", "13:25"]],
  },
  {
    day: -4, customer: ["Asif Ali", "0346 5000109"], vendor: "Haris TVL", pnr: "MB4XSA", sale: 155000, cost: 146000,
    remarks: "Two brothers, same flight.",
    pax: [["ALI/ASIF MR", "GL8812345", "1990-08-08", "2031-11-11", "157-4858441812"], ["ALI/KASHIF MR", "GL8812346", "1993-02-19", "2031-11-11", "157-4858441813"]],
    segs: [["QR-615", "S", 18, "MUX", "DOH", "08:20", "10:05"], ["QR-1176", "S", 18, "DOH", "JED", "12:30", "14:50"]],
    customerPays: [{ day: -4, amount: 100000 }, { day: -1, amount: 55000, method: "Easypaisa" }],
  },
  {
    day: -3, customer: ["Tariq Mahmood", "0300 5000110"], vendor: "Al-Madina Travels", type: "umrah", pnr: "UMR9P1", sale: 98000, cost: 91000,
    pax: [["MAHMOOD/TARIQ MR", "HN4471028", "1972-03-09", "2029-07-07", "157-4858442033"]],
    segs: [["SV-735", "N", 20, "MUX", "JED", "02:10", "05:20"], ["SV-734", "N", 35, "JED", "MUX", "18:30", "01:15"]],
    customerPays: [{ day: -3, amount: 50000 }],
  },
  {
    day: -2, customer: ["Rizwan Haider", "0331 5000111"], vendor: "Faisal Air Services", pnr: "EK7HJN", sale: 115000, cost: 108000,
    pax: [["HAIDER/RIZWAN MR", "JP3318890", "1987-12-12", "2032-04-04", "176-7711230099"]],
    segs: [["EK-623", "L", 3, "LHE", "DXB", "04:45", "07:10"], ["EK-819", "L", 3, "DXB", "BAH", "09:55", "10:05"]],
    customerPays: [{ day: -2, amount: 60000, method: "Cheque" }],
    vendorPays: [{ day: -2, amount: 108000, method: "Bank Transfer" }],
  },
  {
    day: -1, customer: ["Abdul Rehman", "0301 5000102"], vendor: "Haris TVL", pnr: "ZW3BCE", sale: 76000, cost: 71500,
    remarks: "Return trip for same customer.",
    pax: [["REHMAN/ABDUL MR", "AK4410982", "1979-02-11", "2031-05-30", "065-2210044990"]],
    segs: [["SV-736", "V", 40, "JED", "LHE", "12:20", "19:05"]],
    customerPays: [{ day: -1, amount: 20000 }],
  },
  {
    day: 0, customer: ["Usman Ghani", "0303 5000112"], vendor: "Sky Link Travel", pnr: "NJ2KLM", sale: 93000, cost: 87500,
    pax: [["GHANI/USMAN MR", "KQ9054417", "1997-09-29", "2033-01-15", "214-5512005108"]],
    segs: [["PK-743", "Y", 22, "MUX", "JED", "11:15", "14:20"]],
    customerPays: [{ day: 0, amount: 93000 }],
  },
];

// Older history (last month) so ledgers have depth
for (const [i, b] of [
  { name: "Waqas Javed", phone: "0322 5000113", pnr: "OLD1A2", sale: 81000, cost: 76000, flight: "QR-611" },
  { name: "Farhan Saleem", phone: "0334 5000114", pnr: "OLD3B4", sale: 74000, cost: 70000, flight: "SV-737" },
  { name: "Muhammad Saeed", phone: "0324 5000101", pnr: "OLD5C6", sale: 86000, cost: 80500, flight: "QR-619" },
].entries()) {
  BOOKINGS.push({
    day: -40 + i * 5, customer: [b.name, b.phone], vendor: i === 1 ? "Sky Link Travel" : "Haris TVL", pnr: b.pnr, sale: b.sale, cost: b.cost,
    pax: [[`${b.name.split(" ").at(-1)!.toUpperCase()}/${b.name.split(" ").slice(0, -1).join(" ").toUpperCase()} MR`, `ZZ${1000000 + i}`, "1990-01-01", "2032-01-01", `157-48584${30000 + i}`]],
    segs: [[b.flight, "Q", -30 + i * 5, "MUX", b.flight.startsWith("SV") ? "JED" : "DOH", "13:30", "15:15"]],
    customerPays: [{ day: -40 + i * 5, amount: b.sale }],
  });
}

// Lump-sum vendor payments not tied to one ticket (the "paid for 2 of 5" case)
const VENDOR_ACCOUNT_PAYMENTS: { vendor: string; day: number; amount: number; method: string; note: string }[] = [
  { vendor: "Haris TVL", day: -25, amount: 157000, method: "Bank Transfer", note: "Settlement for October tickets" },
  { vendor: "Haris TVL", day: -5, amount: 150000, method: "Cash", note: "Paid for 2 of 5 tickets" },
  { vendor: "Sky Link Travel", day: -20, amount: 70000, method: "Cash", note: "Old ticket" },
  { vendor: "Sky Link Travel", day: -2, amount: 120000, method: "Bank Transfer", note: "Part payment" },
  { vendor: "Al-Madina Travels", day: -6, amount: 172000, method: "Bank Transfer", note: "Umrah group" },
];

await tx(async () => {
  if (reset) await sql("TRUNCATE loan_entries, loan_people, expenses, payments, adjustments, segments, passengers, bookings, customers, vendors RESTART IDENTITY").run();
  const id = async (text: string, ...p: (string | number | null)[]) => Number((await sql(`${text} RETURNING id`).get(...p))!.id);

  const vendorId = new Map<string, number>();
  for (const [name, phone, notes] of VENDORS) {
    vendorId.set(name, await id("INSERT INTO vendors (name, phone, notes) VALUES (?,?,?)", name, phone, notes));
  }
  const customerId = new Map<string, number>();
  const cust = async (name: string, phone: string) => {
    if (!customerId.has(phone)) customerId.set(phone, await id("INSERT INTO customers (name, phone) VALUES (?,?)", name, phone));
    return customerId.get(phone)!;
  };

  const insB = "INSERT INTO bookings (booking_date, type, customer_id, vendor_id, pnr, sale_price, cost, remarks) VALUES (?,?,?,?,?,?,?,?)";
  const insP = sql("INSERT INTO passengers (booking_id, position, name, passport_no, dob, passport_expiry, ticket_no) VALUES (?,?,?,?,?,?,?)");
  const insS = sql("INSERT INTO segments (booking_id, position, flight_no, class, flight_date, origin, destination, dep_time, arr_time, status) VALUES (?,?,?,?,?,?,?,?,?,'OK')");
  const insPay = sql("INSERT INTO payments (pay_date, party, customer_id, vendor_id, booking_id, direction, amount, method, note) VALUES (?,?,?,?,?,?,?,?,?)");
  const insAdj = sql("INSERT INTO adjustments (booking_id, kind, adj_date, customer_amount, vendor_amount, note) VALUES (?,?,?,?,?,?)");

  // oldest first so ids follow booking dates
  for (const b of [...BOOKINGS].sort((a, z) => a.day - z.day)) {
    const cId = await cust(...b.customer);
    const vId = vendorId.get(b.vendor)!;
    const bId = await id(insB, iso(b.day), b.type ?? "ticket", cId, vId, b.pnr, b.sale, b.cost, b.remarks ?? null);
    for (const [i, p] of b.pax.entries()) await insP.run(bId, i, ...p);
    for (const [i, [f, c, d, o, t, dep, arr]] of b.segs.entries()) await insS.run(bId, i, f, c, iso(d), o, t, dep, arr);
    for (const p of b.customerPays ?? []) await insPay.run(iso(p.day), "customer", cId, null, bId, p.dir ?? "in", p.amount, p.method ?? "Cash", p.note ?? null);
    for (const p of b.vendorPays ?? []) await insPay.run(iso(p.day), "vendor", null, vId, bId, p.dir ?? "out", p.amount, p.method ?? "Cash", p.note ?? null);
    if (b.reissue) await insAdj.run(bId, "reissue", iso(b.reissue.day), b.reissue.customer, b.reissue.vendor, b.reissue.note);
    if (b.refund) {
      await insAdj.run(bId, "refund", iso(b.refund.day), b.refund.customer, b.refund.vendor, b.refund.note);
      // customer already got the refund in cash; vendor hasn't paid back yet
      await insPay.run(iso(b.refund.day), "customer", cId, null, bId, "out", 30000, "Cash", "Refund paid (part)");
    }
  }
  for (const p of VENDOR_ACCOUNT_PAYMENTS) await insPay.run(iso(p.day), "vendor", null, vendorId.get(p.vendor)!, null, "out", p.amount, p.method, p.note);
});

const n = async (table: string) => ((await sql(`SELECT COUNT(*) AS n FROM ${table}`).get()) as { n: number }).n;
console.log(`Loaded ${await n("bookings")} bookings, ${await n("customers")} customers, ${await n("vendors")} vendors, ${await n("payments")} payments.`);
await closeDb();
