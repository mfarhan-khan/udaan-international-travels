import Link from "next/link";
import Form from "next/form";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Minus, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Empty, PageHeader, Stat } from "@/components/bits";
import { ExpenseDialog, ProfitStartDialog } from "@/components/dialogs";
import { ExpenseActions, LoanEntryActions, PaymentActions } from "@/components/entry-actions";
import { SearchForm } from "@/components/search-form";
import { accounts, type BookEntry } from "@/lib/queries";
import { requireOwner } from "@/lib/auth";
import { fdate, matches, num, rs, today } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Accounts" };

function Detail({ e }: { e: BookEntry }) {
  const bits = [
    e.source === "office" ? (e.direction === "in" ? "Money in" : "Office") : { customer: "Customer", vendor: "Vendor", loan: "Loan" }[e.source],
    e.method,
  ];
  return (
    <div className="text-xs text-muted-foreground">
      {bits.join(" · ")}
      {e.bookingId && (
        <> · <Link href={`/bookings/${e.bookingId}`} className="hover:underline">{e.pnr ? `PNR ${e.pnr}` : "Booking"}</Link></>
      )}
      {e.note && ` · ${e.note}`}
    </div>
  );
}

function Title({ e }: { e: BookEntry }) {
  return e.href ? <Link href={e.href} className="font-medium hover:underline">{e.title}</Link> : <span className="font-medium">{e.title}</span>;
}

/** Edit + delete for any row of the account book. */
function RowActions({ e }: { e: BookEntry }) {
  const base = { amount: e.amount, date: e.date, method: e.method, note: e.note, direction: e.direction };
  if (e.expenseId) return <ExpenseActions e={{ ...base, id: e.expenseId, category: e.category ?? "" }} />;
  if (e.loanEntryId && e.personId) return <LoanEntryActions l={{ ...base, id: e.loanEntryId, personId: e.personId, personName: e.category ?? "" }} />;
  if (e.paymentId && (e.source === "customer" || e.source === "vendor")) return <PaymentActions p={{ ...base, id: e.paymentId, pay_date: e.date, party: e.source }} />;
  return null;
}

function Dot({ dir }: { dir: "in" | "out" }) {
  return (
    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", dir === "in" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600")}>
      {dir === "in" ? <ArrowDownLeft className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
    </span>
  );
}

