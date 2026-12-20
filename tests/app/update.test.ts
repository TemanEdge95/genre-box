import { describe, expect, it, vi } from "vitest";
import { watchAppUpdate } from "../../src/app/update";

function worker() {
  const listeners = new Map<string, Set<() => void>>();
  return {
    state: "installing",
    addEventListener(type: string, listener: () => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    emit(type: string) {
      for (const listener of listeners.get(type) ?? []) listener();
    },
    postMessage: vi.fn(),
  };
}

function container(controller: object | null) {
  const listeners = new Map<string, Set<() => void>>();
  const installing = worker();
  const registration = {
    installing,
    waiting: null as ReturnType<typeof worker> | null,
    update: vi.fn(async () => undefined),
    addEventListener(type: string, listener: () => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    emit(type: string) {
      for (const listener of listeners.get(type) ?? []) listener();
    },
  };
  const swListeners = new Map<string, Set<() => void>>();
  const serviceWorker = {
    controller,
    register: vi.fn(async () => registration),
    getRegistration: vi.fn(async () => registration),
    addEventListener(type: string, listener: () => void) {
      const set = swListeners.get(type) ?? new Set();
      set.add(listener);
      swListeners.set(type, set);
    },
    emit(type: string) {
      for (const listener of swListeners.get(type) ?? []) listener();
    },
  };
  return { serviceWorker, registration, installing };
}

describe("app update", () => {
  it("asks the user to wait when a newer app is installing", async () => {
    const { serviceWorker, registration } = container({});
    const onUpdating = vi.fn();
    watchAppUpdate({ serviceWorker: serviceWorker as unknown as ServiceWorkerContainer, onUpdating, reload: vi.fn() });
    await Promise.resolve();
    registration.emit("updatefound");
    expect(onUpdating).toHaveBeenCalledTimes(1);
    expect(registration.update).toHaveBeenCalled();
  });

  it("does not interrupt the first install", async () => {
    const { serviceWorker, registration } = container(null);
    const onUpdating = vi.fn();
    watchAppUpdate({ serviceWorker: serviceWorker as unknown as ServiceWorkerContainer, onUpdating, reload: vi.fn() });
    await Promise.resolve();
    registration.emit("updatefound");
    expect(onUpdating).not.toHaveBeenCalled();
  });

  it("watches the service worker inside the GitHub Pages folder", async () => {
    const { serviceWorker } = container({});
    watchAppUpdate({
      serviceWorker: serviceWorker as unknown as ServiceWorkerContainer,
      onUpdating: vi.fn(),
      reload: vi.fn(),
      base: "/genre-box/",
    });
    await Promise.resolve();
    expect(serviceWorker.register).toHaveBeenCalledWith("/genre-box/sw.js", { scope: "/genre-box/" });
  });

  it("keeps the wait screen up before reloading", async () => {
    vi.useFakeTimers();
    const { serviceWorker, registration } = container({});
    const reload = vi.fn();
    watchAppUpdate({ serviceWorker: serviceWorker as unknown as ServiceWorkerContainer, onUpdating: vi.fn(), reload });
    await Promise.resolve();
    registration.emit("updatefound");
    serviceWorker.emit("controllerchange");
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2999);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
