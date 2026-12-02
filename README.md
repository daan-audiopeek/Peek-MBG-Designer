# Peek MBG Designer

Ontwerp naadloos loopende achtergronden (worship, events, LED-wanden) in de browser en
exporteer ze als video. Alles draait lokaal op de GPU met WebGL2. Er is geen server en
geen abonnement.

![Looks](docs/looks.jpg)

## Starten

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

**Hosting:** Cloudflare Pages of Netlify. Koppel de repo, laat het build-commando leeg en
gebruik `/` als output-map. Er is geen build-stap. Gebruik voor video-export een recente **Chrome of Edge** (WebCodecs).

## Gebruik

- **Look:** de basisscène. Volle beelden: Aurora, Flow, Mesh, Rays, Lines, Bokeh, Smoke,
  Orb. Rustige looks met één onderwerp: Cross, Bands, Vortex, Sphere, Pools, Beams,
  Chrome (glanzend metaal) en Horizon (gloed vanaf een lage horizon).
- **Space:** laat het beeld rond een zacht midden wegzakken naar de achtergrond. Zo krijg
  je meer donker en rust, en blijven lyrics goed leesbaar. Standaard staat het uit.
- **Lens:** het "camera"-gevoel. *Soften* maakt alles onscherp, *Glow* laat licht met
  kleur in het donker uitlopen, *Streak* geeft een horizontale lensstreep. Staat standaard
  uit. Met de lens aan rekent de engine een paar extra stappen op lage resolutie.
- **Finish:** Reeded glass, Halftone, Mosaic, Prism, Ripple, Blinds, Frosted, Bloom,
  Mirror, Panels.
- **Colour:** kies een palet of stel de 4 kleuren en de achtergrond zelf in.
- **Shape / Motion / Finish / Post:** sliders. *Loop length* is de duur van één naadloze loop.
- **Randomize** (`R`), pauzeren (`Spatie`) en scrubben via de balk onder de preview.
- **Undo / Redo** (`Ctrl/Cmd+Z`, `Shift+Ctrl/Cmd+Z`): elke wijziging is terug te draaien.
  Een slider-beweging telt als één stap. Elke look onthoudt daarnaast je instellingen, zodat
  je na het uitproberen van een andere look terugkomt waar je was.
- **Copy link:** het hele ontwerp zit in de URL, dus je kunt het delen.
  **Save** bewaart het onder *My designs* (in deze browser).
- **Export:** MP4 (H.264) of WebM (VP9), 720p tot 4K of een eigen maat, 24/30/60 fps,
  1 tot 6 loops. De render gaat frame voor frame offline en loopt dus perfect naadloos.
- **Live link** (`?live`): alleen de bewegende achtergrond, beeldvullend en realtime.
  Bedoeld als webbron in Presenter Orbit, OBS (→ NDI) of op een tweede scherm.
- `?q=0.5` achter de URL rendert de live preview op halve resolutie (voor tragere laptops).

## Structuur

| Bestand | Rol |
|---|---|
| `lib/shader.js` | De GLSL uber-shader: looks, finishes en post |
| `lib/engine.js` | WebGL2-renderer |
| `lib/looks.js` | Looks, finishes, paletten, presets en randomizer |
| `lib/exporter.js` | Video-export (WebCodecs + muxer) en PNG |
| `lib/index.js` | Publieke API van de engine (`mount`, design codes, export) |
| `lib/design.js` | Design codes coderen en decoderen |
| `js/main.js` | De designer-app: UI, state, undo, delen en opslaan |
| `css/tokens.css` | Thema van de interface (kleuren, lettertypes, maten) |
| `css/app.css` | Opmaak van de interface |
| `examples/embed.html` | Minimaal voorbeeld van een integratie |
| `docs/INTEGRATION.md` | Handleiding voor integratie (Presenter Orbit) |
| `lib/vendor/` | mp4-muxer en webm-muxer (MIT) |
| `docs/ROADMAP.md` | Wat klaar is en wat gepland staat |

### Een nieuwe look toevoegen
1. Schrijf in `lib/shader.js` een functie `vec3 lookX(vec2 p)`. Gebruik `fbm(p, R())` voor
   loopende ruis en `loopAngle()` voor periodieke beweging. Gebruik nooit vrije tijd, anders
   loopt de video niet meer naadloos.
2. Voeg hem toe aan de `look()`-switch.
3. Voeg hem op dezelfde index toe aan `LOOKS` in `lib/looks.js`, met labels voor `p1`/`p2` en
   standaardwaarden.

## Licentie

© 2026 Daan Suijkerbuijk / Audiopeek. Dubbele licentie: **GPL-3.0-or-later** (zie
[LICENSE](LICENSE)) of een **commerciële licentie** van Audiopeek, voor gebruik in software die
niet onder de GPL valt. Onder de GPL gelden twee aanvullende voorwaarden: naamsvermelding en
geen gebruik van de namen Peek MBG en Audiopeek. Alles staat in [LICENSING.md](LICENSING.md);
voor bijdragen zie [CONTRIBUTING.md](CONTRIBUTING.md). Onderdelen van derden staan in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
