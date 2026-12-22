# Glass iOS icons — Design

Date: 2026-12-22

Glass uses our own outline iOS-style icons. Plain keeps Material Symbols Rounded. Settings explains what each theme covers.

## Goal

When Glass is selected, every Material Symbol in the app becomes an outline iOS-style icon. The Settings Theme card describes what the theme covers.

## Locked decisions

- Plain keeps Material Symbols Rounded.
- Glass uses original outline SVGs in an SF Symbols–like style. Apple SF Symbols files are not used.
- Icons stay outline on the selected tab as well.
- `SymbolIcon` and the reload badges choose the path set from the current theme.
- Call sites keep the same symbol names and `data-symbol` values.
- Changing Theme in Settings updates icons immediately, including the app bar.
- The brand mark, language flags, library logos, and wait drawings stay as they are.
- The Theme card describes both themes.

## Icon inventory

`settings`, `home`, `sort`, `compare_arrows`, `block`, `storage`, `info`, `search`, `format_list_bulleted`, `grid_view`, `assignment_return`, `check`, `add`, `delete`, `close`, `expand_more`, `chevron_left`, `chevron_right`, `arrow_forward`, `arrow_downward`, `account_circle`, `album`, `playlist_add`, `remove`, `warning`, `check_circle`, `error`, `refresh`, `tag`, `playlist_play`, `radio_button_unchecked`, `radio_button_checked`.

## Settings copy

English: “Theme changes the look of the whole app, including panels, controls, and icons.”

Russian: “Тема меняет вид всего приложения: панели, элементы управления и иконки.”

## Testing

- Plain still draws Material Symbols Rounded.
- Glass draws the iOS outline set, including reload badges.
- Switching Theme in Settings updates the visible icons at once.
- Settings shows the Theme description in English and Russian.
- Every Material symbol name has an iOS path.
