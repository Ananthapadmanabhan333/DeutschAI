"use client";

import {
  BookOpenIcon,
  ChartNoAxesColumnIncreasingIcon,
  CreditCardIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  HistoryIcon,
  LanguagesIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ListRestartIcon,
  MessagesSquareIcon,
  MicIcon,
  PenLineIcon,
  ScrollTextIcon,
  SettingsIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

export const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/courses", label: "Courses", icon: BookOpenIcon },
  { href: "/grammar", label: "Grammar", icon: ScrollTextIcon },
  { href: "/vocabulary", label: "Vocabulary", icon: LanguagesIcon },
  { href: "/review", label: "Review", icon: LayersIcon },
  { href: "/tutor", label: "Tutor", icon: MessagesSquareIcon },
  { href: "/writing", label: "Writing", icon: PenLineIcon },
  { href: "/speaking", label: "Speaking", icon: MicIcon },
  { href: "/listening", label: "Listening", icon: HeadphonesIcon },
  { href: "/exams", label: "Exams", icon: GraduationCapIcon },
  { href: "/progress", label: "Progress", icon: ChartNoAxesColumnIncreasingIcon },
  { href: "/mistakes", label: "Mistakes", icon: ListRestartIcon },
  { href: "/history", label: "History", icon: HistoryIcon },
  { href: "/account/billing", label: "Plan", icon: CreditCardIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
] as const;

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Primary navigation. The current page is marked with aria-current and a petrol bar.
 * The links render statically first; the active state streams in once the path is known.
 */
export function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavLinks pathname={null} onNavigate={onNavigate} />}>
      <CurrentNavLinks onNavigate={onNavigate} />
    </Suspense>
  );
}

function CurrentNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return <NavLinks pathname={usePathname()} onNavigate={onNavigate} />;
}

function NavLinks({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  return (
    <ul className="space-y-0.5">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = pathname !== null && isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                active && "bg-secondary text-secondary-foreground hover:bg-secondary",
              )}
            >
              {active && (
                <span
                  className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary"
                  aria-hidden
                />
              )}
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
