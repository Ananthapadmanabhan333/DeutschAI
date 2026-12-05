"use client";

import { BellIcon, CheckCheckIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell/page-header";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { Button } from "@deutschai/ui/button";
import {
  useFewerReminders,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type Notification,
} from "@/lib/api/queries";
import { formatRelative } from "@deutschai/domain";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const list = useNotifications(unreadOnly);
  const markAll = useMarkAllNotificationsRead();
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const anyUnread = items.some((n) => !n.read_at);
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Updates about your learning, achievements and account."
        actions={
          <Button
            variant="outline"
            disabled={!anyUnread || markAll.isPending}
            onClick={() =>
              markAll.mutate(undefined, {
                onSuccess: ({ marked_read }) =>
                  toast.success(
                    marked_read === 1
                      ? "1 notification marked as read"
                      : `${marked_read} notifications marked as read`,
                  ),
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            {markAll.isPending ? <Spinner label="Saving" /> : <CheckCheckIcon aria-hidden />}
            Mark all as read
          </Button>
        }
      />
      <div
        role="group"
        aria-label="Show"
        className="mb-6 inline-flex rounded-md border bg-card p-1"
      >
        {[
          { value: false, label: "All" },
          { value: true, label: "Unread" },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={unreadOnly === option.value}
            onClick={() => setUnreadOnly(option.value)}
            className={cn(
              "h-8 rounded-sm px-3 text-sm font-medium text-muted-foreground hover:text-foreground",
              unreadOnly === option.value && "bg-secondary text-secondary-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {list.isPending ? (
        <ListSkeleton label="Loading notifications" />
      ) : list.isError ? (
        <ErrorState
          error={list.error}
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BellIcon}
          title={unreadOnly ? "You're up to date" : "No notifications yet"}
          description={
            unreadOnly
              ? "Nothing unread. Switch to All to see earlier notifications."
              : "Reminders, achievements and account updates will appear here."
          }
        />
      ) : (
        <>
          <ul className="divide-y rounded-lg border bg-card">
            {items.map((n) => (
              <NotificationRow key={n.id} notification={n} />
            ))}
          </ul>
          {list.hasNextPage && (
            <Button
              className="mt-4"
              variant="outline"
              onClick={() => void list.fetchNextPage()}
              disabled={list.isFetchingNextPage}
            >
              {list.isFetchingNextPage && <Spinner label="Loading more" />}
              Load more
            </Button>
          )}
        </>
      )}
    </>
  );
}

/** A notification's link inside the app, if it has one (never another site). */
function appPath(data: Notification["data"]): string | null {
  const url = typeof data.url === "string" ? data.url : null;
  return url && url.startsWith("/") && !url.startsWith("//") ? url : null;
}

function FewerReminders() {
  const fewer = useFewerReminders();
  return (
    <Button
      variant="link"
      size="sm"
      className="mt-1 h-auto px-0"
      disabled={fewer.isPending}
      onClick={() =>
        fewer.mutate(undefined, {
          onSuccess: (s) =>
            toast.success(
              s.frequency === "off"
                ? "Learning reminders are off"
                : "Fewer reminders: at most one every three days",
              { description: "Change this any time in Settings." },
            ),
          onError: (e) => toast.error(errorMessage(e)),
        })
      }
    >
      Fewer reminders
    </Button>
  );
}

function NotificationRow({ notification: n }: { notification: Notification }) {
  const markRead = useMarkNotificationRead();
  const unread = !n.read_at;
  const url = appPath(n.data);
  return (
    <li className="flex items-start gap-3 px-4 py-4 sm:px-5">
      <span
        className={cn(
          "mt-2 size-2 shrink-0 rounded-full",
          unread ? "bg-primary" : "bg-transparent",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className={cn("font-medium", !unread && "text-muted-foreground")}>
          {unread && <span className="sr-only">Unread: </span>}
          {url ? (
            <Link
              href={url}
              onClick={() => {
                if (unread) markRead.mutate(n.id);
                if (typeof n.data.kind === "string" && /^[a-z0-9_]{2,40}$/.test(n.data.kind))
                  track("notification_opened", { kind: n.data.kind });
              }}
              className="underline-offset-4 hover:underline"
            >
              {n.title}
            </Link>
          ) : (
            n.title
          )}
        </p>
        <p className="text-sm text-muted-foreground">{n.body}</p>
        <p className="mt-1 text-xs text-muted-foreground">{formatRelative(n.created_at)}</p>
        {n.data.kind === "daily_reminder" && <FewerReminders />}
      </div>
      {unread && (
        <Button
          variant="ghost"
          size="sm"
          disabled={markRead.isPending}
          onClick={() => markRead.mutate(n.id)}
        >
          Mark as read
        </Button>
      )}
    </li>
  );
}
