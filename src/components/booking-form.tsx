"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Plus, Trash2, Loader2, PlaneTakeoff, Users, Wallet, User } from "lucide-react";
import { saveBooking } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MethodSelect } from "@/components/method-select";
import { cn } from "@/lib/utils";
import { rs } from "@/lib/format";

type P = { name: string; passport_no: string; dob: string; passport_expiry: string; ticket_no: string };
type S = { flight_no: string; class: string; flight_date: string; origin: string; destination: string; dep_time: string; arr_time: string; status: string };

const blankP = (): P => ({ name: "", passport_no: "", dob: "", passport_expiry: "", ticket_no: "" });
const blankS = (): S => ({ flight_no: "", class: "", flight_date: "", origin: "", destination: "", dep_time: "", arr_time: "", status: "OK" });

export type BookingFormValues = {
  id?: number;
  booking_date: string;
  type: "ticket" | "umrah";
  customer_name: string;
  customer_phone: string;
  pnr: string;
  option_date: string;
  sale_price: string;
  cost: string;
  vendor_name: string;
  remarks: string;
  passengers: P[];
  segments: S[];
};

function Section({ icon: Icon, title, children, action }: { icon: React.ElementType; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="gap-4">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="size-4 text-muted-foreground" /> {title}
        </CardTitle>
        {action}
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

function F({ label, htmlFor, children, className }: { label: string; htmlFor?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

const toNum = (s: string) => Number(s.replace(/[,\s]/g, "")) || 0;

export function BookingForm({
  initial,
  vendors,
  customers,
}: {
  initial: BookingFormValues;
  vendors: string[];
  customers: { name: string; phone: string | null }[];
}) {
  const [state, action, pending] = useActionState(saveBooking, undefined);
  const [type, setType] = useState(initial.type);
  const [name, setName] = useState(initial.customer_name);
  const [phone, setPhone] = useState(initial.customer_phone);
  const [sale, setSale] = useState(initial.sale_price);
  const [cost, setCost] = useState(initial.cost);
  const [pax, setPax] = useState<P[]>(initial.passengers.length ? initial.passengers : [blankP()]);
  const [segs, setSegs] = useState<S[]>(initial.segments.length ? initial.segments : [blankS()]);
  const isNew = !initial.id;
  const profit = toNum(sale) - toNum(cost);

  const setP = (i: number, k: keyof P, v: string) => setPax((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const setS = (i: number, k: keyof S, v: string) => setSegs((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const addConnecting = () =>
    setSegs((xs) => {
      const last = xs.at(-1);
      return [...xs, { ...blankS(), origin: last?.destination ?? "", flight_date: last?.flight_date ?? "", class: last?.class ?? "" }];
    });

  return (
    <form action={action} className="space-y-5">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="passengers" value={JSON.stringify(pax)} />
      <input type="hidden" name="segments" value={JSON.stringify(segs)} />

      <Section icon={User} title="Customer">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <F label="Customer name *" htmlFor="customer_name" className="lg:col-span-2">
            <Input
              id="customer_name"
              name="customer_name"
              list="customer-list"
              value={name}
              autoComplete="off"
              required
              onChange={(e) => {
                const v = e.target.value;
                setName(v);
                const match = customers.find((c) => c.name.toLowerCase() === v.toLowerCase());
                if (match?.phone && !phone) setPhone(match.phone);
              }}
              placeholder="Muhammad Saeed"
            />
            <datalist id="customer-list">
              {customers.map((c, i) => <option key={i} value={c.name}>{c.phone ?? ""}</option>)}
            </datalist>
          </F>
          <F label="Phone" htmlFor="customer_phone">
            <Input id="customer_phone" name="customer_phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0324 5071557" />
          </F>
          <F label="Booking date" htmlFor="booking_date">
            <Input id="booking_date" name="booking_date" type="date" defaultValue={initial.booking_date} />
          </F>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">Type</span>
          <div className="inline-flex rounded-lg border bg-muted p-0.5">
            {(["ticket", "umrah"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={cn("rounded-md px-3 py-1 text-sm capitalize transition-colors", type === t ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </Section>

      <Section
        icon={Users}
        title="Passengers"
        action={<Button type="button" variant="outline" size="sm" onClick={() => setPax((xs) => [...xs, blankP()])}><Plus /> Add passenger</Button>}
      >
        {pax.map((p, i) => (
          <div key={i} className="relative grid gap-3 rounded-lg border bg-muted/30 p-3 pt-9 sm:grid-cols-2 lg:grid-cols-3 2xl:pt-0 2xl:grid-cols-[2fr_1.2fr_1.1fr_1.1fr_1.4fr_auto] 2xl:items-end 2xl:border-0 2xl:bg-transparent 2xl:p-0">
            <span className="absolute top-3 left-3 text-xs font-medium text-muted-foreground 2xl:hidden">Passenger {i + 1}</span>
            <F label="Name as on passport">
              <Input value={p.name} onChange={(e) => setP(i, "name", e.target.value)} placeholder={name ? name.toUpperCase() + "/MR" : "SAEED/MUHAMMAD MR"} className="uppercase" />
            </F>
            <F label="Passport no.">
              <Input value={p.passport_no} onChange={(e) => setP(i, "passport_no", e.target.value)} placeholder="ME5971351" className="uppercase" />
            </F>
            <F label="Date of birth">
              <Input type="date" value={p.dob} onChange={(e) => setP(i, "dob", e.target.value)} />
            </F>
            <F label="Passport expiry">
              <Input type="date" value={p.passport_expiry} onChange={(e) => setP(i, "passport_expiry", e.target.value)} />
            </F>
            <F label="Ticket no.">
              <Input value={p.ticket_no} onChange={(e) => setP(i, "ticket_no", e.target.value)} placeholder="157-4858440378" />
            </F>
            <Button type="button" variant="ghost" size="icon" className="absolute top-1 right-1 text-muted-foreground 2xl:static 2xl:justify-self-end" disabled={pax.length === 1} onClick={() => setPax((xs) => xs.filter((_, j) => j !== i))} aria-label="Remove passenger">
              <Trash2 />
            </Button>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">If the passenger name is empty, the customer&apos;s name is used.</p>
      </Section>

      <Section
        icon={PlaneTakeoff}
        title="Flights"
        action={<Button type="button" variant="outline" size="sm" onClick={addConnecting}><Plus /> Add flight</Button>}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <F label="PNR" htmlFor="pnr">
            <Input id="pnr" name="pnr" defaultValue={initial.pnr} placeholder="DAEMMJ" className="uppercase" />
          </F>
          <F label="Option / time limit" htmlFor="option_date">
            <Input id="option_date" name="option_date" type="date" defaultValue={initial.option_date} />
          </F>
        </div>
        {segs.map((s, i) => (
          <div key={i} className="relative grid grid-cols-2 gap-3 rounded-lg border pt-9 2xl:pt-0 bg-muted/30 p-3 sm:grid-cols-4 2xl:grid-cols-[1.1fr_1.3fr_0.7fr_0.7fr_1fr_1fr_0.6fr_0.7fr_auto] 2xl:items-end 2xl:border-0 2xl:bg-transparent 2xl:p-0">
            <span className="absolute top-3 left-3 text-xs font-medium text-muted-foreground 2xl:hidden">Flight {i + 1}</span>
            <F label="Flight"><Input value={s.flight_no} onChange={(e) => setS(i, "flight_no", e.target.value)} placeholder="QR-619" className="uppercase" /></F>
            <F label="Date"><Input type="date" value={s.flight_date} onChange={(e) => setS(i, "flight_date", e.target.value)} /></F>
            <F label="From"><Input value={s.origin} onChange={(e) => setS(i, "origin", e.target.value)} placeholder="MUX" className="uppercase" maxLength={3} /></F>
            <F label="To"><Input value={s.destination} onChange={(e) => setS(i, "destination", e.target.value)} placeholder="DOH" className="uppercase" maxLength={3} /></F>
            <F label="Departs"><Input type="time" value={s.dep_time} onChange={(e) => setS(i, "dep_time", e.target.value)} /></F>
            <F label="Arrives"><Input type="time" value={s.arr_time} onChange={(e) => setS(i, "arr_time", e.target.value)} /></F>
            <F label="Class"><Input value={s.class} onChange={(e) => setS(i, "class", e.target.value)} placeholder="Q" className="uppercase" maxLength={2} /></F>
            <F label="Status"><Input value={s.status} onChange={(e) => setS(i, "status", e.target.value)} placeholder="OK" className="uppercase" /></F>
            <Button type="button" variant="ghost" size="icon" className="absolute top-1 right-1 text-muted-foreground 2xl:static 2xl:justify-self-end" disabled={segs.length === 1} onClick={() => setSegs((xs) => xs.filter((_, j) => j !== i))} aria-label="Remove flight">
              <Trash2 />
            </Button>
          </div>
        ))}
      </Section>

      <Section icon={Wallet} title="Price & payment">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <F label="Selling price (Rs) *" htmlFor="sale_price">
            <Input id="sale_price" name="sale_price" inputMode="numeric" value={sale} onChange={(e) => setSale(e.target.value)} placeholder="90,000" required className="num" />
          </F>
          <F label="Issuing party *" htmlFor="vendor_name">
            <Input id="vendor_name" name="vendor_name" list="vendor-list" defaultValue={initial.vendor_name} placeholder="Haris TVL" required autoComplete="off" />
            <datalist id="vendor-list">{vendors.map((v) => <option key={v} value={v} />)}</datalist>
          </F>
          <F label="Cost from vendor (Rs) *" htmlFor="cost">
            <Input id="cost" name="cost" inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="84,000" required className="num" />
          </F>
          <F label="Profit">
            <div className={cn("num flex h-8 items-center rounded-lg border bg-muted/50 px-2.5 text-sm font-semibold", profit > 0 && "text-emerald-600", profit < 0 && "text-rose-600")}>
              {rs(profit)}
            </div>
          </F>
        </div>
        {isNew && (
          <div className="grid gap-4 rounded-lg border border-dashed p-3 sm:grid-cols-2 lg:grid-cols-4">
            <F label="Customer paid now (Rs)" htmlFor="advance">
              <Input id="advance" name="advance" inputMode="numeric" placeholder="50,000" className="num" />
            </F>
            <F label="Customer paid by" htmlFor="advance_method">
              <MethodSelect name="advance_method" id="advance_method" />
            </F>
            <F label="Vendor paid now (Rs)" htmlFor="vendor_paid">
              <Input id="vendor_paid" name="vendor_paid" inputMode="numeric" placeholder="84,000" className="num" />
            </F>
            <F label="Vendor paid from" htmlFor="vendor_paid_method">
              <MethodSelect name="vendor_paid_method" id="vendor_paid_method" />
            </F>
            <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">
              Leave blank if nothing was paid yet. Later payments are added from the booking page.
            </p>
          </div>
        )}
        <F label="Remarks" htmlFor="remarks">
          <Textarea id="remarks" name="remarks" defaultValue={initial.remarks} rows={2} placeholder="Anything to remember about this booking" />
        </F>
      </Section>

      {state?.error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}

      <div className="no-print sticky bottom-16 z-20 flex items-center justify-end gap-2 rounded-xl border bg-card/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
        <Button type="button" variant="ghost" asChild>
          <Link href={initial.id ? `/bookings/${initial.id}` : "/bookings"}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={pending} className="min-w-32">
          {pending && <Loader2 className="animate-spin" />} {isNew ? "Save booking" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
