import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowDownLeft, Pencil, Phone, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Empty, PageHeader, Stat } from "@/components/bits";
import { BookingTable } from "@/components/booking-table";
import { CustomerDialog, PaymentDialog } from "@/components/dialogs";
import { LedgerTable } from "@/components/ledger-table";
import { customerLedger } from "@/lib/queries";
import { bookingRef, rs } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  const { id } = await params;
  const data = await customerLedger(Number(id));
  if (!data) notFound();
  const { customer: c, bookings, entries, balance } = data;
  const totalCharged = bookings.reduce((s, b) => s + b.charge, 0);
  const totalReceived = entries.reduce((s, e) => s + (e.kind === "payment" ? e.minus - e.plus : 0), 0);

  return (
    <>
      <PageHeader
        back={<Link href="/customers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Customers</Link>}
        title={c.name}
        description={c.phone ? <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-foreground"><Phone className="size-3.5" /> {c.phone}</a> : "No phone"}
        actions={
          <>
            <CustomerDialog customer={c} trigger={<Button variant="outline"><Pencil /> Edit</Button>} />
            <PaymentDialog
              party="customer" direction="in" customerId={c.id} suggested={balance}
              title="Receive payment" description={`From ${c.name}`}
              bookings={bookings.map((b) => ({ id: b.id, label: `${bookingRef(b.id)} · ${b.pnr ?? "no PNR"} · ${b.route ?? ""}` }))}
              trigger={<Button><ArrowDownLeft /> Receive payment</Button>}
            />
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label={balance < 0 ? "You owe them (refund)" : "Balance due"} value={rs(Math.abs(balance))} tone={balance > 0 ? "warn" : balance < 0 ? "bad" : "good"} />
        <Stat label="Total billed" value={rs(totalCharged)} hint={`${bookings.length} ${bookings.length === 1 ? "booking" : "bookings"}`} />
        <Stat label="Total received" value={rs(totalReceived)} />
      </div>
      {c.notes && <p className="mb-4 rounded-lg border bg-card p-3 text-sm">{c.notes}</p>}

      <Tabs defaultValue="ledger">
        <TabsList>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
          <TabsTrigger value="tickets">Tickets ({bookings.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="ledger">
          <Card className="gap-2 pb-0">
            <CardHeader><CardTitle className="text-sm">Statement</CardTitle></CardHeader>
            <CardContent className="px-0">
              <LedgerTable entries={entries} plusLabel="Charged" minusLabel="Received / credit" balanceLabel={(v) => (v > 0 ? "due" : "refund")} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="tickets">
          {bookings.length ? <BookingTable rows={bookings} /> : <Empty title="No bookings"><Link href="/bookings/new" className="text-primary underline"><Plus className="inline size-3" /> New booking</Link></Empty>}
        </TabsContent>
      </Tabs>
    </>
  );
}
