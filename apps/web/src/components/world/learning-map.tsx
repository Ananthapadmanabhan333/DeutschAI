"use client";

import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  CompassIcon,
  LockIcon,
  MapIcon,
  MapPinIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { ProgressRing } from "@deutschai/ui/progress-ring";
import { Skeleton } from "@deutschai/ui/skeleton";
import type { MapLevel } from "@/components/three/architecture/districts";
import { SceneHost } from "@/components/three/scene-host";
import type { WorldSceneProps } from "@/components/three/scenes/world-scene";
import { useCourseDetails } from "@/lib/api/course-details";
import { useCourses, useLessonProgress, useMe } from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { cn } from "@/lib/utils";
import { buildWorld, districtSummary, type District, type World } from "@/lib/world";

import { MapFallback } from "./map-fallback";

const loadWorldScene = () => import("@/components/three/scenes/world-scene");

/**
 * The learning map page (animation stage 5): the five districts with the learner's progress,
 * a 3D map that follows the chosen district, and the chosen district's courses with the next
 * lesson in each. The list and the course panel are the controls; the map is a picture of
 * them that can also be clicked.
 */
export function LearningMap() {
  const me = useMe();
  const courses = useCourses(undefined, 50);
  const ids = courses.data?.items.map((course) => course.id) ?? [];
  const details = useCourseDetails(ids);
  const progress = useLessonProgress();

  const pending = me.isPending || courses.isPending || progress.isPending;
  const error = courses.error ?? progress.error ?? me.error;

  const detailKey = details.map((d) => d.dataUpdatedAt).join();
  const world = useMemo<World | null>(() => {
    if (!courses.data || !progress.data) return null;
    const completed = new Set(
      progress.data.items.filter((p) => p.status === "completed").map((p) => p.lesson_id),
    );
    return buildWorld({
      currentLevel: me.data?.profile?.current_level,
      completed,
      courses: courses.data.items.map((course, index) => {
        const detail = details[index]?.data;
        return {
          id: course.id,
          title: course.title,
          level: course.cefr_level,
          lessons: detail
            ? detail.modules.flatMap((m) => m.lessons).map(({ id, title }) => ({ id, title }))
            : null,
        };
      }),
    });
    // `details` is a new array every render; its update times say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses.data, progress.data, me.data, detailKey]);

  const [chosen, setChosen] = useState<MapLevel | null>(null);
  const [overview, setOverview] = useState(false);

  if (error && !world)
    return (
      <ErrorState
        title="The map didn't load"
        error={error}
        onRetry={() => {
          void courses.refetch();
          void progress.refetch();
        }}
      />
    );
  if (pending || !world)
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" aria-busy="true">
        <span className="sr-only">Loading your map</span>
        <Skeleton className="aspect-[4/3] rounded-3xl lg:aspect-auto lg:h-[560px]" />
        <Skeleton className="h-[560px] rounded-2xl" />
      </div>
    );

  const level = (chosen ?? world.focus) as MapLevel;
  const district = world.districts.find((d) => d.level === level)!;
  const choose = (next: MapLevel) => {
    setChosen(next);
    setOverview(false);
  };
  const sceneProps: WorldSceneProps = {
    districts: world.districts.map(({ level, article, noun, english, state, hotspots }) => ({
      level: level as MapLevel,
      article,
      noun,
      english,
      state,
      hotspots,
    })),
    view: overview ? "all" : level,
    onSelect: choose,
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3">
        <SceneHost
          load={loadWorldScene}
          decorative={false}
          sceneProps={sceneProps}
          className="aspect-[4/3] min-h-[290px] rounded-3xl bg-sidebar shadow-raised sm:aspect-[16/10] lg:aspect-auto lg:h-[560px]"
          fallback={
            <MapFallback districts={sceneProps.districts} chosen={overview ? null : level} />
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Choose a district below or on the map.</p>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={overview}
            onClick={() => setOverview((o) => !o)}
          >
            <MapIcon aria-hidden />
            {overview ? `Back to ${level}` : "Show the whole map"}
          </Button>
        </div>
      </div>

      <div className="min-w-0 space-y-6">
        <DistrictList districts={world.districts} chosen={level} onChoose={choose} />
        <DistrictPanel district={district} />
      </div>
    </div>
  );
}

function DistrictList({
  districts,
  chosen,
  onChoose,
}: {
  districts: District[];
  chosen: MapLevel;
  onChoose: (level: MapLevel) => void;
}) {
  return (
    <ol aria-label="Districts, A1 to C1" className="grid gap-2 max-lg:grid-cols-5">
      {districts.map((d) => {
        const isChosen = d.level === chosen;
        return (
          <li key={d.level}>
            <button
              type="button"
              aria-pressed={isChosen}
              aria-label={districtSummary(d)}
              onClick={() => onChoose(d.level as MapLevel)}
              className={cn(
                "flex h-full w-full items-center gap-3 rounded-xl border bg-card p-2.5 text-left shadow-card transition-colors hover:border-input max-lg:flex-col max-lg:justify-center max-lg:gap-1.5 max-lg:px-1 max-lg:py-2",
                isChosen && "border-primary ring-2 ring-primary/25 hover:border-primary",
              )}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full font-heading text-sm font-semibold sm:size-10 sm:text-base",
                  d.state === "locked"
                    ? "bg-muted text-muted-foreground"
                    : d.state === "done"
                      ? "bg-primary text-primary-foreground"
                      : "bg-stamp/30",
                )}
                aria-hidden
              >
                {d.level}
              </span>
              <span className="min-w-0 flex-1 max-lg:hidden">
                <span lang="de" className="block font-medium">
                  <span className="font-normal text-muted-foreground">{d.article}</span> {d.noun}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {d.lessons > 0 ? `${d.done} of ${d.lessons} lessons` : "No courses yet"}
                </span>
              </span>
              <span aria-hidden className="flex h-4 items-center justify-center text-muted-foreground">
                {d.state === "locked" ? (
                  <LockIcon className="size-3.5 sm:size-4" />
                ) : d.state === "done" ? (
                  <CheckIcon className="size-3.5 text-primary sm:size-4" />
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function DistrictPanel({ district }: { district: District }) {
  const locked = district.state === "locked";
  return (
    <section
      aria-labelledby="district-title"
      className="rounded-2xl border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">
            {district.level}: {levelNames[district.level]}
          </p>
          <h2 id="district-title" lang="de" className="text-2xl font-semibold">
            <span className="font-normal text-muted-foreground">{district.article}</span>{" "}
            {district.noun}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The {district.english}: {district.scene}.
          </p>
        </div>
        {district.lessons > 0 && (
          <ProgressRing
            value={district.done}
            max={district.lessons}
            size={72}
            thickness={7}
            tone={district.state === "done" ? "primary" : "stamp"}
            label={`${district.level} lessons completed`}
            valueText={`${district.done} of ${district.lessons} lessons`}
          >
            <span className="font-heading text-lg font-semibold tabular-nums">
              {Math.round((district.done / district.lessons) * 100)}%
            </span>
          </ProgressRing>
        )}
      </div>

      {locked && district.opensWhen && (
        <p className="mt-4 flex gap-2 rounded-xl bg-muted/60 p-3 text-sm">
          <LockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span>{district.opensWhen}</span>
        </p>
      )}

      {district.courses.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={BookOpenIcon}
          title={`No ${district.level} course yet`}
          description="Courses appear here once teachers have written and reviewed them."
        />
      ) : (
        <ul className="mt-5 space-y-3" aria-label={`${district.level} courses`}>
          {district.courses.map((course) => (
            <li key={course.id} className="rounded-xl border p-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <Link
                  href={`/courses/${course.id}`}
                  className="min-w-0 font-medium underline-offset-4 hover:underline"
                >
                  {course.title}
                </Link>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {course.loading ? "…" : `${course.done} of ${course.lessons}`}
                </span>
              </div>
              {course.loading ? (
                <Skeleton className="mt-3 h-1.5" />
              ) : (
                <Progress
                  value={course.lessons ? (course.done / course.lessons) * 100 : 0}
                  aria-label={`${course.title}: ${course.done} of ${course.lessons} lessons completed`}
                  className="mt-3 h-1.5"
                />
              )}
              {!locked && course.next && (
                <Button asChild size="sm" className="mt-3 max-w-full rounded-full">
                  <Link href={`/lessons/${course.next.id}`} className="max-w-full">
                    <span className="truncate">
                      {course.done > 0 ? "Continue" : "Start"}: {course.next.title}
                    </span>
                    <ArrowRightIcon className="shrink-0" aria-hidden />
                  </Link>
                </Button>
              )}
              {!course.loading && course.lessons > 0 && !course.next && (
                <p className="mt-3 flex items-center gap-1.5 text-sm text-primary">
                  <CheckIcon className="size-4" aria-hidden /> Finished
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {district.hotspots.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <CompassIcon className="size-3.5 text-primary" aria-hidden />
            Interactive locations in this district
          </p>
          <ul className="grid gap-2 sm:grid-cols-2" aria-label={`Locations in ${district.level}`}>
            {district.hotspots.map((spot) => (
              <li key={spot.id}>
                <Link
                  href={spot.href}
                  className="group flex h-full items-start gap-2.5 rounded-xl border bg-background/70 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-card"
                >
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-sidebar text-stamp">
                    <MapPinIcon className="size-3.5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span lang="de" className="block text-sm font-semibold text-foreground">
                      {spot.nameDe}
                    </span>
                    <span className="block text-[11px] font-medium text-primary">
                      {spot.nameEn}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                      {spot.activity}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
