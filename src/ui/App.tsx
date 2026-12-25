import { useEffect, useRef, useState } from "react";
import { SymbolIcon } from "./components/SymbolIcon";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CssBaseline from "@mui/material/CssBaseline";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import RadioGroup from "@mui/material/RadioGroup";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import Paper from "@mui/material/Paper";
import { ThemeProvider } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { themeFor } from "./theme";
import { isAbortError } from "../app/abort";
import type { AppController } from "../app/controller";
import { watchAppUpdate } from "../app/update";
import { readExcludedTags } from "../compare/excluded";
import type { CompareReview } from "../compare/find";
import type { CompareResult } from "../compare/apply";
import { LibraryQuotaError, type LibraryAccount, type PlaylistSummary } from "../library/types";
import type { ApplyResult } from "../plan/apply";
import { unfinishedParts } from "../plan/progress";
import { confirmCount, type Plan } from "../plan/build";
import { TUTORIAL_KEY } from "../preferences/keys";
import { applyScheme, hasSavedScheme, readScheme, SCHEME_EVENT } from "../preferences/scheme";
import { applyTheme, readTheme } from "../preferences/theme";
import { scrollErrorIntoView } from "./scrollError";
import { accountLineFor, applyLocale, readLocale, saveLocale, text, type Locale } from "../text";
import { AppBar } from "./components/AppBar";
import { ChoiceBar } from "./components/ChoiceBar";
import { BrandIcon } from "./components/Credit";
import { CompareResultView } from "./components/CompareResult";
import { CompareView, type CompareFilter } from "./components/CompareView";
import { DataView, type DataEditor } from "./components/DataView";
import { ExcludedTags } from "./components/ExcludedTags";
import { HowItWorks } from "./components/HowItWorks";
import { PlanView, type Filter } from "./components/PlanView";
import { PlaylistPicker } from "./components/PlaylistPicker";
import { SymbolRadio } from "./components/SymbolRadio";
import { ProgressBar } from "./components/ProgressBar";
import { ReloadGenresIcon, ReloadPlaylistsIcon } from "./components/ReloadIcons";
import { ResultView } from "./components/ResultView";
import { Settings, type SettingsEditor } from "./components/Settings";
import { SetupGuide } from "./components/SetupGuide";
import { MoveView, type MoveFilter } from "./components/MoveView";
import { WaitFigure } from "./components/WaitFigure";
import type { MoveReview } from "../compare/find";

/** `checking` is the first screen: it stays while the saved sign-in is tried, so Connect does not flash. */
type Screen = "checking" | "connect" | "setup" | "playlists" | "settings" | "scan" | "plan" | "result" | "compare" | "compare-review" | "compare-result" | "move" | "move-review" | "move-result";
type Tool = "sort" | "compare" | "move" | "data";
type MoveScope = "all" | "source";
const TOOLS: Tool[] = ["sort", "compare", "move", "data"];
type Place = { screen: Screen; help: boolean };

function placeOf(screen: Screen, help: boolean): Place {
  return { screen, help: help && screen === "playlists" };
}

function samePlace(left: Place | undefined, right: Place) {
  return Boolean(left && left.screen === right.screen && left.help === right.help);
}

function historyPlace(state: unknown): { place: Place; depth: number } | null {
  if (!state || typeof state !== "object") return null;
  const record = state as { genreBox?: Place; depth?: number };
  if (!record.genreBox || typeof record.genreBox.screen !== "string") return null;
  return { place: record.genreBox, depth: record.depth ?? 0 };
}

function formatReturnTime(at: number): string {
  return new Date(at).toLocaleString(readLocale() === "ru" ? "ru-RU" : "en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function quotaNotice(controller: AppController): string | null {
  const retry = controller.quotaRetryAt();
  if (!retry) return null;
  const when = formatReturnTime(retry.at);
  return retry.exact ? text.status.quotaReturnsAt(when) : text.status.quotaReturnsAfter(when);
}

function failureText(controller: AppController, reason: unknown, fallback: string): string {
  if (reason instanceof LibraryQuotaError) return quotaNotice(controller) ?? reason.message;
  return reason instanceof Error ? reason.message : fallback;
}

function StorageError() {
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollErrorIntoView(alert.current);
  }, []);
  return <Alert ref={alert} className="error-alert" severity="error">{text.storageUnavailable}</Alert>;
}

export function App(props: { controller: AppController | null; storageAvailable: boolean }) {
  applyLocale(readLocale());
  applyTheme(readTheme());
  const [scheme, setScheme] = useState(() => {
    const next = readScheme();
    applyScheme(next);
    return next;
  });
  useEffect(() => {
    const sync = () => setScheme(readScheme());
    window.addEventListener(SCHEME_EVENT, sync);
    const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: light)") : null;
    const follow = () => {
      if (hasSavedScheme()) return;
      const next = readScheme();
      applyScheme(next);
      setScheme(next);
    };
    media?.addEventListener("change", follow);
    return () => {
      window.removeEventListener(SCHEME_EVENT, sync);
      media?.removeEventListener("change", follow);
    };
  }, []);
  return (
    <ThemeProvider theme={themeFor(scheme)}>
      <CssBaseline />
      {!props.storageAvailable || !props.controller ? (
        <StorageError />
      ) : (
        <Shell controller={props.controller} />
      )}
    </ThemeProvider>
  );
}

