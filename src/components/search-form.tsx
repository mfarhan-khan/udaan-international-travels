import Form from "next/form";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function SearchForm({ action, placeholder, defaultValue, hidden }: { action: string; placeholder: string; defaultValue?: string; hidden?: Record<string, string | undefined> }) {
  return (
    <Form action={action} className="relative w-full sm:max-w-sm">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input name="q" defaultValue={defaultValue} placeholder={placeholder} className="h-9 bg-card pl-9" />
      {hidden && Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
    </Form>
  );
}
