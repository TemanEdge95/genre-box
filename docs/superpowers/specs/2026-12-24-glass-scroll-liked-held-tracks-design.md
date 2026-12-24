# Glass chrome, error scroll, and held-back excluded tracks — Design

Date: 2026-12-24

## Goal

Keep the Glass look quieter on the fixed bars, stop the Glass background from shifting at the top or the bottom of a scroll, let every Glass surface show a little blurred content underneath, bring every error alert into view, give the Liked Songs cover a Glass-only gradient, and leave tracks that already live in an excluded playlist where they are during Sort, Compare, and Move.

## Locked decisions

### Look and layout

- Glass app bar keeps only its bottom hairline. Glass bottom nav keeps only its top hairline. Other Glass panels keep the full hairline.
- Every Glass surface uses a light backdrop blur of `blur(12px)`: the app bar, bottom nav, cards, buttons, text fields, chips, alerts, dialogs, menus, lists, and the other current Glass controls. Their fill stays translucent, so when they overlap the page or each other, the content underneath stays visible and only a little blurred. If the device asks for reduced transparency, Glass still falls back to solid surfaces with no blur.
- The app bar stays as it is. After a recheck, only the Glass background was shifting under scroll.
- The Glass graphite field is painted on a fixed layer behind the page, so it stays put while the list scrolls. That includes the top of the page and the bottom of the page: pulling past either end must not drag the gradient. The fixed layer covers the full viewport, including safe areas. Plain keeps the current `#121212` page.
- Any error alert, on any screen, scrolls into view so the error can be read. The page does not jump to the top unless that is where the alert sits. Success notices do not scroll.
- Glass Liked Songs cover uses a linear gradient from bottom to top. Plain Liked Songs cover stays the current solid `#014840`.

### Held-back tracks

- Exclusion is still by genre tag on a playlist description.
- Before Sort, Compare, and Move build their review, the app reads every playlist whose tags include an excluded tag.
- A track is held back when it is already in one of those excluded playlists. Matching uses the same presence marks Sort already uses for “already in this playlist”.
- Sort skips only that track, not the whole artist. The Skipped row says in plain language that the track stays because it is already in a playlist with an excluded genre. Ask again is not offered on that row.
- Compare and Move leave that one track where it is and still move the rest of the artist. They do not add a new Skipped tab.
- On that artist’s Compare or Move card, under the tracks that will still move, a paginated list shows the held-back tracks and says they stay because they are already in a playlist with an excluded genre. The list pages the same way the other track lists on that card do, five tracks at a time.
- Confirm and retry on Sort, Compare, and Move re-read Excluded genres and the excluded playlists, and still hold those tracks back.
- If the source playlist itself has an excluded tag, a track is held back only when it also lives in another excluded playlist. Being in the source alone does not hold it.

## Copy

English:

- Sort skipped row: `This track stays where it is because it is already in a playlist with an excluded genre.`
- Compare and Move held list heading: `These tracks stay where they are because they are already in a playlist with an excluded genre.`

Russian:

- Sort skipped row: `Этот трек остаётся на месте, потому что он уже есть в плейлисте с исключённым жанром.`
- Compare and Move held list heading: `Эти треки остаются на месте, потому что они уже есть в плейлисте с исключённым жанром.`

## Architecture

Look changes stay in CSS and a small scroll helper. Sort, Compare, and Move keep talking to the same controller. The controller reads excluded playlists and passes the held track marks into plan and compare apply.

`src/ui/styles.css` holds the Glass bar edges, the light blur on every Glass surface, the fixed Glass field, and the Liked cover gradient.

When the main error alert or a result-screen error alert appears, the app scrolls that alert into view, with room under the app bar.

Scan, Compare, and Move read excluded playlists through the same playlist-read path they already use, including a saved copy when the library quota is used up. Confirm and retry repeat that read before writing.

## Components

| Unit | Responsibility |
| --- | --- |
| Glass bar edges | App bar: bottom border only. Bottom nav: top border only. |
| Light Glass blur | Every Glass surface, including buttons and text fields: `blur(12px)` with a translucent fill, so overlapped content stays visible. |
| Fixed Glass field | Full-viewport layer behind the page, including safe areas. Content scrolls over it. The field stays put at the top and at the bottom. |
| Liked cover | Glass gradient on `.cover-liked`. Plain unchanged. |
| Error scroll | Bring any `severity="error"` alert into view when it appears. |
| Held-track read | Collect presence marks from playlists with any excluded tag. |
| Sort skip | Mark a held source track skipped with reason `excluded`. |
| Compare and Move hold | Drop held tracks from add and remove. Show them on the artist card. |

## Data flow

1. User starts Sort, Compare, or Move.
2. App reads Excluded genres, then reads playlists that carry any of those tags.
3. Sort marks matching source tracks skipped. Compare and Move keep those tracks on their current sides and omit them from writes.
4. Review shows the Sort skipped row, or the held-back list on the artist card.
5. Confirm re-reads Excluded genres and excluded playlists, then writes only the tracks that are still free to move.

## Testing

- CSS: Glass app bar has a bottom border and no top, left, or right border. Glass bottom nav has a top border and no bottom, left, or right border. Glass app bar, bottom nav, cards, buttons, and text fields use `backdrop-filter: blur(12px)`. Glass page field is `position: fixed` and covers the viewport. Glass `.cover-liked` has a `to top` linear gradient. Plain `.cover-liked` stays `#014840`.
- UI: an error alert calls scroll-into-view. A success notice does not.
- Sort: a source track that is in an excluded playlist is skipped, the other tracks of that artist stay ready, and the skipped row uses the new copy.
- Compare and Move: a held-back track is not added or removed; the rest of the artist still moves; the artist card lists the held-back track and pages that list.
- Confirm after a new exclusion still holds the track back.

## Out of scope

- Changing app bar scroll or pinning.
- A Glass Move-search background.
- Disabled Glass button contrast.
- Holding tracks back because of artist genre alone, without the track living in an excluded playlist.
