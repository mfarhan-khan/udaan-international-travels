import { AdjustmentDialog, EditIcon, ExpenseDialog, LoanEntryDialog, PaymentDialog } from "@/components/dialogs";
import { DeleteIcon } from "@/components/confirm-button";
import { deleteAdjustment, deleteExpense, deleteLoanEntry, deletePayment } from "@/app/actions";

/** Edit + delete icons for one row. Each record type has its own small wrapper below. */
function Pair({ children }: { children: React.ReactNode }) {
  return <div className="flex shrink-0 items-center justify-end">{children}</div>;
}

type P = { id: number; amount: number; pay_date: string; method: string; note: string | null; party: "customer" | "vendor"; direction: "in" | "out" };

export function PaymentActions({ p }: { p: P }) {
  return (
    <Pair>
      <PaymentDialog
        party={p.party} direction={p.direction} title="Edit payment"
        description="Change the amount, date, method or note."
        edit={{ id: p.id, amount: p.amount, date: p.pay_date, method: p.method, note: p.note }}
        trigger={<EditIcon label="Edit payment" />}
      />
      <DeleteIcon action={deletePayment} id={p.id} label="Delete payment" message="Delete this payment? Balances will update. This can't be undone." />
    </Pair>
  );
}

type A = { id: number; booking_id: number; kind: "reissue" | "refund"; adj_date: string; customer_amount: number; vendor_amount: number; note: string | null };

export function AdjustmentActions({ a }: { a: A }) {
  return (
    <Pair>
      <AdjustmentDialog
        kind={a.kind} bookingId={a.booking_id}
        edit={{ id: a.id, date: a.adj_date, customer_amount: a.customer_amount, vendor_amount: a.vendor_amount, note: a.note }}
        trigger={<EditIcon label={`Edit ${a.kind}`} />}
      />
      <DeleteIcon action={deleteAdjustment} id={a.id} label={`Delete ${a.kind}`} message={`Delete this ${a.kind}? It changes both the customer's and the vendor's balance. This can't be undone.`} />
    </Pair>
  );
}

type E = { id: number; direction: "in" | "out"; category: string; amount: number; date: string; method: string; note: string | null };

export function ExpenseActions({ e }: { e: E }) {
  return (
    <Pair>
      <ExpenseDialog direction={e.direction} edit={e} trigger={<EditIcon label="Edit entry" />} />
      <DeleteIcon action={deleteExpense} id={e.id} label="Delete entry" message="Delete this entry? Money in hand and profit will update. This can't be undone." />
    </Pair>
  );
}

type L = { id: number; personId: number; personName: string; direction: "in" | "out"; amount: number; date: string; method: string; note: string | null };

export function LoanEntryActions({ l }: { l: L }) {
  return (
    <Pair>
      <LoanEntryDialog
        personId={l.personId} personName={l.personName} direction={l.direction}
        edit={{ id: l.id, amount: l.amount, date: l.date, method: l.method, note: l.note }}
        trigger={<EditIcon label="Edit entry" />}
      />
      <DeleteIcon action={deleteLoanEntry} id={l.id} label="Delete entry" message="Delete this entry? The balance will update. This can't be undone." />
    </Pair>
  );
}
