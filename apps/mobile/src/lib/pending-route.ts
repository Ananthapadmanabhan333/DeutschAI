import type { RouteId } from "@deutschai/domain";

/**
 * The route a visitor picked on the welcome screen, carried into onboarding after sign-up.
 * In memory only: if the app restarts, onboarding simply starts without a preselection.
 */
let pending: RouteId | null = null;

export function setPendingRoute(route: RouteId | null) {
  pending = route;
}

export function takePendingRoute(): RouteId | null {
  const route = pending;
  pending = null;
  return route;
}
