import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowDownLeft, ArrowUpRight, Pencil, Printer, RefreshCw, Undo2, Trash2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CustomerBalance, PageHeader, TypeBadge, VendorBalance } from "@/components/bits";
import { AdjustmentDialog, PaymentDialog } from "@/components/dialogs";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteAdjustment, deleteBooking, deletePayment } from "@/app/actions";
import { getBooking } from "@/lib/queries";
import { bookingRef, fdate, fshort, rs } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Booking" };

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: "good" | "bad" }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("num whitespace-nowrap", strong && "font-semibold", tone === "good" && "text-emerald-600", tone === "bad" && "text-rose-600")}>{value}</span>
    </div>
  );
}

type TimelineItem = { date: string; order: number; icon: React.ElementType; title: string; detail?: string; amount?: string; tone?: "in" | "out" | "neutral"; del?: { action: (f: FormData) => Promise<void>; id: number; what: string } };

export default async function BookingPage({ params, searchParams }: PageProps<"/bookings/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const data = await getBooking(Number(id));
  if (!data) notFound();
  const { booking: b, passengers, segments, adjustments, payments } = data;

  const customerBalance = b.charge - b.received;
  const vendorBalance = b.net_cost - b.paid_vendor;
  const profit = b.charge - b.net_cost;
  const reissueCustomer = adjustments.filter((a) => a.kind === "reissue").reduce((s, a) => s + a.customer_amount, 0);
  const refundCustomer = adjustments.filter((a) => a.kind === "refund").reduce((s, a) => s + a.customer_amount, 0);
  const reissueVendor = adjustments.filter((a) => a.kind === "reissue").reduce((s, a) => s + a.vendor_amount, 0);
  const refundVendor = adjustments.filter((a) => a.kind === "refund").reduce((s, a) => s + a.vendor_amount, 0);
  const title = passengers.map((p) => p.name).join(", ") || b.customer_name;

  const timeline: TimelineItem[] = [
    { date: b.booking_date, order: 0, icon: Ticket, title: "Booked", detail: `Sold for ${rs(b.sale_price)} · bought from ${b.vendor_name} for ${rs(b.cost)}`, tone: "neutral" } as TimelineItem,
    ...adjustments.map<TimelineItem>((a) => ({
      date: a.adj_date, order: 1 + a.id, icon: a.kind === "reissue" ? RefreshCw : Undo2,
      title: a.kind === "reissue" ? "Reissued" : "Refunded",
      detail: [
        a.kind === "reissue" ? `Customer charged ${rs(a.customer_amount)}` : `Customer gets back ${rs(a.customer_amount)}`,
        a.kind === "reissue" ? `vendor charged ${rs(a.vendor_amount)}` : `vendor returns ${rs(a.vendor_amount)}`,
        a.note,
      ].filter(Boolean).join(" · "),
      tone: "neutral",
      del: { action: deleteAdjustment, id: a.id, what: a.kind },
    })),
    ...payments.map<TimelineItem>((p) => {
      const t =
        p.party === "customer"
          ? p.direction === "in" ? "Received from customer" : "Refund paid to customer"
          : p.direction === "out" ? `Paid to ${b.vendor_name}` : `${b.vendor_name} returned money`;
      return {
        date: p.pay_date, order: 10000 + p.id, icon: p.direction === "in" ? ArrowDownLeft : ArrowUpRight,
        title: t, detail: [p.method, p.note].filter(Boolean).join(" · "),
        amount: `${p.direction === "in" ? "+" : "−"}${rs(p.amount)}`, tone: p.direction,
        del: { action: deletePayment, id: p.id, what: "payment" },
      };
    }),
  ].sort((x, y) => (x.date === y.date ? x.order - y.order : x.date < y.date ? -1 : 1));

  return (
    <>
      <PageHeader
        back={<Link href="/bookings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Bookings</Link>}
        title={title}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{bookingRef(b.id)}</span>
            {b.pnr && <><span>·</span><span>PNR <span className="font-mono font-medium text-foreground">{b.pnr}</span></span></>}
            <span>·</span><span>Booked {fdate(b.booking_date)}</span>
            <TypeBadge type={b.type} />
            {b.refunded ? <Badge variant="outline">Refunded</Badge> : null}
            {b.reissued ? <Badge variant="outline">Reissued</Badge> : null}
          </span>
        }
        actions={
          <>
            <Button variant="outline" asChild><Link href={`/bookings/${b.id}/edit`}><Pencil /> Edit</Link></Button>
            <Button asChild><Link href={`/slip/${b.id}`} target="_blank"><Printer /> Print slip</Link></Button>
          </>
        }
      />

      {sp.error === "has-payments" && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          This booking has payments, so it can&apos;t be deleted. Delete its payments first, or add a refund instead.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-sm">Customer</CardTitle>
            <CardAction><CustomerBalance value={customerBalance} /></CardAction>
          </CardHeader>
          <CardContent>
            <Link href={`/customers/${b.customer_id}`} className="font-medium hover:underline">{b.customer_name}</Link>
            <div className="mb-2 text-xs text-muted-foreground">{b.customer_phone ?? "No phone"}</div>
            <Row label="Selling price" value={rs(b.sale_price)} />
            {reissueCustomer > 0 && <Row label="Reissue charges" value={`+${rs(reissueCustomer)}`} />}
            {refundCustomer > 0 && <Row label="Refund credit" value={`−${rs(refundCustomer)}`} />}
            <Row label="Received" value={rs(b.received)} />
            <div className="mt-1 border-t pt-1">
              <Row label={customerBalance < 0 ? "You owe customer" : "Balance due"} value={rs(Math.abs(customerBalance))} strong />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <PaymentDialog
                party="customer" direction="in" bookingId={b.id} suggested={customerBalance}
                title="Receive payment" description={`From ${b.customer_name}`}
                trigger={<Button size="sm"><ArrowDownLeft /> Receive payment</Button>}
              />
              {(customerBalance < 0 || Boolean(b.refunded)) && (
                <PaymentDialog
                  party="customer" direction="out" bookingId={b.id} suggested={-customerBalance}
                  title="Pay refund to customer" description={`To ${b.customer_name}`}
                  trigger={<Button size="sm" variant="outline"><ArrowUpRight /> Pay refund</Button>}
                />
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-sm">Vendor</CardTitle>
            <CardAction><VendorBalance value={vendorBalance} /></CardAction>
          </CardHeader>
          <CardContent>
            <Link href={`/vendors/${b.vendor_id}`} className="font-medium hover:underline">{b.vendor_name}</Link>
            <div className="mb-2 text-xs text-muted-foreground">Issuing party</div>
            <Row label="Ticket cost" value={rs(b.cost)} />
            {reissueVendor > 0 && <Row label="Reissue cost" value={`+${rs(reissueVendor)}`} />}
            {refundVendor > 0 && <Row label="Refund from vendor" value={`−${rs(refundVendor)}`} />}
            <Row label="Paid for this ticket" value={rs(b.paid_vendor)} />
            <div className="mt-1 border-t pt-1">
              <Row label={vendorBalance < 0 ? "Vendor owes you" : "Unpaid"} value={rs(Math.abs(vendorBalance))} strong />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <PaymentDialog
                party="vendor" direction="out" bookingId={b.id} suggested={vendorBalance}
                title="Pay vendor" description={`To ${b.vendor_name} for this ticket`}
                trigger={<Button size="sm" variant="outline"><ArrowUpRight /> Pay vendor</Button>}
              />
              {(vendorBalance < 0 || Boolean(b.refunded)) && (
                <PaymentDialog
                  party="vendor" direction="in" bookingId={b.id} suggested={-vendorBalance}
                  title="Vendor returned money" description={`From ${b.vendor_name}`}
                  trigger={<Button size="sm" variant="outline"><ArrowDownLeft /> Vendor returned money</Button>}
                />
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader><CardTitle className="text-sm">Profit</CardTitle></CardHeader>
          <CardContent>
            <div className={cn("num text-3xl font-semibold tracking-tight", profit >= 0 ? "text-emerald-600" : "text-rose-600")}>{rs(profit)}</div>
            <div className="mt-3">
              <Row label="Customer pays" value={rs(b.charge)} />
              <Row label="Vendor cost" value={`−${rs(b.net_cost)}`} />
            </div>
            {b.remarks && <p className="mt-3 rounded-lg bg-muted/60 p-2.5 text-sm">{b.remarks}</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4 gap-3 pb-0">
        <CardHeader><CardTitle className="text-sm">Flights {b.option_date && <span className="ml-2 font-normal text-muted-foreground">Option till {fdate(b.option_date)}</span>}</CardTitle></CardHeader>
        <CardContent className="px-0">
          <ul className="divide-y border-t md:hidden">
            {segments.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">No flights added</li>}
            {segments.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="font-medium">{s.origin} → {s.destination}</div>
                  <div className="text-xs text-muted-foreground">{s.flight_no} · Class {s.class} · {fshort(s.flight_date)}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="num text-sm">{s.dep_time} – {s.arr_time}</div>
                  <Badge variant="secondary" className="mt-0.5">{s.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
          <Table className="hidden md:table">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-6">Flight</TableHead><TableHead>Class</TableHead><TableHead>Date</TableHead>
                <TableHead>From → To</TableHead><TableHead>Dep</TableHead><TableHead>Arr</TableHead><TableHead className="pr-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {segments.length === 0 && <TableRow><TableCell colSpan={7} className="pl-6 text-muted-foreground">No flights added</TableCell></TableRow>}
              {segments.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="pl-6 font-medium">{s.flight_no}</TableCell>
                  <TableCell>{s.class}</TableCell>
                  <TableCell>{fshort(s.flight_date)}</TableCell>
                  <TableCell>{s.origin} → {s.destination}</TableCell>
                  <TableCell className="num">{s.dep_time}</TableCell>
                  <TableCell className="num">{s.arr_time}</TableCell>
                  <TableCell className="pr-6"><Badge variant="secondary">{s.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-4 gap-3 pb-0">
        <CardHeader><CardTitle className="text-sm">Passengers</CardTitle></CardHeader>
        <CardContent className="px-0">
          <ul className="divide-y border-t md:hidden">
            {passengers.map((p) => (
              <li key={p.id} className="px-4 py-3">
                <div className="font-medium">{p.name}</div>
                <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <span className="text-muted-foreground">Passport</span><span className="font-mono">{p.passport_no ?? "—"}</span>
                  <span className="text-muted-foreground">Date of birth</span><span>{fdate(p.dob) || "—"}</span>
                  <span className="text-muted-foreground">Expiry</span><span>{fdate(p.passport_expiry) || "—"}</span>
                  <span className="text-muted-foreground">Ticket no.</span><span className="font-mono">{p.ticket_no ?? "—"}</span>
                </div>
              </li>
            ))}
          </ul>
          <Table className="hidden md:table">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-6">Name</TableHead><TableHead>Passport</TableHead><TableHead>Date of birth</TableHead>
                <TableHead>Expiry</TableHead><TableHead className="pr-6">Ticket no.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {passengers.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="pl-6 font-medium">{p.name}</TableCell>
                  <TableCell className="font-mono text-xs">{p.passport_no ?? "—"}</TableCell>
                  <TableCell>{fdate(p.dob) || "—"}</TableCell>
                  <TableCell>{fdate(p.passport_expiry) || "—"}</TableCell>
                  <TableCell className="pr-6 font-mono text-xs">{p.ticket_no ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-4 gap-3">
        <CardHeader>
          <CardTitle className="text-sm">History</CardTitle>
          <CardAction className="flex flex-wrap justify-end gap-2">
            <AdjustmentDialog kind="reissue" bookingId={b.id} trigger={<Button size="sm" variant="outline"><RefreshCw /> Reissue</Button>} />
            <AdjustmentDialog kind="refund" bookingId={b.id} trigger={<Button size="sm" variant="outline"><Undo2 /> Refund</Button>} />
          </CardAction>
        </CardHeader>
        <CardContent>
          <ol className="relative space-y-4 border-l pl-6">
            {timeline.map((t, i) => (
              <li key={i} className="group relative">
                <span className={cn(
                  "absolute top-0.5 -left-[35px] grid size-6 place-items-center rounded-full border bg-card",
                  t.tone === "in" && "border-emerald-200 bg-emerald-50 text-emerald-600",
                  t.tone === "out" && "border-amber-200 bg-amber-50 text-amber-600",
                )}>
                  <t.icon className="size-3.5" />
                </span>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{t.title}</div>
                    {t.detail && <div className="text-xs text-muted-foreground">{t.detail}</div>}
                    <div className="mt-0.5 text-xs text-muted-foreground">{fdate(t.date)}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    {t.amount && <span className={cn("num text-sm font-medium whitespace-nowrap", t.tone === "in" ? "text-emerald-600" : "text-amber-700")}>{t.amount}</span>}
                    {t.del && (
                      <form action={t.del.action}>
                        <input type="hidden" name="id" value={t.del.id} />
                        <ConfirmButton message={`Delete this ${t.del.what}? Balances will update.`} variant="ghost" size="icon-sm" className="text-muted-foreground opacity-60 hover:opacity-100" aria-label="Delete">
                          <Trash2 />
                        </ConfirmButton>
                      </form>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <form action={deleteBooking} className="mt-6 flex justify-end">
        <input type="hidden" name="id" value={b.id} />
        <ConfirmButton message="Delete this booking permanently? This can't be undone." variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
          <Trash2 /> Delete booking
        </ConfirmButton>
      </form>
    </>
  );
}
