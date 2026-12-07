import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmButton } from "@/components/confirm-button";
import { deletePayment } from "@/app/actions";
import { fdate, num } from "@/lib/format";
import type { LedgerEntry } from "@/lib/queries";
import { cn } from "@/lib/utils";

/**
 * Statement with running balance.
 * plus/minus labels differ for customers ("Charged"/"Received") and vendors ("Bill"/"Paid").
 */
export function LedgerTable({ entries, plusLabel, minusLabel, balanceLabel }: { entries: LedgerEntry[]; plusLabel: string; minusLabel: string; balanceLabel: (v: number) => string }) {
  if (!entries.length) return <p className="px-6 pb-6 text-sm text-muted-foreground">No entries yet.</p>;
  const rows = [...entries].reverse(); // newest first
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="pl-6">Date</TableHead>
              <TableHead>Details</TableHead>
              <TableHead className="text-right">{plusLabel}</TableHead>
              <TableHead className="text-right">{minusLabel}</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead className="w-10 pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((e, i) => (
              <TableRow key={i}>
                <TableCell className="pl-6 whitespace-nowrap text-muted-foreground">{fdate(e.date)}</TableCell>
                <TableCell>
                  {e.bookingId ? <Link href={`/bookings/${e.bookingId}`} className="font-medium hover:underline">{e.title}</Link> : <span className="font-medium">{e.title}</span>}
                  {e.detail && <div className="text-xs text-muted-foreground">{e.detail}</div>}
                </TableCell>
                <TableCell className="num text-right">{e.plus ? num(e.plus) : ""}</TableCell>
                <TableCell className="num text-right text-emerald-600">{e.minus ? num(e.minus) : ""}</TableCell>
                <TableCell className="num text-right font-medium whitespace-nowrap">
                  <span className={cn(e.balance < 0 && "text-sky-700")}>{num(Math.abs(e.balance))}</span>
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground uppercase">{e.balance === 0 ? "" : balanceLabel(e.balance)}</span>
                </TableCell>
                <TableCell className="pr-4">
                  {e.paymentId && (
                    <form action={deletePayment}>
                      <input type="hidden" name="id" value={e.paymentId} />
                      <ConfirmButton message="Delete this payment? Balances will update." variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label="Delete payment">
                        <Trash2 />
                      </ConfirmButton>
                    </form>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="divide-y md:hidden">
        {rows.map((e, i) => (
          <li key={i} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-medium">{e.bookingId ? <Link href={`/bookings/${e.bookingId}`}>{e.title}</Link> : e.title}</div>
              <div className="truncate text-xs text-muted-foreground">{fdate(e.date)}{e.detail && ` · ${e.detail}`}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className={cn("num text-sm font-medium", e.minus ? "text-emerald-600" : "")}>{e.plus ? `+${num(e.plus)}` : `−${num(e.minus)}`}</div>
              <div className="num text-[11px] text-muted-foreground">Bal {num(Math.abs(e.balance))} {e.balance ? balanceLabel(e.balance) : ""}</div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
