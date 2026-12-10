import Link from "next/link";
import { ArrowRight, Download, Plane } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomerBalance, Empty, PageHeader, Stat } from "@/components/bits";
import { BookingTable } from "@/components/booking-table";
import { dashboard } from "@/lib/queries";
import { fdate, fshort, rs, today } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export default async function Dashboard() {
  const d = await dashboard();
  const monthName = new Date(`${today()}T00:00:00`).toLocaleString("en-US", { month: "long" });
  return (
    <>
      <PageHeader
        title="Dashboard"
        description={fdate(today())}
        actions={
          <Button asChild variant="outline" size="sm" title="Save a copy of all records to this device">
            {/* a plain link: the browser downloads the file */}
            <a href="/backup" download><Download /> Backup</a>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Customers owe you" value={rs(d.customersOwe)} tone={d.customersOwe ? "warn" : "default"} hint={d.owedToCustomers ? `You owe ${rs(d.owedToCustomers)} in refunds` : undefined} />
        <Stat label="You owe vendors" value={rs(d.oweVendors)} tone={d.oweVendors ? "warn" : "default"} hint={d.vendorsOwe ? `Vendors owe you ${rs(d.vendorsOwe)}` : undefined} />
        <Stat label={`Sales in ${monthName}`} value={rs(d.month.sales)} hint={`${d.month.n} ${d.month.n === 1 ? "booking" : "bookings"}`} />
        <Link href="/accounts" className="rounded-xl transition-opacity hover:opacity-85 [&>*]:h-full">
          <Stat
            label={`${d.sinceStart.profit < 0 ? "Loss" : "Total profit"} since ${fshort(d.sinceStart.start)}`}
            value={rs(Math.abs(d.sinceStart.profit))}
            tone={d.sinceStart.profit < 0 ? "bad" : "good"}
            hint={`${monthName}: ${d.netProfit < 0 ? "loss " : ""}${rs(Math.abs(d.netProfit))} after expenses`}
          />
        </Link>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="gap-2">
          <CardHeader>
            <CardTitle className="text-sm">Flying in the next 7 days</CardTitle>
          </CardHeader>
          <CardContent>
            {d.upcoming.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">No flights this week.</p>
            ) : (
              <ul className="divide-y">
                {d.upcoming.map((s) => (
                  <li key={s.id}>
                    <Link href={`/bookings/${s.booking_id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary"><Plane className="size-4" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{s.passenger_names ?? s.customer_name}</div>
                        <div className="text-xs text-muted-foreground">{s.flight_no} · {s.origin} → {s.destination} · {s.dep_time}</div>
                      </div>
                      <div className="text-sm font-medium">{fshort(s.flight_date)}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader>
            <CardTitle className="text-sm">Pending from customers</CardTitle>
            <CardAction><Link href="/bookings?filter=due" className="text-xs text-primary hover:underline">See all</Link></CardAction>
          </CardHeader>
          <CardContent>
            {d.dueCustomers.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">Nothing pending. 🎉</p>
            ) : (
              <ul className="divide-y">
                {d.dueCustomers.map((c) => (
                  <li key={c.id}>
                    <Link href={`/customers/${c.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground">{c.phone ?? "No phone"}</div>
                      </div>
                      <CustomerBalance value={c.balance} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-8 mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Recent bookings</h2>
        <Link href="/bookings" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">All bookings <ArrowRight className="size-3.5" /></Link>
      </div>
      {d.recent.length ? <BookingTable rows={d.recent} /> : (
        <Empty title="No bookings yet"><Link href="/bookings/new" className="text-primary underline">Add your first booking</Link></Empty>
      )}
    </>
  );
}
