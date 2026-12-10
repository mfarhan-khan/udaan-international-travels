import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Pencil, Phone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Stat } from "@/components/bits";
import { LoanEntryDialog, LoanPersonDialog } from "@/components/dialogs";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteLoanEntry } from "@/app/actions";
import { loanLedger, type LoanEntry } from "@/lib/queries";
import { fdate, num, rs } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Loan" };

function balanceText(v: number) {
  if (v > 0) return "owes you";
  if (v < 0) return "you owe";
  return "";
}

function DeleteEntry({ id }: { id: number }) {
  return (
    <form action={deleteLoanEntry}>
      <input type="hidden" name="id" value={id} />
      <ConfirmButton message="Delete this entry? Balances will update." variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label="Delete entry">
        <Trash2 />
      </ConfirmButton>
    </form>
  );
}

function Label({ e }: { e: LoanEntry }) {
  return <span className="font-medium">{e.direction === "out" ? "You gave" : "You received"}</span>;
}

export default async function LoanPersonPage({ params }: PageProps<"/loans/[id]">) {
  const { id } = await params;
  const data = await loanLedger(Number(id));
  if (!data) notFound();
  const { person: p, entries, balance, given, received } = data;
  const rows = [...entries].reverse(); // newest first

  return (
    <>
      <PageHeader
        back={<Link href="/loans" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Loans</Link>}
        title={p.name}
        description={p.phone ? <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1 hover:text-foreground"><Phone className="size-3.5" /> {p.phone}</a> : "Loan account"}
        actions={
          <>
            <LoanPersonDialog person={p} trigger={<Button variant="outline"><Pencil /> Edit</Button>} />
            <LoanEntryDialog personId={p.id} personName={p.name} direction="in" trigger={<Button variant="outline"><ArrowDownLeft /> I received money</Button>} />
            <LoanEntryDialog personId={p.id} personName={p.name} direction="out" trigger={<Button><ArrowUpRight /> I gave money</Button>} />
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat
          label={balance > 0 ? `${p.name} owes you` : balance < 0 ? `You owe ${p.name}` : "Balance"}
          value={balance === 0 ? "Settled" : rs(Math.abs(balance))}
          tone={balance > 0 ? "warn" : balance < 0 ? "bad" : "good"}
        />
        <Stat label="Total you gave" value={rs(given)} />
        <Stat label="Total you received" value={rs(received)} />
      </div>
      {p.notes && <p className="mb-4 rounded-lg border bg-card p-3 text-sm">{p.notes}</p>}

      <Card className="gap-2 pb-0">
        <CardHeader><CardTitle className="text-sm">Statement</CardTitle></CardHeader>
        <CardContent className="px-0">
          {rows.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">No entries yet. Use “I gave money” or “I received money”.</p>
          ) : (
            <>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="pl-6">Date</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead className="text-right">You gave</TableHead>
                      <TableHead className="text-right">You received</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                      <TableHead className="w-10 pr-4" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="pl-6 whitespace-nowrap text-muted-foreground">{fdate(e.entry_date)}</TableCell>
                        <TableCell className="whitespace-normal">
                          <Label e={e} />
                          <div className="text-xs text-muted-foreground">{e.method}{e.note && ` · ${e.note}`}</div>
                        </TableCell>
                        <TableCell className="num text-right text-amber-700">{e.direction === "out" ? num(e.amount) : ""}</TableCell>
                        <TableCell className="num text-right text-emerald-600">{e.direction === "in" ? num(e.amount) : ""}</TableCell>
                        <TableCell className="num text-right font-medium whitespace-nowrap">
                          <span className={cn(e.balance < 0 && "text-rose-600")}>{num(Math.abs(e.balance))}</span>
                          <span className="ml-1 text-[10px] font-normal text-muted-foreground uppercase">{balanceText(e.balance)}</span>
                        </TableCell>
                        <TableCell className="pr-4"><DeleteEntry id={e.id} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="divide-y md:hidden">
                {rows.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm"><Label e={e} /></div>
                      <div className="text-xs text-muted-foreground">{fdate(e.entry_date)} · {e.method}{e.note && ` · ${e.note}`}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className={cn("num text-sm font-medium", e.direction === "in" ? "text-emerald-600" : "text-amber-700")}>
                        {e.direction === "in" ? "+" : "−"}{num(e.amount)}
                      </div>
                      <div className={cn("num text-[11px] text-muted-foreground", e.balance < 0 && "text-rose-600")}>
                        Bal {num(Math.abs(e.balance))} {balanceText(e.balance)}
                      </div>
                    </div>
                    <div className="-mr-2"><DeleteEntry id={e.id} /></div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">
        “You gave” lowers your money in hand; “You received” raises it. Loans never change profit.
      </p>
    </>
  );
}
