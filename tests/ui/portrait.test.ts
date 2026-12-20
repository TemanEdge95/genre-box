import { describe, expect, it, vi } from "vitest";
import { isPhoneDevice, lockPortrait } from "../../src/ui/portrait";

describe("lockPortrait", () => {
  it("asks a phone to stay in portrait when the browser allows it", async () => {
    const lock = vi.fn(async () => undefined);
    await lockPortrait({ lock } as unknown as ScreenOrientation, true);
    expect(lock).toHaveBeenCalledWith("portrait");
  });

  it("leaves a desktop screen unlocked", async () => {
    const lock = vi.fn(async () => undefined);
    await lockPortrait({ lock } as unknown as ScreenOrientation, false);
    expect(lock).not.toHaveBeenCalled();
  });

  it("leaves the screen alone when locking is unavailable", async () => {
    await expect(lockPortrait(undefined, true)).resolves.toBeUndefined();
  });
});

describe("isPhoneDevice", () => {
  it("treats a phone as mobile and a desktop window as not", () => {
    expect(isPhoneDevice({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", shortSide: 390, coarse: true })).toBe(true);
    expect(isPhoneDevice({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile", shortSide: 412, coarse: true })).toBe(true);
    expect(isPhoneDevice({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", shortSide: 900, coarse: false })).toBe(false);
    expect(isPhoneDevice({ userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)", shortSide: 820, coarse: true })).toBe(false);
  });
});
