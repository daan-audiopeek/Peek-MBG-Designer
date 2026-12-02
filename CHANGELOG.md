# Changelog

All notable changes to the Peek MBG engine (`lib/`) and designer.

## Unreleased

- `package.json` lists the licence as `GPL-3.0-or-later`, the licence the package is
  distributed under. The commercial option is unchanged and described in `LICENSING.md`
  and in each source file's SPDX header.

## 0.2.1 — 2026-12-02

- **Licence:** now dual-licensed under **GPL-3.0-or-later** or a commercial licence from
  Audiopeek, replacing the earlier "all rights reserved" licence, so it can be used in
  GPL software such as Presenter Orbit. Additional GPL terms: attribution and names (see
  `LICENSING.md`). Contributions fall under `CONTRIBUTING.md`.
- No changes to the engine or to how designs render.
- **First public release**, in the repository `daan-audiopeek/peek-mbg-designer`, with a
  neutral interface theme.

## 0.2.0 — 2026-12-02

- **Lens stage:** `soften` (defocus), `glow` with `glowSize` (light spilling into the dark)
  and `streak` (horizontal lens streak). Off by default; with all at 0 rendering is a single
  pass, exactly as in 0.1.0.
- **New looks:** Cross, Bands, Vortex, Sphere, Pools, Beams, Chrome and Horizon (16 in total).
- **New finishes:** Frosted, Bloom, Mirror and Panels (11 in total).
- **Space:** fades the image to the background around a soft centre. Off by default.
- **More palettes and presets:** 20 palettes, 29 presets.
- **`mount()`:** render width capped at `maxWidth` (default 1920), resolution adapts to the
  GPU (`adaptive`, on by default), new `scale` getter, and recovery from a lost GPU context.
- **Fix:** Bokeh now loops seamlessly (it jumped at the loop point).
- Designs made with 0.1.0 render identically in 0.2.0 (Bokeh aside, because of the fix above).

## 0.1.0 — 2026-11-26

- First version: 8 looks, 7 finishes, 12 palettes, design codes, `mount()`, MP4/WebM export.
