// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { NavList, navItems } from "@/components/app-shell/nav-items";
import { axeViolations } from "@/test/axe";

vi.mock("next/navigation", () => ({ usePathname: () => "/mistakes" }));

describe("NavList", () => {
  it("links every item to a page and marks the current one", async () => {
    const { container } = render(
      <nav aria-label="Main">
        <NavList />
      </nav>,
    );
    for (const item of navItems) {
      expect(screen.getByRole("link", { name: item.label })).toHaveAttribute("href", item.href);
    }
    expect(screen.getByRole("link", { name: "Mistakes" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
    expect(await axeViolations(container)).toEqual([]);
  });
});
