import axe from "axe-core";

/**
 * Runs axe-core on rendered markup and returns the violations. Colour contrast is checked
 * separately in @deutschai/design-tokens, because jsdom has no layout or computed colours.
 */
export async function axeViolations(container: Element) {
  const result = await axe.run(container, {
    rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
}
