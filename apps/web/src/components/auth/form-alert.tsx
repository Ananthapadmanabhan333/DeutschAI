import { AlertCircleIcon, CheckCircle2Icon } from "lucide-react";

import { Alert, AlertDescription } from "@deutschai/ui/alert";

/** A form-level message. Errors are announced immediately (role="alert"). */
export function FormAlert({
  tone = "error",
  children,
}: {
  tone?: "error" | "success";
  children: string;
}) {
  const Icon = tone === "error" ? AlertCircleIcon : CheckCircle2Icon;
  return (
    <Alert
      variant={tone === "error" ? "destructive" : "default"}
      role={tone === "error" ? "alert" : "status"}
      className="mb-6"
    >
      <Icon aria-hidden />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
