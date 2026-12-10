import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Empty, LoanBalance, PageHeader, Stat } from "@/components/bits";
import { EditIcon, LoanPersonDialog } from "@/components/dialogs";
import { SearchForm } from "@/components/search-form";
import { CheckedDeleteButton } from "@/components/checked-delete-button";
import { deleteLoanPerson } from "@/app/actions";
import { listLoanPeople } from "@/lib/queries";
import { fdate, matches, rs } from "@/lib/format";

/** Live data from the database on every visit. */
export const instant = false;

export const metadata = { title: "Loans" };

export default async function LoansPage({ searchParams }: PageProps<"/loans">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const all = await listLoanPeople();
  const rows = q ? all.filter((p) => matches(q, p.name, p.phone, p.notes)) : all;
  const owedToYou = all.filter((p) => p.balance > 0).reduce((s, p) => s + p.balance, 0);
  const youOwe = all.filter((p) => p.balance < 0).reduce((s, p) => s - p.balance, 0);
  return (
    <>
      <PageHeader
        title="Loans"
        description="Money you lend to people or borrow from them. It changes money in hand, not profit."
        actions={<LoanPersonDialog trigger={<Button><Plus /> Add person</Button>} />}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4">
        <Stat label="People owe you" value={rs(owedToYou)} tone={owedToYou ? "warn" : "default"} />
        <Stat label="You owe people" value={rs(youOwe)} tone={youOwe ? "bad" : "default"} />
      </div>
      <div className="mb-4"><SearchForm action="/loans" placeholder="Search name or phone" defaultValue={q} /></div>
      {rows.length === 0 ? (
        q ? <Empty title={`No one matches “${q}”`} /> : <Empty title="No loans yet">Add a person, then record money you gave or received.</Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Person</TableHead>
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
                <TableHead className="hidden sm:table-cell">Last entry</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="w-20 pr-3"><span className="sr-only">Edit or delete</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id} className="relative">
                  <TableCell className="pl-4">
                    <Link href={`/loans/${p.id}`} className="font-medium after:absolute after:inset-0 hover:underline">{p.name}</Link>
                    <div className="text-xs text-muted-foreground sm:hidden">{p.entries} {p.entries === 1 ? "entry" : "entries"}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{p.phone ?? "—"}</TableCell>
                  <TableCell className="hidden sm:table-cell">{p.last_date ? fdate(p.last_date) : "—"}</TableCell>
                  <TableCell className="text-right"><LoanBalance value={p.balance} /></TableCell>
                  <TableCell className="pr-3">
                    <div className="flex justify-end">
                      <LoanPersonDialog person={p} trigger={<EditIcon label={`Edit ${p.name}`} />} />
                      <CheckedDeleteButton action={deleteLoanPerson} id={p.id} name={p.name} what="person" />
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
