import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PrintButton } from "@/components/print-button";
import { saveSlipAmount } from "@/app/actions";
import { getBooking } from "@/lib/queries";
import { AGENCY } from "@/lib/agency";
import { Logo } from "@/components/logo";
import { bookingRef, fdate, fshort, num, rs } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Slip" };

export default async function SlipPage({ params }: PageProps<"/slip/[id]">) {
  const { id } = await params;
  const data = await getBooking(Number(id));
  if (!data) notFound();
  const { booking: b, passengers, segments } = data;
  const amount = b.slip_amount ?? b.charge;

  return (
    <div className="min-h-dvh bg-muted/50 py-6 print:bg-white print:py-0">
      {/* Controls (not printed) */}
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap items-end justify-between gap-3 px-4">
        <Link href={`/bookings/${b.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to booking
        </Link>
        <div className="flex flex-wrap items-end gap-2">
          <form action={saveSlipAmount} className="flex items-end gap-2">
            <input type="hidden" name="id" value={b.id} />
            <label className="grid gap-1 text-xs text-muted-foreground">
              Amount on slip (Rs)
              <Input name="slip_amount" defaultValue={num(amount)} inputMode="numeric" className="num h-9 w-36 bg-card" />
            </label>
            <Button type="submit" variant="outline" className="h-9">Update</Button>
          </form>
          <PrintButton />
        </div>
        <p className="w-full text-xs text-muted-foreground">
          Only the amount above is printed. Cost, vendor and profit never appear on the slip.
          {b.slip_amount != null && b.slip_amount !== b.charge && <> Actual price is {rs(b.charge)}.</>}
        </p>
      </div>

      {/* The slip */}
      <article className="mx-auto max-w-[210mm] bg-white p-4 text-[13px] sm:p-8 text-neutral-900 shadow-sm ring-1 ring-black/5 print:max-w-none print:p-0 print:shadow-none print:ring-0">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-neutral-900 pb-4">
          <div className="flex items-start gap-3">
            <Logo className="size-11 rounded-xl print:[print-color-adjust:exact]" />
            <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{AGENCY.name}</h1>
            <p className="text-neutral-500">{AGENCY.tagline}</p>
            <p className="text-neutral-500">{AGENCY.address}</p>
            <p className="text-neutral-500">
              WhatsApp {AGENCY.whatsapp} · {AGENCY.mobile} · Office {AGENCY.phone}
            </p>
            <p className="text-neutral-500">{AGENCY.email} · Lic.# {AGENCY.license}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs tracking-wide text-neutral-500 uppercase">Booking</div>
            <div className="font-semibold">{bookingRef(b.id)}</div>
            <div className="mt-1 text-xs tracking-wide text-neutral-500 uppercase">Date</div>
            <div className="font-semibold">{fdate(b.booking_date)}</div>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-4 border-b py-4 sm:grid-cols-3">
          <div>
            <div className="text-xs tracking-wide text-neutral-500 uppercase">Contact</div>
            <div className="font-medium">{b.customer_phone || "—"}</div>
          </div>
          <div>
            <div className="text-xs tracking-wide text-neutral-500 uppercase">PNR</div>
            <div className="font-mono text-base font-semibold">{b.pnr || "—"}</div>
          </div>
          <div>
            <div className="text-xs tracking-wide text-neutral-500 uppercase">Type</div>
            <div className="font-medium">{b.type === "umrah" ? "Umrah" : "Air Ticket"}</div>
          </div>
        </section>

        <h2 className="mt-5 mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">Flights</h2>
        <div className="-mx-1 overflow-x-auto px-1 print:overflow-visible"><table className="w-full min-w-[520px] border-collapse print:min-w-0">
          <thead>
            <tr className="border-y bg-neutral-50 text-left text-[11px] tracking-wide text-neutral-500 uppercase">
              <th className="px-2 py-1.5">Flight</th><th className="px-2 py-1.5">CL</th><th className="px-2 py-1.5">Date</th>
              <th className="px-2 py-1.5">From</th><th className="px-2 py-1.5">To</th><th className="px-2 py-1.5">Dep</th>
              <th className="px-2 py-1.5">Arr</th><th className="px-2 py-1.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {segments.map((s) => (
              <tr key={s.id} className="border-b">
                <td className="px-2 py-2 font-semibold">{s.flight_no}</td><td className="px-2 py-2">{s.class}</td>
                <td className="px-2 py-2">{fshort(s.flight_date)}</td><td className="px-2 py-2">{s.origin}</td>
                <td className="px-2 py-2">{s.destination}</td><td className="px-2 py-2">{s.dep_time}</td>
                <td className="px-2 py-2">{s.arr_time}</td><td className="px-2 py-2">{s.status}</td>
              </tr>
            ))}
          </tbody>
        </table></div>

        <h2 className="mt-5 mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">Passengers</h2>
        <div className="-mx-1 overflow-x-auto px-1 print:overflow-visible"><table className="w-full min-w-[520px] border-collapse print:min-w-0">
          <thead>
            <tr className="border-y bg-neutral-50 text-left text-[11px] tracking-wide text-neutral-500 uppercase">
              <th className="px-2 py-1.5">Name</th><th className="px-2 py-1.5">Passport</th><th className="px-2 py-1.5">Date of birth</th>
              <th className="px-2 py-1.5">Expiry</th><th className="px-2 py-1.5">Ticket no.</th>
            </tr>
          </thead>
          <tbody>
            {passengers.map((p) => (
              <tr key={p.id} className="border-b">
                <td className="px-2 py-2 font-semibold">{p.name}</td><td className="px-2 py-2 font-mono">{p.passport_no}</td>
                <td className="px-2 py-2">{fdate(p.dob)}</td><td className="px-2 py-2">{fdate(p.passport_expiry)}</td>
                <td className="px-2 py-2 font-mono">{p.ticket_no}</td>
              </tr>
            ))}
          </tbody>
        </table></div>

        <section className="mt-6 flex flex-wrap-reverse items-end justify-between gap-6">
          <div className="pt-10">
            <div className="w-48 border-t border-neutral-400 pt-1 text-xs text-neutral-500">Authorised signature<div className="font-medium text-neutral-700">{AGENCY.director}, Director</div></div>
          </div>
          <div className="rounded-lg border-2 border-neutral-900 px-5 py-3 text-right">
            <div className="text-xs tracking-wide text-neutral-500 uppercase">Total amount</div>
            <div className="text-2xl font-bold tabular-nums">{rs(amount)}</div>
          </div>
        </section>

        <footer className="mt-8 border-t pt-3 text-center text-[11px] text-neutral-500">
          Please check names and travel dates. Fares, reissue and refund are subject to airline rules.
        </footer>
      </article>
    </div>
  );
}
