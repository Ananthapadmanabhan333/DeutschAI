import { Loader2Icon } from "lucide-react";

import { cn } from "./utils";

export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2Icon
        className={cn("size-4 animate-spin motion-reduce:animate-none", className)}
        aria-hidden
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
