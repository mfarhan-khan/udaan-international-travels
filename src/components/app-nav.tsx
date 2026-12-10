"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Ticket, Users, Building2, Wallet, Calculator, Plus, LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/bookings", label: "Bookings", icon: Ticket },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/vendors", label: "Vendors", icon: Building2 },
  { href: "/payments", label: "Payments", icon: Wallet },
  { href: "/accounts", label: "Accounts", icon: Calculator },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <Logo />
      <span className="leading-tight">
        <span className="block text-sm font-semibold">Udaan</span>
        <span className="block text-[11px] text-muted-foreground">International Travels</span>
      </span>
    </Link>
  );
}

export function SideNav() {
  return <SideNavView pathname={usePathname()} />;
}

export function SideNavView({ pathname }: { pathname: string }) {
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card px-3 py-4 lg:flex">
      <div className="px-2"><Brand /></div>
      <Button asChild className="mx-1 mt-6 h-9">
        <Link href="/bookings/new"><Plus /> New booking</Link>
      </Button>
      <nav className="mt-4 flex flex-col gap-0.5">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              isActive(pathname, href) && "bg-primary/8 font-medium text-primary hover:bg-primary/10 hover:text-primary",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        ))}
      </nav>
      <form action={signOut} className="mt-auto">
        <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <LogOut className="size-4" />
          Sign out
        </button>
      </form>
    </aside>
  );
}

export function MobileNav() {
  return <MobileNavView pathname={usePathname()} />;
}

export function MobileNavView({ pathname }: { pathname: string }) {
  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur lg:hidden">
        <Brand />
        <div className="flex items-center gap-1">
          <Button asChild size="sm">
            <Link href="/bookings/new"><Plus /> New</Link>
          </Button>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out">
              <LogOut />
            </Button>
          </form>
        </div>
      </header>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex min-w-0 flex-col items-center gap-1 py-2 text-[10px] text-muted-foreground sm:text-[11px]",
              isActive(pathname, href) && "font-medium text-primary",
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
