"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db, tx } from "@/lib/db";
import { today } from "@/lib/format";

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

function findOrCreateCustomer(name: string, phone: string | null) {
  if (phone) {
    const row = db.prepare("SELECT id FROM customers WHERE phone = ? ORDER BY id LIMIT 1").get(phone) as { id: number } | undefined;
    if (row) {
      db.prepare("UPDATE customers SET name = ? WHERE id = ?").run(name, row.id);
      return row.id;
    }
  }
  return Number(db.prepare("INSERT INTO customers (name, phone) VALUES (?, ?)").run(name, phone).lastInsertRowid);
}

function findOrCreateVendor(name: string) {
  const row = db.prepare("SELECT id FROM vendors WHERE name = ? COLLATE NOCASE").get(name) as { id: number } | undefined;
  if (row) return row.id;
  return Number(db.prepare("INSERT INTO vendors (name) VALUES (?)").run(name).lastInsertRowid);
}

const up = (s?: string) => (s ?? "").trim().toUpperCase() || null;
const clean = (s?: string) => (s ?? "").trim() || null;

export async function saveBooking(_prev: ActionState, f: FormData): Promise<ActionState> {
  const id = idOf(f, "id");
  const customerName = str(f, "customer_name");
  const customerPhone = opt(f, "customer_phone");
  const vendorName = str(f, "vendor_name");
  const sale = money(f, "sale_price");
  const cost = money(f, "cost");
  const advance = money(f, "advance");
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
  if (Number.isNaN(sale) || Number.isNaN(cost) || Number.isNaN(advance)) return { error: "Amounts must be numbers." };
  if (sale <= 0) return { error: "Enter the selling price." };
  if (cost < 0 || advance < 0) return { error: "Amounts can't be negative." };
  if (passengers.length === 0) passengers = [{ name: customerName.toUpperCase() }];

  let bookingId = id;
  try {
    tx(() => {
      const customerId = findOrCreateCustomer(customerName, customerPhone);
      const vendorId = findOrCreateVendor(vendorName);
      const fields = [bookingDate, type, customerId, vendorId, up(str(f, "pnr")), opt(f, "option_date"), sale, cost, opt(f, "remarks")];
      if (bookingId) {
        db.prepare(`UPDATE bookings SET booking_date=?, type=?, customer_id=?, vendor_id=?, pnr=?, option_date=?, sale_price=?, cost=?, remarks=? WHERE id=?`).run(...fields, bookingId);
        // keep linked payments pointing at the right parties
        db.prepare("UPDATE payments SET customer_id=? WHERE booking_id=? AND party='customer'").run(customerId, bookingId);
        db.prepare("UPDATE payments SET vendor_id=? WHERE booking_id=? AND party='vendor'").run(vendorId, bookingId);
        db.prepare("DELETE FROM passengers WHERE booking_id=?").run(bookingId);
        db.prepare("DELETE FROM segments WHERE booking_id=?").run(bookingId);
      } else {
        bookingId = Number(db.prepare(`INSERT INTO bookings (booking_date, type, customer_id, vendor_id, pnr, option_date, sale_price, cost, remarks) VALUES (?,?,?,?,?,?,?,?,?)`).run(...fields).lastInsertRowid);
        if (advance > 0) {
          db.prepare(`INSERT INTO payments (pay_date, party, customer_id, booking_id, direction, amount, method, note) VALUES (?, 'customer', ?, ?, 'in', ?, ?, 'Advance')`)
            .run(bookingDate, customerId, bookingId, advance, str(f, "advance_method") || "Cash");
        }
      }
      const insP = db.prepare(`INSERT INTO passengers (booking_id, position, name, passport_no, dob, passport_expiry, ticket_no) VALUES (?,?,?,?,?,?,?)`);
      passengers.forEach((p, i) => insP.run(bookingId, i, p.name.trim().toUpperCase(), up(p.passport_no), clean(p.dob), clean(p.passport_expiry), clean(p.ticket_no)));
      const insS = db.prepare(`INSERT INTO segments (booking_id, position, flight_no, class, flight_date, origin, destination, dep_time, arr_time, status) VALUES (?,?,?,?,?,?,?,?,?,?)`);
      segments.forEach((s, i) => insS.run(bookingId, i, up(s.flight_no), up(s.class), clean(s.flight_date), up(s.origin), up(s.destination), clean(s.dep_time), clean(s.arr_time), up(s.status) ?? "OK"));
    });
  } catch (e) {
    console.error(e);
    return { error: "Could not save the booking." };
  }
  redirect(`/bookings/${bookingId}`);
}

