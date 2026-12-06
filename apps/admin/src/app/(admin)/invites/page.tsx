"use client";

import { formatRelative } from "@deutschai/domain";
import { Alert, AlertDescription, AlertTitle } from "@deutschai/ui/alert";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { TicketIcon } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import {
  INVITE_STATUS_NAMES,
  type Invite,
  type InviteCreated,
  useCreateInvite,
  useInvites,
  useRevokeInvite,
} from "@/lib/beta-api";

/** Closed-beta invite codes (docs/LAUNCH.md). The gate itself is a runtime setting. */
export default function InvitesPage() {
  const invites = useInvites();
  const [created, setCreated] = useState<InviteCreated | null>(null);
  return (
    <>
      <PageHeader
        title="Invites"
        description="Codes that let learners into the closed beta, one per cohort. A code is shown once, when you create it. Whether a code is needed at all is the “Invite code required” switch in Settings."
      />
      <CreateInvite onCreated={setCreated} />
      {created && (
        <Alert className="mb-8" role="status">
          <TicketIcon aria-hidden />
          <AlertTitle>Code for {created.label}</AlertTitle>
          <AlertDescription className="space-y-2">
            <p className="font-mono text-lg tracking-wider text-foreground">{created.code}</p>
            <p>Copy it now: it won&apos;t be shown again.</p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(created.code)
                    .then(() => toast.success("Copied"))
                }
              >
                Copy code
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCreated(null)}>
                Done
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
      <h2 className="mb-3 font-heading text-lg font-semibold">All codes</h2>
      {invites.isPending ? (
        <Skeleton className="h-40" />
      ) : invites.isError ? (
        <ErrorState error={invites.error} onRetry={() => void invites.refetch()} />
      ) : invites.data.length === 0 ? (
        <EmptyState icon={TicketIcon} title="No invite codes yet" description="Create one above." />
      ) : (
        <InviteTable invites={invites.data} />
      )}
    </>
  );
}

function CreateInvite({ onCreated }: { onCreated: (invite: InviteCreated) => void }) {
  const id = useId();
  const create = useCreateInvite();
  const [label, setLabel] = useState("");
  const [cohort, setCohort] = useState("");
  const [maxUses, setMaxUses] = useState("50");
  const [expires, setExpires] = useState("");
  const cohortValid = /^[a-z0-9][a-z0-9-]{0,39}$/.test(cohort);
  const uses = Number(maxUses);
  const valid = label.trim() && cohortValid && Number.isInteger(uses) && uses >= 1;
  return (
    <form
      className="mb-8 grid gap-4 rounded-2xl border bg-card p-5 shadow-card sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        create.mutate(
          {
            label: label.trim(),
            cohort,
            max_uses: uses,
            expires_at: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
          },
          {
            onSuccess: (invite) => {
              onCreated(invite);
              setLabel("");
              setCohort("");
            },
            onError: (error) => toast.error(errorMessage(error)),
          },
        );
      }}
    >
      <div className="space-y-1.5 lg:col-span-2">
        <Label htmlFor={`${id}-label`}>Who it&apos;s for</Label>
        <Input
          id={`${id}-label`}
          value={label}
          maxLength={120}
          placeholder="Nursing school, Kochi, first group"
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-cohort`}>Cohort</Label>
        <Input
          id={`${id}-cohort`}
          value={cohort}
          maxLength={40}
          placeholder="kochi-nurses-1"
          aria-invalid={cohort && !cohortValid ? true : undefined}
          aria-describedby={`${id}-cohort-help`}
          onChange={(e) => setCohort(e.target.value.toLowerCase())}
        />
        <p id={`${id}-cohort-help`} className="text-xs text-muted-foreground">
          Lower-case letters, digits and dashes; groups learners on the Analytics page.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-uses`}>Uses</Label>
        <Input
          id={`${id}-uses`}
          type="number"
          min={1}
          max={10000}
          value={maxUses}
          onChange={(e) => setMaxUses(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-expires`}>Valid until (optional)</Label>
        <Input
          id={`${id}-expires`}
          type="date"
          value={expires}
          onChange={(e) => setExpires(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={!valid || create.isPending} className="lg:col-start-5">
        {create.isPending && <Spinner label="Creating" />}
        Create code
      </Button>
    </form>
  );
}

function InviteTable({ invites }: { invites: Invite[] }) {
  const revoke = useRevokeInvite();
  const [target, setTarget] = useState<Invite | null>(null);
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr className="border-b">
            <th scope="col" className="px-4 py-2 font-medium">
              Who it&apos;s for
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Cohort
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Code
            </th>
            <th scope="col" className="px-4 py-2 text-right font-medium">
              Used
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Status
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Created
            </th>
            <th scope="col" className="px-4 py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {invites.map((invite) => (
            <tr key={invite.id}>
              <td className="px-4 py-2">{invite.label}</td>
              <td className="px-4 py-2 font-mono text-xs">{invite.cohort}</td>
              <td className="px-4 py-2 font-mono text-xs">…{invite.hint}</td>
              <td className="px-4 py-2 text-right tabular-nums">
                {invite.uses} / {invite.max_uses}
              </td>
              <td className="px-4 py-2">{INVITE_STATUS_NAMES[invite.status]}</td>
              <td className="px-4 py-2 text-muted-foreground">
                {formatRelative(invite.created_at)}
              </td>
              <td className="px-4 py-2 text-right">
                {invite.status === "active" && (
                  <Button size="sm" variant="ghost" onClick={() => setTarget(invite)}>
                    Revoke
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ReasonDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={`Revoke the code for ${target?.label ?? ""}?`}
        description="Nobody new can join with it. Learners who already joined keep their access."
        confirmLabel="Revoke code"
        destructive
        busy={revoke.isPending}
        onConfirm={(reason) =>
          target &&
          revoke.mutate(
            { id: target.id, reason },
            {
              onSuccess: () => {
                setTarget(null);
                toast.success("Code revoked");
              },
              onError: (error) => toast.error(errorMessage(error)),
            },
          )
        }
      />
    </div>
  );
}
