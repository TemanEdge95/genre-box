/** Keeps requests inside a published rate by waiting only the unused part of the gap. */
export function createPace(spacingMs: number, deps: {
  sleep: (ms: number) => Promise<void>;
  now?: () => number;
}) {
  const now = deps.now ?? (() => Date.now());
  let lastStarted: number | null = null;
  return {
    async beforeRequest() {
      if (lastStarted !== null) {
        const wait = Math.max(0, spacingMs - (now() - lastStarted));
        if (wait > 0) await deps.sleep(wait);
      }
      lastStarted = now();
    },
    markStarted() {
      lastStarted = now();
    },
  };
}
