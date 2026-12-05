"use client";

import { Button } from "@deutschai/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@deutschai/ui/dialog";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { useId, useState } from "react";

/**
 * Asks why before a sensitive action (role changes, suspensions, exports, settings). The
 * reason is stored with the action in the audit log (PRD CMS-NFR-02).
 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  busy = false,
  confirmText,
  confirmHint,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  /** For actions that can't be undone: this text must be typed (or pasted) before confirming. */
  confirmText?: string;
  confirmHint?: string;
  onConfirm: (reason: string) => void;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  // Start empty each time it opens, also after the caller closed it on success (which doesn't
  // go through onOpenChange), so an earlier reason is never carried into the next action.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReason("");
      setTyped("");
    }
  }
  const valid =
    reason.trim().length >= 3 && (confirmText === undefined || typed.trim() === confirmText);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setReason("");
          setTyped("");
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) onConfirm(reason.trim());
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={id}>Reason (kept in the audit log)</Label>
            <Textarea
              id={id}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="For example: ticket 4411, approved by the team lead"
              required
            />
          </div>
          {confirmText !== undefined && (
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-confirm`}>
                {confirmHint ?? `Type ${confirmText} to confirm`}
              </Label>
              <Input
                id={`${id}-confirm`}
                value={typed}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              disabled={!valid || busy}
            >
              {busy && <Spinner label="Working" />}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
