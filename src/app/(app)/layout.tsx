import { Suspense } from "react";
import { MobileNav, MobileNavView, SideNav, SideNavView } from "@/components/app-nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={<SideNavView pathname="" />}>
        <SideNav />
      </Suspense>
      <div className="min-w-0 flex-1">
        <Suspense fallback={<MobileNavView pathname="" />}>
          <MobileNav />
        </Suspense>
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">{children}</main>
      </div>
    </div>
  );
}
