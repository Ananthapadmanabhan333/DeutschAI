// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { fold } from "@/components/app-shell/app-search";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { NavList, isActive, moreNavItems, navItems } from "@/components/app-shell/nav-items";
import { axeViolations } from "@/test/axe";

const path = vi.hoisted(() => ({ current: "/mistakes" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

describe("NavList", () => {
  it("has the twelve destinations of the design, in order", () => {
    expect(navItems.map((i) => i.label)).toEqual([
      "Home",
      "Courses",
      "Grammar",
      "Vocabulary",
      "AI Tutor",
      "Speaking",
      "Listening",
      "Writing",
      "Exams",
      "Progress",
      "Achievements",
      "Settings",
    ]);
  });

  it("links every item to a page and marks the current one", async () => {
    path.current = "/mistakes";
    const { container } = render(
      <nav aria-label="Main">
        <NavList />
      </nav>,
    );
    for (const item of [...navItems, ...moreNavItems]) {
      expect(screen.getByRole("link", { name: item.label })).toHaveAttribute("href", item.href);
    }
    expect(screen.getByRole("link", { name: "Mistakes" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("keeps a lesson under Courses and includes 3D worlds without billing links", () => {
    const courses = navItems.find((i) => i.href === "/courses")!;
    const worldMap = moreNavItems.find((i) => i.href === "/courses/map");
    const wordRooms = moreNavItems.find((i) => i.href === "/vocabulary/rooms");
    const billing = moreNavItems.find((i) => i.href === "/account/billing");
    expect(isActive("/lessons/abc", courses)).toBe(true);
    expect(isActive("/coursesx", courses)).toBe(false);
    expect(worldMap?.label).toBe("3D World Map");
    expect(wordRooms?.label).toBe("3D Word Rooms");
    expect(billing).toBeUndefined();
  });
});

describe("BottomNav", () => {
  it("shows four places and a menu, and marks Menu when the page isn't one of them", async () => {
    path.current = "/grammar";
    const open = vi.fn();
    const { container } = render(<BottomNav onOpenMenu={open} menuOpen={false} />);
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual([
      "Home",
      "Courses",
      "AI Tutor",
      "Progress",
    ]);
    expect(screen.queryByRole("link", { current: "page" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(open).toHaveBeenCalledOnce();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("search matching", () => {
  it("ignores case, umlauts and ß", () => {
    expect(fold("Über")).toBe("uber");
    expect(fold("Straße")).toBe("strasse");
    expect(fold("Hören")).toContain(fold("hore"));
  });
});
