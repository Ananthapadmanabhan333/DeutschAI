import { formatRelative } from "@deutschai/domain";
import { useRouter } from "expo-router";
import { Bell, CheckCheck } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/button";
import { FilterChip } from "@/components/ui/filter-chip";
import { List } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { EmptyView, ErrorView, Skeleton, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { appRoute } from "@/lib/app-route";
import {
  useFewerReminders,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type Notification,
} from "@/lib/queries";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";

export default function NotificationsScreen() {
  const toast = useToast();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const list = useNotifications(unreadOnly);
  const markAll = useMarkAllNotificationsRead();
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Screen refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="flex-row gap-2">
          <FilterChip label="All" active={!unreadOnly} onPress={() => setUnreadOnly(false)} />
          <FilterChip label="Unread" active={unreadOnly} onPress={() => setUnreadOnly(true)} />
        </View>
        <Button
          label="Mark all as read"
          variant="ghost"
          size="sm"
          icon={CheckCheck}
          disabled={!items.some((n) => !n.read_at)}
          loading={markAll.isPending}
          onPress={() =>
            markAll.mutate(undefined, {
              onSuccess: ({ marked_read }) =>
                toast(
                  marked_read === 1
                    ? "1 notification marked as read"
                    : `${marked_read} notifications marked as read`,
                ),
              onError: (e) => toast(errorMessage(e), "error"),
            })
          }
        />
      </View>
      {list.isPending ? (
        <Skeleton className="h-40" />
      ) : list.isError ? (
        <ErrorView
          error={list.error}
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyView
          icon={Bell}
          title={unreadOnly ? "You're up to date" : "No notifications yet"}
          description={
            unreadOnly
              ? "Nothing unread. Choose All to see earlier notifications."
              : "Reminders, achievements and account updates will appear here."
          }
        />
      ) : (
        <>
          <List>
            {items.map((n, index) => (
              <NotificationRow key={n.id} notification={n} first={index === 0} />
            ))}
          </List>
          {list.hasNextPage && (
            <Button
              label="Load more"
              variant="outline"
              onPress={() => void list.fetchNextPage()}
              loading={list.isFetchingNextPage}
            />
          )}
        </>
      )}
    </Screen>
  );
}

function NotificationRow({
  notification: n,
  first,
}: {
  notification: Notification;
  first: boolean;
}) {
  const router = useRouter();
  const markRead = useMarkNotificationRead();
  const unread = !n.read_at;
  const path = appRoute(n.data.url);
  return (
    <Pressable
      accessibilityRole={path ? "link" : "button"}
      accessibilityLabel={`${unread ? "Unread: " : ""}${n.title}. ${n.body}`}
      accessibilityHint={path ? "Opens it" : unread ? "Marks it as read" : undefined}
      disabled={!unread && !path}
      onPress={() => {
        if (unread) markRead.mutate(n.id);
        if (typeof n.data.kind === "string" && /^[a-z0-9_]{2,40}$/.test(n.data.kind))
          track("notification_opened", { kind: n.data.kind });
        if (path) router.push(path as never);
      }}
      className={cn("flex-row gap-3 p-4 active:bg-accent", !first && "border-t border-border")}
    >
      <View className={cn("mt-2 h-2 w-2 rounded-full", unread ? "bg-primary" : "bg-transparent")} />
      <View className="flex-1 gap-0.5">
        <Text variant="body" className={cn("font-medium", !unread && "text-muted-foreground")}>
          {n.title}
        </Text>
        <Text variant="muted">{n.body}</Text>
        <Text variant="caption">{formatRelative(n.created_at)}</Text>
        {n.data.kind === "daily_reminder" && <FewerReminders />}
      </View>
    </Pressable>
  );
}

/** One tap: fewer learning reminders (every third day at most; off when already fewer). */
function FewerReminders() {
  const toast = useToast();
  const fewer = useFewerReminders();
  return (
    <Button
      label="Fewer reminders"
      variant="ghost"
      size="sm"
      className="self-start px-0"
      loading={fewer.isPending}
      onPress={() =>
        fewer.mutate(undefined, {
          onSuccess: (s) =>
            toast(
              s.frequency === "off"
                ? "Learning reminders are off. Change this in Settings."
                : "Fewer reminders: at most one every three days.",
            ),
          onError: (e) => toast(errorMessage(e), "error"),
        })
      }
    />
  );
}
