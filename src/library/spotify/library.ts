import { LibraryQuotaError, type LibraryAccount, type LibraryProvider, type LibrarySetup, type PlaylistSummary } from "../types";
import { userPlaylists } from "../userPlaylists";
import { text } from "../../text";
import { chunk, mapItem, mapPlaylist } from "./map";
import { createChallenge, createVerifier } from "./pkce";
import { spotifyBrand } from "./brand";
import { spotifyTagging } from "./tagging";

const TOKEN_KEY = "genre-box.spotify.tokens";
const ACCOUNT_KEY = "genre-box.spotify.account";
const CLIENT_KEY = "genre-box.spotify.client-id";
const CLIENT_FIELD = "client-id";
const VERIFIER_KEY = "genre-box.spotify.verifier";
const STATE_KEY = "genre-box.spotify.state";
const SCOPES =
  "user-read-private user-library-read user-library-modify playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public";
/** Saved tracks are not a playlist, so they use an id no real playlist has. */
const SAVED_TRACKS_ID = "saved-tracks";
const WAITS = [1, 2, 4, 8, 16];
const TOKEN_URL = "https://accounts.spotify.com/api/token";
/** A token this close to its end is replaced before the request, so the request does not fail on the way. */
const EXPIRY_MARGIN_MS = 60_000;

export function spotifyRedirectUri(value: string): string {
  const url = new URL(value);
  if (url.hostname === "localhost" || url.hostname === "::1") url.hostname = "127.0.0.1";
  return url.toString();
}

/** True when this browser started a sign-in that has not finished yet. */
export function spotifySignInPending(storage: Storage, session: Storage): boolean {
  const verifier = storage.getItem(VERIFIER_KEY) ?? session.getItem(VERIFIER_KEY);
  const state = storage.getItem(STATE_KEY) ?? session.getItem(STATE_KEY);
  return Boolean(verifier && state);
}

interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export function createSpotifyLibrary(deps: {
  fetch: typeof fetch;
  storage: Storage;
  session: Storage;
  redirectUri: string;
  sleep: (ms: number) => Promise<void>;
  randomBytes: () => Uint8Array;
  navigate: (url: string) => void;
  readLocation: () => { search: string };
  finishRedirect?: () => void;
  onRateLimit?: (seconds: number) => void;
}): LibraryProvider & LibrarySetup {
  const redirectUri = spotifyRedirectUri(deps.redirectUri);
  let userId = "";
  const readTokens = (): Tokens | null => {
    const raw = deps.storage.getItem(TOKEN_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as Tokens;
    } catch {
      return null;
    }
  };
  const writeTokens = (tokens: Tokens | null) => {
    if (tokens) deps.storage.setItem(TOKEN_KEY, JSON.stringify(tokens));
    else {
      deps.storage.removeItem(TOKEN_KEY);
      deps.storage.removeItem(ACCOUNT_KEY);
    }
  };
  const readAccount = (): LibraryAccount | null => {
    const raw = deps.storage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as LibraryAccount;
    } catch {
      return null;
    }
  };
  const readClientId = () => deps.storage.getItem(CLIENT_KEY) ?? "";
  let refreshing: Promise<boolean> | null = null;
  /**
   * Trades the refresh token for a new access token, so the user stays signed in after the hour an
   * access token lasts. Returns false when Spotify refuses the refresh token, which ends the session.
   * A failure to reach Spotify throws and keeps the tokens, so being offline does not sign anyone out.
   * Calls made at the same time share one refresh.
   */
  function refreshTokens(): Promise<boolean> {
    refreshing ??= (async () => {
      const current = readTokens();
      if (!current?.refresh_token || !readClientId()) return false;
      const response = await deps.fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: current.refresh_token,
          client_id: readClientId(),
        }),
      });
      if (response.status === 400 || response.status === 401) {
        writeTokens(null);
        return false;
      }
      if (!response.ok) throw new Error(text.library.requestFailed(response.status));
      const json = (await response.json()) as { access_token: string; refresh_token?: string; expires_in: number };
      writeTokens({
        access_token: json.access_token,
        refresh_token: json.refresh_token || current.refresh_token,
        expires_at: Date.now() + json.expires_in * 1000,
      });
      return true;
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }
  async function request(url: string, init: RequestInit = {}, attempt = 0, signedAgain = false): Promise<Response> {
    if (!readClientId()) throw new Error(text.library.clientIdNeeded);
    let tokens = readTokens();
    if (tokens?.refresh_token && tokens.expires_at - EXPIRY_MARGIN_MS <= Date.now()) {
      await refreshTokens();
      tokens = readTokens();
    }
    const headers = new Headers(init.headers);
    if (tokens?.access_token) headers.set("Authorization", `Bearer ${tokens.access_token}`);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    const response = await deps.fetch(url, { ...init, headers });
    // The token can be refused before its time, such as after the user removed the app's access.
    if (response.status === 401 && tokens?.refresh_token && !signedAgain) {
      if (await refreshTokens()) return request(url, init, attempt, true);
      return response;
    }
    if (response.status !== 429) return response;
    const body = (await response
      .clone()
      .json()
      .catch(() => null)) as { error?: { reason?: string } } | null;
    if (body?.error?.reason === "QUOTA_EXCEEDED") {
      // Browsers often cannot read Retry-After. When they can, this is the library's own return time.
      const header = response.headers.get("Retry-After");
      const seconds = header === null ? Number.NaN : Number(header);
      const retryAt = Number.isFinite(seconds) && seconds >= 0 ? Date.now() + seconds * 1000 : null;
      throw new LibraryQuotaError(retryAt);
    }
    if (attempt >= 5) return response;
    const header = response.headers.get("Retry-After");
    const reported = header ? Number(header) : Number.NaN;
    const fallback = WAITS[Math.min(attempt, WAITS.length - 1)] ?? 16;
    const seconds = Number.isFinite(reported) ? Math.max(reported, fallback) : fallback;
    deps.onRateLimit?.(seconds);
    await deps.sleep(seconds * 1000);
    return request(url, init, attempt + 1, signedAgain);
  }
  /** Spotify still paginates `/me/playlists` with the removed `/users/{id}/playlists` address, which answers 403. */
  function currentUserPlaylistsPage(url: string): string {
    return url.replace(/\/v1\/users\/[^/?]+\/playlists/, "/v1/me/playlists");
  }
  async function page<T>(url: string, map: (value: unknown) => T | null): Promise<T[]> {
    const values: T[] = [];
    let next: string | null = url;
    while (next) {
      const response = await request(currentUserPlaylistsPage(next));
      if (!response.ok) throw new Error(text.library.requestFailed(response.status));
      const body = (await response.json()) as { items?: unknown[]; next?: string | null };
      for (const item of body.items ?? []) {
        const mapped = map(item);
        if (mapped) values.push(mapped);
      }
      next = body.next ?? null;
    }
    return values;
  }
  /** Saved tracks are omitted when the sign-in is too old to read them, so the rest of the library still loads. */
  async function savedTracks(): Promise<PlaylistSummary | null> {
    const response = await request("https://api.spotify.com/v1/me/tracks?limit=1");
    if (response.status === 403) return null;
    if (!response.ok) throw new Error(text.library.requestFailed(response.status));
    const body = (await response.json()) as { total?: number };
    return {
      id: SAVED_TRACKS_ID,
      name: text.library.savedTracks,
      description: "",
      trackCount: typeof body.total === "number" ? body.total : null,
      canAddTracks: false,
      owned: true,
    };
  }
  const library: LibraryProvider & LibrarySetup = {
    id: "spotify",
    label: "Spotify",
    tagging: spotifyTagging,
    brand: spotifyBrand,
    fields: [{
      id: CLIENT_FIELD,
      get label() {
        return text.library.setup.clientIdLabel;
      },
      get hint() {
        return text.library.setup.clientIdHint;
      },
    }],
    details: [{
      get label() {
        return text.library.setup.redirectAddressLabel;
      },
      value: redirectUri,
    }],
    setupPage: { href: "https://developer.spotify.com/dashboard" },
    getValue: (fieldId) => (fieldId === CLIENT_FIELD ? readClientId() : ""),
    setValue(fieldId, value) {
      if (fieldId !== CLIENT_FIELD) return;
      const next = value.trim();
      if (readClientId() !== next) writeTokens(null);
      if (next) deps.storage.setItem(CLIENT_KEY, next);
      else deps.storage.removeItem(CLIENT_KEY);
    },
    isConfigured: () => Boolean(readClientId()),
    async disconnect() {
      writeTokens(null);
      deps.storage.removeItem(CLIENT_KEY);
    },
    async connect() {
      const clientId = readClientId();
      if (!clientId) return;
      const verifier = createVerifier(deps.randomBytes());
      const state = createVerifier(deps.randomBytes());
      deps.storage.setItem(VERIFIER_KEY, verifier);
      deps.storage.setItem(STATE_KEY, state);
      const challenge = createChallenge(verifier);
      const url = new URL("https://accounts.spotify.com/authorize");
      url.searchParams.set("client_id", clientId);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("redirect_uri", redirectUri);
      url.searchParams.set("state", state);
      url.searchParams.set("scope", SCOPES);
      url.searchParams.set("code_challenge_method", "S256");
      url.searchParams.set("code_challenge", challenge);
      deps.navigate(url.toString());
    },
    async getAccount(): Promise<LibraryAccount | null> {
      const params = new URLSearchParams(deps.readLocation().search);
      const code = params.get("code");
      const state = params.get("state");
      if (!code && !readClientId()) return null;
      if (code) {
        try {
          const verifier = deps.storage.getItem(VERIFIER_KEY) ?? deps.session.getItem(VERIFIER_KEY);
          const clientId = readClientId();
          const expectedState = deps.storage.getItem(STATE_KEY) ?? deps.session.getItem(STATE_KEY);
          if (!state || state !== expectedState || !verifier || !clientId) {
            throw new Error(text.library.signInNotMatched);
          }
          const response = await deps.fetch(TOKEN_URL, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_id: clientId,
              grant_type: "authorization_code",
              code,
              redirect_uri: redirectUri,
              code_verifier: verifier,
            }),
          });
          if (!response.ok) throw new Error(text.library.signInNotFinished);
          const json = (await response.json()) as { access_token: string; refresh_token: string; expires_in: number };
          writeTokens({
            access_token: json.access_token,
            refresh_token: json.refresh_token,
            expires_at: Date.now() + json.expires_in * 1000,
          });
          deps.storage.removeItem(VERIFIER_KEY);
          deps.storage.removeItem(STATE_KEY);
          deps.session.removeItem(VERIFIER_KEY);
          deps.session.removeItem(STATE_KEY);
        } finally {
          deps.finishRedirect?.();
        }
      }
      const tokens = readTokens();
      if (!tokens) return null;
      try {
        const response = await request("https://api.spotify.com/v1/me");
        if (!response.ok) {
          // A refused account check is not a signed-out visit while the tokens are still saved.
          // Spotify answers 403 when the API is blocked in the country, which is not a lost login.
          if (!readTokens()) return null;
          return readAccount() ?? { providerId: "spotify", providerLabel: "Spotify", userLabel: text.account.unknown };
        }
        const body = (await response.json()) as { id: string; display_name?: string };
        userId = body.id;
        const account = { providerId: "spotify", providerLabel: "Spotify", userLabel: body.display_name || body.id };
        deps.storage.setItem(ACCOUNT_KEY, JSON.stringify(account));
        return account;
      } catch (reason) {
        // The tokens stay when Spotify cannot be reached, so a later visit can try again without a new login.
        if (!readTokens()) throw reason;
        return readAccount() ?? { providerId: "spotify", providerLabel: "Spotify", userLabel: text.account.unknown };
      }
    },
    async checkQuota() {
      const response = await request("https://api.spotify.com/v1/me/playlists?limit=1");
      if (!response.ok) throw new Error(text.library.requestFailed(response.status));
    },
    async listPlaylists() {
      if (!userId) await this.getAccount();
      const playlists = await page("https://api.spotify.com/v1/me/playlists?limit=50", (item) => mapPlaylist(item, userId));
      const saved = await savedTracks();
      return userPlaylists(saved ? [saved, ...playlists] : playlists);
    },
    async getItems(playlistId) {
      const url = playlistId === SAVED_TRACKS_ID
        ? "https://api.spotify.com/v1/me/tracks?limit=50"
        : `https://api.spotify.com/v1/playlists/${playlistId}/items?limit=100`;
      return page(url, (item) => mapItem(item));
    },
    async createPlaylist(input) {
      const response = await request("https://api.spotify.com/v1/me/playlists", {
        method: "POST",
        body: JSON.stringify({ name: input.name, description: input.description, public: input.isPublic }),
      });
      if (!response.ok) throw new Error(text.library.createFailed(response.status));
      if (!userId) await this.getAccount();
      return mapPlaylist(await response.json(), userId);
    },
    async addTracks(playlistId, trackIds) {
      for (const batch of chunk(trackIds, 100)) {
        const response = await request(`https://api.spotify.com/v1/playlists/${playlistId}/items`, {
          method: "POST",
          body: JSON.stringify({ uris: batch.map((id) => `spotify:track:${id}`) }),
        });
        if (!response.ok) throw new Error(text.library.addFailed(response.status));
      }
    },
    async removeTracks(playlistId, trackIds) {
      if (playlistId === SAVED_TRACKS_ID) {
        for (const batch of chunk(trackIds, 50)) {
          const response = await request("https://api.spotify.com/v1/me/tracks", {
            method: "DELETE",
            body: JSON.stringify({ ids: batch }),
          });
          if (!response.ok) throw new Error(text.library.removeFailed(response.status));
        }
        return;
      }
      for (const batch of chunk(trackIds, 100)) {
        const response = await request(`https://api.spotify.com/v1/playlists/${playlistId}/items`, {
          method: "DELETE",
          body: JSON.stringify({ items: batch.map((id) => ({ uri: `spotify:track:${id}` })) }),
        });
        if (!response.ok) throw new Error(text.library.removeFailed(response.status));
      }
    },
  };
  return library;
}
