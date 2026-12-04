import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";

export function BackToTutor() {
  return (
    <Link
      href="/tutor"
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" aria-hidden />
      Tutor
    </Link>
  );
}
