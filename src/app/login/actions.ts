"use server";

import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/auth";

export type LoginState = { error?: string; email?: string } | undefined;

export async function signIn(_prev: LoginState, f: FormData): Promise<LoginState> {
  const email = String(f.get("email") ?? "").trim();
  const password = String(f.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const wrong = /invalid/i.test(error.message);
    return { error: wrong ? "Email or password is wrong." : "Could not sign in. Check your internet and try again.", email };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}
