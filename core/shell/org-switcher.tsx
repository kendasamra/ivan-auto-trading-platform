"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import Link from "next/link";
import { switchOrganization } from "@/core/orgs/actions";
import type { OrgSummary } from "@/core/auth/session";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/core/ui/dropdown-menu";

export function OrgSwitcher({ orgs, activeId }: { orgs: OrgSummary[]; activeId: string }) {
  const active = orgs.find((o) => o.id === activeId);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-8 items-center gap-2 rounded-md px-2 text-sm font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex size-5 items-center justify-center rounded bg-secondary text-[10px] font-semibold">
          {active?.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="max-w-48 truncate">{active?.name}</span>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Organizations</DropdownMenuLabel>
        {orgs.map((o) => (
          <form key={o.id} action={switchOrganization}>
            <input type="hidden" name="org_id" value={o.id} />
            <DropdownMenuItem asChild>
              <button type="submit" className="w-full">
                <span className="truncate">{o.name}</span>
                <span className="ml-auto text-xs text-muted-foreground capitalize">{o.role}</span>
                {o.id === activeId && <Check className="size-4" />}
              </button>
            </DropdownMenuItem>
          </form>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/onboarding">
            <Plus /> New organization
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
