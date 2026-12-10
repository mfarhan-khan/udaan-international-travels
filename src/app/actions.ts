"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { sql, tx } from "@/lib/db";
import { today } from "@/lib/format";
import { requireOwner } from "@/lib/auth";

export type ActionState = { error?: string; ok?: boolean } | undefined;

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const opt = (f: FormData, k: string) => str(f, k) || null;
const money = (f: FormData, k: string) => {
  const v = str(f, k).replace(/[,\s]/g, "");
  if (!v) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
const idOf = (f: FormData, k: string) => {
  const n = Number(str(f, k));
  return Number.isInteger(n) && n > 0 ? n : null;
};

type PassengerIn = { name: string; passport_no?: string; dob?: string; passport_expiry?: string; ticket_no?: string };
type SegmentIn = { flight_no?: string; class?: string; flight_date?: string; origin?: string; destination?: string; dep_time?: string; arr_time?: string; status?: string };

/** Insert a row and return its new id. */
async function insertId(text: string, ...params: (string | number | null)[]) {
  const row = await sql(`${text} RETURNING id`).get(...params);
  return Number(row!.id);
}

/** Insert many rows in one statement. */
async function insertRows(table: string, cols: string[], rows: (string | number | null)[][]) {
  if (!rows.length) return;
  const one = `(${cols.map(() => "?").join(",")})`;
  await sql(`INSERT INTO ${table} (${cols.join(", ")}) VALUES ${rows.map(() => one).join(", ")}`).run(...rows.flat());
}

async function findOrCreateCustomer(name: string, phone: string | null) {
  if (phone) {
    const row = (await sql("SELECT id FROM customers WHERE phone = ? ORDER BY id LIMIT 1").get(phone)) as { id: number } | undefined;
    if (row) {
      await sql("UPDATE customers SET name = ? WHERE id = ?").run(name, row.id);
      return row.id;
    }
  }
  return insertId("INSERT INTO customers (name, phone) VALUES (?, ?)", name, phone);
}

async function findOrCreateVendor(name: string) {
  const row = (await sql("SELECT id FROM vendors WHERE lower(name) = lower(?)").get(name)) as { id: number } | undefined;
  if (row) return row.id;
  return insertId("INSERT INTO vendors (name) VALUES (?)", name);
}

const up = (s?: string) => (s ?? "").trim().toUpperCase() || null;
const clean = (s?: string) => (s ?? "").trim() || null;

export async function saveBooking(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const id = idOf(f, "id");
  const customerName = str(f, "customer_name");
  const customerPhone = opt(f, "customer_phone");
  const vendorName = str(f, "vendor_name");
  const sale = money(f, "sale_price");
  const cost = money(f, "cost");
  const advance = money(f, "advance");
  const vendorPaid = money(f, "vendor_paid");
  const type = str(f, "type") === "umrah" ? "umrah" : "ticket";
  const bookingDate = str(f, "booking_date") || today();

  let passengers: PassengerIn[] = [];
  let segments: SegmentIn[] = [];
  try {
    passengers = (JSON.parse(str(f, "passengers") || "[]") as PassengerIn[]).filter((p) => p.name?.trim());
    segments = (JSON.parse(str(f, "segments") || "[]") as SegmentIn[]).filter((s) => s.flight_no?.trim() || s.origin?.trim() || s.destination?.trim());
  } catch {
    return { error: "Could not read passengers or flights. Please try again." };
  }

  if (!customerName) return { error: "Enter the customer's name." };
  if (!vendorName) return { error: "Enter the issuing party (vendor)." };
  if (Number.isNaN(sale) || Number.isNaN(cost) || Number.isNaN(advance) || Number.isNaN(vendorPaid)) return { error: "Amounts must be numbers." };
  if (sale <= 0) return { error: "Enter the selling price." };
  if (cost < 0 || advance < 0 || vendorPaid < 0) return { error: "Amounts can't be negative." };
  if (passengers.length === 0) passengers = [{ name: customerName.toUpperCase() }];

  let bookingId = id;
  try {
    await tx(async () => {
      const customerId = await findOrCreateCustomer(customerName, customerPhone);
      const vendorId = await findOrCreateVendor(vendorName);
      const fields = [bookingDate, type, customerId, vendorId, up(str(f, "pnr")), opt(f, "option_date"), sale, cost, opt(f, "remarks")];
      if (bookingId) {
        await sql(`UPDATE bookings SET booking_date=?, type=?, customer_id=?, vendor_id=?, pnr=?, option_date=?, sale_price=?, cost=?, remarks=? WHERE id=?`).run(...fields, bookingId);
        // keep linked payments pointing at the right parties
        await sql("UPDATE payments SET customer_id=? WHERE booking_id=? AND party='customer'").run(customerId, bookingId);
        await sql("UPDATE payments SET vendor_id=? WHERE booking_id=? AND party='vendor'").run(vendorId, bookingId);
        await sql("DELETE FROM passengers WHERE booking_id=?").run(bookingId);
        await sql("DELETE FROM segments WHERE booking_id=?").run(bookingId);
      } else {
        bookingId = await insertId(`INSERT INTO bookings (booking_date, type, customer_id, vendor_id, pnr, option_date, sale_price, cost, remarks) VALUES (?,?,?,?,?,?,?,?,?)`, ...fields);
        if (advance > 0) {
          await sql(`INSERT INTO payments (pay_date, party, customer_id, booking_id, direction, amount, method, note) VALUES (?, 'customer', ?, ?, 'in', ?, ?, 'Advance')`)
            .run(bookingDate, customerId, bookingId, advance, str(f, "advance_method") || "Cash");
        }
        if (vendorPaid > 0) {
          await sql(`INSERT INTO payments (pay_date, party, vendor_id, booking_id, direction, amount, method, note) VALUES (?, 'vendor', ?, ?, 'out', ?, ?, 'Paid at booking')`)
            .run(bookingDate, vendorId, bookingId, vendorPaid, str(f, "vendor_paid_method") || "Cash");
        }
      }
      await insertRows("passengers", ["booking_id", "position", "name", "passport_no", "dob", "passport_expiry", "ticket_no"],
        passengers.map((p, i) => [bookingId, i, p.name.trim().toUpperCase(), up(p.passport_no), clean(p.dob), clean(p.passport_expiry), clean(p.ticket_no)]));
      await insertRows("segments", ["booking_id", "position", "flight_no", "class", "flight_date", "origin", "destination", "dep_time", "arr_time", "status"],
        segments.map((s, i) => [bookingId, i, up(s.flight_no), up(s.class), clean(s.flight_date), up(s.origin), up(s.destination), clean(s.dep_time), clean(s.arr_time), up(s.status) ?? "OK"]));
    });
  } catch (e) {
    console.error(e);
    return { error: "Could not save the booking." };
  }
  redirect(`/bookings/${bookingId}`);
}

export async function deleteBooking(f: FormData) {
  await requireOwner();
  const id = idOf(f, "id");
  if (!id) return;
  // its payments go with it; passengers, flights, reissues and refunds are removed by the database
  await tx(async () => {
    await sql("DELETE FROM payments WHERE booking_id = ?").run(id);
    await sql("DELETE FROM bookings WHERE id = ?").run(id);
  });
  // from a list: stay on the same page
  if (str(f, "stay")) {
    refresh();
    return;
  }
  redirect("/bookings");
}

/** Record money in or out, for a customer or a vendor. With an id, edits amount, date, method and note. */
export async function addPayment(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const editId = idOf(f, "id");
  if (editId) {
    const amt = money(f, "amount");
    if (!amt || Number.isNaN(amt) || amt <= 0) return { error: "Enter an amount." };
    await sql("UPDATE payments SET amount=?, pay_date=?, method=?, note=? WHERE id=?")
      .run(amt, str(f, "pay_date") || today(), str(f, "method") || "Cash", opt(f, "note"), editId);
    refresh();
    return { ok: true };
  }
  const party = str(f, "party") === "vendor" ? "vendor" : "customer";
  const direction = str(f, "direction") === "out" ? "out" : "in";
  const amount = money(f, "amount");
  const bookingId = idOf(f, "booking_id");
  let customerId = idOf(f, "customer_id");
  let vendorId = idOf(f, "vendor_id");
  if (!amount || Number.isNaN(amount) || amount <= 0) return { error: "Enter an amount." };

  if (bookingId) {
    const b = (await sql("SELECT customer_id, vendor_id FROM bookings WHERE id = ?").get(bookingId)) as { customer_id: number; vendor_id: number } | undefined;
    if (!b) return { error: "Booking not found." };
    if (party === "customer") customerId = b.customer_id;
    else vendorId = b.vendor_id;
  }
  if (party === "customer" && !customerId) return { error: "Choose a customer." };
  if (party === "vendor" && !vendorId) return { error: "Choose a vendor." };

  await sql(`INSERT INTO payments (pay_date, party, customer_id, vendor_id, booking_id, direction, amount, method, note) VALUES (?,?,?,?,?,?,?,?,?)`).run(
    str(f, "pay_date") || today(), party, party === "customer" ? customerId : null, party === "vendor" ? vendorId : null,
    bookingId, direction, amount, str(f, "method") || "Cash", opt(f, "note"),
  );
  refresh();
  return { ok: true };
}

export async function deletePayment(f: FormData) {
  await requireOwner();
  const id = idOf(f, "id");
  if (id) await sql("DELETE FROM payments WHERE id = ?").run(id);
  refresh();
}

/** Reissue (extra charge + extra cost) or refund (credit to customer + credit from vendor). */
export async function addAdjustment(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const bookingId = idOf(f, "booking_id");
  const kind = str(f, "kind") === "refund" ? "refund" : "reissue";
  const customerAmount = money(f, "customer_amount");
  const vendorAmount = money(f, "vendor_amount");
  if (!bookingId) return { error: "Booking missing." };
  if (Number.isNaN(customerAmount) || Number.isNaN(vendorAmount) || customerAmount < 0 || vendorAmount < 0) return { error: "Amounts must be positive numbers." };
  if (!customerAmount && !vendorAmount) return { error: "Enter at least one amount." };
  const editId = idOf(f, "id");
  if (editId) {
    await sql("UPDATE adjustments SET adj_date=?, customer_amount=?, vendor_amount=?, note=? WHERE id=?")
      .run(str(f, "adj_date") || today(), customerAmount, vendorAmount, opt(f, "note"), editId);
    refresh();
    return { ok: true };
  }
  await sql(`INSERT INTO adjustments (booking_id, kind, adj_date, customer_amount, vendor_amount, note) VALUES (?,?,?,?,?,?)`)
    .run(bookingId, kind, str(f, "adj_date") || today(), customerAmount, vendorAmount, opt(f, "note"));
  refresh();
  return { ok: true };
}

export async function deleteAdjustment(f: FormData) {
  await requireOwner();
  const id = idOf(f, "id");
  if (id) await sql("DELETE FROM adjustments WHERE id = ?").run(id);
  refresh();
}

export async function saveVendor(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const id = idOf(f, "id");
  const name = str(f, "name");
  if (!name) return { error: "Enter the vendor name." };
  try {
    if (id) await sql("UPDATE vendors SET name=?, phone=?, notes=? WHERE id=?").run(name, opt(f, "phone"), opt(f, "notes"), id);
    else await sql("INSERT INTO vendors (name, phone, notes) VALUES (?,?,?)").run(name, opt(f, "phone"), opt(f, "notes"));
  } catch {
    return { error: "A vendor with this name already exists." };
  }
  refresh();
  return { ok: true };
}

export async function saveCustomer(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const id = idOf(f, "id");
  const name = str(f, "name");
  if (!id || !name) return { error: "Enter the customer's name." };
  await sql("UPDATE customers SET name=?, phone=?, notes=? WHERE id=?").run(name, opt(f, "phone"), opt(f, "notes"), id);
  refresh();
  return { ok: true };
}

/** Deletes a customer only if no booking or payment uses them, so no account history is lost. */
export async function deleteCustomer(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const id = idOf(f, "id");
  if (!id) return { error: "Customer not found." };
  const used = (await sql(`SELECT
      (SELECT COUNT(*) FROM bookings WHERE customer_id = ?) AS tickets,
      (SELECT COUNT(*) FROM payments WHERE customer_id = ?) AS payments`).get(id, id)) as { tickets: number; payments: number };
  if (used.tickets > 0 || used.payments > 0) {
    const what = [used.tickets && `${used.tickets} booking${used.tickets === 1 ? "" : "s"}`, used.payments && `${used.payments} payment${used.payments === 1 ? "" : "s"}`].filter(Boolean).join(" and ");
    return { error: `Can't delete: this customer has ${what}. Delete those first.` };
  }
  await sql("DELETE FROM customers WHERE id = ?").run(id);
  refresh();
  return { ok: true };
}

export async function saveSlipAmount(f: FormData) {
  await requireOwner();
  const id = idOf(f, "id");
  const amount = money(f, "slip_amount");
  if (!id || Number.isNaN(amount)) return;
  await sql("UPDATE bookings SET slip_amount = ? WHERE id = ?").run(amount > 0 ? amount : null, id);
  refresh();
}

/** Office expense (money out) or other money in. */
export async function addExpense(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const direction = str(f, "direction") === "in" ? "in" : "out";
  const amount = money(f, "amount");
  const category = str(f, "category");
  if (!amount || Number.isNaN(amount) || amount <= 0) return { error: "Enter an amount." };
  if (!category) return { error: direction === "out" ? "Choose what the money was spent on." : "Choose where the money came from." };
  const fields = [str(f, "entry_date") || today(), direction, category, amount, str(f, "method") || "Cash", opt(f, "note")];
  const editId = idOf(f, "id");
  if (editId) await sql("UPDATE expenses SET entry_date=?, direction=?, category=?, amount=?, method=?, note=? WHERE id=?").run(...fields, editId);
  else await sql("INSERT INTO expenses (entry_date, direction, category, amount, method, note) VALUES (?,?,?,?,?,?)").run(...fields);
  refresh();
  return { ok: true };
}

export async function deleteExpense(f: FormData) {
  await requireOwner();
  const id = idOf(f, "id");
  if (id) await sql("DELETE FROM expenses WHERE id = ?").run(id);
  refresh();
}

/** Deletes a vendor only if no ticket or payment uses it, so no account history is lost. */
export async function deleteVendor(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const id = idOf(f, "id");
  if (!id) return { error: "Vendor not found." };
  const used = (await sql(`SELECT
      (SELECT COUNT(*) FROM bookings WHERE vendor_id = ?) AS tickets,
      (SELECT COUNT(*) FROM payments WHERE vendor_id = ?) AS payments`).get(id, id)) as { tickets: number; payments: number };
  if (used.tickets > 0 || used.payments > 0) {
    const what = [used.tickets && `${used.tickets} ticket${used.tickets === 1 ? "" : "s"}`, used.payments && `${used.payments} payment${used.payments === 1 ? "" : "s"}`].filter(Boolean).join(" and ");
    return { error: `Can't delete: this vendor has ${what}. Delete or move those first.` };
  }
  await sql("DELETE FROM vendors WHERE id = ?").run(id);
  refresh();
  return { ok: true };
}

export async function saveLoanPerson(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const id = idOf(f, "id");
  const name = str(f, "name");
  if (!name) return { error: "Enter the person's name." };
  if (id) {
    await sql("UPDATE loan_people SET name=?, phone=?, notes=? WHERE id=?").run(name, opt(f, "phone"), opt(f, "notes"), id);
    refresh();
    return { ok: true };
  }
  const newId = await insertId("INSERT INTO loan_people (name, phone, notes) VALUES (?,?,?)", name, opt(f, "phone"), opt(f, "notes"));
  redirect(`/loans/${newId}`);
}

/** Deletes a person only if they have no entries, so no history is lost. */
export async function deleteLoanPerson(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const id = idOf(f, "id");
  if (!id) return { error: "Person not found." };
  const used = (await sql("SELECT COUNT(*) AS n FROM loan_entries WHERE person_id = ?").get(id)) as { n: number };
  if (used.n > 0) return { error: `Can't delete: this person has ${used.n} ${used.n === 1 ? "entry" : "entries"}. Delete those first.` };
  await sql("DELETE FROM loan_people WHERE id = ?").run(id);
  refresh();
  return { ok: true };
}

/** out = you gave money; in = you received money. */
export async function addLoanEntry(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const personId = idOf(f, "person_id");
  const direction = str(f, "direction") === "in" ? "in" : "out";
  const amount = money(f, "amount");
  if (!personId) return { error: "Person missing." };
  if (!amount || Number.isNaN(amount) || amount <= 0) return { error: "Enter an amount." };
  const fields = [str(f, "entry_date") || today(), direction, amount, str(f, "method") || "Cash", opt(f, "note")];
  const editId = idOf(f, "id");
  if (editId) await sql("UPDATE loan_entries SET entry_date=?, direction=?, amount=?, method=?, note=? WHERE id=? AND person_id=?").run(...fields, editId, personId);
  else await sql("INSERT INTO loan_entries (entry_date, direction, amount, method, note, person_id) VALUES (?,?,?,?,?,?)").run(...fields, personId);
  refresh();
  return { ok: true };
}

export async function deleteLoanEntry(f: FormData) {
  await requireOwner();
  const id = idOf(f, "id");
  if (id) await sql("DELETE FROM loan_entries WHERE id = ?").run(id);
  refresh();
}

/** The date total profit is counted from. */
export async function setProfitStart(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireOwner();
  const date = str(f, "profit_start");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose a date." };
  await sql("INSERT INTO settings (key, value) VALUES ('profit_start', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(date);
  refresh();
  return { ok: true };
}
