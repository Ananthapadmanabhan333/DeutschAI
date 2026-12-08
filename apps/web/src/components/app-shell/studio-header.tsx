import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * The AAA editorial title block shared across practice studios (AI Tutor, Speaking Lab,
 * Listening Lab, Writing Studio, Exams, Progress, Achievements).
 */
export function StudioHeader({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="aaa-surface mb-8 flex flex-wrap items-start justify-between gap-4 rounded-3xl p-5 sm:p-7">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span
          className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-stamp/18 text-stamp sm:grid"
          aria-hidden
        >
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-3xl font-semibold text-[#F7F2E9] sm:text-[2.5rem]">
            {title}
          </h1>
          <div className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#DCE7DB]/85 sm:text-base">
            {description}
          </div>
        </div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </header>
  );
}
