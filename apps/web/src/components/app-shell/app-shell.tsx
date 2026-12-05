"use client";

import { MenuIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Button } from "@deutschai/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@deutschai/ui/sheet";
import { ApiError } from "@/lib/api/client";
import { useMe } from "@/lib/api/queries";

import { NavList } from "./nav-items";
import { NotificationBell } from "./notification-bell";
import { SignOutButton, useSignOut } from "./sign-out-button";
import { UserMenu } from "./user-menu";
import { AnalyticsTracker } from "@/components/analytics/analytics-provider";
import { FeedbackDialog } from "@/components/beta/feedback-dialog";

/**
 * The signed-in learner's frame: sidebar on large screens, a top bar with a menu sheet on
 * small ones. It loads the account once and sends learners without a profile, or without an
 * invite during the closed beta, to onboarding.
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
  const userMenu = account ? <UserMenu me={account} /> : <Skeleton className="h-12 w-full" />;

  // The frame and {children} always render, so every page has a static shell; pages show
  // their own skeletons until the account has loaded.
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card px-3 py-5 lg:flex">
        <Logo href="/dashboard" className="px-3" />
        <nav aria-label="Main" className="mt-8 min-h-0 flex-1 overflow-y-auto">
          <NavList />
        </nav>
        {account && <FeedbackDialog className="mb-2 w-full justify-start" />}
        {userMenu}
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur sm:px-6 lg:justify-end lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <MenuIcon aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 gap-0 p-3">
              <SheetHeader className="px-3">
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription className="sr-only">
                  Go to another part of DeutschAI
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Main" className="mt-4 min-h-0 flex-1 overflow-y-auto">
                <NavList onNavigate={() => setMenuOpen(false)} />
              </nav>
              {account && <FeedbackDialog className="mb-2 w-full justify-start" />}
              {userMenu}
            </SheetContent>
          </Sheet>
          <Logo href="/dashboard" className="lg:hidden" />
          <div className="ml-auto lg:ml-0">{account && <NotificationBell />}</div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 pt-6 pb-16 sm:px-8 lg:pt-2">
          {/* Pages read route params; Suspense keeps the frame static while they resolve. */}
          <Suspense fallback={<PageSkeleton />}>
            {account && <AnalyticsTracker />}
            {children}
          </Suspense>
        </main>
      </div>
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
