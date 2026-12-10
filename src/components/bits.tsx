import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { rs } from "@/lib/format";

export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-6">
      {back && <div className="mb-3">{back}</div>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint, tone = "default" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "good" | "warn" | "bad" }) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-4">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div
          className={cn(
            "num mt-1.5 text-xl font-semibold tracking-tight",
            tone === "good" && "text-emerald-600",
            tone === "warn" && "text-amber-600",
            tone === "bad" && "text-rose-600",
          )}
        >
          {value}
        </div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}

/** Customer balance: positive = they owe us. */
export function CustomerBalance({ value }: { value: number }) {
  if (value > 0) return <Badge className="num bg-amber-100 text-amber-800">Due {rs(value)}</Badge>;
  if (value < 0) return <Badge className="num bg-sky-100 text-sky-800">Refund {rs(-value)}</Badge>;
  return <Badge className="bg-emerald-100 text-emerald-800">Paid</Badge>;
}

/** Vendor balance: positive = we owe them. */
export function VendorBalance({ value }: { value: number }) {
  if (value > 0) return <Badge className="num bg-amber-100 text-amber-800">You owe {rs(value)}</Badge>;
  if (value < 0) return <Badge className="num bg-sky-100 text-sky-800">Owes you {rs(-value)}</Badge>;
  return <Badge className="bg-emerald-100 text-emerald-800">Settled</Badge>;
}

export function TypeBadge({ type }: { type: string }) {
  return type === "umrah" ? <Badge variant="outline" className="border-violet-200 bg-violet-50 text-violet-700">Umrah</Badge> : null;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      <div className="font-medium">{title}</div>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-sm font-medium">{children || <span className="text-muted-foreground">—</span>}</div>
    </div>
  );
}

/** Loan balance: positive = they owe you. */
export function LoanBalance({ value }: { value: number }) {
  if (value > 0) return <Badge className="num bg-amber-100 text-amber-800">Owes you {rs(value)}</Badge>;
  if (value < 0) return <Badge className="num bg-rose-100 text-rose-800">You owe {rs(-value)}</Badge>;
  return <Badge className="bg-emerald-100 text-emerald-800">Settled</Badge>;
}
