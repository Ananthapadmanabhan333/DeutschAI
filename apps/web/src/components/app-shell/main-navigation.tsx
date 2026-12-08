"use client";

import {
  BookOpenIcon,
  BotIcon,
  CompassIcon,
  Gamepad2Icon,
  HouseIcon,
  LanguagesIcon,
  LayersIcon,
  ScrollTextIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import type { Me } from "@/lib/api/queries";
import { cn } from "@/lib/utils";
import { Skeleton } from "@deutschai/ui/skeleton";

import { AppSearch } from "./app-search";
import { isActive } from "./nav-items";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";

interface TopNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  also?: readonly string[];
}

export const TOP_NAV_ITEMS: readonly TopNavItem[] = [
  { href: "/dashboard", label: "Home", icon: HouseIcon },
  {
    href: "/courses",
    label: "My Learning",
    icon: BookOpenIcon,
    also: ["/lessons", "/academy"],
  },
  {
    href: "/world/city",
    label: "Explore",
    icon: CompassIcon,
    also: ["/world", "/courses/map", "/vocabulary/rooms"],
  },
  { href: "/grammar", label: "Grammar", icon: ScrollTextIcon, also: ["/lab"] },
  { href: "/vocabulary", label: "Vocabulary", icon: LanguagesIcon },
  {
    href: "/practice",
    label: "Practice",
    icon: LayersIcon,
    also: ["/review", "/speaking", "/listening", "/writing", "/exams", "/mistakes", "/progress"],
  },
  { href: "/tutor", label: "AI Tutor", icon: BotIcon },
];

/**
 * Fixed AAA European-editorial top command bar on Dark Emerald (#102B23):
 * pairs clean primary learning navigation with quick Search, Notifications,
 * Learner Profile, and the GTA-inspired Full-Screen Command Menu (`Esc`).
 */
export function MainNavigation({
  account,
  onOpenCommandMenu,
}: {
  account: Me | null;
  onOpenCommandMenu: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-stamp/20 bg-[#102B23]/95 text-[#F7F2E9] shadow-[0_8px_30px_-14px_rgba(6,18,14,0.75)] backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3.5 sm:gap-3 sm:px-6 lg:px-8">
        <Logo href="/dashboard" onDark className="shrink-0" />

        <Suspense fallback={<NavTrack pathname={null} />}>
          <CurrentNavTrack />
        </Suspense>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <div className="hidden sm:block [&_button]:border-white/15 [&_button]:bg-white/5 [&_button]:text-[#F7F2E9] [&_button]:hover:bg-white/12 [&_kbd]:border-white/20 [&_kbd]:bg-white/10 [&_kbd]:text-[#D7B56D]">
            <AppSearch />
          </div>

          <button
            type="button"
            onClick={onOpenCommandMenu}
            aria-label="Open Command Menu (Esc)"
            className="inline-flex h-9 items-center gap-2 rounded-full border border-stamp/40 bg-stamp/12 px-3 text-xs font-semibold tracking-wide text-stamp transition-all hover:border-stamp hover:bg-stamp/22 active:scale-[0.98]"
          >
            <Gamepad2Icon className="size-4 shrink-0" aria-hidden />
            <span className="hidden md:inline">Menu</span>
            <kbd className="hidden rounded border border-stamp/35 bg-black/25 px-1.5 py-0.5 font-sans text-[10px] font-medium text-stamp/90 xl:inline">
              Esc
            </kbd>
          </button>

          <div className="flex items-center gap-1 [&_button]:text-[#F7F2E9] [&_button]:hover:bg-white/10">
            {account ? (
              <>
                <NotificationBell />
                <UserMenu me={account} compact />
              </>
            ) : (
              <Skeleton className="size-9 rounded-full bg-white/10" />
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function CurrentNavTrack() {
  return <NavTrack pathname={usePathname()} />;
}

function NavTrack({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Primary" className="ml-4 hidden min-w-0 items-center gap-0.5 lg:flex">
      {TOP_NAV_ITEMS.map((item) => {
        const active = pathname !== null && isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative inline-flex h-16 items-center gap-1.5 px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors xl:px-3",
              active ? "text-[#F7F2E9]" : "text-[#DCE7DB]/75 hover:text-[#F7F2E9]",
            )}
          >
            <Icon
              className={cn(
                "size-4 shrink-0 transition-colors",
                active ? "text-stamp" : "text-[#DCE7DB]/60 group-hover:text-stamp/85",
              )}
              strokeWidth={1.75}
              aria-hidden
            />
            <span>{item.label}</span>
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-x-2.5 bottom-0 h-[2.5px] rounded-t-full transition-all duration-200",
                active
                  ? "bg-stamp opacity-100"
                  : "bg-stamp/50 opacity-0 group-hover:opacity-60",
              )}
            />
          </Link>
        );
      })}
    </nav>
  );
}
