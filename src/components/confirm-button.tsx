"use client";

import type { ReactNode } from "react";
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
