import { emptyProfile } from "@deutschai/domain";
import { act, renderHook } from "@testing-library/react-native";

import { useProfileForm } from "@/components/profile/use-profile-form";

describe("useProfileForm", () => {
  it("validates only the fields of the current step", async () => {
    const { result } = await renderHook(() => useProfileForm(emptyProfile));
    let ok = true;
    await act(async () => {
      ok = result.current.validate(["route"]);
    });
    expect(ok).toBe(false);
    expect(result.current.errors.route).toBe("Choose the reason that fits best.");
    await act(async () => result.current.set("route", "spouse"));
    expect(result.current.errors.route).toBeUndefined();
    await act(async () => {
      ok = result.current.validate(["route"]);
    });
    expect(ok).toBe(true);
  });

  it("rejects a target below the current level", async () => {
    const { result } = await renderHook(() =>
      useProfileForm({
        ...emptyProfile,
        route: "nursing",
        current_level: "B2",
        target_level: "A2",
      }),
    );
    await act(async () => {
      result.current.validate(["current_level", "target_level"]);
    });
    expect(result.current.errors.target_level).toBe(
      "Your target can't be below the level you have now.",
    );
  });
});
