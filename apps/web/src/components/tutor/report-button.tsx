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
import { FlagIcon } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { type ReportIn, useReportAnswer } from "@/lib/api/queries";

type Category = ReportIn["category"];

const CATEGORIES: { value: Category; label: string; features: ReportIn["feature"][] }[] = [
  {
    value: "wrong_german",
    label: "The German is wrong",
    features: ["tutor", "writing", "speaking"],
  },
  {
    value: "wrong_explanation",
    label: "The explanation is wrong",
    features: ["tutor", "writing", "speaking"],
  },
  {
    value: "wrong_score",
    label: "The score or correction is unfair",
    features: ["writing", "speaking"],
  },
  { value: "misheard", label: "It heard something I didn't say", features: ["speaking"] },
  { value: "unclear", label: "It's unclear", features: ["tutor", "writing", "speaking"] },
  {
    value: "inappropriate",
    label: "It's inappropriate",
    features: ["tutor", "writing", "speaking"],
  },
  { value: "other", label: "Something else", features: ["tutor", "writing", "speaking"] },
];

/**
 * "Report a problem" for an AI answer (PRD CMS-FR-12). A person on the team reviews it with
 * the answer and how it was made; the learner may get a reply as a notification.
 */
export function ReportButton({
  feature,
  sourceId,
}: {
  feature: ReportIn["feature"];
  sourceId: string;
}) {
  const id = useId();
  const report = useReportAnswer();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category | "">("");
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  if (sent) return <span className="text-xs text-muted-foreground">Reported. Thank you.</span>;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="link"
          size="sm"
          className="h-auto min-h-6 gap-1 px-0 text-xs text-muted-foreground"
        >
          <FlagIcon className="size-3" aria-hidden />
          Report a problem
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!category) return;
            report.mutate(
              { feature, source_id: sourceId, category, comment: comment.trim() || null },
              {
                onSuccess: () => {
                  setSent(true);
                  setOpen(false);
                  toast.success("Thanks for telling us", {
                    description: "A person on the team will look at it.",
                  });
                },
                onError: (error) => {
                  const code = (error as { code?: string }).code;
                  if (code === "already_reported") {
                    setSent(true);
                    setOpen(false);
                    toast.message("You've already reported this answer");
                  } else toast.error(errorMessage(error));
                },
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>Report a problem with this answer</DialogTitle>
            <DialogDescription>
              A person on the team reviews it with what the AI was given and what it said.
            </DialogDescription>
          </DialogHeader>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">What&apos;s wrong?</legend>
            <RadioGroup value={category} onValueChange={(v) => setCategory(v as Category)}>
              {CATEGORIES.filter((c) => c.features.includes(feature)).map((c) => (
                <div key={c.value} className="flex min-h-8 items-center gap-3">
                  <RadioGroupItem value={c.value} id={`${id}-${c.value}`} />
                  <Label htmlFor={`${id}-${c.value}`} className="font-normal">
                    {c.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-comment`}>Anything to add? (optional)</Label>
            <Textarea
              id={`${id}-comment`}
              rows={3}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!category || report.isPending}>
              {report.isPending && <Spinner label="Sending" />}
              Send report
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
