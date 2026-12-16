import type { LibraryAccount, LibraryProvider, LibrarySetup } from "../types";
import { chunk, mapItem, mapPlaylist } from "./map";
import { createChallenge, createVerifier } from "./pkce";

const TOKEN_KEY = "genre-box.spotify.tokens";
const CLIENT_KEY = "genre-box.spotify.client-id";
const VERIFIER_KEY = "genre-box.spotify.verifier";
const STATE_KEY = "genre-box.spotify.state";
const SCOPES =
  "user-read-private playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public";
const WAITS = [1, 2, 4, 8, 16];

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
}): LibraryProvider & LibrarySetup {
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
    else deps.storage.removeItem(TOKEN_KEY);
  };
  async function request(url: string, init: RequestInit = {}, attempt = 0): Promise<Response> {
    const tokens = readTokens();
    const headers = new Headers(init.headers);
    if (tokens?.access_token) headers.set("Authorization", `Bearer ${tokens.access_token}`);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    const response = await deps.fetch(url, { ...init, headers });
    if (response.status !== 429 || attempt >= 5) return response;
    const header = response.headers.get("Retry-After");
    const seconds = header ? Number(header) : (WAITS[attempt] ?? 16);
    await deps.sleep((Number.isFinite(seconds) ? seconds : (WAITS[attempt] ?? 16)) * 1000);
    return request(url, init, attempt + 1);
  }
  async function page<T>(url: string, map: (value: unknown) => T | null): Promise<T[]> {
    const values: T[] = [];
    let next: string | null = url;
    while (next) {
      const response = await request(next);
      if (!response.ok) throw new Error(`Library request failed (${response.status})`);
      const body = (await response.json()) as { items?: unknown[]; next?: string | null };
      for (const item of body.items ?? []) {
        const mapped = map(item);
        if (mapped) values.push(mapped);
      }
      next = body.next ?? null;
    }
    return values;
  }
  const library: LibraryProvider & LibrarySetup = {
    id: "spotify",
    label: "Spotify",
    redirectUri: deps.redirectUri,
    getClientId: () => deps.storage.getItem(CLIENT_KEY),
    setClientId(value) {
      if (deps.storage.getItem(CLIENT_KEY) !== value) writeTokens(null);
      if (value) deps.storage.setItem(CLIENT_KEY, value);
      else deps.storage.removeItem(CLIENT_KEY);
    },
    async disconnect() {
      writeTokens(null);
    },
    async connect() {
      const clientId = deps.storage.getItem(CLIENT_KEY);
      if (!clientId) return;
      const verifier = createVerifier(deps.randomBytes());
      const state = createVerifier(deps.randomBytes());
      deps.session.setItem(VERIFIER_KEY, verifier);
      deps.session.setItem(STATE_KEY, state);
      const challenge = await createChallenge(verifier);
      const url = new URL("https://accounts.spotify.com/authorize");
      url.searchParams.set("client_id", clientId);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("redirect_uri", deps.redirectUri);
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
      if (code && state && state === deps.session.getItem(STATE_KEY)) {
        const verifier = deps.session.getItem(VERIFIER_KEY);
        const clientId = deps.storage.getItem(CLIENT_KEY);
        if (verifier && clientId) {
          const response = await deps.fetch("https://accounts.spotify.com/api/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_id: clientId,
              grant_type: "authorization_code",
              code,
              redirect_uri: deps.redirectUri,
              code_verifier: verifier,
            }),
          });
          if (response.ok) {
            const json = (await response.json()) as { access_token: string; refresh_token: string; expires_in: number };
            writeTokens({
              access_token: json.access_token,
              refresh_token: json.refresh_token,
              expires_at: Date.now() + json.expires_in * 1000,
            });
            deps.session.removeItem(VERIFIER_KEY);
            deps.session.removeItem(STATE_KEY);
          }
        }
      }
      const tokens = readTokens();
      if (!tokens) return null;
      const response = await request("https://api.spotify.com/v1/me");
      if (!response.ok) return null;
      const body = (await response.json()) as { id: string; display_name?: string };
      userId = body.id;
      return { providerId: "spotify", providerLabel: "Spotify", userLabel: body.display_name || body.id };
    },
    async listPlaylists() {
      if (!userId) await this.getAccount();
      return page("https://api.spotify.com/v1/me/playlists", (item) => mapPlaylist(item, userId));
    },
    async getItems(playlistId) {
      return page(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, (item) => mapItem(item));
    },
    async createPlaylist(input) {
      const response = await request("https://api.spotify.com/v1/me/playlists", {
        method: "POST",
        body: JSON.stringify({ name: input.name, description: input.description, public: input.isPublic }),
      });
      if (!response.ok) throw new Error(`Create failed (${response.status})`);
      if (!userId) await this.getAccount();
      return mapPlaylist(await response.json(), userId);
    },
    async addTracks(playlistId, trackIds) {
      for (const batch of chunk(trackIds, 100)) {
        const response = await request(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
          method: "POST",
          body: JSON.stringify({ uris: batch.map((id) => `spotify:track:${id}`) }),
        });
        if (!response.ok) throw new Error(`Add failed (${response.status})`);
      }
    },
  };
  return library;
}
