import { Suspense } from "react";
import { Brand } from "@/core/components/brand";
import { NavLinks, SidebarNav } from "@/core/shell/sidebar-nav";
import { OrgSwitcher } from "@/core/shell/org-switcher";
import { UserMenu } from "@/core/shell/user-menu";
import { NotificationBell } from "@/core/notifications/bell";
import { ThemeToggle } from "@/core/components/theme-toggle";
import { Skeleton } from "@/core/ui/skeleton";
import { initials, requireOrg } from "@/core/auth/session";
import { product } from "@/product.config";

/** Request-time part of the shell: who is signed in and which organization they are in. */
async function TopbarAccount() {
  const { user, orgs, org } = await requireOrg();
  return (
    <>
      <OrgSwitcher orgs={orgs} activeId={org.id} />
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
        <NotificationBell userId={user.id} />
        <UserMenu
          name={user.fullName}
          email={user.email}
          avatarUrl={user.avatarUrl}
          initials={initials(user.fullName ?? user.email)}
        />
      </div>
    </>
  );
}

function TopbarFallback() {
  return (
    <>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="ml-auto size-8 rounded-full" />
    </>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-sidebar px-3 py-4 md:flex">
        <Brand href={product.homePath} className="mb-6 px-2 text-sidebar-foreground" />
        <Suspense fallback={<NavLinks pathname="" />}>
          <SidebarNav />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur md:px-6">
          <Suspense fallback={<TopbarFallback />}>
            <TopbarAccount />
          </Suspense>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
