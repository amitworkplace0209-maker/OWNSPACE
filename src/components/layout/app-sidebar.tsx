"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import {
  Command,
  FolderKanban,
  CheckSquare,
  NotebookPen,
  CalendarDays,
  AlarmClock,
  Plus,
} from "lucide-react";
import { allNavItems, type NavItem } from "@/config/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserMenu } from "@/components/layout/user-menu";
import { cn } from "cn";
import type { AppUser } from "@/types";

const quickCreateLinks = [
  { label: "New project", href: "/projects?new=1", icon: FolderKanban },
  { label: "New task", href: "/tasks?new=1", icon: CheckSquare },
  { label: "New note", href: "/notes?new=1", icon: NotebookPen },
  { label: "New event", href: "/calendar?new=1", icon: CalendarDays },
  { label: "New reminder", href: "/reminders?new=1", icon: AlarmClock },
];

function isActivePath(pathname: string, href: string) {
  // Dashboard is an exact match: "/dashboard/anything" is not the dashboard, and
  // highlighting it as such puts two items lit at once.
  if (href === "/dashboard") return pathname === href;
  return pathname.startsWith(href);
}

export function AppSidebar({
  user,
  unreadCount = 0,
}: {
  user: AppUser;
  unreadCount?: number;
}) {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon" className="group/sidebar">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href="/dashboard" />}
              tooltip="Ownspece"
              className="gap-2 px-2 py-1.5 transition-colors hover:bg-sidebar-accent"
            >
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-[color-mix(in_oklch,var(--primary),#000_20%)] text-primary-foreground shadow-sm transition-transform duration-200 group-hover/sidebar:scale-105">
                <Command className="size-3.5" />
              </div>
              <div className="flex flex-col gap-0.5 leading-none">
                <span className="text-sm font-semibold tracking-tight">Ownspece</span>
                <span className="hidden text-[9px] font-medium lowercase tracking-wide text-sidebar-foreground/60 lg:block">
                  Personal OS
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        {/* No search box here. There is one search in this app — the command
            palette, on ⌘K and on the topbar's field — and a second trigger above
            the list was one more thing to reach past on a phone. The palette
            still lists every page, so nothing became unreachable. */}
        <div className="px-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label="Quick add"
                  className={cn(
                    "group/add flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-sidebar-border/60 bg-sidebar-accent/30 text-[10px] font-medium text-sidebar-foreground/70",
                    "transition-all duration-200 hover:border-primary/40 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    "hover:shadow-sm active:scale-[0.98]"
                  )}
                >
                  <Plus className="size-3 transition-transform duration-200 group-hover/add:rotate-90" />
                  <span className="lg:hidden xl:inline">Quick add</span>
                </button>
              }
            />
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Quick create</DropdownMenuLabel>
                {quickCreateLinks.map((action) => (
                  <DropdownMenuItem key={action.href} render={<Link href={action.href} />}>
                    <action.icon className="size-4" /> {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="p-1">
          <SidebarGroupContent>
            <SidebarMenu>
              {allNavItems.map((item) => (
                <NavRow
                  key={item.href}
                  item={item}
                  active={isActivePath(pathname, item.href)}
                  badge={
                    item.href === "/notifications" && unreadCount > 0 ? unreadCount : null
                  }
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <UserMenu user={user} compact />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/**
 * One navigation row.
 *
 * The active state is a filled pill that slides in from the left rather than a
 * flat colour change, because a colour shift on a list this dense is easy to
 * miss while moving; a shape that moves is not.
 */
function NavRow({
  item,
  active,
  badge = null,
}: {
  item: NavItem;
  active: boolean;
  badge?: number | null;
}) {
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        render={<Link href={item.href} />}
        onClick={() => setOpenMobile(false)}
        isActive={active}
        tooltip={item.title}
        className={cn(
          "group/nav relative flex h-[4.5rem] flex-col items-center justify-center gap-1 rounded-xl border border-sidebar-border/50 bg-card/60 px-1 py-2 text-center shadow-sm transition-all duration-200",
          "hover:border-primary/30 hover:bg-sidebar-accent",
          active && "hover:translate-x-0"
        )}
      >
        {/* The active marker. `scale-y-0` when off, so it animates rather than
            appearing, and it is `aria-hidden` because `isActive` on the button
            already conveys the state to a screen reader. */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-1/2 -left-1 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary",
            "transition-transform duration-200 ease-out",
            active ? "scale-y-100" : "scale-y-0"
          )}
        />
        <span className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-lg border border-sidebar-border/60 bg-background/50 shadow-sm transition-colors",
          active && "border-primary/30 bg-primary/10"
        )}>
          <item.icon className={cn("size-4 transition-transform duration-200 group-hover/nav:scale-105", active && "text-primary")} />
        </span>
        <span className="max-w-full truncate text-[9px] leading-tight">{item.title}</span>
        {badge !== null ? (
          <SidebarMenuBadge className="rounded-full bg-destructive text-destructive-foreground transition-transform duration-200 group-hover/nav:scale-105">
            {badge > 9 ? "9+" : badge}
          </SidebarMenuBadge>
        ) : null}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
