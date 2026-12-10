"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { addAdjustment, addExpense, addLoanEntry, addPayment, saveLoanPerson, setProfitStart, saveCustomer, saveVendor, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MethodSelect } from "@/components/method-select";
import { today, num } from "@/lib/format";
import { IN_CATEGORIES, OUT_CATEGORIES } from "@/lib/expenses";

type Action = (prev: ActionState, f: FormData) => Promise<ActionState>;

/** An existing money entry being edited. */
export type EditEntry = { id: number; amount: number; date: string; method: string; note: string | null };
export type EditPayment = EditEntry;

/** Small pencil button used as the trigger for edit dialogs in lists. */
export function EditIcon({ label = "Edit", ...props }: { label?: string } & React.ComponentProps<typeof Button>) {
  return (
    <Button type="button" variant="ghost" size="icon-sm" className="relative z-10 text-muted-foreground hover:text-foreground" aria-label={label} title={label} {...props}>
      <Pencil />
    </Button>
  );
}

function FormDialog({
  trigger,
  title,
  description,
  action,
  submitLabel = "Save",
  success,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  action: Action;
  submitLabel?: string;
  success: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(async (prev: ActionState, f: FormData) => {
    const result = await action(prev, f);
    if (result?.ok) {
      setOpen(false);
      toast.success(success);
    }
    return result;
  }, undefined);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {open && (
          <form action={formAction} className="grid gap-4">
            {children}
            {state?.error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
            <DialogFooter>
              <Button type="submit" disabled={pending} className="w-full sm:w-auto">
                {pending && <Loader2 className="animate-spin" />} {submitLabel}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function F({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

export function PaymentDialog({
  trigger,
  party,
  direction,
  title,
  description,
  bookingId,
  customerId,
  vendorId,
  vendors,
  bookings,
  suggested,
  edit,
}: {
  trigger: ReactNode;
  party: "customer" | "vendor";
  direction: "in" | "out";
  title: string;
  description?: ReactNode;
  bookingId?: number;
  customerId?: number;
  vendorId?: number;
  vendors?: { id: number; name: string }[];
  bookings?: { id: number; label: string }[];
  suggested?: number;
  /** existing payment to change */
  edit?: EditPayment;
}) {
  if (edit) {
    vendors = undefined;
    bookings = undefined;
  }
  return (
    <FormDialog trigger={trigger} title={title} description={description} action={addPayment} success="Payment saved">
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="party" value={party} />
      <input type="hidden" name="direction" value={direction} />
      {bookingId && <input type="hidden" name="booking_id" value={bookingId} />}
      {customerId && <input type="hidden" name="customer_id" value={customerId} />}
      {vendorId && <input type="hidden" name="vendor_id" value={vendorId} />}
      {!vendorId && !bookingId && vendors && (
        <F label="Vendor">
          <Select name="vendor_id">
            <SelectTrigger className="w-full"><SelectValue placeholder="Choose vendor" /></SelectTrigger>
            <SelectContent>{vendors.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}</SelectContent>
          </Select>
        </F>
      )}
      <div className="grid grid-cols-2 gap-3">
        <F label="Amount (Rs)" htmlFor="amount">
          <Input id="amount" name="amount" inputMode="numeric" autoFocus defaultValue={edit ? num(edit.amount) : suggested && suggested > 0 ? num(suggested) : ""} className="num" />
        </F>
        <F label="Date" htmlFor="pay_date">
          <Input id="pay_date" name="pay_date" type="date" defaultValue={edit?.date ?? today()} />
        </F>
      </div>
      <F label="Method">
        <MethodSelect defaultValue={edit?.method} />
      </F>
      {!bookingId && bookings && bookings.length > 0 && (
        <F label="For ticket (optional)">
          <Select name="booking_id">
            <SelectTrigger className="w-full"><SelectValue placeholder="General payment, not one ticket" /></SelectTrigger>
            <SelectContent>{bookings.map((b) => <SelectItem key={b.id} value={String(b.id)}>{b.label}</SelectItem>)}</SelectContent>
          </Select>
        </F>
      )}
      <F label="Note (optional)" htmlFor="note">
        <Input id="note" name="note" defaultValue={edit?.note ?? ""} placeholder="e.g. Paid for 2 of 5 tickets" />
      </F>
    </FormDialog>
  );
}

export function AdjustmentDialog({ trigger, kind, bookingId, edit }: { trigger: ReactNode; kind: "reissue" | "refund"; bookingId: number; edit?: { id: number; date: string; customer_amount: number; vendor_amount: number; note: string | null } }) {
  const reissue = kind === "reissue";
  return (
    <FormDialog
      trigger={trigger}
      title={`${edit ? "Edit" : "Add"} ${reissue ? "reissue" : "refund"}`}
      description={
        reissue
          ? "Date change or reissue. Extra charge goes to the customer, extra cost to the vendor."
          : "Ticket refunded. Enter what you return to the customer and what the vendor returns to you."
      }
      action={addAdjustment}
      success={reissue ? "Reissue saved" : "Refund saved"}
    >
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="grid grid-cols-2 gap-3">
        <F label={reissue ? "Charge customer (Rs)" : "Refund to customer (Rs)"} htmlFor="customer_amount">
          <Input id="customer_amount" name="customer_amount" inputMode="numeric" autoFocus defaultValue={edit?.customer_amount ? num(edit.customer_amount) : ""} className="num" />
        </F>
        <F label={reissue ? "Vendor charges you (Rs)" : "Vendor refunds you (Rs)"} htmlFor="vendor_amount">
          <Input id="vendor_amount" name="vendor_amount" inputMode="numeric" defaultValue={edit?.vendor_amount ? num(edit.vendor_amount) : ""} className="num" />
        </F>
      </div>
      <F label="Date" htmlFor="adj_date">
        <Input id="adj_date" name="adj_date" type="date" defaultValue={edit?.date ?? today()} />
      </F>
      <F label="Note (optional)" htmlFor="note">
        <Input id="note" name="note" defaultValue={edit?.note ?? ""} placeholder={reissue ? "New date 14 DEC" : "Cancelled by passenger"} />
      </F>
      <p className="text-xs text-muted-foreground">
        This updates the balances only. Record the actual cash with {reissue ? "“Receive payment”" : "“Pay refund” and “Vendor returned money”"}.
      </p>
    </FormDialog>
  );
}

export function VendorDialog({ trigger, vendor }: { trigger: ReactNode; vendor?: { id: number; name: string; phone: string | null; notes: string | null } }) {
  return (
    <FormDialog trigger={trigger} title={vendor ? "Edit vendor" : "Add vendor"} action={saveVendor} success="Vendor saved">
      {vendor && <input type="hidden" name="id" value={vendor.id} />}
      <F label="Name" htmlFor="vname"><Input id="vname" name="name" defaultValue={vendor?.name} autoFocus placeholder="Haris TVL" /></F>
      <F label="Phone" htmlFor="vphone"><Input id="vphone" name="phone" defaultValue={vendor?.phone ?? ""} inputMode="tel" /></F>
      <F label="Notes" htmlFor="vnotes"><Textarea id="vnotes" name="notes" defaultValue={vendor?.notes ?? ""} rows={2} /></F>
    </FormDialog>
  );
}

export function CustomerDialog({ trigger, customer }: { trigger: ReactNode; customer: { id: number; name: string; phone: string | null; notes: string | null } }) {
  return (
    <FormDialog trigger={trigger} title="Edit customer" action={saveCustomer} success="Customer saved">
      <input type="hidden" name="id" value={customer.id} />
      <F label="Name" htmlFor="cname"><Input id="cname" name="name" defaultValue={customer.name} autoFocus /></F>
      <F label="Phone" htmlFor="cphone"><Input id="cphone" name="phone" defaultValue={customer.phone ?? ""} inputMode="tel" /></F>
      <F label="Notes" htmlFor="cnotes"><Textarea id="cnotes" name="notes" defaultValue={customer.notes ?? ""} rows={2} /></F>
    </FormDialog>
  );
}

export function ExpenseDialog({ trigger, direction, edit }: { trigger: ReactNode; direction: "in" | "out"; edit?: EditEntry & { category: string } }) {
  const out = direction === "out";
  const categories = out ? OUT_CATEGORIES : IN_CATEGORIES;
  return (
    <FormDialog
      trigger={trigger}
      title={`${edit ? "Edit" : "Add"} ${out ? "expense" : "money in"}`}
      description={
        out
          ? "Office spending like rent, salaries and bills. Vendor payments are recorded on the vendor's page."
          : "Money that did not come from a customer, such as your opening cash or money you put in."
      }
      action={addExpense}
      success={out ? "Expense saved" : "Money in saved"}
    >
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="direction" value={direction} />
      <F label={out ? "Spent on" : "Where it came from"}>
        <Select name="category" defaultValue={edit?.category ?? (out ? undefined : categories[0])}>
          <SelectTrigger className="w-full"><SelectValue placeholder="Choose" /></SelectTrigger>
          <SelectContent>
            {(edit && !categories.includes(edit.category) ? [edit.category, ...categories] : categories).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </F>
      <div className="grid grid-cols-2 gap-3">
        <F label="Amount (Rs)" htmlFor="eamount">
          <Input id="eamount" name="amount" inputMode="numeric" defaultValue={edit ? num(edit.amount) : ""} className="num" />
        </F>
        <F label="Date" htmlFor="entry_date">
          <Input id="entry_date" name="entry_date" type="date" defaultValue={edit?.date ?? today()} />
        </F>
      </div>
      <F label={out ? "Paid from" : "Received in"}>
        <MethodSelect defaultValue={edit?.method} />
      </F>
      <F label="Note (optional)" htmlFor="enote">
        <Input id="enote" name="note" defaultValue={edit?.note ?? ""} placeholder={out ? "e.g. December rent" : "e.g. Cash in drawer on 1 Dec"} />
      </F>
    </FormDialog>
  );
}

export function LoanPersonDialog({ trigger, person }: { trigger: ReactNode; person?: { id: number; name: string; phone: string | null; notes: string | null } }) {
  return (
    <FormDialog
      trigger={trigger}
      title={person ? "Edit person" : "Add person"}
      description={person ? undefined : "Someone you lend money to or borrow money from."}
      action={saveLoanPerson}
      success="Saved"
    >
      {person && <input type="hidden" name="id" value={person.id} />}
      <F label="Name" htmlFor="lname"><Input id="lname" name="name" defaultValue={person?.name} autoFocus placeholder="Ali Bhai" /></F>
      <F label="Phone" htmlFor="lphone"><Input id="lphone" name="phone" defaultValue={person?.phone ?? ""} inputMode="tel" /></F>
      <F label="Notes" htmlFor="lnotes"><Textarea id="lnotes" name="notes" defaultValue={person?.notes ?? ""} rows={2} /></F>
    </FormDialog>
  );
}

export function LoanEntryDialog({ trigger, personId, personName, direction, edit }: { trigger: ReactNode; personId: number; personName: string; direction: "in" | "out"; edit?: EditEntry }) {
  const gave = direction === "out";
  return (
    <FormDialog
      trigger={trigger}
      title={edit ? `Edit: ${gave ? "I gave money" : "I received money"}` : gave ? "I gave money" : "I received money"}
      description={
        gave
          ? `Money you gave ${personName}: a loan to them, or paying back what you borrowed.`
          : `Money you got from ${personName}: borrowing from them, or them paying you back.`
      }
      action={addLoanEntry}
      success="Saved"
    >
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="person_id" value={personId} />
      <input type="hidden" name="direction" value={direction} />
      <div className="grid grid-cols-2 gap-3">
        <F label="Amount (Rs)" htmlFor="lamount">
          <Input id="lamount" name="amount" inputMode="numeric" autoFocus defaultValue={edit ? num(edit.amount) : ""} className="num" />
        </F>
        <F label="Date" htmlFor="lentry_date">
          <Input id="lentry_date" name="entry_date" type="date" defaultValue={edit?.date ?? today()} />
        </F>
      </div>
      <F label={gave ? "Paid from" : "Received in"}>
        <MethodSelect defaultValue={edit?.method} />
      </F>
      <F label="Note (optional)" htmlFor="lnote">
        <Input id="lnote" name="note" defaultValue={edit?.note ?? ""} placeholder={gave ? "e.g. Loan for 3 months" : "e.g. For new office"} />
      </F>
    </FormDialog>
  );
}

export function ProfitStartDialog({ trigger, start }: { trigger: ReactNode; start: string }) {
  return (
    <FormDialog
      trigger={trigger}
      title="Count profit from"
      description="Total profit adds up everything from this date until today. Older records are kept, just not counted."
      action={setProfitStart}
      success="Start date saved"
    >
      <F label="Start date" htmlFor="profit_start">
        <Input id="profit_start" name="profit_start" type="date" defaultValue={start} autoFocus />
      </F>
    </FormDialog>
  );
}
