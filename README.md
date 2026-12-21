# Genre Box

Genre Box sorts a playlist by genre. Connect your music library, pick a source playlist, and each track is copied into the playlists that match its genre. The source playlist is only read, never changed.

The published app is at [https://temanedge95.github.io/genre-box/](https://temanedge95.github.io/genre-box/).

It is a browser-only Progressive Web App. There is no server. Sign-in tokens, saved genres, and unfinished work stay on the device.

## What it does

- **Sort** reads one playlist and copies each track into every writable playlist whose description contains one of that track’s genres.
- **Compare** finds a main artist who appears in more than one genre playlist, then keeps that artist in the playlist you choose.
- **Excluded** leaves chosen hashtags out of sorting and comparing.
- **Data** shows and edits the artist genres saved on this device.

Playlists you can edit, plus Liked Songs, are the ones Sort and Compare use. Put hashtags such as `#post_punk` in a playlist description. You can use more than one. If a genre has no playlist yet, Genre Box creates a private one.

A track follows its main artist: the first credited artist, or the only one. The app remembers the genres you save, so the next sort can reuse them.

## Use the published app

1. Open [Genre Box](https://temanedge95.github.io/genre-box/).
2. In Settings, paste the Client ID of your Spotify application.
3. In the Spotify dashboard, add this Redirect URI:

   `https://temanedge95.github.io/genre-box/callback`

4. Save a personal Discogs token if you want genre lookup on the published app. Production builds do not carry a Discogs key or secret.
5. Connect, load playlists, and choose a source.

On a phone, use Share, then Add to Home Screen. Sign-in opens in the browser and comes back to the redirect address.

The interface is available in English and Russian.

## Spotify application

Create an application in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard). Genre Box uses Authorization Code with PKCE, so it needs the Client ID only. Do not put a client secret in the app.

Register exactly this Redirect URI:

`https://temanedge95.github.io/genre-box/callback`

Local development uses that same address. After Spotify returns to the published callback, an unfinished local sign-in is handed back to `http://127.0.0.1:5173/callback`. Keep `npm run dev` running while you sign in locally.

If the Spotify application is in development mode, add the Spotify accounts that will sign in.

## Genre sources

Discogs is asked first. On a local `npm run dev` session it can use the key and secret from `.env.local`. On the published app, save a personal Discogs token in Settings.

If Discogs has no answer, Genre Box asks Wikidata and MusicBrainz and combines what they return. Those two sources need no key.

## Run locally

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173).

To try the whole app without a real library:

```bash
npm run dev-mock
```

Open [http://127.0.0.1:5174](http://127.0.0.1:5174). The mock build uses made-up playlists and genres.

Optional local Discogs credentials:

```bash
cp .env.example .env.local
```

Fill in `VITE_DISCOGS_KEY` and `VITE_DISCOGS_SECRET`. `.env.local` is not committed. Production builds leave those values empty, even if the file is present.

## Tests

```bash
npm test
```

## Settings and saved work

- **Use light-weighted loads** is on by default. The app reuses playlists, tracks, and genres already saved on this device, and asks the library again when you reload or something is missing.
- **Export memory** downloads a file with keys, genres, and any sort or compare still open. Keep that file private: it can contain your Client ID and Discogs token.
- **Import memory** replaces the saved work on this device.
- **Clear all data** removes saved playlists, genres, and unfinished work. You stay signed in.

## Publish

A push to `genre-playlist-sorter` builds the app for GitHub Pages, raises the version, and deploys [the live site](https://temanedge95.github.io/genre-box/). The Pages build leaves the Discogs key and secret empty.