function Shell({ controller }: { controller: AppController }) {
  const [locale, setLocale] = useState<Locale>(() => {
    const next = readLocale();
    applyLocale(next);
    return next;
  });
  const [screen, setScreen] = useState<Screen>("checking");
  const [account, setAccount] = useState<LibraryAccount | null>(null);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [tool, setTool] = useState<Tool>("sort");
  const [toolDir, setToolDir] = useState<"forward" | "back">("forward");
  const dataEditor = useRef<DataEditor | null>(null);
  const [dataDirty, setDataDirty] = useState(false);
  const [dataAdding, setDataAdding] = useState(false);
  const settingsEditor = useRef<SettingsEditor | null>(null);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const settingsDirtyRef = useRef(false);
  const pendingSettingsLeave = useRef<(() => void) | null>(null);
  const settingsHistoryLeave = useRef(false);
  const settingsAllowLeave = useRef(false);
  settingsDirtyRef.current = settingsDirty;
  const [compareReview, setCompareReview] = useState<CompareReview | null>(null);
  const [compareResult, setCompareResult] = useState<CompareResult | null>(null);
  const [compareFilter, setCompareFilter] = useState<CompareFilter>("ask");
  const [moveReview, setMoveReview] = useState<MoveReview | null>(null);
  const [moveResult, setMoveResult] = useState<CompareResult | null>(null);
  const [moveFilter, setMoveFilter] = useState<MoveFilter>("ask");
  const [moveScope, setMoveScope] = useState<MoveScope>("all");
  const [moveSourceId, setMoveSourceId] = useState("");
  const [error, setError] = useState("");
  const errorAlert = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [filter, setFilter] = useState<Filter>("ask");
  const [discardAsk, setDiscardAsk] = useState<"plan" | "compare" | "move" | "settings" | null>(null);
  const [progress, setProgress] = useState("");
  const [playlistWait, setPlaylistWait] = useState<"reload-playlists" | "reload-genres" | null>(null);
  const [stopped, setStopped] = useState(() => controller.isStopped());
  const [updating, setUpdating] = useState(false);
  const run = useRef(0);
  const stackRef = useRef<Place[]>([]);
  const skipHistory = useRef(false);
  const resettingHistory = useRef(false);
  const screenRef = useRef(screen);
  const helpRef = useRef(showHelp);
  const mounted = useRef(true);
  screenRef.current = screen;
  helpRef.current = showHelp;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (error && error !== text.status.stopped) scrollErrorIntoView(errorAlert.current);
  }, [error]);

  function stopWork() {
    run.current += 1;
    controller.stop();
    setStopped(true);
    setProgress("");
    setPlaylistWait(null);
    setError(text.status.stopped);
    setScreen((current) => (
      current === "plan" || current === "result" || current === "settings" || current === "compare-review" || current === "compare-result" || current === "move-review" || current === "move-result"
        ? current
        : "playlists"
    ));
  }

  async function loadPlaylists() {
    setStopped(false);
    setError("");
    controller.resume();
    setProgress(text.status.loadingPlaylists);
    setPlaylistWait("reload-playlists");
    const id = ++run.current;
    try {
      const next = await controller.getAccount();
      if (run.current !== id) return;
      if (next) {
        controller.rememberAccount(next);
        setAccount(next);
      }
      if (!controller.needsQuotaCheck || controller.needsQuotaCheck()) {
        setProgress(text.status.checkingQuota);
        await controller.checkQuota();
      }
      setProgress(text.status.loadingPlaylists);
      setPlaylists(await controller.listPlaylists(setProgress, true));
      if (run.current !== id) return;
      setScreen("playlists");
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      if (reason instanceof LibraryQuotaError) setPlaylists(await controller.listPlaylists(setProgress));
      setError(failureText(controller, reason, text.errors.playlistsNotLoaded));
      setScreen("playlists");
    } finally {
      if (run.current === id) {
        setProgress("");
        setPlaylistWait(null);
      }
    }
  }

  useEffect(() => {
    watchAppUpdate({ onUpdating: () => setUpdating(true), base: import.meta.env.BASE_URL });
  }, []);

  useEffect(() => {
    if (controller.isStopped()) {
      const saved = controller.savedAccount();
      if (saved) setAccount(saved);
      setError(text.status.stopped);
      setScreen(saved ? "playlists" : "connect");
      return;
    }
    const id = ++run.current;
    void controller.getAccount().then(async (next) => {
      if (run.current !== id) return;
      setAccount(next);
      if (next) controller.rememberAccount(next);
      if (!next) {
        setScreen("connect");
        return;
      }
      try {
        if (!controller.needsQuotaCheck || controller.needsQuotaCheck()) {
          setProgress(text.status.checkingQuota);
          await controller.checkQuota();
        }
        if (run.current !== id) return;
        setProgress(text.status.loadingPlaylists);
        setPlaylists(await controller.listPlaylists(setProgress));
        if (run.current !== id) return;
        const draft = await controller.loadDraft();
        if (draft) setPlan(draft);
        const stored = controller.lastResult();
        if (stored) setResult(stored);
        const compared = await controller.loadCompare();
        if (compared) setCompareReview(compared);
        const comparedResult = controller.lastCompareResult();
        if (comparedResult) setCompareResult(comparedResult);
        const moved = await controller.loadMove();
        if (moved) setMoveReview(moved);
        const movedResult = controller.lastMoveResult();
        if (movedResult) setMoveResult(movedResult);
        setScreen("playlists");
        if (!localStorage.getItem(TUTORIAL_KEY)) setShowHelp(true);
      } catch (reason) {
        if (run.current !== id || isAbortError(reason)) return;
        if (reason instanceof LibraryQuotaError) setPlaylists(await controller.listPlaylists(setProgress));
        setError(failureText(controller, reason, text.errors.playlistsNotLoaded));
        setScreen("playlists");
      } finally {
        if (run.current === id) setProgress("");
      }
    }).catch((reason: unknown) => {
      if (run.current !== id || isAbortError(reason)) return;
      setError(reason instanceof Error ? reason.message : text.errors.signInNotFinished);
      const saved = controller.savedAccount();
      if (!saved) {
        setScreen("connect");
        return;
      }
      setAccount(saved);
      void controller.listPlaylists().then((cached) => {
        if (run.current !== id) return;
        setPlaylists(cached);
        setScreen("playlists");
      });
    });
  }, [controller]);

  useEffect(() => {
    if (screen === "settings") return;
    settingsAllowLeave.current = false;
    settingsDirtyRef.current = false;
    setSettingsDirty(false);
  }, [screen]);

  useEffect(() => {
    function onPop(event: PopStateEvent) {
      if (resettingHistory.current) return;
      const next = historyPlace(event.state);
      if (!next) return;
      const leaving = screenRef.current;
      if (settingsHistoryLeave.current) {
        settingsHistoryLeave.current = false;
        if (next.place.screen === "settings") {
          history.back();
          return;
        }
      }
      if (leaving === "settings" && next.place.screen !== "settings" && settingsDirtyRef.current && !settingsAllowLeave.current) {
        const current = placeOf("settings", false);
        history.pushState({ genreBox: current, depth: stackRef.current.length - 1 }, "");
        pendingSettingsLeave.current = () => {
          settingsEditor.current?.discard();
          settingsDirtyRef.current = false;
          setSettingsDirty(false);
          settingsAllowLeave.current = true;
          settingsHistoryLeave.current = true;
          history.back();
        };
        setDiscardAsk("settings");
        return;
      }
      const alreadyThere = leaving === next.place.screen && helpRef.current === next.place.help;
      if (!alreadyThere) skipHistory.current = true;
      stackRef.current = stackRef.current.slice(0, next.depth + 1);
      stackRef.current[next.depth] = next.place;
      if ((leaving === "scan" || leaving === "compare" || leaving === "move") && next.place.screen === "playlists") stopWork();
      if (leaving === "result" && next.place.screen === "playlists") void refreshPlaylists();
      if (leaving === "compare-result" && next.place.screen === "playlists") {
        setTool("compare");
        void refreshPlaylists();
      }
      if (leaving === "move-result" && next.place.screen === "playlists") {
        setTool("move");
        void refreshPlaylists();
      }
      if (leaving === "playlists" && helpRef.current && !next.place.help) localStorage.setItem(TUTORIAL_KEY, "1");
      if (alreadyThere) return;
      setScreen(next.place.screen);
      setShowHelp(next.place.help);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [controller]);

  useEffect(() => {
    if (screen === "checking") return;
    if (skipHistory.current) {
      skipHistory.current = false;
      return;
    }
    const next = placeOf(screen, showHelp);
    const stack = stackRef.current;
    const top = stack[stack.length - 1];
    if (!top) {
      const root = placeOf(next.screen, false);
      stack.push(root);
      history.replaceState({ genreBox: root, depth: 0 }, "");
      if (!samePlace(root, next)) {
        stack.push(next);
        history.pushState({ genreBox: next, depth: 1 }, "");
      }
      return;
    }
    if (samePlace(top, next)) return;
    const under = stack[stack.length - 2];
    if (samePlace(under, next)) {
      if (mounted.current) history.back();
      return;
    }
    const replace = top.screen === "scan" || top.screen === "compare" || top.screen === "move"
      || (top.screen === "plan" && next.screen === "result")
      || (top.screen === "compare-review" && next.screen === "compare-result")
      || (top.screen === "move-review" && next.screen === "move-result")
      || (top.screen === "settings" && next.screen === "connect");
    if (replace) {
      stack[stack.length - 1] = next;
      history.replaceState({ genreBox: next, depth: stack.length - 1 }, "");
      return;
    }
    stack.push(next);
    history.pushState({ genreBox: next, depth: stack.length - 1 }, "");
  }, [screen, showHelp]);

  async function reloadSavedGenres() {
    setStopped(false);
    setError("");
    setNotice("");
    controller.resume();
    setProgress(text.status.loadingPlaylists);
    setPlaylistWait("reload-genres");
    const id = ++run.current;
    try {
      const result = await controller.reloadGenres(playlists, setProgress);
      if (run.current !== id) return;
      if (result.lookupFailed > 0) setError(text.status.genresLookupFailed(result.lookupFailed));
      else setNotice(text.status.genresSaved(result.artists));
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.scanStopped));
    } finally {
      if (run.current === id) {
        setProgress("");
        setPlaylistWait(null);
      }
    }
  }

  async function refreshPlaylists() {
    setPlaylistWait("reload-playlists");
    try {
      if (!controller.needsQuotaCheck || controller.needsQuotaCheck()) {
        setProgress(text.status.checkingQuota);
        await controller.checkQuota();
      }
      setProgress(text.status.loadingPlaylists);
      setPlaylists(await controller.listPlaylists(setProgress, true));
      setError("");
    } catch (reason) {
      if (isAbortError(reason)) return;
      if (reason instanceof LibraryQuotaError) setPlaylists(await controller.listPlaylists(setProgress));
      setError(failureText(controller, reason, text.errors.playlistsNotLoaded));
    } finally {
      setProgress("");
      setPlaylistWait(null);
    }
  }

  function startScan() {
    setScreen("scan");
    setError("");
    setProgress(text.status.readingSource);
    const id = ++run.current;
    void controller.scan(sourceId, setProgress).then((next) => {
      if (run.current !== id) return;
      setPlan(next);
      setScreen("plan");
      const notice = quotaNotice(controller);
      if (notice) setError(notice);
    }).catch((reason: unknown) => {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.scanStopped));
      setScreen("playlists");
    }).finally(() => {
      if (run.current === id) setProgress("");
    });
  }

  function startMove() {
    setScreen("move");
    setError("");
    setProgress(text.status.checkingPlaylists);
    const id = ++run.current;
    void controller.move(readExcludedTags(localStorage), setProgress, moveScope === "source" ? moveSourceId : undefined).then((review) => {
      if (run.current !== id) return;
      setMoveReview(review);
      setMoveFilter("ask");
      setScreen("move-review");
      const notice = quotaNotice(controller);
      if (notice) setError(notice);
    }).catch((reason: unknown) => {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.scanStopped));
      setScreen("playlists");
    }).finally(() => {
      if (run.current === id) setProgress("");
    });
  }

  function startCompare() {
    setScreen("compare");
    setError("");
    setProgress(text.status.checkingPlaylists);
    const id = ++run.current;
    void controller.compare(readExcludedTags(localStorage), setProgress).then((review) => {
      if (run.current !== id) return;
      setCompareReview(review);
      setCompareFilter("ask");
      setScreen("compare-review");
      const notice = quotaNotice(controller);
      if (notice) setError(notice);
    }).catch((reason: unknown) => {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.scanStopped));
      setScreen("playlists");
    }).finally(() => {
      if (run.current === id) setProgress("");
    });
  }

  async function confirmCompare() {
    setError("");
    setProgress(text.status.checkingPlaylists);
    const id = ++run.current;
    try {
      const result = await controller.confirmCompare(setProgress);
      if (run.current !== id) return;
      setCompareResult(result);
      setScreen("compare-result");
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.updateStopped));
    } finally {
      if (run.current === id) setProgress("");
    }
  }

  async function confirmMove() {
    setError("");
    setProgress(text.status.checkingPlaylists);
    const id = ++run.current;
    try {
      const result = await controller.confirmMove(setProgress);
      if (run.current !== id) return;
      setMoveResult(result);
      setScreen("move-result");
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.updateStopped));
    } finally {
      if (run.current === id) setProgress("");
    }
  }

  async function retryMove() {
    setProgress(text.status.retryingFailedAdds);
    const id = ++run.current;
    try {
      const next = await controller.retryMove(setProgress);
      if (run.current === id) setMoveResult(next);
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.retryStopped));
    } finally {
      if (run.current === id) setProgress("");
    }
  }

  async function retryCompare() {
    setProgress(text.status.retryingFailedAdds);
    const id = ++run.current;
    try {
      const next = await controller.retryCompare(setProgress);
      if (run.current === id) setCompareResult(next);
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.retryStopped));
    } finally {
      if (run.current === id) setProgress("");
    }
  }

  async function confirmPlan() {
    setError("");
    setProgress(text.status.savingPlan);
    const id = ++run.current;
    try {
      const result = await controller.confirm(setProgress);
      if (run.current !== id) return;
      setResult(result);
      setScreen("result");
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.updateStopped));
    } finally {
      if (run.current === id) setProgress("");
    }
  }

  async function retryFailed() {
    setProgress(text.status.retryingFailedAdds);
    const id = ++run.current;
    try {
      const next = await controller.retry(setProgress);
      if (run.current === id) setResult(next);
    } catch (reason) {
      if (run.current !== id || isAbortError(reason)) return;
      setError(failureText(controller, reason, text.errors.retryStopped));
    } finally {
      if (run.current === id) setProgress("");
    }
  }

  const quotaReached = controller.quotaRetryAt() !== null;
  return (
    <>
      {updating ? (
        <div className="app-update" role="status">
          <WaitFigure kind="update" />
          <Typography variant="body1">{text.status.updating}</Typography>
        </div>
      ) : null}
      <AppBar
        brand={controller.brand}
        accountLine={account ? accountLineFor(account, controller.brand.name) : null}
        showNav={Boolean(account) && screen !== "connect" && screen !== "checking"}
        settingsOpen={screen === "settings"}
        showSettings={screen === "playlists"}
        onSettings={() => setScreen("settings")}
        onMainPage={() => {
          const go = () => setScreen(account ? "playlists" : "connect");
          if (screen === "settings" && settingsDirtyRef.current) {
            pendingSettingsLeave.current = () => {
              settingsEditor.current?.discard();
              settingsDirtyRef.current = false;
              setSettingsDirty(false);
              go();
            };
            setDiscardAsk("settings");
            return;
          }
          go();
        }}
      >
        {progress && screen !== "checking" ? <ProgressBar message={progress} onStop={stopWork} /> : null}
      </AppBar>
      <main className={screen === "connect" || screen === "setup" || screen === "playlists" || screen === "settings" || screen === "plan" || screen === "compare-review" || screen === "move-review" || screen === "result" || screen === "compare-result" || screen === "move-result" ? "content has-bottom-nav" : "content"}>
        {error ? <Alert ref={errorAlert} className="motion-enter error-alert" severity={error === text.status.stopped ? "info" : "error"} role="alert">{error}</Alert> : null}
        {notice ? <Alert className="motion-enter" severity="success" role="status">{notice}</Alert> : null}
        <div key={screen} className="screen-stack motion-screen">
        {screen === "connect" && !progress ? (
          <section className="hero">
            <div className="hero-body">
              <WaitFigure kind="welcome" />
              <Typography variant="h4" component="h2">{text.connect.headline}</Typography>
              <Typography color="text.secondary">{text.connect.body}</Typography>
            </div>
          </section>
        ) : null}
        {screen === "setup" ? (
          <SetupGuide
            controller={controller}
            onConnect={() => {
              void controller.connect().catch((reason: unknown) => {
                setError(reason instanceof Error ? reason.message : text.errors.signInNotFinished);
              });
            }}
          />
        ) : null}
        {screen === "settings" ? (
          <Settings
            controller={controller}
            account={account}
            locale={locale}
            onLocale={(next) => {
              saveLocale(next);
              applyLocale(next);
              setLocale(next);
            }}
            onImported={async () => {
              setPlan(await controller.loadDraft());
              setResult(controller.lastResult());
              setCompareReview(await controller.loadCompare());
              setCompareResult(controller.lastCompareResult());
              setMoveReview(await controller.loadMove());
              setMoveResult(controller.lastMoveResult());
              setPlaylists(await controller.listPlaylists());
            }}
            onCleared={() => {
              setPlaylists([]);
              setSourceId("");
              setPlan(null);
              setResult(null);
              setCompareReview(null);
              setCompareResult(null);
              setMoveReview(null);
              setMoveResult(null);
              setError("");
              setNotice("");
              setScreen("playlists");
            }}
            onEditorChange={(editor) => {
              settingsEditor.current = editor;
              if (!settingsAllowLeave.current) setSettingsDirty(editor.dirty);
            }}
            onDisconnect={() => {
              const leave = () => void controller.disconnect().then(() => {
                setAccount(null);
                setPlaylists([]);
                setSourceId("");
                setPlan(null);
                setResult(null);
                setCompareReview(null);
                setCompareResult(null);
                setMoveReview(null);
                setMoveResult(null);
                setError("");
                const root = placeOf("connect", false);
                const depth = historyPlace(history.state)?.depth ?? 0;
                stackRef.current = [root];
                skipHistory.current = true;
                setScreen("connect");
                const settle = () => history.replaceState({ genreBox: root, depth: 0 }, "");
                if (depth > 0) {
                  resettingHistory.current = true;
                  const onRoot = () => {
                    window.removeEventListener("popstate", onRoot);
                    resettingHistory.current = false;
                    settle();
                  };
                  window.addEventListener("popstate", onRoot);
                  history.go(-depth);
                } else {
                  settle();
                }
              });
              if (settingsDirtyRef.current) {
                pendingSettingsLeave.current = () => {
                  settingsEditor.current?.discard();
                  settingsDirtyRef.current = false;
                  setSettingsDirty(false);
                  leave();
                };
                setDiscardAsk("settings");
                return;
              }
              leave();
            }}
          />
        ) : null}
        {screen === "playlists" && !progress ? (
          <ChoiceBar
            className="is-tools"
            label={text.tools.label}
            value={tool}
            onChange={(value) => {
              setToolDir(TOOLS.indexOf(value) > TOOLS.indexOf(tool) ? "forward" : "back");
              setTool(value);
              if (value !== "data") {
                setDataAdding(false);
                setDataDirty(false);
              }
            }}
            options={[
              { value: "sort", label: text.tools.sort, icon: <SymbolIcon name="sort" fontSize="small" /> },
              { value: "compare", label: text.tools.compare, icon: <SymbolIcon name="compare_arrows" fontSize="small" /> },
              { value: "move", label: text.tools.move, icon: <SymbolIcon name="arrow_forward" fontSize="small" /> },
              { value: "data", label: text.tools.data, icon: <SymbolIcon name="storage" fontSize="small" /> },
            ]}
          />
        ) : null}
        {screen === "playlists" && !progress && showHelp && (tool === "sort" || tool === "compare" || tool === "move") ? (
          <div className="motion-enter">
            <HowItWorks
              steps={tool === "move" ? text.moveHowItWorks.steps : tool === "compare" ? text.compareHowItWorks.steps : text.howItWorks.steps(controller.tagPlace)}
              onClose={() => { localStorage.setItem(TUTORIAL_KEY, "1"); setShowHelp(false); }}
            />
          </div>
        ) : null}
        {screen === "playlists" && !progress ? (
          <div key={tool} className={toolDir === "forward" ? "motion-peer is-forward" : "motion-peer is-back"}>
        {tool === "sort" ? (
          <PlaylistPicker
            frame
            brand={controller.brand}
            playlists={playlists}
            value={sourceId}
            onChange={setSourceId}
          >
            <div className="source-heading">
              <div className="copy-block">
                <Typography variant="h5" component="h2">{text.playlists.sourceLabel}</Typography>
                <Typography variant="body2" color="text.secondary">{text.playlists.sourceHint}</Typography>
              </div>
              <Button className="help-action" variant="outlined" startIcon={<SymbolIcon name="info" />} onClick={() => setShowHelp(true)}>{text.actions.howItWorks}</Button>
            </div>
          </PlaylistPicker>
        ) : null}
        {tool === "compare" ? (
          <Card>
            <CardContent>
            <fieldset className="source-block">
              <div className="source-heading">
                <div className="copy-block">
                  <Typography variant="h5" component="h2">{text.compare.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{text.compare.hint}</Typography>
                </div>
                <Button className="help-action" variant="outlined" startIcon={<SymbolIcon name="info" />} onClick={() => setShowHelp(true)}>{text.actions.howItWorks}</Button>
              </div>
            </fieldset>
            </CardContent>
          </Card>
        ) : null}
        {tool === "move" ? (
          <>
          <Card>
            <CardContent>
            <fieldset className="source-block">
              <div className="source-heading">
                <div className="copy-block">
                  <Typography variant="h5" component="h2">{text.move.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{text.move.hint}</Typography>
                </div>
                <Button className="help-action" variant="outlined" startIcon={<SymbolIcon name="info" />} onClick={() => setShowHelp(true)}>{text.actions.howItWorks}</Button>
              </div>
              <FormControl className="scope">
                <FormLabel id="move-scope">{text.move.scope.label}</FormLabel>
                <RadioGroup
                  aria-labelledby="move-scope"
                  value={moveScope}
                  onChange={(_, value) => setMoveScope(value as MoveScope)}
                >
                  <FormControlLabel value="all" control={<SymbolRadio color="primary" />} label={text.move.scope.all} />
                  <FormControlLabel value="source" control={<SymbolRadio color="primary" />} label={text.move.scope.source} />
                </RadioGroup>
              </FormControl>
            </fieldset>
            </CardContent>
          </Card>
          {moveScope === "source" ? (
            <PlaylistPicker
              frame
              brand={controller.brand}
              playlists={playlists}
              value={moveSourceId}
              onChange={setMoveSourceId}
            >
              <div className="source-heading">
                <div className="copy-block">
                  <Typography variant="h5" component="h2">{text.playlists.sourceLabel}</Typography>
                  <Typography variant="body2" color="text.secondary">{text.move.sourceHint}</Typography>
                </div>
              </div>
            </PlaylistPicker>
          ) : null}
          </>
        ) : null}
        {tool === "data" ? (
          <>
          <ExcludedTags />
          <DataView
            controller={controller}
            onEditorChange={(editor) => {
              dataEditor.current = editor;
              setDataDirty(editor.dirty);
              setDataAdding(editor.adding);
            }}
          />
          </>
        ) : null}
          </div>
        ) : null}
        {screen === "plan" && plan && !progress ? (
          <PlanView
            plan={plan}
            brand={controller.brand}
            filter={filter}
            onFilter={setFilter}
            onSaveRow={async (rowKey, tags, scope) => setPlan(await controller.saveRow(rowKey, tags, scope))}
            onRename={async (key, name) => setPlan(await controller.renameCreate(key, name))}
            onAskAgain={async (rowKey) => setPlan(await controller.askAgain(rowKey))}
            onRemoveCreate={async (key) => setPlan(await controller.removeCreate(key))}
            busy={Boolean(progress)}
          />
        ) : null}
        {screen === "compare-review" && compareReview && !progress ? (
          <CompareView
            review={compareReview}
            brand={controller.brand}
            filter={compareFilter}
            onFilter={setCompareFilter}
            onChoose={(artistId, choice) => setCompareReview(controller.chooseArtist(artistId, choice))}
            onCreate={(artistId, playlist) => {
              const review = controller.createComparePlaylist(artistId, playlist);
              if (!review) return false;
              setCompareReview(review);
              return true;
            }}
            onUpdateCreate={(key, playlist) => {
              const review = controller.updateComparePlaylist(key, playlist);
              if (!review) return false;
              setCompareReview(review);
              return true;
            }}
            onRemoveCreate={(key) => {
              const review = controller.removeComparePlaylist(key);
              if (review) setCompareReview(review);
            }}
            busy={Boolean(progress)}
          />
        ) : null}
        {screen === "compare-result" && compareResult ? (
          <CompareResultView
            result={compareResult}
            quotaNotice={quotaNotice(controller)}
            continueDisabled={quotaReached}
            onRetry={retryCompare}
          />
        ) : null}
        {screen === "move-review" && moveReview && !progress ? (
          <MoveView
            review={moveReview}
            brand={controller.brand}
            filter={moveFilter}
            onFilter={setMoveFilter}
            onChoose={(artistId, choice) => setMoveReview(controller.chooseMoveArtist(artistId, choice))}
            onCreate={(artistId, playlist) => {
              const review = controller.createMovePlaylist(artistId, playlist);
              if (!review) return false;
              setMoveReview(review);
              return true;
            }}
            onUpdateCreate={(key, playlist) => {
              const review = controller.updateMovePlaylist(key, playlist);
              if (!review) return false;
              setMoveReview(review);
              return true;
            }}
            onRemoveCreate={(key) => {
              const review = controller.removeMovePlaylist(key);
              if (review) setMoveReview(review);
            }}
            busy={Boolean(progress)}
          />
        ) : null}
        {screen === "move-result" && moveResult ? (
          <CompareResultView
            result={moveResult}
            quotaNotice={quotaNotice(controller)}
            continueDisabled={quotaReached}
            onRetry={retryMove}
          />
        ) : null}
        {screen === "result" && result ? (
          <ResultView
            result={result}
            quotaNotice={quotaNotice(controller)}
            continueDisabled={quotaReached}
            onRetry={retryFailed}
          />
        ) : null}
        </div>
        {screen === "checking" ? <div className="wait-stage"><WaitFigure kind="sign-in" /></div> : null}
        {screen === "playlists" && progress && playlistWait ? <div className="wait-stage"><WaitFigure kind={playlistWait} /></div> : null}
        {screen === "scan" ? <div className="wait-stage"><WaitFigure kind="sort-prep" /></div> : null}
        {screen === "compare" ? <div className="wait-stage"><WaitFigure kind="compare-prep" /></div> : null}
        {screen === "move" ? <div className="wait-stage"><WaitFigure kind="move-prep" /></div> : null}
        {screen === "plan" && plan && progress ? <div className="wait-stage"><WaitFigure kind="sort-save" /></div> : null}
        {screen === "compare-review" && compareReview && progress ? <div className="wait-stage"><WaitFigure kind="compare-save" /></div> : null}
        {screen === "move-review" && moveReview && progress ? <div className="wait-stage"><WaitFigure kind="move-save" /></div> : null}
        {screen === "connect" && !progress ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.connect.actionsLabel}>
            <div className="bottom-nav-inner">
              <Button
                className="connect-action"
                variant="contained"
                size="large"
                startIcon={<BrandIcon brand={controller.brand} decorative />}
                onClick={() => {
                  if (!controller.setup.isConfigured()) {
                    setScreen("setup");
                    return;
                  }
                  void controller.connect().catch((reason: unknown) => {
                    setError(reason instanceof Error ? reason.message : text.errors.signInNotFinished);
                  });
                }}
              >
                {text.actions.connect(controller.setup.label)}
              </Button>
            </div>
          </Paper>
        ) : null}
        {screen === "settings" ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.settings.actionsLabel}>
            <div className="bottom-nav-inner is-row">
              <Button
                className="nav-primary"
                variant="contained"
                size="large"
                startIcon={<SymbolIcon name="check" />}
                disabled={!settingsDirty}
                onClick={() => settingsEditor.current?.save()}
              >
                {text.actions.save}
              </Button>
            </div>
          </Paper>
        ) : null}
        {screen === "playlists" ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.playlists.actionsLabel}>
            <div className="bottom-nav-inner is-row">
              {!progress ? (
                dataAdding ? (
                  <Button
                    className="nav-compact"
                    variant="outlined"
                    size="large"
                    startIcon={<SymbolIcon name="delete" />}
                    aria-label={text.actions.discard}
                    onClick={() => dataEditor.current?.discard()}
                  >
                    <span className="nav-label">{text.actions.discard}</span>
                  </Button>
                ) : (
                  <>
                    <Button
                      className="nav-compact"
                      variant="outlined"
                      size="large"
                      startIcon={<ReloadPlaylistsIcon />}
                      aria-label={stopped || playlists.length === 0 ? text.actions.loadPlaylists : text.actions.reloadPlaylists}
                      disabled={quotaReached}
                      onClick={() => void loadPlaylists()}
                    >
                      <span className="nav-label">{stopped || playlists.length === 0 ? text.actions.loadPlaylists : text.actions.reloadPlaylists}</span>
                    </Button>
                    <Button
                      className="nav-compact"
                      variant="outlined"
                      size="large"
                      startIcon={<ReloadGenresIcon />}
                      aria-label={text.actions.reloadGenres}
                      disabled={quotaReached || playlists.length === 0}
                      onClick={() => void reloadSavedGenres()}
                    >
                      <span className="nav-label">{text.actions.reloadGenres}</span>
                    </Button>
                  </>
                )
              ) : null}
              {tool === "sort" && plan ? (
                <Button className="nav-compact" variant="outlined" size="large" startIcon={<SymbolIcon name="assignment_return" />} aria-label={text.actions.resumePlan} onClick={() => setScreen(unfinishedParts(result?.parts, result?.failed.length ?? 0) && result?.stopped ? "result" : "plan")}>
                  <span className="nav-label">{text.actions.resumePlan}</span>
                </Button>
              ) : null}
              {tool === "compare" && compareReview ? (
                <Button className="nav-compact" variant="outlined" size="large" startIcon={<SymbolIcon name="assignment_return" />} aria-label={text.actions.resumeCompare} onClick={() => setScreen(unfinishedParts(compareResult?.parts, compareResult?.failed.length ?? 0) && compareResult?.stopped ? "compare-result" : "compare-review")}>
                  <span className="nav-label">{text.actions.resumeCompare}</span>
                </Button>
              ) : null}
              {tool === "move" && moveReview ? (
                <Button className="nav-compact" variant="outlined" size="large" startIcon={<SymbolIcon name="assignment_return" />} aria-label={text.actions.resumeMove} onClick={() => setScreen(unfinishedParts(moveResult?.parts, moveResult?.failed.length ?? 0) && moveResult?.stopped ? "move-result" : "move-review")}>
                  <span className="nav-label">{text.actions.resumeMove}</span>
                </Button>
              ) : null}
              {tool === "sort" || tool === "compare" || tool === "move" ? (
                <Button
                  className="nav-primary"
                  variant="contained"
                  size="large"
                  startIcon={tool === "sort" ? <SymbolIcon name="sort" /> : tool === "move" ? <SymbolIcon name="arrow_forward" /> : <SymbolIcon name="compare_arrows" />}
                  disabled={Boolean(progress) || (tool === "sort" && !sourceId) || (tool === "move" && moveScope === "source" && !moveSourceId)}
                  onClick={tool === "sort" ? startScan : tool === "move" ? startMove : startCompare}
                >
                  {tool === "sort" ? text.actions.scan : tool === "move" ? text.actions.move : text.actions.compare}
                </Button>
              ) : null}
              {tool === "data" ? (
                <Button
                  className="nav-primary"
                  variant="contained"
                  size="large"
                  startIcon={<SymbolIcon name="check" />}
                  disabled={!dataDirty || Boolean(progress)}
                  onClick={() => void dataEditor.current?.save()}
                >
                  {text.actions.save}
                </Button>
              ) : null}
            </div>
          </Paper>
        ) : null}
        {screen === "plan" && plan && !progress ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.plan.actionsLabel}>
            <div className="bottom-nav-inner is-row">
              <Button
                className="nav-compact"
                variant="outlined"
                size="large"
                startIcon={<SymbolIcon name="delete" />}
                aria-label={text.actions.discardPlan}
                disabled={Boolean(progress)}
                onClick={() => setDiscardAsk("plan")}
              >
                <span className="nav-label">{text.actions.discardPlan}</span>
              </Button>
              <Button
                className="nav-primary"
                variant="contained"
                size="large"
                startIcon={<SymbolIcon name="check" />}
                disabled={quotaReached || Boolean(progress) || plan.rows.some((row) => row.state !== "skipped" && row.tags.length === 0) || confirmCount(plan) === 0}
                onClick={() => void confirmPlan()}
              >
                {text.plan.update(confirmCount(plan))}
              </Button>
            </div>
          </Paper>
        ) : null}
        {screen === "compare-review" && compareReview && !progress ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.compare.actionsLabel}>
            <div className="bottom-nav-inner is-row">
              <Button
                className="nav-compact"
                variant="outlined"
                size="large"
                startIcon={<SymbolIcon name="delete" />}
                aria-label={text.actions.discardCompare}
                disabled={Boolean(progress)}
                onClick={() => setDiscardAsk("compare")}
              >
                <span className="nav-label">{text.actions.discardCompare}</span>
              </Button>
              <Button
                className="nav-primary"
                variant="contained"
                size="large"
                startIcon={<SymbolIcon name="check" />}
                disabled={quotaReached || Boolean(progress) || compareReview.groups.every((group) => {
                  const choice = compareReview.choices[group.artistId];
                  return !choice || choice === "skip";
                })}
                onClick={() => void confirmCompare()}
              >
                {text.compare.update(compareReview.groups.filter((group) => {
                  const choice = compareReview.choices[group.artistId];
                  return Boolean(choice) && choice !== "skip";
                }).length)}
              </Button>
            </div>
          </Paper>
        ) : null}
        {screen === "result" && result ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.actions.backToPlaylists}>
            <div className="bottom-nav-inner">
              <Button
                variant="contained"
                size="large"
                onClick={() => void refreshPlaylists().then(() => setScreen("playlists"))}
              >
                {text.actions.backToPlaylists}
              </Button>
            </div>
          </Paper>
        ) : null}
        {screen === "compare-result" && compareResult ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.actions.backToPlaylists}>
            <div className="bottom-nav-inner">
              <Button
                variant="contained"
                size="large"
                onClick={() => void refreshPlaylists().then(() => {
                  setScreen("playlists");
                  setTool("compare");
                })}
              >
                {text.actions.backToPlaylists}
              </Button>
            </div>
          </Paper>
        ) : null}
        {screen === "move-review" && moveReview && !progress ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.move.actionsLabel}>
            <div className="bottom-nav-inner is-row">
              <Button
                className="nav-compact"
                variant="outlined"
                size="large"
                startIcon={<SymbolIcon name="delete" />}
                aria-label={text.actions.discardMove}
                disabled={Boolean(progress)}
                onClick={() => setDiscardAsk("move")}
              >
                <span className="nav-label">{text.actions.discardMove}</span>
              </Button>
              <Button
                className="nav-primary"
                variant="contained"
                size="large"
                startIcon={<SymbolIcon name="check" />}
                disabled={quotaReached || Boolean(progress) || moveReview.groups.every((group) => {
                  const choice = moveReview.choices[group.artistId];
                  return !choice || choice === "skip";
                })}
                onClick={() => void confirmMove()}
              >
                {text.move.update(moveReview.groups.filter((group) => {
                  const choice = moveReview.choices[group.artistId];
                  return Boolean(choice) && choice !== "skip";
                }).length)}
              </Button>
            </div>
          </Paper>
        ) : null}
        {screen === "move-result" && moveResult ? (
          <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.actions.backToPlaylists}>
            <div className="bottom-nav-inner">
              <Button
                variant="contained"
                size="large"
                onClick={() => void refreshPlaylists().then(() => {
                  setScreen("playlists");
                  setTool("move");
                })}
              >
                {text.actions.backToPlaylists}
              </Button>
            </div>
          </Paper>
        ) : null}
      </main>
      <Dialog
        open={discardAsk !== null}
        onClose={() => {
          pendingSettingsLeave.current = null;
          setDiscardAsk(null);
        }}
        aria-labelledby="discard-ask"
        slotProps={{ paper: { className: "leave-dialog" } }}
      >
        <DialogContent>
          <Typography id="discard-ask">{discardAsk === "settings" ? text.actions.leaveSettingsWithoutSaving : text.actions.leaveWithoutSaving}</Typography>
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            onClick={() => {
              pendingSettingsLeave.current = null;
              setDiscardAsk(null);
            }}
          >
            {text.actions.stay}
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              const kind = discardAsk;
              setDiscardAsk(null);
              if (kind === "plan") {
                void controller.discardDraft().then(() => {
                  setPlan(null);
                  setScreen("playlists");
                });
              } else if (kind === "compare") {
                void controller.discardCompare().then(() => {
                  setCompareReview(null);
                  setCompareResult(null);
                  setScreen("playlists");
                });
              } else if (kind === "move") {
                void controller.discardMove().then(() => {
                  setMoveReview(null);
                  setMoveResult(null);
                  setScreen("playlists");
                });
              } else if (kind === "settings") {
                const leave = pendingSettingsLeave.current;
                pendingSettingsLeave.current = null;
                leave?.();
              }
            }}
          >
            {text.actions.leave}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
