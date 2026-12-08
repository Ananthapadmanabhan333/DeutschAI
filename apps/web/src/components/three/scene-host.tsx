"use client";

import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from "react";

import { usePreference } from "@/lib/device-preferences";
import { cn } from "@/lib/utils";

import { hasWebGL, readDeviceHints, resolveQuality, type Quality } from "./quality";

/** What every scene module's default export receives from `SceneHost`. */
export interface SceneProps {
  quality: Quality;
  /** On screen and the tab visible: render. Otherwise stop the frame loop. */
  active: boolean;
  /** Cut instead of glide; no ambient motion. */
  reducedMotion: boolean;
  /** Call once the first frame has been drawn, so the fallback can fade out. */
  onReady: () => void;
  /** Call when WebGL fails (for example the context is lost); the fallback comes back. */
  onError: () => void;
}

export type SceneModule<P extends object = object> = { default: ComponentType<SceneProps & P> };

type Phase = "fallback" | "loading" | "ready" | "failed";

/**
 * The single entry to 3D (docs/animation/ANIMATION_ARCHITECTURE.md). It shows `fallback`
 * first and keeps it when WebGL is missing, the learner turned 3D off, or the scene fails.
 * The scene's code is only fetched once the host is near the viewport, rendering pauses
 * when it scrolls away or the tab is hidden, and unmounting the scene disposes it.
 *
 * `load` must be a stable, module-level function such as `() => import("./town-scene")`,
 * so the bundler gives the scene its own chunk.
 *
 * A `decorative` scene (the default) only sets the mood, so it also keeps the fallback for
 * learners who prefer reduced motion, and when the browser asks to save data. A scene people use to navigate passes
 * `decorative={false}`: it still loads, with camera moves cut and no ambient motion.
 *
 * `sceneProps` reach the scene beside `SceneProps`, for a scene that follows the page (the
 * learning map's selected district).
 */
export function SceneHost<P extends object = object>({
  load,
  fallback,
  label,
  decorative = true,
  sceneProps,
  className,
}: {
  load: () => Promise<SceneModule<P>>;
  fallback: ReactNode;
  sceneProps?: P;
  /** What the picture shows, for screen readers. Leave out when the text beside it says it. */
  label?: string;
  decorative?: boolean;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [preference] = usePreference("sceneQuality");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const client = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const pageVisible = usePageVisible();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // Next keeps recently visited routes rendered but hidden (React Activity) and reveals them
  // on back navigation. Hiding runs the scene's cleanup, which gives its WebGL context back;
  // revealing runs this effect again, and the new key mounts a fresh canvas and context.
  // Without it the revealed scene stayed "loading" on a lost context (found in stage 11).
  const [generation, setGeneration] = useState(0);
  // The generation reports are judged against. It moves at once when the host is shown
  // again: the old canvas reports its lost context before the new generation has rendered.
  const epoch = useRef(0);
  useEffect(() => {
    epoch.current += 1;
    // Re-shown after hiding: the old canvas may have reported its lost context on the way.
    setGeneration(epoch.current);
    setFailed(false);
    setReady(false);
  }, []);

  // Decided on the client only: the server render and first paint are always the fallback.
  // A decorative scene is not worth its download (three.js is about 250 KB) when the browser
  // asks to save data.
  const quality = useMemo(() => {
    if (!client || !hasWebGL() || (decorative && reducedMotion)) return null;
    const hints = readDeviceHints();
    if (decorative && hints.saveData) return null;
    return resolveQuality(preference, hints);
  }, [client, preference, reducedMotion, decorative]);

  useEffect(() => {
    const element = host.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const preload = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), {
      rootMargin: "200px",
    });
    const visible = new IntersectionObserver(([entry]) => setOnScreen(!!entry?.isIntersecting));
    preload.observe(element);
    visible.observe(element);
    return () => {
      preload.disconnect();
      visible.disconnect();
    };
  }, []);

  const wanted = quality !== null && near && !failed;
  const phase: Phase = failed ? "failed" : !wanted ? "fallback" : ready ? "ready" : "loading";
  const onReady = useCallback(() => setReady(true), []);
  const onGone = useCallback(() => setReady(false), []);
  // A report from an earlier mount (its canvas losing its context after the route was hidden
  // and shown again) is not this scene failing.
  const onError = useCallback(() => {
    if (epoch.current === generation) setFailed(true);
  }, [generation]);

  return (
    <div
      ref={host}
      className={cn("relative isolate overflow-hidden", className)}
      data-scene-state={phase}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-500",
          phase === "ready" && "pointer-events-none opacity-0",
        )}
      >
        {fallback}
      </div>
      {wanted && quality && (
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-500",
            phase === "ready" ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <SceneBoundary key={generation} onError={onError}>
            <Suspense fallback={null}>
              <SceneMount
                Scene={lazyScene(load as () => Promise<SceneModule>)}
                extra={sceneProps}
                onGone={onGone}
                quality={quality}
                active={onScreen && pageVisible}
                reducedMotion={reducedMotion}
                onReady={onReady}
                onError={onError}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}

/** A scene that throws (a failed chunk, a shader error) leaves the fallback in place. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const scenes = new WeakMap<
  () => Promise<SceneModule>,
  LazyExoticComponent<ComponentType<SceneProps>>
>();

/** One lazy component per scene module, kept for the life of the page. */
function lazyScene(load: () => Promise<SceneModule>) {
  let scene = scenes.get(load);
  if (!scene) {
    scene = lazy(load);
    scenes.set(load, scene);
  }
  return scene;
}

/** Renders the scene and tells the host when it goes, so the picture returns first. */
function SceneMount({
  Scene,
  onGone,
  extra,
  ...props
}: SceneProps & { Scene: ComponentType<SceneProps>; onGone: () => void; extra?: object }) {
  useEffect(() => onGone, [onGone]);
  return <Scene {...extra} {...props} />;
}

function noSubscription() {
  return () => {};
}

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== "function") return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => typeof window.matchMedia === "function" && window.matchMedia(query).matches,
    () => false,
  );
}

function usePageVisible(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      return () => document.removeEventListener("visibilitychange", onChange);
    },
    () => document.visibilityState !== "hidden",
    () => true,
  );
}
