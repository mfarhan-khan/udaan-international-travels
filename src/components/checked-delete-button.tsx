"use client";

import { useActionState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";

/**
 * Delete button for a record that may still be in use.
 * The server action refuses (with a message) if deleting would lose history.
 */
export function CheckedDeleteButton({
  action,
  id,
  name,
  what,
}: {
  action: (prev: ActionState, f: FormData) => Promise<ActionState>;
  id: number;
  name: string;
  /** e.g. "vendor", "person" */
  what: string;
}) {
  const [, formAction, pending] = useActionState(async (prev: ActionState, f: FormData) => {
    const result = await action(prev, f);
    if (result?.error) toast.error(result.error);
    if (result?.ok) toast.success(`${name} deleted`);
    return result;
  }, undefined);
  return (
    <form action={formAction} className="relative z-10">
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:text-destructive"
        aria-label={`Delete ${name}`}
        title={`Delete ${what}`}
        disabled={pending}
        onClick={(e) => {
          if (!window.confirm(`Delete ${what} "${name}"? This can't be undone.`)) e.preventDefault();
        }}
      >
        {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
      </Button>
    </form>
  );
}
