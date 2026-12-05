import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio } from "./contrast.ts";
import { nativeCss, nativeTailwindTokens, webCss } from "./css.ts";
import { themes } from "./tokens.ts";

const AA_TEXT = 4.5;
const AA_UI = 3;

describe.each(Object.entries(themes))("%s theme", (_, t) => {
  const textPairs: [string, string, string][] = [
    ["foreground on background", t.foreground, t.background],
    ["foreground on card", t.cardForeground, t.card],
    ["muted text on background", t.mutedForeground, t.background],
    ["muted text on card", t.mutedForeground, t.card],
    ["muted text on muted", t.mutedForeground, t.muted],
    ["primary button text", t.primaryForeground, t.primary],
    ["primary as text on background", t.primary, t.background],
    ["primary as text on card", t.primary, t.card],
    ["secondary button text", t.secondaryForeground, t.secondary],
    ["destructive button text", t.destructiveForeground, t.destructive],
    ["destructive as text on card", t.destructive, t.card],
    ["success as text on card", t.success, t.card],
    ["warning as text on card", t.warning, t.card],
    ["stamp label", t.stampForeground, t.stamp],
    ["popover text", t.popoverForeground, t.popover],
    ["terracotta button text", t.terracottaForeground, t.terracotta],
    ["terracotta as text on card", t.terracotta, t.card],
    ["muted text on secondary", t.mutedForeground, t.secondary],
    ["sidebar text", t.sidebarForeground, t.sidebar],
    ["sidebar muted text", t.sidebarMutedForeground, t.sidebar],
    ["sidebar current item", t.sidebarAccentForeground, t.sidebarAccent],
    ["sidebar text on current item", t.sidebarForeground, t.sidebarAccent],
  ];
  it.each(textPairs)("%s meets 4.5:1", (_, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each([
    ["input outline on card", t.input, t.card],
    ["input outline on background", t.input, t.background],
    ["focus ring on background", t.ring, t.background],
    ["focus ring on card", t.ring, t.card],
    ["sidebar focus ring", t.sidebarRing, t.sidebar],
  ])("%s meets 3:1", (_, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA_UI);
  });
});

describe("generated CSS", () => {
  const root = resolve(import.meta.dirname, "../../..");
  it.each([
    ["apps/web/src/app/tokens.css", webCss],
    ["apps/admin/src/app/tokens.css", webCss],
    ["apps/mobile/src/global.css", nativeCss],
    ["apps/mobile/tailwind.tokens.json", nativeTailwindTokens],
  ])("%s is up to date", (path, render) => {
    expect(readFileSync(resolve(root, path), "utf8")).toBe(render());
  });

  it("defines every role in both themes", () => {
    expect(Object.keys(themes.dark)).toEqual(Object.keys(themes.light));
  });
});
