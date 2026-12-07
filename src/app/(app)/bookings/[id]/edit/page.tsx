import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/bits";
import { BookingForm } from "@/components/booking-form";
import { getBooking, listCustomers, listVendors } from "@/lib/queries";
import { bookingRef } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Edit booking" };

export default async function EditBookingPage({ params }: PageProps<"/bookings/[id]/edit">) {
  const { id } = await params;
  const data = await getBooking(Number(id));
  if (!data) notFound();
  const { booking: b, passengers, segments } = data;
  const [vendors, customers] = await Promise.all([listVendors(), listCustomers()]);
  return (
    <>
      <PageHeader
        title={`Edit ${bookingRef(b.id)}`}
        back={<Link href={`/bookings/${b.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Back to booking</Link>}
      />
      <BookingForm
        vendors={vendors.map((v) => v.name)}
        customers={customers.map((c) => ({ name: c.name, phone: c.phone }))}
        initial={{
          id: b.id,
          booking_date: b.booking_date,
          type: b.type,
          customer_name: b.customer_name,
          customer_phone: b.customer_phone ?? "",
          pnr: b.pnr ?? "",
          option_date: b.option_date ?? "",
          sale_price: String(b.sale_price),
          cost: String(b.cost),
          vendor_name: b.vendor_name,
          remarks: b.remarks ?? "",
          passengers: passengers.map((p) => ({ name: p.name, passport_no: p.passport_no ?? "", dob: p.dob ?? "", passport_expiry: p.passport_expiry ?? "", ticket_no: p.ticket_no ?? "" })),
          segments: segments.map((s) => ({
            flight_no: s.flight_no ?? "", class: s.class ?? "", flight_date: s.flight_date ?? "", origin: s.origin ?? "",
            destination: s.destination ?? "", dep_time: s.dep_time ?? "", arr_time: s.arr_time ?? "", status: s.status ?? "OK",
          })),
        }}
      />
    </>
  );
}
