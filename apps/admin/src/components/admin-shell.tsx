"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";
import { useQueryClient } from "@tanstack/react-query";
import {
  AudioLinesIcon,
  BarChart3Icon,
  BookOpenIcon,
  ClipboardCheckIcon,
  CpuIcon,
  CreditCardIcon,
  FileCheck2Icon,
  FlagIcon,
  ReceiptIcon,
  GraduationCapIcon,
  LanguagesIcon,
  LogOutIcon,
  MessageSquareIcon,
  ScrollTextIcon,
  SlidersHorizontalIcon,
  SpellCheckIcon,
  TicketIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { MfaGate } from "@/components/mfa-gate";
import { can, useMe, type Me } from "@/lib/admin-api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const CONTENT = "content:read_all";
const nav = [
  { href: "/", label: "Review queue", icon: ClipboardCheckIcon, permission: CONTENT },
  { href: "/courses", label: "Courses", icon: BookOpenIcon, permission: CONTENT },
  { href: "/grammar", label: "Grammar", icon: SpellCheckIcon, permission: CONTENT },
  { href: "/vocabulary", label: "Vocabulary", icon: LanguagesIcon, permission: CONTENT },
  { href: "/audio", label: "Recordings", icon: AudioLinesIcon, permission: CONTENT },
  { href: "/exams", label: "Exam papers", icon: GraduationCapIcon, permission: CONTENT },
  { href: "/mock-orals", label: "Mock orals", icon: VideoIcon, permission: "exams:checkpoints" },
  {
    href: "/exam-results",
    label: "Exam results",
    icon: FileCheck2Icon,
    permission: "exams:results",
  },
  { href: "/users", label: "Users and support", icon: UsersIcon, permission: "users:read" },
  { href: "/reports", label: "AI reports", icon: FlagIcon, permission: "quality:review" },
  { href: "/feedback", label: "Feedback", icon: MessageSquareIcon, permission: "feedback:triage" },
  { href: "/invites", label: "Invites", icon: TicketIcon, permission: "beta:manage" },
  { href: "/analytics", label: "Analytics", icon: BarChart3Icon, permission: "analytics:read" },
  { href: "/ai-usage", label: "AI usage", icon: CpuIcon, permission: "ai:read_usage" },
  {
    href: "/billing/plans",
    label: "Plans and prices",
    icon: CreditCardIcon,
    permission: "billing:read",
  },
  { href: "/billing/refunds", label: "Refunds", icon: ReceiptIcon, permission: "billing:read" },
  {
    href: "/settings",
    label: "Settings",
    icon: SlidersHorizontalIcon,
    permission: "config:manage",
  },
  { href: "/audit", label: "Audit log", icon: ScrollTextIcon, permission: "audit:read" },
];

/** Staff with any of these may use the admin app; each sees only the sections they can use. */
const STAFF = [...new Set(nav.map((item) => item.permission))];

export function navFor(me: Me | undefined) {
  return nav.filter((item) => can(me, item.permission));
}

function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return async () => {
    await createSupabaseBrowserClient()?.auth.signOut();
    queryClient.clear();
    router.replace("/sign-in");
    router.refresh();
  };
}

/** The staff frame. Accounts without content permissions see why, and can sign out. */
export function AdminShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const signOut = useSignOut();
  const allowed = STAFF.some((p) => can(me.data, p));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="bg-sidebar px-3 py-4 text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex items-center justify-between px-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-sidebar-ring"
          >
            <FlagMark />
            <span className="leading-tight">
              <span className="block font-heading text-lg font-semibold">DeutschAI</span>
              <span className="block text-xs text-sidebar-muted-foreground">Admin</span>
            </span>
          </Link>
          <ThemeToggle className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground" />
        </div>
        <nav
          aria-label="Main"
          className="sidebar-scroll mt-4 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-1 lg:flex-col lg:overflow-y-auto"
        >
          {/* The current page is only known in the browser, so the static shell shows plain links. */}
          <Suspense fallback={<NavLinks pathname={null} items={navFor(me.data)} />}>
            <CurrentNavLinks />
          </Suspense>
        </nav>
        <div className="mt-4 hidden space-y-2 px-2 lg:block">
          {me.data && (
            <p className="text-xs text-sidebar-muted-foreground">
              Roles: {me.data.roles.length ? me.data.roles.join(", ").replaceAll("_", " ") : "none"}
            </p>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
            onClick={() => void signOut()}
          >
            <LogOutIcon aria-hidden />
            Sign out
          </Button>
        </div>
      </aside>
      <main id="main" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 lg:py-10">
        {me.isPending ? (
          <div className="space-y-4" aria-busy="true">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : me.isError ? (
          <ErrorState
            title="Your account didn't load"
            error={me.error}
            onRetry={() => void me.refetch()}
          />
        ) : !allowed ? (
          <div className="max-w-lg space-y-4">
            <h1 className="text-2xl font-semibold">This account has no staff access</h1>
            <p className="text-muted-foreground">
              Ask an administrator for a staff role (content editor or reviewer, examiner, support,
              AI-quality reviewer or finance), then sign in again.
            </p>
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        ) : null}
        {allowed && (
          <MfaGate>
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>{children}</Suspense>
          </MfaGate>
        )}
      </main>
    </div>
  );
}

function CurrentNavLinks() {
  const me = useMe();
  return <NavLinks pathname={usePathname()} items={navFor(me.data)} />;
}

/** The main links; the current page is marked once the URL is known. */
function NavLinks({ pathname, items = nav }: { pathname: string | null; items?: typeof nav }) {
  return items.map(({ href, label, icon: Icon }) => {
    const active =
      pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-sidebar-ring",
          active &&
            "bg-sidebar-accent text-sidebar-accent-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-sidebar-ring",
        )}
      >
        <Icon className="size-4" aria-hidden />
        {label}
      </Link>
    );
  });
}

/** The flag coin from the learner app's logo, rounded with CSS (no SVG ids). */
function FlagMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-7 shrink-0 overflow-hidden rounded-full" aria-hidden>
      <rect width="24" height="8" y="0" fill="#1D1D1B" />
      <rect width="24" height="8" y="8" fill="#C8202F" />
      <rect width="24" height="8" y="16" fill="#E9B934" />
    </svg>
  );
}
