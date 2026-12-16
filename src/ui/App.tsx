import { useEffect, useState } from "react";
import type { AppController } from "../app/controller";
import type { LibraryAccount, PlaylistSummary } from "../library/types";
import type { ApplyResult } from "../plan/apply";
import { confirmCount, nothingToWrite, type Plan, type PlanRow } from "../plan/build";
import { normalizeTag, type Tag } from "../tags/normalize";

type Screen = "connect" | "playlists" | "settings" | "scan" | "plan" | "result";
type Filter = "ready" | "ask" | "skipped" | "creates";

const TUTORIAL_KEY = "genre-box.how-it-works-seen";

export function App(props: { controller: AppController | null; storageAvailable: boolean }) {
  if (!props.storageAvailable || !props.controller) {
    return <p>This browser cannot remember tags, so scanning is unavailable.</p>;
  }
  return <Shell controller={props.controller} />;
}

function Shell({ controller }: { controller: AppController }) {
  const [screen, setScreen] = useState<Screen>("connect");
  const [account, setAccount] = useState<LibraryAccount | null>(null);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [error, setError] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [filter, setFilter] = useState<Filter>("ask");

  useEffect(() => {
    void controller.getAccount().then(async (next) => {
      setAccount(next);
      if (!next) {
        setScreen(controller.getClientId() ? "connect" : "settings");
        return;
      }
      setPlaylists(await controller.listPlaylists());
      const draft = await controller.loadDraft();
      if (draft) setPlan(draft);
      const stored = controller.lastResult();
      if (stored) setResult(stored);
      setScreen("playlists");
      if (!localStorage.getItem(TUTORIAL_KEY)) setShowHelp(true);
    });
  }, [controller]);

  async function refreshPlaylists() {
    setPlaylists(await controller.listPlaylists());
  }

  return (
    <main>
      <header>
        <h1>Genre Box</h1>
        {account ? <p>{account.providerLabel}: {account.userLabel}</p> : null}
      </header>
      {error ? <p role="alert">{error}</p> : null}
      {showHelp ? <HowItWorks onClose={() => { localStorage.setItem(TUTORIAL_KEY, "1"); setShowHelp(false); }} /> : null}
      {screen === "connect" ? (
        <button type="button" onClick={() => void controller.connect()}>Connect {controller.libraryLabel}</button>
      ) : null}
      {screen === "settings" ? (
        <Settings
          controller={controller}
          onDone={() => setScreen(account ? "playlists" : controller.getClientId() ? "connect" : "settings")}
        />
      ) : null}
      {screen === "playlists" ? (
        <section>
          <p>
            <button type="button" onClick={() => setScreen("settings")}>Settings</button>
            <button type="button" onClick={() => setShowHelp(true)}>How it works</button>
            <button type="button" onClick={() => void controller.disconnect().then(() => { setAccount(null); setScreen("connect"); })}>Disconnect</button>
          </p>
          <label>
            Source playlist
            <select value={sourceId} onChange={(event) => setSourceId(event.target.value)}>
              <option value="">Choose a playlist</option>
              {playlists.map((playlist) => (
                <option key={playlist.id} value={playlist.id}>{playlist.name}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!sourceId}
            onClick={() => {
              setScreen("scan");
              setError("");
              void controller.scan(sourceId).then((next) => {
                setPlan(next);
                setScreen("plan");
              }).catch((reason: unknown) => {
                setError(reason instanceof Error ? reason.message : "The scan stopped.");
                setScreen("playlists");
              });
            }}
          >
            Scan
          </button>
          {plan ? <button type="button" onClick={() => setScreen("plan")}>Resume plan</button> : null}
        </section>
      ) : null}
      {screen === "scan" ? <p>Reading playlists and looking up genres. Nothing is written yet.</p> : null}
      {screen === "plan" && plan ? (
        <PlanView
          plan={plan}
          filter={filter}
          onFilter={setFilter}
          onDiscard={() => {
            void controller.discardDraft().then(() => {
              setPlan(null);
              setScreen("playlists");
            });
          }}
          onSaveRow={async (rowKey, tags) => setPlan(await controller.saveRow(rowKey, tags))}
          onRename={async (tag, name) => setPlan(await controller.renameCreate(tag, name))}
          onConfirm={async () => {
            const outcome = await controller.confirm();
            if (outcome.status === "stale") {
              setPlan(outcome.plan);
              setError("Playlists changed. Review the updated plan.");
              return;
            }
            setResult(outcome.result);
            setScreen("result");
          }}
        />
      ) : null}
      {screen === "result" && result ? (
        <ResultView
          result={result}
          onRetry={async () => setResult(await controller.retry())}
          onDone={async () => {
            await refreshPlaylists();
            setScreen("playlists");
          }}
        />
      ) : null}
    </main>
  );
}

function HowItWorks({ onClose }: { onClose: () => void }) {
  return (
    <section>
      <h2>How it works</h2>
      <ol>
        <li>Put hashtags such as #post_punk in a playlist description. Several hashtags are allowed. A playlist is created when a tag has none.</li>
        <li>Choose a source playlist. It is only read.</li>
        <li>Review the plan and pick every tag that fits. A track is copied to each playlist that contains any of those tags.</li>
        <li>Confirm once. This device remembers the choices. Move them to another device from Settings.</li>
      </ol>
      <button type="button" onClick={onClose}>Continue</button>
    </section>
  );
}

function Settings({ controller, onDone }: { controller: AppController; onDone: () => void }) {
  const [clientId, setClientId] = useState(controller.getClientId() ?? "");
  const [genreKey, setGenreKey] = useState(controller.getGenreKey() ?? "");
  const [message, setMessage] = useState("");
  return (
    <section>
      <h2>Settings</h2>
      <label>
        Library client ID
        <input value={clientId} onChange={(event) => setClientId(event.target.value)} />
      </label>
      <p>Redirect address: {controller.redirectUri}</p>
      <p>On iPhone, use Share, then Add to Home Screen. Sign-in opens in the browser and returns to the redirect address.</p>
      <label>
        {controller.genreLabel} key
        <input value={genreKey} onChange={(event) => setGenreKey(event.target.value)} />
      </label>
      <button
        type="button"
        onClick={() => {
          controller.setClientId(clientId.trim());
          controller.setGenreKey(genreKey.trim());
          setMessage("Saved.");
        }}
      >
        Save
      </button>
      <button
        type="button"
        onClick={() => {
          void controller.exportMemory().then((file) => {
            const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = "genre-box-memory.json";
            link.click();
          });
        }}
      >
        Export memory
      </button>
      <label>
        Import memory
        <input
          type="file"
          accept="application/json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (!window.confirm("Replace tag memory on this device?")) return;
            void file.text().then(async (text) => {
              try {
                await controller.importMemory(JSON.parse(text));
                setMessage("Memory replaced.");
              } catch (reason) {
                setMessage(reason instanceof Error ? reason.message : "This file is not version 1 tag memory.");
              }
            });
          }}
        />
      </label>
      {message ? <p>{message}</p> : null}
      <button type="button" onClick={onDone}>Back</button>
    </section>
  );
}

