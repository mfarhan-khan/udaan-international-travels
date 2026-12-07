import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowDownLeft, ArrowUpRight, Pencil, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Empty, PageHeader, Stat } from "@/components/bits";
import { PaymentDialog, VendorDialog } from "@/components/dialogs";
import { LedgerTable } from "@/components/ledger-table";
import { vendorLedger } from "@/lib/queries";
import { bookingRef, fdate, rs } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Vendor" };

export default async function VendorPage({ params }: PageProps<"/vendors/[id]">) {
  const { id } = await params;
  const data = await vendorLedger(Number(id));
  if (!data) notFound();
  const { vendor: v, bookings, entries, balance } = data;
  const totalBilled = bookings.reduce((s, b) => s + b.net_cost, 0);
  const totalPaid = entries.reduce((s, e) => s + (e.kind === "payment" ? e.minus - e.plus : 0), 0);
  const bookingOptions = bookings.map((b) => ({ id: b.id, label: `${bookingRef(b.id)} · ${b.passenger_names ?? b.customer_name} · ${rs(b.net_cost - b.paid_vendor)} unpaid` }));

  return (
    <>
      <PageHeader
        back={<Link href="/vendors" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Vendors</Link>}
        title={v.name}
        description={v.phone ? <a href={`tel:${v.phone}`} className="inline-flex items-center gap-1 hover:text-foreground"><Phone className="size-3.5" /> {v.phone}</a> : "Issuing party"}
        actions={
          <>
            <VendorDialog vendor={v} trigger={<Button variant="outline"><Pencil /> Edit</Button>} />
            <PaymentDialog
              party="vendor" direction="in" vendorId={v.id} bookings={bookingOptions}
              title="Vendor returned money" description={`Refund money received from ${v.name}`}
              trigger={<Button variant="outline"><ArrowDownLeft /> Money received</Button>}
            />
            <PaymentDialog
              party="vendor" direction="out" vendorId={v.id} bookings={bookingOptions} suggested={balance}
              title="Pay vendor" description={`Payment to ${v.name}. Leave the ticket empty to pay against the account.`}
              trigger={<Button><ArrowUpRight /> Pay vendor</Button>}
            />
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label={balance < 0 ? "Vendor owes you" : "You owe"} value={rs(Math.abs(balance))} tone={balance > 0 ? "warn" : balance < 0 ? "bad" : "good"} />
        <Stat label="Total bought" value={rs(totalBilled)} hint={`${bookings.length} ${bookings.length === 1 ? "ticket" : "tickets"}`} />
        <Stat label="Total paid" value={rs(totalPaid)} />
      </div>
      {v.notes && <p className="mb-4 rounded-lg border bg-card p-3 text-sm">{v.notes}</p>}

      <Tabs defaultValue="ledger">
        <TabsList>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
          <TabsTrigger value="tickets">Tickets ({bookings.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="ledger">
          <Card className="gap-2 pb-0">
            <CardHeader><CardTitle className="text-sm">Statement</CardTitle></CardHeader>
            <CardContent className="px-0">
              <LedgerTable entries={entries} plusLabel="Bill" minusLabel="Paid / credit" balanceLabel={(x) => (x > 0 ? "you owe" : "owes you")} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="tickets">
          {bookings.length === 0 ? (
            <Empty title="No tickets from this vendor yet" />
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="pl-4">Passenger</TableHead>
                    <TableHead className="hidden sm:table-cell">PNR</TableHead>
                    <TableHead className="hidden md:table-cell">Route</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Sold</TableHead>
                    <TableHead className="pr-4 text-right">Paid to vendor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bookings.map((b) => {
                    const unpaid = b.net_cost - b.paid_vendor;
                    return (
                      <TableRow key={b.id} className="relative">
                        <TableCell className="pl-4">
                          <Link href={`/bookings/${b.id}`} className="font-medium after:absolute after:inset-0 hover:underline">{b.passenger_names ?? b.customer_name}</Link>
                          <div className="text-xs text-muted-foreground">{fdate(b.booking_date)}</div>
                        </TableCell>
                        <TableCell className="hidden font-mono text-xs sm:table-cell">{b.pnr ?? "—"}</TableCell>
                        <TableCell className="hidden md:table-cell">{b.route ?? "—"}</TableCell>
                        <TableCell className="num text-right">{rs(b.net_cost)}</TableCell>
                        <TableCell className="num text-right text-muted-foreground">{rs(b.charge)}</TableCell>
                        <TableCell className="pr-4 text-right">
                          {b.paid_vendor === 0 ? (
                            <span className="text-xs text-muted-foreground">On account</span>
                          ) : unpaid > 0 ? (
                            <Badge className="num bg-amber-100 text-amber-800">{rs(unpaid)} left</Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-800">Paid</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">“On account” means no payment is linked to this ticket. Your overall balance above always includes every payment.</p>
        </TabsContent>
      </Tabs>
    </>
  );
}
