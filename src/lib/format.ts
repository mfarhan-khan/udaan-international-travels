const TZ = "Asia/Karachi";

export function rs(n: number | null | undefined) {
  const v = Math.round(Number(n ?? 0));
  const s = Math.abs(v).toLocaleString("en-US");
  return `${v < 0 ? "-" : ""}Rs ${s}`;
}

/** Plain number with separators, no prefix. */
export function num(n: number | null | undefined) {
  return Math.round(Number(n ?? 0)).toLocaleString("en-US");
}

export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 2026-12-07 -> 07 Dec 2026 */
export function fdate(iso: string | null | undefined) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
}

/** 2026-12-07 -> 07 DEC (airline style) */
export function fshort(iso: string | null | undefined) {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  if (!m || !d) return iso;
  return `${d} ${MONTHS[Number(m) - 1].toUpperCase()}`;
}

export function bookingRef(id: number) {
  return `UIT-${String(id).padStart(4, "0")}`;
}

export const PAYMENT_METHODS = ["Cash", "Bank Transfer", "JazzCash", "Easypaisa", "Cheque", "Other"] as const;

/** Case-insensitive "contains" search across a few text fields. Amounts match with or without commas. */
export function matches(q: string, ...fields: (string | number | null | undefined)[]) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const digits = needle.replace(/[,\s]/g, "");
  return fields.some((f) => {
    if (f == null) return false;
    const hay = String(f).toLowerCase();
    return hay.includes(needle) || (/^\d+$/.test(digits) && hay.replace(/,/g, "").includes(digits));
  });
}
