import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/bits";
import { BookingForm } from "@/components/booking-form";
import { listCustomers, listVendors } from "@/lib/queries";
import { today } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "New booking" };

export default async function NewBookingPage() {
  const [vendors, customers] = await Promise.all([listVendors(), listCustomers()]);
  return (
    <>
      <PageHeader
        title="New booking"
        back={<Link href="/bookings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Bookings</Link>}
      />
      <BookingForm
        vendors={vendors.map((v) => v.name)}
        customers={customers.map((c) => ({ name: c.name, phone: c.phone }))}
        initial={{
          booking_date: today(), type: "ticket", customer_name: "", customer_phone: "", pnr: "", option_date: "",
          sale_price: "", cost: "", vendor_name: "", remarks: "", passengers: [], segments: [],
        }}
      />
    </>
  );
}
