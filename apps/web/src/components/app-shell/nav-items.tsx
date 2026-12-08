"use client";

import {
  BookOpenIcon,
  BoxIcon,
  ChartNoAxesColumnIncreasingIcon,
  CompassIcon,
  FlaskConicalIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  HistoryIcon,
  HouseIcon,
  LanguagesIcon,
  LayersIcon,
  ListRestartIcon,
  MapIcon,
  MessagesSquareIcon,
  MicIcon,
  PenLineIcon,
  ScrollTextIcon,
  SettingsIcon,
  TrophyIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Other paths that belong to this destination (a lesson belongs to Courses). */
  also?: readonly string[];
  /** Extra words people may search for. */
  keywords?: string;
}

/** The twelve places a learner goes, in the order of the reference design. */
export const navItems: readonly NavItem[] = [
  { href: "/dashboard", label: "Home", icon: HouseIcon, keywords: "overview dashboard today" },
  {
    href: "/courses",
    label: "Courses",
    icon: BookOpenIcon,
    also: ["/lessons"],
    keywords: "lessons levels",
  },
  { href: "/grammar", label: "Grammar", icon: ScrollTextIcon, keywords: "rules cases articles" },
  { href: "/vocabulary", label: "Vocabulary", icon: LanguagesIcon, keywords: "words collections" },
  {
    href: "/tutor",
    label: "AI Tutor",
    icon: MessagesSquareIcon,
    keywords: "chat ask conversation",
  },
  { href: "/speaking", label: "Speaking", icon: MicIcon, keywords: "pronunciation record" },
  { href: "/listening", label: "Listening", icon: HeadphonesIcon, keywords: "audio dialogues" },
  { href: "/writing", label: "Writing", icon: PenLineIcon, keywords: "letters emails essays" },
  { href: "/exams", label: "Exams", icon: GraduationCapIcon, keywords: "goethe telc mock" },
  {
    href: "/progress",
    label: "Progress",
    icon: ChartNoAxesColumnIncreasingIcon,
    keywords: "stats skills",
  },
  {
    href: "/achievements",
    label: "Achievements",
    icon: TrophyIcon,
    keywords: "milestones streak xp",
  },
  {
    href: "/settings",
    label: "Settings",
    icon: SettingsIcon,
    keywords: "profile account goal reminders",
  },
];

/** 3D exploration spaces and your own record of practice, kept one step down from the main list. */
export const moreNavItems: readonly NavItem[] = [
  {
    href: "/academy",
    label: "Academy A1–C2",
    icon: GraduationCapIcon,
    keywords: "a1 a2 b1 b2 c1 c2 curriculum grammar knowledge base testdaf osd goethe telc",
  },
  {
    href: "/world",
    label: "3D Open World",
    icon: CompassIcon,
    keywords: "3d open world city simulator cafe station supermarket university office clinic roleplay mission",
  },
  {
    href: "/courses/map",
    label: "3D World Map",
    icon: MapIcon,
    keywords: "3d map districts village university world",
  },
  {
    href: "/vocabulary/rooms",
    label: "3D Word Rooms",
    icon: BoxIcon,
    keywords: "3d rooms kitchen restaurant city vocabulary",
  },
  {
    href: "/lab",
    label: "Reference Lab",
    icon: FlaskConicalIcon,
    keywords:
      "der die das articles verb conjugator declension cases modal particles idioms false friends",
  },
  {
    href: "/review",
    label: "Review",
    icon: LayersIcon,
    also: ["/practice"],
    keywords: "flashcards due cards",
  },
  { href: "/mistakes", label: "Mistakes", icon: ListRestartIcon, keywords: "errors corrections" },
  { href: "/history", label: "History", icon: HistoryIcon, keywords: "past sessions activity" },
];

export function isActive(pathname: string, item: Pick<NavItem, "href" | "also">) {
  return [item.href, ...(item.also ?? [])].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}

/**
 * The navigation on the emerald column. The current page is marked with aria-current, a
 * raised emerald row and a gold edge. Links render statically first; the active state streams
 * in once the path is known.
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
    <>
      <ul className="space-y-0.5">
        {navItems.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
        ))}
      </ul>
      <h2 className="mt-6 mb-1.5 px-3 font-sans text-xs font-medium text-sidebar-muted-foreground">
        Your practice record
      </h2>
      <ul className="space-y-0.5">
        {moreNavItems.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} quiet />
        ))}
      </ul>
    </>
  );
}

function NavLink({
  item: { href, label, icon: Icon, also },
  pathname,
  onNavigate,
  quiet,
}: {
  item: NavItem;
  pathname: string | null;
  onNavigate?: () => void;
  quiet?: boolean;
}) {
  const active = pathname !== null && isActive(pathname, { href, also });
  return (
    <li>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150 focus-visible:outline-sidebar-ring",
          quiet
            ? "py-1.5 text-sidebar-muted-foreground"
            : "py-2 font-medium text-sidebar-foreground/85",
          "hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
          active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent",
        )}
      >
        {active && (
          <span
            className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-sidebar-ring"
            aria-hidden
          />
        )}
        <Icon className={cn("size-[1.125rem]", quiet && "size-4")} strokeWidth={1.75} aria-hidden />
        {label}
      </Link>
    </li>
  );
}
