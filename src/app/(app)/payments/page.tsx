import Link from "next/link";
import Form from "next/form";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Empty, PageHeader, Stat } from "@/components/bits";
import { PaymentDialog } from "@/components/dialogs";
import { PaymentActions } from "@/components/entry-actions";
import { SearchForm } from "@/components/search-form";
import { listPayments, listVendors } from "@/lib/queries";
import { requireOwner } from "@/lib/auth";
import { fdate, rs, today } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Payments" };

function describe(p: Awaited<ReturnType<typeof listPayments>>[number]) {
  if (p.party === "customer") return p.direction === "in" ? `From ${p.customer_name}` : `Refund to ${p.customer_name}`;
  return p.direction === "out" ? `To ${p.vendor_name}` : `Returned by ${p.vendor_name}`;
}

export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  await requireOwner(); // before reading today's date
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const party = s("party");
  const from = s("from") || today().slice(0, 8) + "01";
  const to = s("to") || today();
  const q = s("q");
  const [rows, vendors] = await Promise.all([listPayments({ party, from, to, q }), listVendors()]);
  const moneyIn = rows.filter((p) => p.direction === "in").reduce((a, p) => a + p.amount, 0);
  const moneyOut = rows.filter((p) => p.direction === "out").reduce((a, p) => a + p.amount, 0);
  const tab = (key: string, label: string) => (
    <Link
      href={`/payments?${new URLSearchParams({ ...(key ? { party: key } : {}), from, to, ...(q ? { q } : {}) })}`}
      className={cn("rounded-full border px-3 py-1 text-sm", party === key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Payments"
        description="All money in and out."
        actions={
          <PaymentDialog
            party="vendor" direction="out" vendors={vendors.map((v) => ({ id: v.id, name: v.name }))}
            title="Pay vendor" description="Payment against the vendor's account."
            trigger={<Button variant="outline"><ArrowUpRight /> Pay vendor</Button>}
          />
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Money in" value={rs(moneyIn)} tone="good" />
        <Stat label="Money out" value={rs(moneyOut)} tone="warn" />
        <Stat label="Net" value={rs(moneyIn - moneyOut)} />
      </div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1">{tab("", "All")}{tab("customer", "Customers")}{tab("vendor", "Vendors")}</div>
        <Form action="/payments" className="flex flex-wrap items-center gap-2">
          {party && <input type="hidden" name="party" value={party} />}
          {q && <input type="hidden" name="q" value={q} />}
          <Input type="date" name="from" defaultValue={from} className="h-9 w-auto min-w-0 flex-1 bg-card sm:flex-none" aria-label="From" />
          <span className="text-sm text-muted-foreground">to</span>
          <Input type="date" name="to" defaultValue={to} className="h-9 w-auto min-w-0 flex-1 bg-card sm:flex-none" aria-label="To" />
          <Button type="submit" variant="secondary" className="h-9">Show</Button>
        </Form>
      </div>
      <div className="mb-4">
        <SearchForm action="/payments" defaultValue={q} placeholder="Search name, PNR, note, method or amount" hidden={{ party, from, to }} />
      </div>
      {rows.length === 0 ? (
        <Empty title={q ? `Nothing matches “${q}” in this period` : "No payments in this period"} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="hidden pl-4 sm:table-cell">Date</TableHead>
                <TableHead className="pl-3 sm:pl-2">Details</TableHead>
                <TableHead className="hidden sm:table-cell">Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="w-0 pr-2" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="hidden pl-4 text-sm text-muted-foreground sm:table-cell">{fdate(p.pay_date)}</TableCell>
                  <TableCell className="pl-3 whitespace-normal sm:pl-2">
                    <div className="flex items-center gap-2">
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", p.direction === "in" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600")}>
                        {p.direction === "in" ? <ArrowDownLeft className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <Link href={p.party === "customer" ? `/customers/${p.customer_id}` : `/vendors/${p.vendor_id}`} className="font-medium hover:underline">{describe(p)}</Link>
                        <div className="text-xs text-muted-foreground">
                          {p.booking_id ? <Link href={`/bookings/${p.booking_id}`} className="hover:underline">{p.pnr ? `PNR ${p.pnr}` : "Booking"}</Link> : "On account"}
                          {p.note && ` · ${p.note}`}
                        </div>
                        <div className="text-xs text-muted-foreground sm:hidden">{fdate(p.pay_date)} · {p.method}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{p.method}</TableCell>
                  <TableCell className={cn("num px-1 text-right font-medium whitespace-nowrap sm:px-2", p.direction === "in" ? "text-emerald-600" : "text-amber-700")}>
                    {p.direction === "in" ? "+" : "−"}{rs(p.amount)}
                  </TableCell>
                  <TableCell className="pr-1 pl-0 sm:pr-2"><PaymentActions p={p} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
