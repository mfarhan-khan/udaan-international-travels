import type { Metadata } from "next";
import { AGENCY } from "@/lib/agency";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">U</span>
          <h1 className="mt-3 text-lg font-semibold">{AGENCY.name}</h1>
          <p className="text-sm text-muted-foreground">Sign in to continue</p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
