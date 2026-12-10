import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Empty, PageHeader, Stat, VendorBalance } from "@/components/bits";
import { EditIcon, VendorDialog } from "@/components/dialogs";
import { SearchForm } from "@/components/search-form";
import { CheckedDeleteButton } from "@/components/checked-delete-button";
import { deleteVendor } from "@/app/actions";
import { listVendors } from "@/lib/queries";
import { matches, rs } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Vendors" };

export default async function VendorsPage({ searchParams }: PageProps<"/vendors">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const all = await listVendors();
  const rows = q ? all.filter((v) => matches(q, v.name, v.phone, v.notes)) : all;
  const owe = all.filter((v) => v.balance > 0).reduce((s, v) => s + v.balance, 0);
  const owed = all.filter((v) => v.balance < 0).reduce((s, v) => s - v.balance, 0);
  return (
    <>
      <PageHeader
        title="Vendors"
        description="Issuing parties you buy tickets from."
        actions={<VendorDialog trigger={<Button><Plus /> Add vendor</Button>} />}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4">
        <Stat label="You owe vendors" value={rs(owe)} tone={owe ? "warn" : "default"} />
        <Stat label="Vendors owe you (refunds)" value={rs(owed)} tone={owed ? "bad" : "default"} />
      </div>
      <div className="mb-4"><SearchForm action="/vendors" placeholder="Search name or phone" defaultValue={q} /></div>
      {rows.length === 0 ? (
        q ? <Empty title={`No vendors match “${q}”`} /> : <Empty title="No vendors yet">Vendors are added automatically when you save a booking, or add one here.</Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Vendor</TableHead>
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
                <TableHead className="hidden sm:table-cell">Tickets</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="w-20 pr-3"><span className="sr-only">Edit or delete</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((v) => (
                <TableRow key={v.id} className="relative">
                  <TableCell className="pl-4"><Link href={`/vendors/${v.id}`} className="font-medium after:absolute after:inset-0 hover:underline">{v.name}</Link><div className="text-xs text-muted-foreground sm:hidden">{v.tickets} tickets</div></TableCell>
                  <TableCell className="hidden sm:table-cell">{v.phone ?? "—"}</TableCell>
                  <TableCell className="hidden sm:table-cell">{v.tickets}</TableCell>
                  <TableCell className="text-right"><VendorBalance value={v.balance} /></TableCell>
                  <TableCell className="pr-3">
                    <div className="flex justify-end">
                      <VendorDialog vendor={v} trigger={<EditIcon label={`Edit ${v.name}`} />} />
                      <CheckedDeleteButton action={deleteVendor} id={v.id} name={v.name} what="vendor" />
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
