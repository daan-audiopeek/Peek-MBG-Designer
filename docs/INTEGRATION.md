# Integrating Peek MBG into Presenter Orbit

Peek MBG is a WebGL2 engine that plays seamlessly looping backgrounds. You make designs
in the Peek MBG Designer, and Orbit plays them. Designs travel as a short **design code**.
It is dual-licensed: **GPL-3.0-or-later** (which fits Presenter Orbit, itself GPL-3.0) or a
commercial licence from Audiopeek; see [LICENSING.md](../LICENSING.md). Under the GPL option
two additional terms apply (GPL section 7): show the credit `CREDIT` ("Backgrounds by Peek MBG
Designer · Audiopeek") in Orbit's own interface, such as the about screen or next to the
background picker, and don't use the Peek MBG or Audiopeek names for modified versions. The
engine never draws text, so audience output (live and exported) stays clean. If you send
improvements back, [CONTRIBUTING.md](../CONTRIBUTING.md) applies.

## Options

1. **Live link (no code needed).** Load the designer's *Live link*
   (`https://<host>/?live#d=<code>`) in a web view or iframe. It renders full screen in
   real time.
2. **Library (recommended).** Import the engine and draw on your own canvas. That gives
   you full control and no network dependency. The rest of this document covers this
   option.
3. **Video files.** Export MP4 from the designer and play it like any other media.

## Installing

Pin a version, either as a git dependency or a git submodule:

```bash
npm install git+https://github.com/daan-audiopeek/peek-mbg-designer.git#v0.2.1
# or, using SSH keys:
npm install git+ssh://git@github.com/daan-audiopeek/peek-mbg-designer.git#v0.2.1
# or as a submodule:
git submodule add https://github.com/daan-audiopeek/peek-mbg-designer.git vendor/peek-mbg
```

It is plain ES modules with no build step and no runtime dependencies. It runs in any
Chromium, Electron, WebView2 or Safari 15+ context with WebGL2.

## Playing a background

```html
<canvas id="bg" style="position:fixed; inset:0; width:100vw; height:100vh"></canvas>
<script type="module">
  import { mount, CREDIT } from '@audiopeek/peek-mbg';   // or './vendor/peek-mbg/lib/index.js'

  const player = mount(document.getElementById('bg'), 'eyJsb29rIjoiZmxvdyIs...');
  // Show CREDIT in Orbit's own interface (licence, section 3b), e.g. the about
  // screen or next to the background picker. Never on the audience output.
</script>
```

`mount(canvas, design, { autoplay, quality, maxWidth, adaptive })` accepts a design object,
a design code or a full designer URL. The canvas follows your CSS size. Rendering is capped
at `maxWidth` (default 1920) and scaled up; with `adaptive` (default on) the resolution drops
when the GPU can't keep up and climbs back when it can. If the GPU context is lost, the engine
recovers on its own. It returns a controller:

| Method | What it does |
|---|---|
| `setDesign(design)` | Switch to another design instantly (object, code or URL) |
| `play()` / `pause()` | Start or stop the motion |
| `seek(p)` | Jump within the loop, `p` from 0 to 1 |
| `phase` / `design` | Read the current position or design |
| `scale` | Current render resolution factor (0.3–1 when adaptive) |
| `destroy()` | Stop rendering and free the GPU context |

For crossfades between two designs, mount two canvases and fade them with CSS opacity.

## What a design contains

A design is a plain object (see `DEFAULT_STATE`): a look, a finish, four colours and a
background, shape and motion settings, a lens (`soften`, `glow`, `glowSize`, `streak`) and
post settings. You never need to build one by hand: make it in the designer and copy its
code. The lens costs a few extra low-resolution passes; with all lens values at 0 the engine
renders in a single pass.

## Other exports

- `PRESETS`, `LOOKS`, `FINISHES`, `PALETTES`, `randomize(design)`: build a picker in Orbit.
- `encodeDesign(design)` / `decodeDesign(codeOrUrl)`: store designs in Orbit's own
  presentation files.
- `exportVideo(design, { width, height, fps, loops, format, mbps })` → `{ blob, ... }` and
  `exportStill(design, w, h)`: render files from within Orbit. Video export uses WebCodecs
  (Chromium, Electron, WebView2); `supportedFormats()` tells you what the runtime can encode.
- `VERSION`: the engine version, handy for logs and bug reports.

## Performance

A 1080p background is light work for a dedicated GPU, but heavy looks (Flow, Smoke) can be
a lot for integrated graphics at 4K. That's why `mount` caps the render width and adapts
the resolution by default. To start lower on known-weak hardware, pass `quality: 0.5`.
Rendering pauses automatically when the page is hidden (`requestAnimationFrame`).

## Versions

Pin a tag (currently `#v0.2.1`). Breaking changes bump the minor version while we are
below 1.0. Design codes stay backward compatible: missing fields get default values, and a
design made with an older version renders the same in a newer one. What changed per version
is in [CHANGELOG.md](../CHANGELOG.md).
