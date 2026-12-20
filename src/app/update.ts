import { appAssetPath, appBasePath } from "./basePath";

const WAIT_MS = 3000;

/** Watch for a newer installed app, then reload once it takes over. */
export function watchAppUpdate(hooks: {
  onUpdating: () => void;
  reload?: () => void;
  serviceWorker?: ServiceWorkerContainer;
  base?: string;
}) {
  const serviceWorker = hooks.serviceWorker ?? (typeof navigator === "undefined" ? undefined : navigator.serviceWorker);
  if (!serviceWorker) return;
  const reload = hooks.reload ?? (() => location.reload());
  let hadController = Boolean(serviceWorker.controller);
  let updating = false;
  let reloaded = false;
  let shownAt = 0;

  const markUpdating = () => {
    if (!hadController || updating) return;
    updating = true;
    shownAt = Date.now();
    hooks.onUpdating();
  };

  serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (reloaded) return;
    reloaded = true;
    const wait = updating ? Math.max(0, WAIT_MS - (Date.now() - shownAt)) : 0;
    if (wait === 0) reload();
    else setTimeout(reload, wait);
  });

  const watchRegistration = (registration: ServiceWorkerRegistration) => {
    if (registration.waiting && hadController) markUpdating();
    registration.addEventListener("updatefound", () => {
      if (!hadController) return;
      markUpdating();
    });
    void registration.update();
  };

  void serviceWorker.register(appAssetPath("sw.js", hooks.base), { scope: appBasePath(hooks.base) }).then(watchRegistration);

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      void serviceWorker.getRegistration().then((registration) => {
        if (registration) void registration.update();
      });
    });
  }
}
