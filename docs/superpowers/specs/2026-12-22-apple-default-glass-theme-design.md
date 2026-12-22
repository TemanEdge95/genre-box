# Apple default Glass theme — Design

Date: 2026-12-22

A first visit with no saved Theme opens on Glass when the device is Apple. Other devices still open on Plain. A saved choice always wins.

## Goal

New visits on Mac, iPhone, iPad, and other Apple hardware start on Glass, in any browser. Windows, Android, and Linux still start on Plain.

## Locked decisions

- A saved `plain` or `glass` value in `genre-box.theme` is restored as it is.
- If nothing valid is saved, an Apple device uses Glass and every other device uses Plain.
- People who already used the app and never changed Theme have no saved value, so an Apple device opens on Glass for them too.
- Apple means the hardware, not Safari. Chrome, Firefox, and Edge on a Mac count as Apple.
- Detection uses `navigator.userAgent`, `navigator.platform`, and touch points. Client Hints and Safari-only checks are not used.
- A device is Apple when the user agent contains `iPhone`, `iPad`, `iPod`, `Macintosh`, or `Mac OS X`, or when the platform is `MacIntel`, `MacPPC`, `iPhone`, `iPad`, or `iPod`.
- iPadOS often reports itself as a Mac. That still counts as Apple. A `MacIntel` platform with more than one touch point is treated as iPad, which is also Apple.
- Touch points alone do not make a device Apple.
- Theme follows Language: the device default applies until the person picks a value in Settings. The app does not write `plain` or `glass` just because it guessed.
- After a Settings choice, that value is saved and restored on later visits, including on a different kind of device.
- Disconnect and Clear all data still do not clear the theme.

## Architecture

`readTheme` keeps reading `genre-box.theme`. When the saved value is `plain` or `glass`, it returns that value. When the value is missing or unknown, it returns `glass` on an Apple device and `plain` otherwise.

A small helper decides whether the current device is Apple from the user agent, the platform string, and `maxTouchPoints`. Tests pass those values in. Production reads `navigator`.

`saveTheme`, `applyTheme`, Settings, and the CSS themes stay as they are. Sort, Compare, Move, and Data still do not read the theme.

## Data flow

1. The app starts and reads `genre-box.theme`.
2. A saved `plain` or `glass` value becomes `data-theme`.
3. If nothing valid is saved, the Apple check chooses Glass or Plain, and that becomes `data-theme`.
4. The person opens Settings and picks Glass or Plain.
5. The helper saves the value and updates `data-theme`.

## Error handling

- If storage cannot be read, the device default still applies: Glass on Apple, Plain otherwise.
- If the saved value is unknown, the device default still applies.
- If storage cannot be written, the Settings choice still applies for this visit. After a reload with no saved value, the device default applies again.

## Testing

- No saved theme on a Mac, iPhone, or iPad user agent returns Glass.
- No saved theme on a Windows or Android user agent returns Plain.
- A saved Plain choice stays Plain on an Apple device.
- A saved Glass choice stays Glass on a non-Apple device.
- An unknown saved value uses the device default.
- A storage read failure uses the device default.
- UI tests set the device on purpose. A first visit on a non-Apple test device is still Plain.
- Choosing Theme in Settings still saves the choice and restores it on the next visit.

## Out of scope

- Changing the Glass or Plain look.
- Detecting Safari separately from other browsers.
- Saving the guessed default before the person picks a theme.
- A light theme.
