"use client";

import { CompassIcon, MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

import { isActive, navItems, type NavItem } from "./nav-items";

const WORLD_TAB: NavItem = {
  href: "/world/city",
  label: "3D City",
  icon: CompassIcon,
  also: ["/world"],
};

const TABS: readonly NavItem[] = [
  navItems.find((i) => i.href === "/dashboard")!,
  WORLD_TAB,
  navItems.find((i) => i.href === "/courses")!,
  navItems.find((i) => i.href === "/tutor")!,
];

/**
 * Phones and small tablets: the four places learners go most, plus Menu for everything else.
 * Thumb-height targets (56px), labels always shown.
 */
export function BottomNav(props: { onOpenMenu: () => void; menuOpen: boolean }) {
  // Like the sidebar, the links render statically first and the current one streams in.
  return (
    <Suspense fallback={<Tabs pathname={null} {...props} />}>
      <CurrentTabs {...props} />
    </Suspense>
  );
}

function CurrentTabs(props: { onOpenMenu: () => void; menuOpen: boolean }) {
  return <Tabs pathname={usePathname()} {...props} />;
}

function Tabs({
  pathname,
  onOpenMenu,
  menuOpen,
}: {
  pathname: string | null;
  onOpenMenu: () => void;
  menuOpen: boolean;
}) {
  const inTabs = pathname === null || TABS.some((t) => isActive(pathname, t));
  return (
    <nav
      aria-label="Quick"
      className="fixed inset-x-2 bottom-2 z-30 rounded-2xl border border-sky-400/25 bg-[#0E121B]/94 pb-[env(safe-area-inset-bottom)] shadow-[0_14px_40px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map((item) => {
          const active = pathname !== null && isActive(pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground",
                  active && "text-primary",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-12 place-items-center rounded-full transition-colors",
                    active && "bg-secondary",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={onOpenMenu}
            aria-expanded={menuOpen}
            className={cn(
              "flex h-14 w-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground",
              !inTabs && "text-primary",
            )}
          >
            <span
              className={cn(
                "grid h-7 w-12 place-items-center rounded-full",
                !inTabs && "bg-secondary",
              )}
            >
              <MenuIcon className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            Menu
          </button>
        </li>
      </ul>
    </nav>
  );
}
