"use client";

import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Submits its parent <form> only after the user confirms. */
export function ConfirmButton({ message, children, ...props }: { message: string; children: ReactNode } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}

/** Trash icon that deletes one record after the user confirms. */
export function DeleteIcon({ action, id, message, label = "Delete", extra }: { action: (f: FormData) => Promise<void>; id: number; message: string; label?: string; extra?: Record<string, string> }) {
  return (
    <form action={action} className="relative z-10">
      <input type="hidden" name="id" value={id} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <ConfirmButton message={message} variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" aria-label={label} title={label}>
        <Trash2 />
      </ConfirmButton>
    </form>
  );
}
