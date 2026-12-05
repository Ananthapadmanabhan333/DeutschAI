"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@deutschai/ui/sheet";
import { ApiError } from "@/lib/api/client";
import { useMe } from "@/lib/api/queries";

import { AppSearch } from "./app-search";
import { BottomNav } from "./bottom-nav";
import { NavList } from "./nav-items";
import { NotificationBell } from "./notification-bell";
import { SignOutButton, useSignOut } from "./sign-out-button";
import { UpgradeCard } from "./upgrade-card";
import { UserMenu } from "./user-menu";
import { AnalyticsTracker } from "@/components/analytics/analytics-provider";
import { FeedbackDialog } from "@/components/beta/feedback-dialog";

/**
 * The signed-in learner's frame (docs/DESIGN_SYSTEM.md, "App shell"): an emerald navigation
 * column on large screens; on smaller ones a top bar, a bottom bar with the four most-used
 * places and a menu sheet with everything. The top bar holds search, notifications and the
 * account menu. It loads the account once and sends learners without a profile, or without
 * an invite during the closed beta, to onboarding.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const me = useMe();
  const { signOut } = useSignOut();
  const [menuOpen, setMenuOpen] = useState(false);
  const needsOnboarding = me.data && (!me.data.profile || me.data.access === "invite_required");
  const sessionExpired = me.error instanceof ApiError && me.error.status === 401;

  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [needsOnboarding, router]);
  useEffect(() => {
    if (sessionExpired) void signOut();
  }, [sessionExpired, signOut]);

  if (me.isError) {
    const suspended = me.error instanceof ApiError && me.error.code === "account_suspended";
    return (
      <main
        id="main"
        className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5"
      >
        <Logo href="/dashboard" />
        <ErrorState
          title={suspended ? "Your account is suspended" : "Your account didn't load"}
          error={me.error}
          onRetry={suspended ? undefined : () => void me.refetch()}
          retrying={me.isFetching}
        />
        <SignOutButton variant="outline" className="self-start" />
      </main>
    );
  }

  const account = me.data && !needsOnboarding ? me.data : null;

  // The frame and {children} always render, so every page has a static shell; pages show
  // their own skeletons until the account has loaded.
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-sidebar px-3 pt-6 pb-4 text-sidebar-foreground lg:flex">
        <Logo href="/dashboard" onDark className="px-3" />
        <nav aria-label="Main" className="sidebar-scroll mt-8 min-h-0 flex-1 overflow-y-auto pr-1">
          <NavList />
        </nav>
        <div className="mt-4 space-y-2">
          {/* On short screens the navigation needs the room. */}
          {account && <UpgradeCard className="[@media(max-height:60rem)]:hidden" />}
          {account && (
            <FeedbackDialog className="w-full justify-start text-sidebar-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground" />
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-8">
            <Logo href="/dashboard" className="lg:hidden" />
            <div className="ml-auto flex flex-1 justify-end lg:ml-0 lg:justify-start">
              <AppSearch />
            </div>
            <div className="flex items-center gap-1.5 lg:ml-auto">
              {account ? (
                <>
                  <NotificationBell />
                  <UserMenu me={account} compact />
                </>
              ) : (
                <Skeleton className="size-9 rounded-full" />
              )}
            </div>
          </div>
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-8 lg:pt-8 lg:pb-16"
        >
          {/* Pages read route params; Suspense keeps the frame static while they resolve. */}
          <Suspense fallback={<PageSkeleton />}>
            {account && <AnalyticsTracker />}
            {children}
          </Suspense>
        </main>
      </div>

      <BottomNav onOpenMenu={() => setMenuOpen(true)} menuOpen={menuOpen} />
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="w-[min(20rem,88vw)] gap-0 border-sidebar-border bg-sidebar p-3 text-sidebar-foreground [&>button]:text-sidebar-foreground"
        >
          <SheetHeader className="px-3">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">Go to another part of DeutschAI</SheetDescription>
            <Logo href="/dashboard" onDark />
          </SheetHeader>
          <nav aria-label="Main" className="sidebar-scroll mt-4 min-h-0 flex-1 overflow-y-auto">
            <NavList onNavigate={() => setMenuOpen(false)} />
          </nav>
          <div className="mt-3 space-y-2">
            {account && <UpgradeCard onNavigate={() => setMenuOpen(false)} />}
            {account && (
              <FeedbackDialog className="w-full justify-start text-sidebar-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground" />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** Placeholder for a page while the account loads. */
export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Loading
      </span>
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-40 w-full" />
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </div>
  );
}
