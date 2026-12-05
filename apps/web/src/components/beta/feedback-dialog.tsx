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
  DialogTrigger,
} from "@deutschai/ui/dialog";
import { errorMessage } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import { RadioGroup, RadioGroupItem } from "@deutschai/ui/radio-group";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { MessageSquareIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";

import { type FeedbackKind, useSendFeedback } from "@/lib/api/beta";

export const FEEDBACK_KINDS: { value: FeedbackKind; label: string }[] = [
  { value: "bug", label: "Something doesn't work" },
  { value: "content", label: "A mistake in a lesson, exercise or recording" },
  { value: "idea", label: "An idea or suggestion" },
  { value: "other", label: "Something else" },
];

/**
 * "Send feedback" from any page during the beta (docs/LAUNCH.md). The team sees the message
 * with the page it came from (the path only) and the app version.
 */
export function FeedbackDialog({ className }: { className?: string }) {
  const id = useId();
  const pathname = usePathname();
  const send = useSendFeedback();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind | "">("");
  const [message, setMessage] = useState("");
  const reset = () => {
    setKind("");
    setMessage("");
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) send.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" className={className}>
          <MessageSquareIcon aria-hidden />
          Send feedback
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!kind || message.trim().length < 3) return;
            send.mutate(
              {
                kind,
                message: message.trim(),
                page: pathname,
                app: "web",
                app_version: process.env.NEXT_PUBLIC_APP_VERSION || null,
              },
              {
                onSuccess: () => {
                  setOpen(false);
                  reset();
                  toast.success("Thanks, your feedback is with the team");
                },
                onError: (error) => toast.error(errorMessage(error)),
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>Send feedback</DialogTitle>
            <DialogDescription>
              Tell us what&apos;s broken, confusing or missing. The team reads every message. Please
              don&apos;t include passwords or payment details.
            </DialogDescription>
          </DialogHeader>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">What is it about?</legend>
            <RadioGroup value={kind} onValueChange={(v) => setKind(v as FeedbackKind)}>
              {FEEDBACK_KINDS.map((k) => (
                <div key={k.value} className="flex min-h-8 items-center gap-3">
                  <RadioGroupItem value={k.value} id={`${id}-${k.value}`} />
                  <Label htmlFor={`${id}-${k.value}`} className="font-normal">
                    {k.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-message`}>Your message</Label>
            <Textarea
              id={`${id}-message`}
              rows={4}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!kind || message.trim().length < 3 || send.isPending}>
              {send.isPending && <Spinner label="Sending" />}
              Send feedback
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
