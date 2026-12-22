# Plain and Glass themes — Design

Date: 2026-12-22

The app keeps its current Material dark look as Plain, and adds an optional Glass look. Settings switches between them.

## Goal

Keep Plain as the default. Add a Liquid Glass theme across the whole app, switched from Settings.

## Locked decisions

- Plain is the current look and the default.
- Glass is optional and covers the whole app.
- Settings has a Plain / Glass choice.
- The choice is saved on this device under `genre-box.theme` and restored on the next visit.
- Disconnect and Clear all data do not clear the theme. It is a display preference, like Language.
- The theme is not part of the memory export file.
- Glass stays Material dark: surfaces stay near `#121212`, text stays as it is, and teal stays the only accent.
- The page stays near `#121212`, with a richer dark field and a clearer teal wash so the glass has color to pick up.
- Cards, the app bar, the bottom nav, dialogs, menus, inputs, buttons, chips, alerts, the choice bar, and the other remaining surfaces become more see-through Liquid Glass: stronger blur, a brighter hairline edge, a faint inner highlight, and enough fill that text stays readable.
- The app bar and bottom nav float a little above the page.
- Filled buttons use tinted teal Liquid Glass. Body text stays as it is.
- If the device asks for reduced transparency, Glass falls back to solid dark surfaces on the same richer field.
- The switch is a CSS theme on the page root. Material palette colors stay real colors. Glass fills use `background` and `backdrop-filter`, not palette tokens.

## Architecture

A preference helper reads and writes `genre-box.theme`. The only valid values are `plain` and `glass`. A missing or unknown value means Plain.

On startup the app sets `data-theme` on `document.documentElement`. Settings updates that attribute immediately when the choice changes.

`src/ui/styles.css` holds the Glass rules under `[data-theme="glass"]`. Plain needs no extra rules, because it is the current stylesheet.

Sort, Compare, Move, Data, and the controller do not read the theme. Screens keep talking to the same services.

## Components

| Unit | Responsibility |
| --- | --- |
| Theme preference | Reads and writes `plain` or `glass`. Falls back to Plain. Applies `data-theme` on the page root. |
| Settings | Shows the Plain / Glass control and saves the choice at once. |
| Styles | Richer field, Liquid Glass cards and chrome, reduced-transparency fallback. |
| Text catalogs | English: Theme, Plain, Glass. Russian: Тема, Обычная, Стекло. |

## Data flow

1. The app starts, reads `genre-box.theme`, and sets `data-theme`.
2. The person opens Settings and picks Glass or Plain.
3. The helper saves the value and updates `data-theme`.
4. CSS under `[data-theme="glass"]` paints the Glass look. Plain leaves the attribute as `plain`.

## Error handling

- If storage cannot be read, the app uses Plain.
- If storage cannot be written, the switch still applies for this visit. After a reload the app returns to Plain.
- An unknown saved value is treated as Plain.

## Testing

- A first visit is Plain, and `data-theme` is `plain`.
- Choosing Glass sets `data-theme` to `glass` and saves `genre-box.theme`.
- A reload restores Glass.
- A bad saved value stays Plain.
- Settings shows the Theme control with Plain and Glass.
- Glass CSS uses a stronger `backdrop-filter` with saturation, a clearer teal wash, a brighter hairline, and an inner highlight on panels and remaining controls, including filled buttons.

## Out of scope

- A light theme.
- A second accent hue.
- Changing body text color.
- Changing Material palette tokens into translucent values.
