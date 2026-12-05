"use client";

import {
  ChevronsUpDownIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
} from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";

import { useMounted } from "@deutschai/ui/theme-toggle";
import { Avatar, AvatarFallback } from "@deutschai/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@deutschai/ui/dropdown-menu";
import type { Me } from "@/lib/api/queries";

import { useSignOut } from "./sign-out-button";
import { useAuthUser } from "./use-auth-user";

export function initials(name: string | null | undefined, email: string | null | undefined) {
  const source = name?.trim() || email?.split("@")[0] || "";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** The account menu. In the top bar it is just the avatar (`compact`). */
export function UserMenu({ me, compact = false }: { me: Me; compact?: boolean }) {
  const { data: user } = useAuthUser();
  const { signOut } = useSignOut();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const name = me.profile?.display_name;
  const email = user?.email;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${name || email || "your account"}`}
        className={
          compact
            ? "rounded-full ring-offset-2 ring-offset-background hover:ring-2 hover:ring-secondary"
            : "flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-accent"
        }
      >
        <Avatar className={compact ? "size-9" : undefined}>
          <AvatarFallback className="bg-secondary font-semibold text-secondary-foreground">
            {initials(name, email)}
          </AvatarFallback>
        </Avatar>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{name || "Your account"}</span>
              {email && (
                <span className="block truncate text-xs text-muted-foreground">{email}</span>
              )}
            </span>
            <ChevronsUpDownIcon className="size-4 text-muted-foreground" aria-hidden />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={compact ? "end" : "start"}
        side={compact ? "bottom" : "top"}
        className="w-60"
      >
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate font-medium">{name || "Your account"}</span>
          {email && <span className="block truncate text-muted-foreground">{email}</span>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <SettingsIcon aria-hidden />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <SunIcon aria-hidden />
            Appearance
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={mounted ? theme : undefined} onValueChange={setTheme}>
              <DropdownMenuRadioItem value="light">
                <SunIcon aria-hidden />
                Light
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                <MoonIcon aria-hidden />
                Dark
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <MonitorIcon aria-hidden />
                Match device
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOutIcon aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
