"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@deutschai/ui/alert";
import { Button } from "@deutschai/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@deutschai/ui/dialog";
import { errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Spinner } from "@deutschai/ui/spinner";
import { useDeleteAccount, useDeletionPreview, type DeletionPreview } from "@/lib/api/account";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/** The word the learner types to confirm. Kept in English with the rest of the interface. */
export const CONFIRM_WORD = "DELETE";

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function Consequences({ preview }: { preview: DeletionPreview }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm">
      <li>
        Your progress, mistakes, vocabulary, writing, recordings, tutor conversations, exam results
        and settings are deleted, along with your sign-in.
      </li>
      {preview.plan_name && (
        <li>
          {preview.renewal_cancelled
            ? `Your ${preview.plan_name} plan stops renewing, so nothing more is charged.`
            : `Your ${preview.plan_name} plan ends with the account.`}{" "}
          Deleting doesn&apos;t refund the time left
          {preview.access_until ? ` (until ${day(preview.access_until)})` : ""}; if you want a
          refund, ask for it in Plan and billing first.
        </li>
      )}
      {preview.invoices_kept > 0 && (
        <li>
          {preview.invoices_kept === 1 ? "Your invoice is" : "Your invoices are"} kept, without your
          account, because tax law requires it.
        </li>
      )}
      <li>This can&apos;t be undone. You can sign up again later with a new account.</li>
    </ul>
  );
}

function Blocked({ preview }: { preview: DeletionPreview }) {
  if (preview.blocked_reason === "staff_account") {
    return (
      <Alert>
        <AlertTitle>Staff accounts can&apos;t be deleted here</AlertTitle>
        <AlertDescription>Ask an admin to remove your staff roles first.</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert>
      <AlertTitle>Cancel your plan in Google Play first</AlertTitle>
      <AlertDescription>
        <p>
          It renews through Google Play, which we can&apos;t stop for you. Cancel it there, then
          come back to delete your account.
        </p>
        {preview.store_manage_url && (
          <a
            href={preview.store_manage_url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block font-medium underline underline-offset-4"
          >
            Open Google Play subscriptions
          </a>
        )}
      </AlertDescription>
    </Alert>
  );
}

/** Settings → Account → Delete account: shows what happens, asks for the word, deletes, then
 * signs out on this device (the server has already ended every session). */
export function DeleteAccount() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const preview = useDeletionPreview(open);
  const remove = useDeleteAccount();
  const queryClient = useQueryClient();
  const router = useRouter();

  const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD;

  async function onDelete() {
    try {
      await remove.mutateAsync();
    } catch (e) {
      toast.error(errorMessage(e));
      void preview.refetch();
      return;
    }
    // The sign-in user is gone, so the sign-out request may fail; the local session is
    // cleared either way.
    await createSupabaseBrowserClient()
      ?.auth.signOut({ scope: "local" })
      .catch(() => undefined);
    queryClient.clear();
    localStorage.removeItem("deutschai.billing.state");
    toast.success("Your account has been deleted.");
    router.replace("/");
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setTyped("");
      }}
    >
      <DialogTrigger asChild>
        <Button variant="destructive">Delete account</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>Everything DeutschAI keeps about you goes with it.</DialogDescription>
        </DialogHeader>
        {preview.isPending ? (
          <Spinner label="Checking your account" />
        ) : preview.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(preview.error)}
          </p>
        ) : preview.data.can_delete ? (
          <div className="space-y-5">
            <Consequences preview={preview.data} />
            <div className="space-y-2">
              <Label htmlFor={`${id}-confirm`}>Type {CONFIRM_WORD} to confirm</Label>
              <Input
                id={`${id}-confirm`}
                value={typed}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
          </div>
        ) : (
          <Blocked preview={preview.data} />
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Keep my account</Button>
          </DialogClose>
          {preview.data?.can_delete && (
            <Button
              variant="destructive"
              disabled={!confirmed || remove.isPending}
              onClick={() => void onDelete()}
            >
              {remove.isPending && <Spinner label="Deleting" />}
              Delete my account
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
