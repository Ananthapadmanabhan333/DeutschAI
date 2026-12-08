"use client";

import { SparklesIcon, Volume2Icon } from "lucide-react";
import { useState } from "react";

import { SceneHost } from "@/components/three/scene-host";
import type { VocabApartmentSceneProps } from "@/components/three/scenes/vocab-apartment-scene";
import { AudioManager, LessonManager, type ApartmentVocabObject } from "@/lib/universe";
import { cn } from "@/lib/utils";

const loadApartmentScene = () => import("@/components/three/scenes/vocab-apartment-scene");

const ENVIRONMENTS: { id: ApartmentVocabObject["environment"]; label: string }[] = [
  { id: "apartment", label: "3D Apartment" },
  { id: "food", label: "Food & Café" },
  { id: "transport", label: "Transport" },
  { id: "shopping", label: "Shopping" },
  { id: "education", label: "Education" },
  { id: "healthcare", label: "Healthcare" },
];

/**
 * Spatial 3D Vocabulary Apartment & Environment Explorer:
 * Lets learners click 3D household & real-world objects (Der Tisch, Der Stuhl, Die Lampe,
 * Das Fenster, Die Tür, etc.) to inspect articles, plurals, pronunciation & example sentences.
 */
export function VocabApartmentPanel() {
  const [env, setEnv] = useState<ApartmentVocabObject["environment"]>("apartment");
  const objects = LessonManager.objectsForEnvironment(env);
  const [selectedId, setSelectedId] = useState<string>(objects[0]?.id ?? "tisch");

  const activeObj = objects.find((o) => o.id === selectedId) ?? objects[0]!;
  const sceneProps: VocabApartmentSceneProps = {
    objects,
    selectedId: activeObj.id,
    onSelectObject: (obj) => {
      AudioManager.playCue("select");
      setSelectedId(obj.id);
      AudioManager.speakGerman(`${obj.article} ${obj.lemma}`);
    },
  };

  return (
    <section
      aria-label="3D Vocabulary Apartment & Environments"
      className="relative mb-7 overflow-hidden rounded-3xl border border-sky-400/25 bg-[#10141E] shadow-2xl"
    >
      <div className="h-[400px] w-full sm:h-[440px]">
        <SceneHost
          load={loadApartmentScene}
          decorative={false}
          sceneProps={sceneProps}
          fallback={
            <div className="flex size-full flex-col items-center justify-center bg-[#10141E] p-6 text-center text-[#F4F7FB]">
              <p className="text-xs font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
                3D Vocabulary Environment
              </p>
              <p className="mt-2 font-heading text-3xl font-semibold">
                {activeObj.article} {activeObj.lemma}
              </p>
              <p className="mt-1 text-sm text-[#9AA7BD]">{activeObj.meaningEn}</p>
            </div>
          }
          className="size-full"
        />
      </div>

      {/* Floating Environment Switcher */}
      <div className="holo-dock no-scrollbar absolute top-3.5 left-3.5 z-10 flex max-w-[calc(100%-1.75rem)] gap-1 overflow-x-auto rounded-full p-1">
        {ENVIRONMENTS.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => {
              AudioManager.playCue("transition");
              setEnv(e.id);
              const first = LessonManager.objectsForEnvironment(e.id)[0];
              if (first) setSelectedId(first.id);
            }}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
              env === e.id
                ? "bg-[#3B82F6] text-white"
                : "text-[#9AA7BD] hover:bg-white/10 hover:text-[#F4F7FB]",
            )}
          >
            {e.label}
          </button>
        ))}
      </div>

      {/* Floating Holographic Object Word Card */}
      <div className="holo-pod absolute right-3.5 bottom-3.5 left-3.5 z-10 max-w-md rounded-2xl p-4 sm:left-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.16em] text-[#38BDF8] uppercase">
              <SparklesIcon className="size-3" aria-hidden />
              Selected 3D Object · {activeObj.cefr}
            </span>
            <p lang="de" className="mt-1 font-heading text-2xl font-semibold text-[#F4F7FB]">
              <span className="text-[#38BDF8]">{activeObj.article}</span> {activeObj.lemma}
            </p>
            <p className="text-xs text-[#D7B56D]">
              {activeObj.meaningEn} · <span lang="de">Pl.: {activeObj.plural}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => AudioManager.speakGerman(`${activeObj.article} ${activeObj.lemma}. ${activeObj.exampleDe}`)}
            aria-label={`Pronounce ${activeObj.article} ${activeObj.lemma}`}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-sky-400/40 bg-sky-500/18 text-sky-300 transition-colors hover:bg-sky-500/30"
          >
            <Volume2Icon className="size-4" aria-hidden />
          </button>
        </div>

        <p lang="de" className="mt-2.5 text-xs italic text-[#F4F7FB]">
          “{activeObj.exampleDe}”
        </p>
        <p className="text-[11px] text-[#9AA7BD]">{activeObj.exampleEn}</p>

        {/* Quick Object Pills for keyboard / mobile tap selection */}
        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pt-1">
          {objects.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                AudioManager.playCue("select");
                setSelectedId(o.id);
                AudioManager.speakGerman(`${o.article} ${o.lemma}`);
              }}
              className={cn(
                "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                o.id === activeObj.id
                  ? "border-sky-400 bg-sky-500/25 text-[#F4F7FB]"
                  : "border-white/15 bg-white/5 text-[#9AA7BD] hover:text-white",
              )}
            >
              {o.article} {o.lemma}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
