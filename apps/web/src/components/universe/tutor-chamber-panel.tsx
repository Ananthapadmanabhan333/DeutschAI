"use client";

import { BotIcon, SparklesIcon, Volume2Icon } from "lucide-react";
import { useState } from "react";

import { SceneHost } from "@/components/three/scene-host";
import type { TutorChamberSceneProps } from "@/components/three/scenes/tutor-chamber-scene";
import type { CharacterMood } from "@/lib/simulators";
import { AIInteractionManager, AudioManager } from "@/lib/universe";
import { cn } from "@/lib/utils";

const loadTutorChamber = () => import("@/components/three/scenes/tutor-chamber-scene");

/**
 * Spatial 3D AI Tutor Holographic Chamber:
 * Mounts the live animated 3D Tutor Character (`TutorCharacter3D`) inside an Electric-Blue /
 * Violet Midnight sanctuary with interactive Learning Mode vs. Immersion Mode previews.
 */
export function TutorChamberPanel() {
  const [mode, setMode] = useState<"learning" | "immersion">("learning");
  const [mood, setMood] = useState<CharacterMood>("idle");

  const activeSpec =
    AIInteractionManager.modes.find((m) => m.id === mode) ?? AIInteractionManager.modes[0]!;
  const sceneProps: TutorChamberSceneProps = { mood, mode };

  return (
    <section
      aria-label="3D Holographic AI Tutor Chamber"
      className="relative mb-8 overflow-hidden rounded-3xl border border-violet-400/30 bg-[#090C14] shadow-2xl"
    >
      <div className="h-[340px] w-full sm:h-[380px]">
        <SceneHost
          load={loadTutorChamber}
          decorative={false}
          sceneProps={sceneProps}
          fallback={
            <div className="flex size-full flex-col items-center justify-center bg-[#090C14] p-6 text-center text-[#F4F7FB]">
              <BotIcon className="size-10 text-[#38BDF8]" aria-hidden />
              <p className="mt-2 font-heading text-2xl font-semibold">3D AI Tutor Chamber</p>
            </div>
          }
          className="size-full"
        />
      </div>

      {/* Floating Spatial Tutor Control Pod */}
      <div className="holo-pod absolute top-4 left-4 z-10 max-w-md rounded-2xl p-4">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-[#38BDF8] uppercase">
          <SparklesIcon className="size-3" aria-hidden />
          3D Holographic Coach · Real AI Backend
        </span>
        <h2 className="mt-1 font-heading text-2xl font-semibold text-[#F4F7FB]">
          Spatial AI Tutor Sanctuary
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#9AA7BD]">{activeSpec.desc}</p>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {AIInteractionManager.modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                AudioManager.playCue("select");
                setMode(m.id);
                setMood(m.id === "immersion" ? "speaking" : "listening");
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                mode === m.id
                  ? "border-sky-400 bg-sky-500/25 text-[#F4F7FB]"
                  : "border-white/15 bg-white/5 text-[#9AA7BD] hover:text-white",
              )}
            >
              {m.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMood("speaking");
              AudioManager.speakGerman(
                mode === "immersion"
                  ? "Hallo! Lass uns heute ganz natürlich auf Deutsch sprechen."
                  : "Willkommen! Ich erkläre dir jede Grammatikregel Schritt für Schritt.",
              );
            }}
            className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-[#D7B56D] hover:bg-amber-500/25"
          >
            <Volume2Icon className="size-3.5" aria-hidden />
            Hear Tutor
          </button>
        </div>
      </div>
    </section>
  );
}
