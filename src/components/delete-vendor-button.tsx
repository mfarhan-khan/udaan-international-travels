"use client";

import { useActionState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteVendor, type ActionState } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function DeleteVendorButton({ id, name }: { id: number; name: string }) {
  const [, action, pending] = useActionState(async (prev: ActionState, f: FormData) => {
    const result = await deleteVendor(prev, f);
    if (result?.error) toast.error(result.error);
    if (result?.ok) toast.success(`${name} deleted`);
    return result;
  }, undefined);
  return (
    <form action={action} className="relative z-10">
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:text-destructive"
        aria-label={`Delete ${name}`}
        title="Delete vendor"
        disabled={pending}
        onClick={(e) => {
          if (!window.confirm(`Delete vendor "${name}"? This can't be undone.`)) e.preventDefault();
        }}
      >
        {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
      </Button>
    </form>
  );
}
