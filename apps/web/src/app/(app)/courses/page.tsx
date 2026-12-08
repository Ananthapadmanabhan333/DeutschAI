"use client";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  DoorOpenIcon,
  GraduationCapIcon,
  MapIcon,
  PenLineIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { LevelStudyKitPanel } from "@/components/learning/level-study-kit";
import { SceneHost } from "@/components/three/scene-host";
import type { AcademyCampusSceneProps } from "@/components/three/scenes/academy-campus-scene";
import {
  useCourse,
  useCourses,
  useLessonProgress,
  useMe,
  type CefrLevel,
  type CourseSummary,
} from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { AcademyManager, AudioManager } from "@/lib/universe";
import { cn } from "@/lib/utils";

const loadCampusScene = () => import("@/components/three/scenes/academy-campus-scene");
const ALL_CEFR: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/**
 * DeutschAI 3D Academy Campus (`/courses`):
 * Full interactive 3D educational campus featuring 6 distinct CEFR buildings (A1–C2).
 * Clicking any building focuses the 3D camera, opens its 7 learning room portals, and lists
 * its real FastAPI courses & progress.
 */
export default function CoursesPage() {
  const me = useMe();
  const initialLevel: CefrLevel = me.data?.profile?.current_level ?? "A1";
  const [selectedLevel, setSelectedLevel] = useState<CefrLevel>(initialLevel);
  const [filterBySelected, setFilterBySelected] = useState(false);

  const courses = useCourses(filterBySelected ? selectedLevel : undefined, 50);
  const building = AcademyManager.byLevel(selectedLevel);
  const sceneProps: AcademyCampusSceneProps = {
    selectedLevel,
    onSelectLevel: (lvl) => {
      AudioManager.playCue("select");
      setSelectedLevel(lvl);
      setFilterBySelected(true);
    },
  };

  return (
    <div className="space-y-6">
      {/* Live Interactive 3D CEFR Campus Stage */}
      <section aria-label="3D German Academy Campus" className="relative overflow-hidden rounded-3xl border border-sky-400/25 bg-[#0B0F1A] shadow-2xl">
        <div className="h-[460px] w-full sm:h-[520px]">
          <SceneHost
            load={loadCampusScene}
            decorative={false}
            sceneProps={sceneProps}
            fallback={
              <div className="flex size-full flex-col items-center justify-center bg-[#0B0F1A] p-6 text-center text-[#F4F7FB]">
                <p className="text-xs font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
                  3D Academy Campus · A1–C2
                </p>
                <p className="mt-2 font-heading text-2xl font-semibold">
                  {building.nameDe}
                </p>
                <p className="mt-1 max-w-md text-xs text-[#9AA7BD]">{building.description}</p>
              </div>
            }
            className="size-full"
          />
        </div>

        {/* Floating Top-Left Building Telemetry Hologram */}
        <div className="holo-pod pointer-events-auto absolute top-4 left-4 z-10 max-w-md rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <span
              className="rounded-full px-2.5 py-0.5 font-heading text-xs font-semibold text-[#0B0E14]"
              style={{ backgroundColor: building.accentColor }}
            >
              {building.level}
            </span>
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#38BDF8] uppercase">
              3D Academy Campus
            </span>
          </div>
          <h1 className="mt-2 font-heading text-2xl font-semibold text-[#F4F7FB]">
            {building.nameDe}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#9AA7BD]">{building.description}</p>
          <p className="mt-2 text-[11px] text-[#D7B56D]">
            <span className="font-semibold">Objective:</span> {building.objective}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild size="sm" className="rounded-full bg-[#3B82F6] text-xs text-white hover:bg-[#2563EB]">
              <Link href="/academy">
                <GraduationCapIcon className="size-3.5" aria-hidden />
                Full A1–C2 Syllabus
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="rounded-full border-white/20 bg-white/5 text-xs text-[#F4F7FB] hover:bg-white/15"
            >
              <Link href="/courses/map">
                <MapIcon className="size-3.5" aria-hidden />
                3D World Map
              </Link>
            </Button>
          </div>
        </div>

        {/* Floating Bottom-Center CEFR Building Switcher Orbit */}
        <div
          role="group"
          aria-label="Filter by level"
          className="holo-dock no-scrollbar absolute inset-x-3 bottom-3 z-10 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-1 overflow-x-auto rounded-full p-1.5"
        >
          <button
            type="button"
            aria-pressed={!filterBySelected}
            onClick={() => {
              AudioManager.playCue("select");
              setFilterBySelected(false);
            }}
            className={cn(
              "h-8 shrink-0 rounded-full px-3 text-xs font-semibold transition-colors",
              !filterBySelected
                ? "bg-white/15 text-[#F4F7FB]"
                : "text-[#9AA7BD] hover:text-[#F4F7FB]",
            )}
          >
            All Buildings
          </button>
          {ALL_CEFR.map((lvl) => {
            const spec = AcademyManager.byLevel(lvl);
            const active = selectedLevel === lvl && filterBySelected;
            return (
              <button
                key={lvl}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  AudioManager.playCue("select");
                  setSelectedLevel(lvl);
                  setFilterBySelected(true);
                }}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3.5 font-heading text-xs font-semibold transition-all",
                  selectedLevel === lvl
                    ? "text-[#0B0E14] shadow-md"
                    : "text-[#9AA7BD] hover:bg-white/8 hover:text-[#F4F7FB]",
                )}
                style={selectedLevel === lvl ? { backgroundColor: spec.accentColor } : undefined}
              >
                {lvl}
              </button>
            );
          })}
        </div>
      </section>

      {/* 7 Enterable 3D Learning Rooms inside the Selected CEFR Building */}
      <section aria-label={`3D Learning Rooms inside ${building.nameDe}`} className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 font-heading text-xl font-semibold text-[#F4F7FB]">
            <DoorOpenIcon className="size-5 text-[#38BDF8]" aria-hidden />
            Enter 3D Rooms inside {building.level} ({levelNames[building.level]})
          </h2>
          <span className="text-xs text-[#9AA7BD]">Click any room portal to step inside</span>
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {building.rooms.map((roomKey) => {
            const room = AcademyManager.rooms[roomKey];
            return (
              <li key={roomKey}>
                <Link
                  href={room.href}
                  className="holo-pod group flex h-full flex-col justify-between gap-2 rounded-2xl p-3.5 transition-all hover:-translate-y-0.5 hover:border-sky-400/60"
                >
                  <div>
                    <span className="text-[10px] font-semibold tracking-wider text-[#38BDF8] uppercase">
                      {room.labelDe}
                    </span>
                    <p className="mt-1 font-heading text-sm font-semibold text-[#F4F7FB]">
                      {room.label}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#9AA7BD]">
                      {room.desc}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D7B56D]">
                    Enter <ArrowRightIcon className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Real FastAPI Courses inside Campus */}
      <section aria-labelledby="courses-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="courses-list-heading" className="flex items-center gap-2 font-heading text-2xl font-semibold text-[#F4F7FB]">
            <SparklesIcon className="size-5 text-[#D7B56D]" aria-hidden />
            {filterBySelected ? `${selectedLevel} Interactive Modules` : "All Campus Courses"}
          </h2>
          <span className="text-xs text-[#9AA7BD]">Synced live with your course progress</span>
        </div>

        <div aria-live="polite">
          {courses.isPending ? (
            <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
              <Skeleton className="h-44 rounded-2xl bg-white/8" />
              <Skeleton className="h-44 rounded-2xl bg-white/8" />
            </div>
          ) : courses.isError ? (
            <ErrorState
              error={courses.error}
              onRetry={() => void courses.refetch()}
              retrying={courses.isFetching}
            />
          ) : courses.data.items.length === 0 ? (
            <EmptyState
              icon={BookOpenIcon}
              title={`${selectedLevel} Academy Rooms Active`}
              description={`Use the 7 interactive 3D rooms above or open the ${selectedLevel} Academy Syllabus below.`}
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {courses.data.items.map((course) => (
                <li key={course.id}>
                  <SpatialCourseCard course={course} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <LevelStudyKitPanel
        key={filterBySelected ? selectedLevel : "all"}
        level={selectedLevel}
        allowLevelSwitch={!filterBySelected}
      />
    </div>
  );
}

function SpatialCourseCard({ course }: { course: CourseSummary }) {
  const detail = useCourse(course.id, true);
  const progress = useLessonProgress();
  const spec = AcademyManager.byLevel(course.cefr_level);
  const lessons = detail.data?.modules.flatMap((m) => m.lessons) ?? [];
  const completed = new Set(
    (progress.data?.items ?? []).filter((p) => p.status === "completed").map((p) => p.lesson_id),
  );
  const done = lessons.filter((l) => completed.has(l.id)).length;
  const share = lessons.length > 0 ? Math.round((done / lessons.length) * 100) : 0;
  const finished = lessons.length > 0 && done === lessons.length;

  return (
    <Link
      href={`/courses/${course.id}`}
      className="holo-pod group flex h-full flex-col justify-between gap-4 rounded-2xl p-5 transition-all hover:-translate-y-0.5 hover:border-sky-400/60"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className="inline-block rounded-full px-2.5 py-0.5 font-heading text-xs font-semibold text-[#0B0E14]"
            style={{ backgroundColor: spec.accentColor }}
          >
            {course.cefr_level} · {levelNames[course.cefr_level]}
          </span>
          <h3 className="mt-2 font-heading text-xl font-semibold text-[#F4F7FB]">
            {course.title}
          </h3>
        </div>
        <ArrowRightIcon
          className="size-4 shrink-0 text-[#9AA7BD] transition-transform group-hover:translate-x-0.5 group-hover:text-[#38BDF8]"
          aria-hidden
        />
      </div>

      <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3">
        {detail.isPending ? (
          <Skeleton className="h-5 bg-white/10" />
        ) : (
          <>
            <div className="flex items-center justify-between text-xs text-[#9AA7BD]">
              <span className="inline-flex items-center gap-1.5">
                {finished ? (
                  <CheckCircle2Icon className="size-3.5 text-emerald-400" aria-hidden />
                ) : (
                  <PenLineIcon className="size-3.5 text-[#38BDF8]" aria-hidden />
                )}
                {done}/{lessons.length} lessons · {share}%
              </span>
              <span className="font-semibold text-[#D7B56D]">
                {finished ? "Review" : done > 0 ? "Continue" : "Enter"}
              </span>
            </div>
            <Progress value={share} aria-label={`${course.title} progress`} className="h-1.5" />
          </>
        )}
      </div>
    </Link>
  );
}
