"use client";

import { errorMessage } from "@deutschai/ui/error-state";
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
import { Label } from "@deutschai/ui/label";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";

import {
  can,
  useLifecycle,
  useMe,
  useRemove,
  type ContentType,
  type LifecycleAction,
} from "@/lib/admin-api";

interface Item {
  id: string;
  status: string;
  submitted_at?: string | null;
}

const DONE: Record<LifecycleAction, string> = {
  submit: "Submitted for review",
  publish: "Published",
  archive: "Archived",
};

/**
 * The workflow buttons for one item, shown only to people allowed to use them:
 * editors submit drafts for review; reviewers publish (with a note) and archive.
 */
export function LifecycleActions({
  type,
  item,
  label,
  onDeleted,
}: {
  type: ContentType;
  item: Item;
  label: string;
  onDeleted?: () => void;
}) {
  const { data: me } = useMe();
  const lifecycle = useLifecycle(type, item.id);
  const remove = useRemove(type);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const isDraft = item.status === "draft";

  function run(action: LifecycleAction, extra?: { note?: string }) {
    lifecycle.mutate(
      { action, ...extra },
      {
        onSuccess: () => {
          toast.success(DONE[action]);
          setOpen(false);
          setNote("");
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {isDraft && !item.submitted_at && can(me, "content:write") && (
        <Button
          size="sm"
          variant="outline"
          disabled={lifecycle.isPending}
          onClick={() => run("submit")}
        >
          Submit for review<span className="sr-only">: {label}</span>
        </Button>
      )}
      {isDraft && item.submitted_at && can(me, "content:publish") && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              Review and publish<span className="sr-only">: {label}</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Publish {label}?</DialogTitle>
              <DialogDescription>
                Learners will see it once its course, chapter and lesson are published too.
                Questions can&apos;t be changed after an exercise is published.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor={`note-${item.id}`}>Review note</Label>
              <Textarea
                id={`note-${item.id}`}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="For example: German checked by a qualified DaF teacher."
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button disabled={lifecycle.isPending} onClick={() => run("publish", { note })}>
                {lifecycle.isPending && <Spinner label="Publishing" />}
                Publish
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {item.status === "published" && can(me, "content:publish") && (
        <Button
          size="sm"
          variant="outline"
          disabled={lifecycle.isPending}
          onClick={() => run("archive")}
        >
          Archive<span className="sr-only">: {label}</span>
        </Button>
      )}
      {isDraft && can(me, "content:write") && onDeleted && (
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive"
          disabled={remove.isPending}
          onClick={() =>
            remove.mutate(item.id, {
              onSuccess: () => {
                toast.success("Deleted");
                onDeleted();
              },
              onError: (e) => toast.error(errorMessage(e)),
            })
          }
        >
          Delete draft<span className="sr-only">: {label}</span>
        </Button>
      )}
    </div>
  );
}
