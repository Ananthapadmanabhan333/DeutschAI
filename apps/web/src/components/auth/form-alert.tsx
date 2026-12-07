import { AlertCircleIcon, CheckCircle2Icon } from "lucide-react";
import type { ReactNode } from "react";

import { Alert, AlertDescription } from "@deutschai/ui/alert";
import { enterClass } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** A form-level message. Errors are announced immediately (role="alert"). */
export function FormAlert({
  tone = "error",
  action,
  children,
}: {
  tone?: "error" | "success";
  action?: ReactNode;
  children: string;
}) {
  const Icon = tone === "error" ? AlertCircleIcon : CheckCircle2Icon;
  return (
    <Alert
      variant={tone === "error" ? "destructive" : "default"}
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mb-6 rounded-xl border px-4 py-3.5 shadow-xs",
        tone === "error"
          ? "border-destructive/30 bg-destructive/[0.06]"
          : "border-success/30 bg-success/[0.06] text-foreground [&>svg]:text-success",
        enterClass,
      )}
    >
      <Icon aria-hidden />
      <AlertDescription className="gap-2">
        <span>{children}</span>
        {action && <div className="pt-0.5">{action}</div>}
      </AlertDescription>
    </Alert>
  );
}
