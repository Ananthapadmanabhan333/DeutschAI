"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";
import { useQueryClient } from "@tanstack/react-query";
import {
  AudioLinesIcon,
  BookOpenIcon,
  ClipboardCheckIcon,
  LanguagesIcon,
  LogOutIcon,
  SpellCheckIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { can, useMe } from "@/lib/admin-api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/", label: "Review queue", icon: ClipboardCheckIcon },
  { href: "/courses", label: "Courses", icon: BookOpenIcon },
  { href: "/grammar", label: "Grammar", icon: SpellCheckIcon },
  { href: "/vocabulary", label: "Vocabulary", icon: LanguagesIcon },
  { href: "/audio", label: "Recordings", icon: AudioLinesIcon },
];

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
  const allowed = can(me.data, "content:read_all");

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="border-b bg-card px-3 py-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-2">
          <Link href="/" className="font-heading text-lg font-semibold">
            DeutschAI Admin
          </Link>
          <ThemeToggle />
        </div>
        <nav
          aria-label="Main"
          className="mt-4 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-1 lg:flex-col"
        >
          {/* The current page is only known in the browser, so the static shell shows plain links. */}
          <Suspense fallback={<NavLinks pathname={null} />}>
            <CurrentNavLinks />
          </Suspense>
        </nav>
        <div className="mt-4 hidden space-y-2 px-2 lg:block">
          {me.data && (
            <p className="text-xs text-muted-foreground">
              Roles: {me.data.roles.length ? me.data.roles.join(", ").replaceAll("_", " ") : "none"}
            </p>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={() => void signOut()}
          >
            <LogOutIcon aria-hidden />
            Sign out
          </Button>
        </div>
      </aside>
      <main id="main" className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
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
            <h1 className="text-2xl font-semibold">This account has no content access</h1>
            <p className="text-muted-foreground">
              Ask an administrator to give you the content editor or content reviewer role, then
              sign in again.
            </p>
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        ) : null}
        <div hidden={!allowed}>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>{children}</Suspense>
        </div>
      </main>
    </div>
  );
}

function CurrentNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

/** The main links; the current page is marked once the URL is known. */
function NavLinks({ pathname }: { pathname: string | null }) {
  return nav.map(({ href, label, icon: Icon }) => {
    const active =
      pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground",
          active && "bg-secondary text-secondary-foreground",
        )}
      >
        <Icon className="size-4" aria-hidden />
        {label}
      </Link>
    );
  });
}