export async function deleteBooking(f: FormData) {
  const id = idOf(f, "id");
  if (!id) return;
  const n = db.prepare("SELECT COUNT(*) AS n FROM payments WHERE booking_id = ?").get(id) as { n: number };
  if (n.n > 0) {
    redirect(`/bookings/${id}?error=has-payments`);
  }
  db.prepare("DELETE FROM bookings WHERE id = ?").run(id);
  redirect("/bookings");
}

/** Record money in or out, for a customer or a vendor. */
export async function addPayment(_prev: ActionState, f: FormData): Promise<ActionState> {
  const party = str(f, "party") === "vendor" ? "vendor" : "customer";
  const direction = str(f, "direction") === "out" ? "out" : "in";
  const amount = money(f, "amount");
  const bookingId = idOf(f, "booking_id");
  let customerId = idOf(f, "customer_id");
  let vendorId = idOf(f, "vendor_id");
  if (!amount || Number.isNaN(amount) || amount <= 0) return { error: "Enter an amount." };

  if (bookingId) {
    const b = db.prepare("SELECT customer_id, vendor_id FROM bookings WHERE id = ?").get(bookingId) as { customer_id: number; vendor_id: number } | undefined;
    if (!b) return { error: "Booking not found." };
    if (party === "customer") customerId = b.customer_id;
    else vendorId = b.vendor_id;
  }
  if (party === "customer" && !customerId) return { error: "Choose a customer." };
  if (party === "vendor" && !vendorId) return { error: "Choose a vendor." };

  db.prepare(`INSERT INTO payments (pay_date, party, customer_id, vendor_id, booking_id, direction, amount, method, note) VALUES (?,?,?,?,?,?,?,?,?)`).run(
    str(f, "pay_date") || today(), party, party === "customer" ? customerId : null, party === "vendor" ? vendorId : null,
    bookingId, direction, amount, str(f, "method") || "Cash", opt(f, "note"),
  );
  refresh();
  return { ok: true };
}

export async function deletePayment(f: FormData) {
  const id = idOf(f, "id");
  if (id) db.prepare("DELETE FROM payments WHERE id = ?").run(id);
  refresh();
}

/** Reissue (extra charge + extra cost) or refund (credit to customer + credit from vendor). */
export async function addAdjustment(_prev: ActionState, f: FormData): Promise<ActionState> {
  const bookingId = idOf(f, "booking_id");
  const kind = str(f, "kind") === "refund" ? "refund" : "reissue";
  const customerAmount = money(f, "customer_amount");
  const vendorAmount = money(f, "vendor_amount");
  if (!bookingId) return { error: "Booking missing." };
  if (Number.isNaN(customerAmount) || Number.isNaN(vendorAmount) || customerAmount < 0 || vendorAmount < 0) return { error: "Amounts must be positive numbers." };
  if (!customerAmount && !vendorAmount) return { error: "Enter at least one amount." };
  db.prepare(`INSERT INTO adjustments (booking_id, kind, adj_date, customer_amount, vendor_amount, note) VALUES (?,?,?,?,?,?)`)
    .run(bookingId, kind, str(f, "adj_date") || today(), customerAmount, vendorAmount, opt(f, "note"));
  refresh();
  return { ok: true };
}

export async function deleteAdjustment(f: FormData) {
  const id = idOf(f, "id");
  if (id) db.prepare("DELETE FROM adjustments WHERE id = ?").run(id);
  refresh();
}

export async function saveVendor(_prev: ActionState, f: FormData): Promise<ActionState> {
  const id = idOf(f, "id");
  const name = str(f, "name");
  if (!name) return { error: "Enter the vendor name." };
  try {
    if (id) db.prepare("UPDATE vendors SET name=?, phone=?, notes=? WHERE id=?").run(name, opt(f, "phone"), opt(f, "notes"), id);
    else db.prepare("INSERT INTO vendors (name, phone, notes) VALUES (?,?,?)").run(name, opt(f, "phone"), opt(f, "notes"));
  } catch {
    return { error: "A vendor with this name already exists." };
  }
  refresh();
  return { ok: true };
}

export async function saveCustomer(_prev: ActionState, f: FormData): Promise<ActionState> {
  const id = idOf(f, "id");
  const name = str(f, "name");
  if (!id || !name) return { error: "Enter the customer's name." };
  db.prepare("UPDATE customers SET name=?, phone=?, notes=? WHERE id=?").run(name, opt(f, "phone"), opt(f, "notes"), id);
  refresh();
  return { ok: true };
}

export async function saveSlipAmount(f: FormData) {
  const id = idOf(f, "id");
  const amount = money(f, "slip_amount");
  if (!id || Number.isNaN(amount)) return;
  db.prepare("UPDATE bookings SET slip_amount = ? WHERE id = ?").run(amount > 0 ? amount : null, id);
  refresh();
}
