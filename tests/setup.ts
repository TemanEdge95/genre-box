class TestIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

import { afterEach } from "vitest";
import { applyLocale } from "../src/text";

afterEach(() => {
  localStorage.removeItem("genre-box.locale");
  applyLocale("en");
});

if (!("IntersectionObserver" in globalThis)) {
  Object.defineProperty(globalThis, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: TestIntersectionObserver,
  });
}
