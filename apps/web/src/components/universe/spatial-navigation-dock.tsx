"use client";

import {
  BotIcon,
  CompassIcon,
  EyeIcon,
  Gamepad2Icon,
  GlobeIcon,
  GraduationCapIcon,
  HelpCircleIcon,
  HomeIcon,
  ScrollTextIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TargetIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

import { AppSearch } from "@/components/app-shell/app-search";
import { NotificationBell } from "@/components/app-shell/notification-bell";
import { UserMenu } from "@/components/app-shell/user-menu";
import type { Me } from "@/lib/api/queries";
import { playCue } from "@/lib/feedback";
import { SpatialNavigationManager } from "@/lib/universe/nav-core";
import type { UniverseRealm, UniverseSettings } from "@/lib/universe/types";
import { cn } from "@/lib/utils";
import { Skeleton } from "@deutschai/ui/skeleton";

const REALM_ICON: Record<UniverseRealm, LucideIcon> = {
  "home-city": CompassIcon,
  academy: GraduationCapIcon,
  "grammar-room": ScrollTextIcon,
  "vocab-apartment": HomeIcon,
  "tutor-chamber": BotIcon,
  "progress-globe": GlobeIcon,
  "mission-hub": TargetIcon,
};

/**
 * Floating Holographic Spatial Navigation System:
 * Replaces flat 2D navbars with a floating Midnight Charcoal & Electric Blue/Violet spatial
 * command dock, live spatial accessibility & camera-sensitivity popover, and first-time
 * interactive 3D onboarding overlay.
 */
export function SpatialNavigationDock({
  account,
  settings,
  onUpdateSettings,
  onOpenCommandMenu,
}: {
  account: Me | null;
  settings: UniverseSettings;
  onUpdateSettings: (patch: Partial<UniverseSettings>) => void;
  onOpenCommandMenu: () => void;
}) {
  const [controlsOpen, setControlsOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  return (
    <>
      {/* Floating Spatial HUD Header (not a flat solid web bar) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-2.5 sm:px-5 sm:pt-3">
        <div className="mx-auto flex max-w-[92rem] items-center justify-between gap-2">
          {/* Left: Spatial Brand Orb */}
          <Link
            href="/dashboard"
            onClick={() => playCue("select")}
            className="holo-dock pointer-events-auto inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full px-3.5 transition-all hover:border-sky-400/60"
          >
            <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#38BDF8] via-[#3B82F6] to-[#8B5CF6] text-[11px] font-bold text-[#0B0E14] shadow-[0_0_14px_rgba(56,189,248,0.65)]">
              D
            </span>
            <span className="font-heading text-sm font-semibold tracking-tight text-[#F4F7FB]">
              DeutschAI <span className="text-[#38BDF8]">3D</span>
            </span>
          </Link>

          {/* Center: Floating Holographic Portal Orbit (Desktop) */}
          <Suspense fallback={null}>
            <PortalOrbitTrack />
          </Suspense>

          {/* Right: Spatial Telemetry & Command Controls */}
          <div className="holo-dock pointer-events-auto flex h-11 items-center gap-1 rounded-full px-2 sm:gap-1.5 sm:px-2.5">
            <div className="hidden md:block [&_button]:h-8 [&_button]:rounded-full [&_button]:border-white/10 [&_button]:bg-white/5 [&_button]:text-[#F4F7FB] [&_button]:hover:bg-white/12 [&_kbd]:border-sky-400/30 [&_kbd]:bg-sky-400/10 [&_kbd]:text-sky-300">
              <AppSearch />
            </div>

            <button
              type="button"
              onClick={() => {
                playCue("select");
                setControlsOpen((o) => !o);
              }}
              aria-label="3D Spatial Controls & Accessibility"
              aria-expanded={controlsOpen}
              className="grid size-8 place-items-center rounded-full text-[#9AA7BD] transition-colors hover:bg-white/10 hover:text-[#38BDF8]"
            >
              <SlidersHorizontalIcon className="size-4" aria-hidden />
            </button>

            <button
              type="button"
              onClick={() => {
                playCue("select");
                setTutorialOpen(true);
              }}
              aria-label="3D Universe Controls Guide"
              className="hidden size-8 place-items-center rounded-full text-[#9AA7BD] transition-colors hover:bg-white/10 hover:text-[#D7B56D] sm:grid"
            >
              <HelpCircleIcon className="size-4" aria-hidden />
            </button>

            <button
              type="button"
              onClick={() => {
                playCue("transition");
                onOpenCommandMenu();
              }}
              aria-label="Open Spatial Command Menu (Esc)"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/18 px-2.5 text-xs font-semibold text-[#F4F7FB] transition-all hover:border-sky-400 hover:bg-sky-500/25"
            >
              <Gamepad2Icon className="size-3.5 text-[#38BDF8]" aria-hidden />
              <span className="hidden xl:inline">Menu</span>
            </button>

            <div className="flex items-center gap-0.5 [&_button]:text-[#F4F7FB] [&_button]:hover:bg-white/10">
              {account ? (
                <>
                  <NotificationBell />
                  <UserMenu me={account} compact />
                </>
              ) : (
                <Skeleton className="size-8 rounded-full bg-white/10" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Spatial Settings Popover (Camera sensitivity, High-contrast, Captions, Reduced Motion) */}
      {controlsOpen && (
        <div
          role="dialog"
          aria-label="3D Spatial Settings"
          className="holo-pod fixed top-16 right-3 z-50 w-76 rounded-2xl p-4 sm:right-5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#38BDF8] uppercase">
              <SparklesIcon className="size-3.5" aria-hidden />
              Spatial UX Controls
            </span>
            <button
              type="button"
              onClick={() => setControlsOpen(false)}
              aria-label="Close spatial settings"
              className="grid size-7 place-items-center rounded-full text-[#9AA7BD] hover:bg-white/10 hover:text-white"
            >
              <XIcon className="size-4" aria-hidden />
            </button>
          </div>

          <div className="mt-4 space-y-3.5 text-xs">
            <label className="block space-y-1.5">
              <span className="flex justify-between text-[#DCE7F8]">
                <span>Camera Sensitivity</span>
                <span className="font-mono text-[#D7B56D]">
                  {settings.cameraSensitivity.toFixed(1)}×
                </span>
              </span>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={settings.cameraSensitivity}
                onChange={(e) =>
                  onUpdateSettings({ cameraSensitivity: Number.parseFloat(e.target.value) })
                }
                className="w-full accent-[#38BDF8]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <span className="inline-flex items-center gap-2 text-[#F4F7FB]">
                <EyeIcon className="size-3.5 text-[#38BDF8]" aria-hidden />
                High-Contrast Spatial Text
              </span>
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(e) => onUpdateSettings({ highContrast: e.target.checked })}
                className="size-4 accent-[#38BDF8]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <span className="text-[#F4F7FB]">Audio Captions &amp; Subtitles</span>
              <input
                type="checkbox"
                checked={settings.captionsEnabled}
                onChange={(e) => onUpdateSettings({ captionsEnabled: e.target.checked })}
                className="size-4 accent-[#8B5CF6]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <span className="text-[#F4F7FB]">Reduce 3D Camera Orbit</span>
              <input
                type="checkbox"
                checked={settings.reducedMotionOverride}
                onChange={(e) => onUpdateSettings({ reducedMotionOverride: e.target.checked })}
                className="size-4 accent-[#D7B56D]"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setControlsOpen(false);
                setTutorialOpen(true);
              }}
              className="w-full rounded-full border border-sky-400/35 bg-sky-500/15 py-2 text-center font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
            >
              Open Interactive 3D Guide
            </button>
          </div>
        </div>
      )}

      {/* Interactive 3D Onboarding Tutorial Modal */}
      {tutorialOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to DeutschAI 3D Universe"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070A10]/88 p-4 backdrop-blur-lg"
        >
          <div className="holo-pod w-full max-w-xl rounded-3xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
                  Spatial Onboarding · 3D Controls
                </p>
                <h2 className="mt-1 font-heading text-2xl font-semibold text-[#F4F7FB]">
                  Welcome to the DeutschAI 3D Universe
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTutorialOpen(false);
                  onUpdateSettings({ onboardingSeen: true });
                }}
                aria-label="Close guide"
                className="grid size-8 place-items-center rounded-full border border-white/15 bg-white/5 text-[#F4F7FB] hover:bg-white/15"
              >
                <XIcon className="size-4" aria-hidden />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                {
                  key: "Drag / Scroll",
                  title: "360° Spatial Camera",
                  desc: "Drag anywhere on any 3D room, campus, or progress globe to orbit; scroll or pinch to zoom.",
                },
                {
                  key: "WASD / F / E",
                  title: "Explore & Drive in 3D City",
                  desc: "Walk with WASD or mobile thumbstick, press F to drive the Elektro-Auto, E to talk to German AI NPCs.",
                },
                {
                  key: "Click 3D Objects",
                  title: "Direct World Interaction",
                  desc: "Click CEFR campus buildings, 3D apartment furniture (Der Tisch, Die Lampe), or grammar blocks to study.",
                },
                {
                  key: "Esc · Top Dock",
                  title: "Instant Realm Switching",
                  desc: "Jump seamlessly between 3D City, 3D Academy, Grammar Room, Vocab Apartment, AI Tutor & Progress Globe.",
                },
              ].map((step) => (
                <div
                  key={step.title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3.5"
                >
                  <span className="inline-block rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                    {step.key}
                  </span>
                  <h3 className="mt-2 font-heading text-base font-semibold text-[#F4F7FB]">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9AA7BD]">{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setTutorialOpen(false);
                  onUpdateSettings({ onboardingSeen: true });
                }}
                className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] px-6 py-2 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
              >
                Enter 3D Universe
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PortalOrbitTrack() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Spatial Universe Realms"
      className="holo-dock pointer-events-auto hidden h-11 items-center gap-0.5 rounded-full px-1.5 lg:flex"
    >
      {SpatialNavigationManager.portals.map((portal) => {
        const active = SpatialNavigationManager.isPortalActive(pathname, portal);
        const Icon = REALM_ICON[portal.realm];
        return (
          <Link
            key={portal.realm}
            href={portal.href}
            onClick={() => playCue("select")}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-all",
              active
                ? "bg-gradient-to-r from-[#3B82F6]/30 to-[#8B5CF6]/30 text-[#F4F7FB] shadow-[inset_0_0_0_1px_rgba(56,189,248,0.55)]"
                : "text-[#9AA7BD] hover:bg-white/8 hover:text-[#F4F7FB]",
            )}
          >
            <Icon
              className="size-3.5 shrink-0 transition-transform group-hover:scale-110"
              style={{ color: active ? portal.accent : undefined }}
              aria-hidden
            />
            <span>{portal.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
