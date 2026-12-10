import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CustomerBalance, Empty, PageHeader } from "@/components/bits";
import { SearchForm } from "@/components/search-form";
import { CustomerDialog, EditIcon } from "@/components/dialogs";
import { CheckedDeleteButton } from "@/components/checked-delete-button";
import { deleteCustomer } from "@/app/actions";
import { listCustomers } from "@/lib/queries";
import { fdate } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const rows = await listCustomers(q);
  return (
    <>
      <PageHeader title="Customers" description="Every person you've booked for, and what they still owe." />
      <div className="mb-4"><SearchForm action="/customers" placeholder="Search name or phone" defaultValue={q} /></div>
      {rows.length === 0 ? (
        <Empty title={q ? "No customers match" : "No customers yet"}>Customers are added automatically when you save a booking.</Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Name</TableHead>
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
                <TableHead className="hidden sm:table-cell">Bookings</TableHead>
                <TableHead className="hidden md:table-cell">Last booking</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="w-20 pr-3"><span className="sr-only">Edit or delete</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id} className="relative">
                  <TableCell className="pl-4">
                    <Link href={`/customers/${c.id}`} className="font-medium after:absolute after:inset-0 hover:underline">{c.name}</Link>
                    <div className="text-xs text-muted-foreground sm:hidden">{c.phone}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{c.phone ?? "—"}</TableCell>
                  <TableCell className="hidden sm:table-cell">{c.bookings}</TableCell>
                  <TableCell className="hidden md:table-cell">{fdate(c.last_booking) || "—"}</TableCell>
                  <TableCell className="text-right"><CustomerBalance value={c.balance} /></TableCell>
                  <TableCell className="pr-3">
                    <div className="flex justify-end">
                      <CustomerDialog customer={c} trigger={<EditIcon label={`Edit ${c.name}`} />} />
                      <CheckedDeleteButton action={deleteCustomer} id={c.id} name={c.name} what="customer" />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
