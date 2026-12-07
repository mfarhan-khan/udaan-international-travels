import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, PageHeader } from "@/components/bits";
import { BookingTable } from "@/components/booking-table";
import { SearchForm } from "@/components/search-form";
import { listBookings } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Bookings" };

const FILTERS = [
  { key: "", label: "All" },
  { key: "due", label: "Balance due" },
  { key: "refund", label: "Refund due" },
  { key: "umrah", label: "Umrah" },
];

export default async function BookingsPage({ searchParams }: PageProps<"/bookings">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const filter = typeof sp.filter === "string" ? sp.filter : "";
  const rows = await listBookings({ q, filter });
  const href = (f: string) => `/bookings?${new URLSearchParams({ ...(q ? { q } : {}), ...(f ? { filter: f } : {}) })}`;

  return (
    <>
      <PageHeader
        title="Bookings"
        description={`${rows.length} ${rows.length === 1 ? "booking" : "bookings"}`}
        actions={<Button asChild className="hidden lg:inline-flex"><Link href="/bookings/new"><Plus /> New booking</Link></Button>}
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchForm action="/bookings" placeholder="Search name, phone, PNR, ticket no." defaultValue={q} hidden={{ filter }} />
        <div className="flex gap-1 overflow-x-auto">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={href(f.key)}
              className={cn("rounded-full border px-3 py-1 text-sm whitespace-nowrap", filter === f.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>
      {rows.length ? (
        <BookingTable rows={rows} />
      ) : (
        <Empty title={q || filter ? "No bookings match" : "No bookings yet"}>
          {q || filter ? "Try a different search." : <Link href="/bookings/new" className="text-primary underline">Add your first booking</Link>}
        </Empty>
      )}
    </>
  );
}
