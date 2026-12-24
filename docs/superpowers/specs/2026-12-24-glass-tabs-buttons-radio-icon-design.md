# Glass tabs, buttons, dropdowns, radio, flags, and icon — Design

Date: 2026-12-24

## Goal

Tighten the Glass look so unselected tabs stay empty, selected tabs keep the dark glass fill, accent controls show the mock teal gradient, the checked radio dot is solid accent, language flags keep their own colors, and the Glass app bar uses the previous album-and-tag mark with a glass highlight and teal rim.

## Locked decisions

- Unselected Glass tabs have no fill. They keep the outline. The selected tab keeps the dark glass fill `linear-gradient(180deg, rgba(255,255,255,.10), rgba(18,18,18,.32))`.
- The tab selection rim uses the same 12px roundness as the tab bar and the tab items.
- Glass icon buttons, contained buttons, and dropdowns (Language, Theme, Move to) use the mock teal glass fill `linear-gradient(180deg, rgba(15,118,110,.36), rgba(3,80,76,.28))`, blur, and the teal gradient rim. Labels stay white on contained buttons.
- A checked Glass radio keeps the outer ring. The inner dot is filled with `#03DAC6`.
- Glass language flags drop the grayscale filter and the teal color overlay.
- The Glass app bar returns to the previous album-and-tag mark, with a light glass highlight and the teal gradient rim. Plain keeps `icon.svg`.
- Quiet chips stay as they are. Selected long cards stay dark glass with a teal rim.
- Reduced transparency still turns blur off. Accent controls fall back to solid `#0f766e` with white marks.

## Out of scope

- Changing Plain theme controls
- Holding tracks, error scroll, or Glass page chrome from the earlier plan
