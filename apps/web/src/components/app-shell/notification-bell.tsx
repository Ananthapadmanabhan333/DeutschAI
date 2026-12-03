"use client";

import { BellIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@deutschai/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@deutschai/ui/dropdown-menu";
import { useMarkNotificationRead, useUnreadNotifications } from "@/lib/api/queries";
import { formatRelative } from "@deutschai/domain";

/** Header bell: unread count, the latest unread notifications, and a link to all of them. */
export function NotificationBell() {
  const unread = useUnreadNotifications();
  const markRead = useMarkNotificationRead();
  const items = unread.data?.items ?? [];
  const count = items.length;
  const countLabel = unread.data?.next_cursor ? `${count}+` : String(count);
  const label = count ? `Notifications, ${countLabel} unread` : "Notifications";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} className="relative">
          <BellIcon aria-hidden />
          {count > 0 && (
            <span
              className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[0.625rem] leading-4 font-semibold text-primary-foreground"
              aria-hidden
            >
              {countLabel}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {count === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">You&apos;re up to date.</p>
        ) : (
          items.slice(0, 5).map((n) => (
            <DropdownMenuItem
              key={n.id}
              onSelect={() => markRead.mutate(n.id)}
              className="flex-col items-start gap-0.5"
            >
              <span className="font-medium">{n.title}</span>
              <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
              <span className="text-xs text-muted-foreground">{formatRelative(n.created_at)}</span>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/notifications" className="justify-center font-medium text-primary">
            See all notifications
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