function PlanView(props: {
  plan: Plan;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  onDiscard: () => void;
  onSaveRow: (rowKey: string, tags: Tag[]) => Promise<void>;
  onRename: (tag: string, name: string) => Promise<void>;
  onConfirm: () => Promise<void>;
}) {
  const ready = props.plan.rows.filter((row) => row.state === "ready").length;
  const ask = props.plan.rows.filter((row) => row.state === "ask").length;
  const skipped = props.plan.rows.filter((row) => row.state === "skipped").length;
  const musicNeedsTags = props.plan.rows.some((row) => row.state !== "skipped" && row.tags.length === 0);
  const canConfirm = !musicNeedsTags && confirmCount(props.plan) > 0;
  const rows = props.plan.rows.filter((row) => {
    if (props.filter === "creates") return row.destinations.some((destination) => destination.kind === "create");
    return row.state === props.filter;
  });
  return (
    <section>
      <p>{ready} ready, {ask} need a choice, {skipped} skipped, {props.plan.creates.length} playlists to create.</p>
      {nothingToWrite(props.plan) ? <p>These tracks are already in place.</p> : null}
      <p>
        {(["ask", "ready", "skipped", "creates"] as const).map((name) => (
          <button key={name} type="button" onClick={() => props.onFilter(name)}>{name}</button>
        ))}
      </p>
      {props.filter === "creates"
        ? props.plan.creates.map((create) => (
            <label key={create.tag}>
              {create.tag}
              <input defaultValue={create.name} onBlur={(event) => void props.onRename(create.tag, event.target.value)} />
            </label>
          ))
        : null}
      {rows.map((row) => (
        <RowEditor key={row.key} row={row} onSave={props.onSaveRow} />
      ))}
      <button type="button" disabled={!canConfirm} onClick={() => void props.onConfirm()}>
        Update {confirmCount(props.plan)} playlists. The source playlist stays as it is.
      </button>
      <button type="button" onClick={props.onDiscard}>Discard plan</button>
    </section>
  );
}

function RowEditor({ row, onSave }: { row: PlanRow; onSave: (rowKey: string, tags: Tag[]) => Promise<void> }) {
  const [selected, setSelected] = useState<Tag[]>(row.tags);
  const [custom, setCustom] = useState("");
  if (row.state === "skipped") {
    return <article className="row"><p>{row.item.name}</p><p>Skipped</p></article>;
  }
  const suggestions = [...new Set([...row.tags, ...row.suggestions])];
  return (
    <article className="row">
      <h3>{row.item.name}</h3>
      <p>{row.item.artists.map((artist) => artist.name).join(", ")}</p>
      {suggestions.map((tag) => (
        <label key={tag}>
          <input
            type="checkbox"
            checked={selected.includes(tag)}
            onChange={() => setSelected((current) => current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag])}
          />
          {tag}
        </label>
      ))}
      <input value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Add a tag" />
      <button
        type="button"
        onClick={() => {
          const tag = normalizeTag(custom);
          if (!tag) return;
          setSelected((current) => current.includes(tag) ? current : [...current, tag]);
          setCustom("");
        }}
      >
        Add tag
      </button>
      <ul>
        {row.destinations.map((destination) => (
          <li key={destination.kind === "existing" ? destination.playlistId : destination.tag}>
            {destination.kind === "existing"
              ? `${destination.name}${destination.alreadyPresent ? " · Already there" : ""}`
              : `${destination.name} · Create`}
          </li>
        ))}
      </ul>
      <button type="button" disabled={selected.length === 0} onClick={() => void onSave(row.key, selected)}>Save choice</button>
    </article>
  );
}

function ResultView({ result, onRetry, onDone }: { result: ApplyResult; onRetry: () => Promise<void>; onDone: () => Promise<void> }) {
  return (
    <section>
      <h2>Result</h2>
      <p>Created {result.created.length}. Added {result.added.reduce((sum, entry) => sum + entry.trackIds.length, 0)}. Already present {result.alreadyPresent.reduce((sum, entry) => sum + entry.trackIds.length, 0)}. Failed {result.failed.length}.</p>
      {result.failed.map((failure, index) => <p key={index}>{failure.message}</p>)}
      {result.failed.length > 0 ? <button type="button" onClick={() => void onRetry()}>Retry</button> : null}
      <button type="button" onClick={() => void onDone()}>Back to playlists</button>
    </section>
  );
}
