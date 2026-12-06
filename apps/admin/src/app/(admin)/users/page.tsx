"use client";

import { formatRelative } from "@deutschai/domain";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import { Skeleton } from "@deutschai/ui/skeleton";
import { UsersIcon } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { ROLE_NAMES, type Role, useFindUsers } from "@/lib/ops-api";

const ANY = "any";

/** Find a learner or staff member (PRD CMS-FR-11). Opening one is recorded. */
export default function UsersPage() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState(ANY);
  const query = useDeferredValue(q.trim());
  const users = useFindUsers(query, role === ANY ? "" : role);
  return (
    <>
      <PageHeader
        title="Users and support"
        description="Find someone by user ID or display name, or list everyone with a role. Emails stay with the sign-in service; search by email works once the server has the Supabase service key."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="space-y-1.5">
          <Label htmlFor="user-search">User ID or name</Label>
          <Input
            id="user-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="For example: Anna, or a user ID"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-role">Role</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger id="user-role" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Anyone</SelectItem>
              {(Object.keys(ROLE_NAMES) as Role[]).map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_NAMES[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {users.isPending ? (
        <Skeleton className="h-48" />
      ) : users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : users.data.items.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title="No one found"
          description="Check the spelling, or search by user ID."
        />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card" aria-label="Users">
          {users.data.items.map((u) => (
            <li key={u.user_id}>
              <Link
                href={`/users/${u.user_id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{u.display_name ?? "No name yet"}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    {u.user_id}
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">
                  {u.roles.length ? u.roles.map((r) => ROLE_NAMES[r]).join(", ") : "Learner"}
                </span>
                {u.status !== "active" && (
                  <span className="rounded-full border border-destructive/40 px-2 py-0.5 text-xs text-destructive">
                    {u.status}
                  </span>
                )}
                <span className="text-xs text-muted-foreground">
                  {u.last_seen_at ? `Seen ${formatRelative(u.last_seen_at)}` : "Never seen"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
