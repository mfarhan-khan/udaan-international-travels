import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TypeBadge } from "@/components/bits";
import { fdate, fshort } from "@/lib/format";
import { airlinesOf, parseFlights, type FlightLeg } from "@/lib/airlines";
import type { BookingRow } from "@/lib/queries";

/** Airline name with code, then each flight number and class. */
function AirlineFlights({ legs }: { legs: FlightLeg[] }) {
  if (!legs.length) return <span className="text-muted-foreground">—</span>;
  const airlines = airlinesOf(legs);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        {airlines.map((a) => (
          <span key={a.code} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="rounded bg-primary/8 px-1 font-mono text-[11px] font-semibold text-primary">{a.code}</span>
            <span className="text-sm font-medium">{a.name}</span>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {legs.map((l, i) => (
          <span key={i} className="flex items-center gap-1 whitespace-nowrap">
            <span className="font-mono text-xs">{l.flight}</span>
            {l.cls && <span className="rounded border px-1 text-[11px] text-muted-foreground" title="Class">{l.cls}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

/** "SAEED/MUHAMMAD MR" or "NIAZI/IMRAN KHAN MR +2" */
function paxLabel(b: BookingRow) {
  const names = (b.passenger_names ?? b.customer_name).split(", ");
  return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
}

export function BookingTable({ rows }: { rows: BookingRow[] }) {
  return (
    <>
      {/* Desktop */}
      <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="pl-4">Passenger</TableHead>
              <TableHead>PNR</TableHead>
              <TableHead>Airline · Flight · Class</TableHead>
              <TableHead>Route</TableHead>
              <TableHead className="pr-4">Travel</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((b) => {
              const legs = parseFlights(b.flights);
              return (
                <TableRow key={b.id} className="relative align-top">
                  <TableCell className="pl-4 whitespace-normal">
                    <Link href={`/bookings/${b.id}`} title={b.passenger_names ?? undefined} className="font-medium whitespace-nowrap after:absolute after:inset-0 hover:underline">
                      {paxLabel(b)}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                      <span className="whitespace-nowrap">{b.customer_name}</span>·<span className="whitespace-nowrap">{fdate(b.booking_date)}</span>
                      <TypeBadge type={b.type} />
                      {b.refunded ? <Badge variant="outline">Refunded</Badge> : null}
                      {b.reissued ? <Badge variant="outline">Reissued</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{b.pnr ?? "—"}</TableCell>
                  <TableCell className="whitespace-normal"><AirlineFlights legs={legs} /></TableCell>
                  <TableCell className="text-sm whitespace-normal">{b.route ?? "—"}</TableCell>
                  <TableCell className="pr-4 text-sm whitespace-nowrap">{fshort(b.first_flight) || "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {/* Mobile */}
      <div className="space-y-2 md:hidden">
        {rows.map((b) => {
          const legs = parseFlights(b.flights);
          const airlines = airlinesOf(legs);
          return (
            <Link key={b.id} href={`/bookings/${b.id}`} className="block rounded-xl border bg-card p-3 active:bg-muted">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{paxLabel(b)}</div>
                  <div className="text-xs text-muted-foreground">
                    {b.route ?? "—"} {b.pnr && <>· <span className="font-mono">{b.pnr}</span></>}
                  </div>
                </div>
                <div className="shrink-0 text-right text-sm font-medium">{fshort(b.first_flight) || fdate(b.booking_date)}</div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                {airlines.map((a) => (
                  <span key={a.code} className="rounded bg-primary/8 px-1.5 py-0.5 font-medium text-primary">{a.name}</span>
                ))}
                {legs.map((l, i) => (
                  <span key={i} className="font-mono text-muted-foreground">{l.flight}{l.cls && ` (${l.cls})`}</span>
                ))}
                <TypeBadge type={b.type} />
                {b.refunded ? <Badge variant="outline">Refunded</Badge> : null}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
