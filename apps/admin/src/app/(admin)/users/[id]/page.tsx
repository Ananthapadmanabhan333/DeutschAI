"use client";

import { formatDate, formatRelative } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ArrowLeftIcon, DownloadIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";

import { BillingCard } from "@/components/billing-card";
import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { can, useMe } from "@/lib/admin-api";
import {
  ROLE_NAMES,
  type AdminUser,
  type Role,
  type SupportOverview,
  exportUserData,
  useAdminUser,
  useDeleteAccount,
  useSetRole,
  useSetStatus,
  useSupportOverview,
} from "@/lib/ops-api";

const READINESS: Record<string, string> = {
  no_evidence: "No mock yet",
  not_ready: "Not ready yet",
  getting_close: "Getting close",
  practice_ready: "Practice-ready",
};

/**
 * One person in one place for support (PRD CMS-FR-11): account and roles, learning activity,
 * practice and reminders, exam plan, consents, AI reports, plan and billing. Opening it
 * and every action on it are recorded in the audit log.
 */
export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const user = useAdminUser(id);
  const overview = useSupportOverview(id);
  if (user.isPending) return <Skeleton className="h-96" />;
  if (user.isError) return <ErrorState error={user.error} onRetry={() => void user.refetch()} />;
  const u = user.data;
  return (
    <>
      <Link
        href="/users"
        className="mb-4 inline-flex min-h-6 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden /> Users and support
      </Link>
      <PageHeader
        title={u.profile?.display_name ?? "No name yet"}
        description={
          <span className="space-y-0.5">
            <span className="block font-mono text-xs">{u.user_id}</span>
            {overview.data?.email && <span className="block">{overview.data.email}</span>}
            <span className="block text-sm">
              Joined {formatDate(u.created_at)},{" "}
              {u.last_seen_at ? `last seen ${formatRelative(u.last_seen_at)}` : "never seen"}.{" "}
              {u.status === "active" ? "Active." : `Account ${u.status}.`}
            </span>
          </span>
        }
        actions={
          <Actions
            user={u}
            canManage={can(me.data, "users:manage")}
            canExport={can(me.data, "users:export")}
            canDelete={can(me.data, "users:delete")}
          />
        }
      />
      <p className="mb-6 max-w-prose text-sm text-muted-foreground">
        Opening this page is recorded in the audit log, as is every change, export and deletion.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {can(me.data, "roles:manage") && <RolesCard user={u} />}
        {overview.isPending ? (
          <Skeleton className="h-48" />
        ) : overview.isError ? (
          <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
        ) : (
          <OverviewCards o={overview.data} />
        )}
        {can(me.data, "billing:read") && (
          <BillingCard id={id} canManage={can(me.data, "billing:manage")} />
        )}
      </div>
    </>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  const headingId = `card-${title.toLowerCase().replaceAll(" ", "-")}`;
  return (
    <section
      aria-labelledby={headingId}
      className="space-y-3 rounded-2xl border bg-card p-6 shadow-card"
    >
      <h2 id={headingId} className="font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OverviewCards({ o }: { o: SupportOverview }) {
  const p = o.account.profile;
  const e = o.engagement;
  return (
    <>
      <Card title="Learning goal">
        {p ? (
          <Facts
            rows={[
              ["Level now and target", `${p.current_level ?? "?"} → ${p.target_level ?? "?"}`],
              ["Exam", p.target_exam ?? "None chosen"],
              ["Exam date", p.exam_date ? formatDate(p.exam_date) : "None"],
              ["Daily goal", `${p.daily_goal_minutes} minutes`],
              ["Explanations in", p.explanation_language],
              ["Time zone", p.timezone],
            ]}
          />
        ) : (
          <p className="text-sm text-muted-foreground">No profile yet (onboarding not finished).</p>
        )}
      </Card>
      <Card title="Learning activity">
        <Facts
          rows={[
            ["Lessons completed", o.learning.lessons_completed],
            ["Exercises handed in", o.learning.exercises_submitted],
            ["Review cards", `${o.learning.cards_total} (${o.learning.cards_due} due)`],
            ["Open mistakes", o.learning.open_mistakes],
          ]}
        />
      </Card>
      <Card title="Practice and reminders">
        <Facts
          rows={[
            ["Today", `${e.today_minutes} of ${e.goal_minutes} minutes`],
            ["Streak", `${e.streak_current} days (longest ${e.streak_longest})`],
            ["Days practised, last 30", e.active_days_30],
            ["Last practice", e.last_active ? formatDate(e.last_active) : "Never"],
            ["XP", e.xp_total.toLocaleString("en")],
            ["Milestones", e.milestones],
            ["Reminders", e.reminder_frequency],
            ["Phones with notifications", e.push_devices],
          ]}
        />
      </Card>
      <Card title="Exam preparation">
        {o.exam ? (
          <Facts
            rows={[
              ["Exam", o.exam.exam],
              ["Days left", o.exam.days_left ?? "No date"],
              ...Object.entries(o.exam.modules).map(
                ([title, status]) => [title, READINESS[status] ?? status] as [string, string],
              ),
            ]}
          />
        ) : (
          <p className="text-sm text-muted-foreground">No exam plan.</p>
        )}
      </Card>
      <Card title="Consents">
        <Facts
          rows={[
            [
              "Voice processing",
              o.speech_consent
                ? `${o.speech_consent.processing ? "Allowed" : "Refused"} (version ${o.speech_consent.version}, ${formatDate(o.speech_consent.updated_at)})`
                : "Not asked yet",
            ],
            [
              "Keep recordings",
              o.speech_consent ? (o.speech_consent.keep_recordings ? "Yes" : "No") : "–",
            ],
          ]}
        />
      </Card>
      <Card title="Reports on AI answers">
        {Object.keys(o.reports).length === 0 ? (
          <p className="text-sm text-muted-foreground">None.</p>
        ) : (
          <Facts rows={Object.entries(o.reports).map(([s, n]) => [s.replaceAll("_", " "), n])} />
        )}
      </Card>
    </>
  );
}

function RolesCard({ user }: { user: AdminUser }) {
  const setRole = useSetRole(user.user_id);
  const [pending, setPending] = useState<{ role: Role; grant: boolean } | null>(null);
  return (
    <Card title="Staff roles">
      <fieldset className="space-y-2" aria-labelledby="card-staff-roles">
        {(Object.keys(ROLE_NAMES) as Role[]).map((role) => {
          const has = user.roles.includes(role);
          return (
            <div key={role} className="flex min-h-8 items-center gap-3">
              <Checkbox
                id={`role-${role}`}
                checked={has}
                onCheckedChange={() => setPending({ role, grant: !has })}
              />
              <Label htmlFor={`role-${role}`} className="font-normal">
                {ROLE_NAMES[role]}
              </Label>
            </div>
          );
        })}
      </fieldset>
      <p className="text-xs text-muted-foreground">
        Changes apply at the next request. Staff tools also need a second sign-in factor.
      </p>
      <ReasonDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={
          pending ? `${pending.grant ? "Give" : "Remove"} the ${ROLE_NAMES[pending.role]} role` : ""
        }
        description="Say why, for the audit log."
        confirmLabel={pending?.grant ? "Give role" : "Remove role"}
        destructive={pending ? !pending.grant : false}
        busy={setRole.isPending}
        onConfirm={(reason) =>
          pending &&
          setRole.mutate(
            { ...pending, reason },
            {
              onSuccess: () => {
                toast.success(pending.grant ? "Role given" : "Role removed");
                setPending(null);
              },
              onError: (e) => toast.error(errorMessage(e)),
            },
          )
        }
      />
    </Card>
  );
}

function Actions({
  user,
  canManage,
  canExport,
  canDelete,
}: {
  user: AdminUser;
  canManage: boolean;
  canExport: boolean;
  canDelete: boolean;
}) {
  const setStatus = useSetStatus(user.user_id);
  const remove = useDeleteAccount(user.user_id);
  const router = useRouter();
  const [dialog, setDialog] = useState<"suspend" | "reactivate" | "export" | "delete" | null>(null);
  const [exporting, setExporting] = useState(false);
  const suspended = user.status !== "active";
  const staff = user.roles.length > 0;
  if (!canManage && !canExport && !canDelete) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {canExport && (
        <Button variant="outline" onClick={() => setDialog("export")}>
          <DownloadIcon aria-hidden />
          Export data
        </Button>
      )}
      {canManage && (
        <Button
          variant={suspended ? "outline" : "destructive"}
          onClick={() => setDialog(suspended ? "reactivate" : "suspend")}
        >
          {suspended ? "Reactivate account" : "Suspend account"}
        </Button>
      )}
      {canDelete && (
        <Button
          variant="destructive"
          disabled={staff}
          title={staff ? "Remove their staff roles first" : undefined}
          onClick={() => setDialog("delete")}
        >
          Delete account
        </Button>
      )}
      <ReasonDialog
        open={dialog === "delete"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Delete this account"
        description="For a deletion request from the account holder. Everything stored about them is deleted, with their sign-in; a renewing web plan is cancelled; invoices are kept without the link to them. It can't be undone. Export their data first if they asked for a copy."
        confirmLabel="Delete account"
        confirmText={user.user_id}
        confirmHint="Paste their user ID to confirm"
        destructive
        busy={remove.isPending}
        onConfirm={(reason) =>
          remove.mutate(reason, {
            onSuccess: () => {
              toast.success("Account deleted");
              setDialog(null);
              router.replace("/users");
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
      <ReasonDialog
        open={dialog === "export"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Export everything stored about this person"
        description="A JSON file with every table that holds their data. Use it for a data-access request; store and send it securely."
        confirmLabel="Export"
        busy={exporting}
        onConfirm={async (reason) => {
          setExporting(true);
          try {
            await exportUserData(user.user_id, reason);
            toast.success("Export downloaded");
            setDialog(null);
          } catch (e) {
            toast.error(errorMessage(e));
          } finally {
            setExporting(false);
          }
        }}
      />
      <ReasonDialog
        open={dialog === "suspend" || dialog === "reactivate"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog === "suspend" ? "Suspend this account" : "Reactivate this account"}
        description={
          dialog === "suspend"
            ? "They can't use DeutschAI until reactivated. Their data stays."
            : "They can use DeutschAI again straight away."
        }
        confirmLabel={dialog === "suspend" ? "Suspend" : "Reactivate"}
        destructive={dialog === "suspend"}
        busy={setStatus.isPending}
        onConfirm={(reason) =>
          setStatus.mutate(
            { status: dialog === "suspend" ? "suspended" : "active", reason },
            {
              onSuccess: () => {
                toast.success(dialog === "suspend" ? "Account suspended" : "Account reactivated");
                setDialog(null);
              },
              onError: (e) => toast.error(errorMessage(e)),
            },
          )
        }
      />
    </div>
  );
}
