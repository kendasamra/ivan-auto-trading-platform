"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings, type LucideIcon } from "lucide-react";
import { product } from "@/product.config";
import { cn } from "@/core/lib/utils";

/** Navigation links; `pathname` marks the active page (empty while the address is loading). */
export function NavLinks({ pathname }: { pathname: string }) {
  const item = (href: string, label: string, Icon: LucideIcon, soon?: boolean) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    const cls = cn(
      "relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors",
      active
        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground before:absolute before:inset-y-1.5 before:-left-3 before:w-0.5 before:rounded-full before:bg-primary"
        : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
      soon && "pointer-events-none text-sidebar-foreground/45",
    );
    return soon ? (
      <span key={href} className={cls} aria-disabled>
        <Icon className="size-4" />
        {label}
        <span className="ml-auto text-xs">Soon</span>
      </span>
    ) : (
      <Link key={href} href={href} className={cls} aria-current={active ? "page" : undefined}>
        <Icon className="size-4" />
        {label}
      </Link>
    );
  };

  return (
    <nav className="flex flex-1 flex-col gap-0.5">
      {product.nav.map((n) => item(n.href, n.label, n.icon, n.soon))}
      <div className="mt-auto pt-4">{item("/settings", "Settings", Settings)}</div>
    </nav>
  );
}

/** Sidebar navigation that highlights the current page. Wrap in <Suspense> with <NavLinks pathname="" /> as fallback. */
export function SidebarNav() {
  return <NavLinks pathname={usePathname()} />;
}