export default async function AccountsPage({ searchParams }: PageProps<"/accounts">) {
  await requireOwner(); // before reading today's date
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const from = s("from") || today().slice(0, 8) + "01";
  const to = s("to") || today();
  const a = await accounts({ from, to });
  const q = s("q").trim();
  const rows = [...a.book].reverse().filter((e) => matches(q, e.title, e.note, e.method, e.pnr, e.category, e.amount)); // newest first
  const profitTone = a.netProfit > 0 ? "good" : a.netProfit < 0 ? "bad" : "default";
  const total = a.sinceStart;

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Money in hand, profit and office expenses."
        actions={
          <>
            <ExpenseDialog direction="in" trigger={<Button variant="outline"><Plus /> Money in</Button>} />
            <ExpenseDialog direction="out" trigger={<Button><Minus /> Add expense</Button>} />
          </>
        }
      />

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Money in hand now</div>
            <div className={cn("num mt-1.5 text-2xl font-semibold tracking-tight", a.inHand < 0 && "text-rose-600")}>{rs(a.inHand)}</div>
            {a.byMethod.length > 0 && (
              <ul className="mt-3 grid gap-1 text-sm">
                {a.byMethod.map((m) => (
                  <li key={m.method} className="flex justify-between gap-3">
                    <span className="text-muted-foreground">{m.method}</span>
                    <span className={cn("num", m.total < 0 && "text-rose-600")}>{rs(m.total)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Everything received minus everything paid, loans included. Add your starting cash with “Money in → Opening balance”.
            </p>
          </CardContent>
        </Card>

        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-medium text-muted-foreground">Total profit since {fdate(total.start)}</div>
              <ProfitStartDialog
                start={total.start}
                trigger={<Button variant="ghost" size="icon-xs" className="-mt-1 -mr-1 text-muted-foreground" aria-label="Change start date" title="Change start date"><Pencil /></Button>}
              />
            </div>
            <div className={cn("num mt-1.5 text-2xl font-semibold tracking-tight", total.profit > 0 && "text-emerald-600", total.profit < 0 && "text-rose-600")}>
              {total.profit < 0 ? "Loss " : ""}{rs(Math.abs(total.profit))}
            </div>
            <dl className="mt-3 grid gap-1 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Tickets ({total.bookings})</dt><dd className="num">+{num(total.ticketProfit)}</dd></div>
              {total.otherIncome > 0 && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Other income</dt><dd className="num">+{num(total.otherIncome)}</dd></div>}
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Office expenses</dt><dd className="num">{total.expenses ? `−${num(total.expenses)}` : "0"}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">From the start date until today. Tap ✎ to change the date.</p>
          </CardContent>
        </Card>

        <Card className="gap-0 py-0 md:col-span-2 lg:col-span-1">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-medium text-muted-foreground">Loans</div>
              <Link href="/loans" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">Open <ArrowRight className="size-3" /></Link>
            </div>
            <dl className="mt-2 grid gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm">People owe you</dt>
                <dd className={cn("num text-lg font-semibold", a.loans.owedToYou && "text-amber-600")}>{rs(a.loans.owedToYou)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm">You owe people</dt>
                <dd className={cn("num text-lg font-semibold", a.loans.youOwe && "text-rose-600")}>{rs(a.loans.youOwe)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">Money lent or borrowed. It changes money in hand, not profit.</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4">
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium text-muted-foreground">Profit or loss · {fdate(from)} to {fdate(to)}</div>
              <Form action="/accounts" className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                {q && <input type="hidden" name="q" value={q} />}
                <Input type="date" name="from" defaultValue={from} className="h-9 min-w-0 bg-card sm:h-8 sm:w-auto" aria-label="From" />
                <span className="hidden text-sm text-muted-foreground sm:inline">to</span>
                <Input type="date" name="to" defaultValue={to} className="h-9 min-w-0 bg-card sm:h-8 sm:w-auto" aria-label="To" />
                <Button type="submit" variant="secondary" size="sm" className="col-span-2 h-9 sm:h-8">Show</Button>
              </Form>
            </div>
            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt>Profit on tickets <span className="text-muted-foreground">({a.tickets} {a.tickets === 1 ? "booking" : "bookings"})</span></dt>
                <dd className="num text-emerald-600">+{num(a.ticketProfit)}</dd>
              </div>
              {a.otherIncome > 0 && (
                <div className="flex justify-between gap-3"><dt>Other income</dt><dd className="num text-emerald-600">+{num(a.otherIncome)}</dd></div>
              )}
              <div className="flex justify-between gap-3">
                <dt>Office expenses</dt>
                <dd className="num text-amber-700">{a.officeExpenses ? `−${num(a.officeExpenses)}` : "0"}</dd>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t pt-3">
                <dt className="font-semibold">{a.netProfit < 0 ? "Loss" : "Net profit"}</dt>
                <dd className={cn("num text-xl font-semibold", profitTone === "good" && "text-emerald-600", profitTone === "bad" && "text-rose-600")}>
                  {rs(Math.abs(a.netProfit))}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Stat label="Cash at start" value={rs(a.opening)} hint={fdate(from)} />
        <Stat label="Money in" value={`+${num(a.inPeriod)}`} tone="good" />
        <Stat label="Money out" value={`−${num(a.outPeriod)}`} tone="warn" />
        <Stat label="Cash at end" value={rs(a.closing)} hint={fdate(to)} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="gap-2 xl:col-span-1">
          <CardHeader><CardTitle className="text-sm">Expenses by type</CardTitle></CardHeader>
          <CardContent>
            {a.expensesByCategory.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">No office expenses in this period.</p>
            ) : (
              <ul className="divide-y text-sm">
                {a.expensesByCategory.map((c) => (
                  <li key={c.category} className="flex justify-between gap-3 py-2">
                    <span>{c.category} <span className="text-xs text-muted-foreground">×{c.n}</span></span>
                    <span className="num">{rs(c.total)}</span>
                  </li>
                ))}
              </ul>
            )}
            {a.moneyInByCategory.length > 0 && (
              <>
                <div className="mt-4 mb-1 text-xs font-medium text-muted-foreground">Other money in</div>
                <ul className="divide-y text-sm">
                  {a.moneyInByCategory.map((c) => (
                    <li key={c.category} className="flex justify-between gap-3 py-2">
                      <span>{c.category}</span>
                      <span className="num text-emerald-600">{rs(c.total)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        <div className="min-w-0 xl:col-span-2">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-semibold">Account book</h2>
            <SearchForm action="/accounts" defaultValue={q} placeholder="Search name, type, note or amount" hidden={{ from: s("from"), to: s("to") }} />
          </div>
          {rows.length === 0 ? (
            <Empty title={q ? `Nothing matches “${q}” in this period` : "No money in or out in this period"} />
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="pl-4">Date</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead className="text-right">In (+)</TableHead>
                      <TableHead className="text-right">Out (−)</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                      <TableHead className="w-20 pr-3" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((e) => (
                      <TableRow key={e.key}>
                        <TableCell className="pl-4 whitespace-nowrap text-muted-foreground">{fdate(e.date)}</TableCell>
                        <TableCell className="whitespace-normal">
                          <div className="flex items-center gap-2">
                            <Dot dir={e.direction} />
                            <div className="min-w-0"><Title e={e} /><Detail e={e} /></div>
                          </div>
                        </TableCell>
                        <TableCell className="num text-right text-emerald-600">{e.direction === "in" ? num(e.amount) : ""}</TableCell>
                        <TableCell className="num text-right text-amber-700">{e.direction === "out" ? num(e.amount) : ""}</TableCell>
                        <TableCell className={cn("num text-right font-medium", e.balance < 0 && "text-rose-600")}>{num(e.balance)}</TableCell>
                        <TableCell className="pr-3"><RowActions e={e} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="divide-y md:hidden">
                {rows.map((e) => (
                  <li key={e.key} className="flex items-start gap-3 px-4 py-3">
                    <Dot dir={e.direction} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm"><Title e={e} /></div>
                      <Detail e={e} />
                      <div className="mt-0.5 text-xs text-muted-foreground">{fdate(e.date)}</div>
                    </div>
                    <div className="text-right">
                      <div className={cn("num text-sm font-medium", e.direction === "in" ? "text-emerald-600" : "text-amber-700")}>
                        {e.direction === "in" ? "+" : "−"}{num(e.amount)}
                      </div>
                      <div className={cn("num text-xs text-muted-foreground", e.balance < 0 && "text-rose-600")}>Bal {num(e.balance)}</div>
                    </div>
                    <div className="-mr-2"><RowActions e={e} /></div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
