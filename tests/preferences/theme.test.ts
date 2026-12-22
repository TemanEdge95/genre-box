import { describe, expect, it } from "vitest";
import { applyTheme, readTheme, saveTheme } from "../../src/preferences/theme";

const macChrome = {
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  platform: "MacIntel",
  maxTouchPoints: 0,
};

const iPhoneSafari = {
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  platform: "iPhone",
  maxTouchPoints: 5,
};

const iPadDesktop = {
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  platform: "MacIntel",
  maxTouchPoints: 5,
};

const windowsChrome = {
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  platform: "Win32",
  maxTouchPoints: 0,
};

const androidChrome = {
  userAgent:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  platform: "Linux armv8l",
  maxTouchPoints: 5,
};

function storage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("theme preference", () => {
  it("defaults to plain on a non-Apple device and restores glass", () => {
    const memory = storage();
    expect(readTheme(memory, windowsChrome)).toBe("plain");
    saveTheme("glass", memory);
    expect(memory.getItem("genre-box.theme")).toBe("glass");
    expect(readTheme(memory, windowsChrome)).toBe("glass");
  });

  it("defaults to glass on Mac, iPhone, and iPad when nothing is saved", () => {
    expect(readTheme(storage(), macChrome)).toBe("glass");
    expect(readTheme(storage(), iPhoneSafari)).toBe("glass");
    expect(readTheme(storage(), iPadDesktop)).toBe("glass");
  });

  it("does not save the guessed Apple default", () => {
    const memory = storage();
    expect(readTheme(memory, macChrome)).toBe("glass");
    expect(memory.getItem("genre-box.theme")).toBeNull();
  });

  it("keeps a saved Plain choice on an Apple device", () => {
    expect(readTheme(storage({ "genre-box.theme": "plain" }), macChrome)).toBe("plain");
  });

  it("keeps a saved Glass choice on a non-Apple device", () => {
    expect(readTheme(storage({ "genre-box.theme": "glass" }), windowsChrome)).toBe("glass");
  });

  it("defaults to plain on Android even with touch points", () => {
    expect(readTheme(storage(), androidChrome)).toBe("plain");
  });

  it("uses the device default when the saved value is unknown", () => {
    expect(readTheme(storage({ "genre-box.theme": "neon" }), windowsChrome)).toBe("plain");
    expect(readTheme(storage({ "genre-box.theme": "neon" }), macChrome)).toBe("glass");
  });

  it("uses the device default when storage cannot be read", () => {
    const broken = {
      getItem() {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(readTheme(broken, windowsChrome)).toBe("plain");
    expect(readTheme(broken, iPhoneSafari)).toBe("glass");
  });

  it("still applies the choice when storage cannot be written", () => {
    const broken = {
      setItem() {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(() => saveTheme("glass", broken)).not.toThrow();
  });

  it("sets data-theme on the page root", () => {
    applyTheme("glass");
    expect(document.documentElement.dataset.theme).toBe("glass");
    applyTheme("plain");
    expect(document.documentElement.dataset.theme).toBe("plain");
  });
});
