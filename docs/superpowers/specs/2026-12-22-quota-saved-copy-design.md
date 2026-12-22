# Quota saved-copy work — Design

Date: 2026-12-22

When the library quota is used up, Sort, Compare, and Move keep working from the playlists and tracks already saved on this device. Writes wait until the quota returns.

## Goal

A quota stop currently blocks Sort, Compare, and Move even when light-weighted loads already have the needed playlists and tracks. After this change, those three jobs can scan, compare, review, and keep unfinished work from that saved copy. Confirm and leftover Continue stay disabled, because those steps write through the library.

## Locked decisions

- While the app remembers a quota refusal, Sort, Compare, and Move read only the saved copy. They do not ask the library.
- If a needed playlist list, playlist, or track set is missing from that copy, the job stops and says the saved copy is incomplete. The library is not asked again.
- Confirm, leftover Continue, Reload playlists, and Reload genres stay disabled while the quota is remembered.
- Resume of an unfinished plan or review stays available.
- Opening the app still checks the quota once. A successful check clears the quota note, and the next Sort, Compare, or Move uses the live library again.
- Genre lookup during a saved Sort may still run. Those requests do not use the library quota.
- This change stays on the official library. It does not add another way to call the library after the quota is used up.

## Architecture

The controller already chooses a library for each job. While `quotaRetryAt()` is set, Sort, Compare, and Move receive a saved-only library. That library implements `LibraryProvider` for reads. `listPlaylists` returns the playlist list saved on the device. `getItems` returns the tracks saved for that playlist. Neither method calls the live library.

The saved-only library is independent of the light-weighted loads switch. It uses whatever playlist list and track sets are already stored. A playlist whose tracks were never saved, or whose saved revision does not match, is a miss.

Writes stay on the live library, and the screens do not start them while the quota is remembered. `createPlaylist`, `addTracks`, and `removeTracks` on the saved-only library are unused by Sort, Compare, and Move reads. If one of those write methods is called, it raises the incomplete-copy error and does not call the live library.

The composition root does not change. Screens still talk only to the controller.

## Components

| Unit | Responsibility |
| --- | --- |
| Saved-only library | Serves saved playlists and tracks. Raises `SavedCopyIncompleteError` on a miss. Never calls the live library. |
| Controller | While the quota is remembered, passes the saved-only library into scan, compare, and move. Confirm and leftover writes are not started from the screens. |
| Screens | Keep the quota notice. Enable Scan, Compare, Move, and Resume. Disable Confirm, Continue, Reload playlists, and Reload genres. |
| Text catalogs | English and Russian sentences for the incomplete saved copy. |

`SavedCopyIncompleteError` is distinct from `LibraryQuotaError`. A miss is not a new quota refusal, so it does not start or extend the quota timer.

The existing light-load cache stays as it is for ordinary visits. The saved-only library reads the same playlist cache and item cache.

## Data flow

1. Opening the app checks the quota once. If the library still refuses, the quota notice stays and the saved playlist list is shown.
2. Sort, Compare, and Move are usable. The source picker, How it works, and the Scan, Compare, and Move buttons are enabled.
3. A Sort scan reads the source playlist and the tagged destination playlists from the saved copy. Missing genres may still be looked up. The plan is saved as it is today.
4. Compare and Move read the tagged playlists from the saved copy, build the review, and save choices on the device.
5. Confirm stays disabled on the plan and review screens, so no playlist is created and no track is added or removed.
6. Resume opens an unfinished plan or review. Leftover Continue stays disabled.
7. If the opening check succeeds, the quota note is cleared. The next Scan, Compare, or Move uses the live library, with light-weighted loads as they are set today.

Compare and Move currently skip a live playlist list while the quota is remembered and then read an empty list when no cache is present. After this change they use the saved playlist list. If that list is missing, they stop with the incomplete-copy error.

## Error handling

- A missing playlist list, playlist, or track set stops that job. The app says the saved copy is incomplete and that the library cannot be asked until the quota returns. The quota notice stays.
- The incomplete-copy error does not call `rememberQuota`.
- A genre lookup failure during a saved Sort keeps today's behavior: those artists are counted, and the plan says how many lookups failed.
- Confirm and leftover Continue cannot be pressed while the quota is remembered, so a write does not start and then fail.
- Reload playlists and Reload genres stay disabled while the quota is remembered.
- If the opening quota check succeeds, the saved-only path is not used. A later live library failure is handled as it is today.
- Disconnect still clears the saved playlist list, the item cache, unfinished work, and the quota note.

## Testing

- Saved-only library tests: a cached playlist list and matching track sets are returned, and the live library is not called. A missing list, playlist, or track set raises `SavedCopyIncompleteError`, and the live library is still not called.
- Controller tests: while the quota is remembered, scan, compare, and move use the saved copy. A miss surfaces `SavedCopyIncompleteError` and does not call the live library. A successful quota check restores live reads.
- UI tests: with the quota notice showing, Scan, Compare, and Move are enabled; Confirm and leftover Continue are disabled; Resume still opens an unfinished plan or review. An incomplete saved copy shows the incomplete-copy message.
- Existing quota tests stay: the opening check, the return-time notice, and the stop that saves finished writes when a live Confirm hits the quota.

## Out of scope

- Spending fewer library requests before the quota runs out.
- Letting Reload genres run from the saved copy.
- Importing a playlist snapshot from a file.
- Any library client other than the official one already in the app.
