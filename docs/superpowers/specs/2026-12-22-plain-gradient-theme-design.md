# Plain and Gradient themes — Design

Date: 2026-12-22

The app keeps its current Material dark look as Plain, and adds an optional Gradient look. Settings switches between them.

## Goal

Material Design 2 and Material UI build the interface from flat color roles. Material UI palette tokens must stay real colors. Gradients are allowed as CSS backgrounds. This change adds a subtle Gradient theme across the whole app, without replacing the current Plain theme.

## Locked decisions

- Plain is the current look and the default.
- Gradient is optional and covers the whole app.
- Settings has a Plain / Gradient choice.
- The choice is saved on this device under `genre-box.theme` and restored on the next visit.
- Disconnect and Clear all data do not clear the theme. It is a display preference, like playlist layout.
- The theme is not part of the memory export file.
- Gradient stays Material dark: surfaces stay near `#121212`, text stays as it is, and teal stays the only accent.
- The page background stays `#121212`, with a faint teal wash at low opacity so body text stays readable.
- Cards and the app bar keep a dark fill, with a quiet top-to-bottom shade from a slightly lighter dark gray into the current card color.
- Filled buttons and the progress bar use a light-to-main teal gradient, `#64FFDA` to `#03DAC6`, so black button text stays readable.
- Outlined buttons, chips, and body text stay as they are.
- The switch is a CSS theme on the page root. Material palette colors stay real colors. Gradient fills use `background`, not palette tokens.

## Architecture

A preference helper reads and writes `genre-box.theme`. The only valid values are `plain` and `gradient`. A missing or unknown value means Plain.

On startup the app sets `data-theme` on `document.documentElement`. Settings updates that attribute immediately when the choice changes.

`src/ui/styles.css` holds the Gradient rules under `[data-theme="gradient"]`. Plain needs no extra rules, because it is the current stylesheet.

Sort, Compare, Move, Data, and the controller do not read the theme. Screens keep talking to the same services.

## Components

| Unit | Responsibility |
| --- | --- |
| Theme preference | Reads and writes `plain` or `gradient`. Falls back to Plain. Applies `data-theme` on the page root. |
| Settings | Shows the Plain / Gradient control and saves the choice at once. |
| Styles | Gradient wash, lifted cards and app bar, and teal gradient fills for filled buttons and progress. |
| Text catalogs | English and Russian labels for Theme, Plain, and Gradient. |

## Data flow

1. The app starts, reads `genre-box.theme`, and sets `data-theme`.
2. The person opens Settings and picks Gradient or Plain.
3. The helper saves the value and updates `data-theme`.
4. CSS under `[data-theme="gradient"]` paints the Gradient look. Plain removes those rules by leaving the attribute as `plain`.

## Error handling

- If storage cannot be read, the app uses Plain.
- If storage cannot be written, the switch still applies for this visit. After a reload the app returns to Plain.
- An unknown saved value is treated as Plain.

## Testing

- A first visit is Plain, and `data-theme` is `plain`.
- Choosing Gradient sets `data-theme` to `gradient` and saves `genre-box.theme`.
- A reload restores Gradient.
- A bad saved value stays Plain.
- Settings shows the Theme control with Plain and Gradient.
- Gradient filled-button CSS uses `#64FFDA` and `#03DAC6`, and does not use `#018786` as a fill stop.

## Out of scope

- A light theme.
- A second accent hue.
- Gradients on outlined buttons, chips, or body text.
- Changing Material palette tokens into gradient values.
