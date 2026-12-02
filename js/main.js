// Copyright (c) 2026 Daan Suijkerbuijk / Audiopeek
// SPDX-License-Identifier: GPL-3.0-or-later OR LicenseRef-Peek-MBG-Commercial
// Dual-licensed, with additional GPL terms (attribution, names). See LICENSING.md.

import {
  Engine, LOOKS, FINISHES, PALETTES, PRESETS, DEFAULT_STATE, randomize,
  encodeDesign as enc, decodeDesign, exportVideo, exportStill, supportedFormats, mount,
} from '../lib/index.js';
import { download } from '../lib/exporter.js';

const $ = (id) => document.getElementById(id);
const STORE_KEY = 'peek-mbg-designs-v1';

// ------------------------------------------------------------------ state --
let state = structuredClone(DEFAULT_STATE);
let playing = true;
let phase = 0;
let lastT = performance.now();

const CONTROLS = {
  'ctl-shape': [
    ['scale', 'Scale', 0.4, 3, 0.01],
    ['detail', 'Detail', 1, 6, 0.01],
    ['warp', 'Warp', 0, 1.5, 0.01],
    ['intensity', 'Intensity', 0, 2, 0.01],
    ['softness', 'Softness', 0, 1, 0.01],
    ['p1', () => lookDef().p1, 0, 1, 0.01],
    ['p2', () => lookDef().p2, 0, 1, 0.01],
    ['angle', 'Rotation', -180, 180, 1],
    ['seed', 'Variation', 0, 50, 0.01],
    ['space', 'Space', 0, 1, 0.01],
    ['spaceSize', 'Space size', 0, 1, 0.01],
  ],
  'ctl-motion': [
    ['loopSecs', 'Loop length (s)', 4, 30, 1],
    ['motion', 'Movement', 0, 1.5, 0.01],
    ['cycles', 'Cycles per loop', 1, 4, 1],
  ],
  'ctl-finish': [
    ['finishAmt', 'Amount', 0, 1, 0.01],
    ['finishSize', 'Size', 0, 1, 0.01],
  ],
  'ctl-lens': [
    ['soften', 'Soften', 0, 1, 0.01],
    ['glow', 'Glow', 0, 1, 0.01],
    ['glowSize', 'Glow size', 0, 1, 0.01],
    ['streak', 'Streak', 0, 1, 0.01],
  ],
  'ctl-post': [
    ['brightness', 'Brightness', 0.3, 1.8, 0.01],
    ['contrast', 'Contrast', 0.5, 1.6, 0.01],
    ['saturation', 'Saturation', 0, 1.6, 0.01],
    ['vignette', 'Vignette', 0, 1, 0.01],
    ['grain', 'Grain', 0, 1, 0.01],
  ],
};

// ?q=0.5 renders the live preview at half resolution (for slow laptops).
const PARAMS = new URLSearchParams(location.search);
const PREVIEW_QUALITY = Math.min(1, Math.max(0.1, +PARAMS.get('q') || 1));
// ?live shows only the moving background, full window, rendered in real time.
// Use it as a web/browser source in Presenter Orbit, OBS (→ NDI) or a second screen.
const LIVE = PARAMS.has('live');
if (LIVE) document.body.classList.add('live');

const lookDef = () => LOOKS.find((l) => l.id === state.look) || LOOKS[0];

// ---------------------------------------------------------------- history --
// Undo/redo over whole design snapshots. Discrete actions (look, palette,
// preset, randomize) commit at once; sliders and colour pickers commit when
// released, so one drag is one undo step.
const HISTORY_MAX = 100;
let past = [];
let future = [];
let committed = null;

function commit() {
  const now = JSON.stringify(state);
  if (committed === null) { committed = now; return; }
  if (now === committed) return;
  past.push(committed);
  if (past.length > HISTORY_MAX) past.shift();
  committed = now;
  future = [];
  syncHistoryButtons();
}

function undo() {
  commit(); // keep an unfinished drag as its own step
  if (!past.length) return;
  future.push(committed);
  committed = past.pop();
  state = JSON.parse(committed);
  syncUI({ record: false });
}

function redo() {
  if (!future.length) return;
  past.push(committed);
  committed = future.pop();
  state = JSON.parse(committed);
  syncUI({ record: false });
}

function syncHistoryButtons() {
  $('btn-undo').disabled = !past.length && JSON.stringify(state) === committed;
  $('btn-redo').disabled = !future.length;
}

// Each look remembers the shape settings you gave it during this session, so
// trying another look and coming back does not reset it to the defaults.
const LOOK_KEYS = ['scale', 'detail', 'warp', 'motion', 'intensity', 'softness', 'p1', 'p2'];
const lookMemory = {};
const pickKeys = (s) => Object.fromEntries(LOOK_KEYS.map((k) => [k, s[k]]));

function switchLook(id) {
  if (id === state.look) return;
  lookMemory[state.look] = pickKeys(state);
  const def = LOOKS.find((l) => l.id === id);
  state = { ...state, ...def.d, ...(lookMemory[id] || {}), look: id };
}

// ---------------------------------------------------------------- preview --
const canvas = $('preview');
let engine;

function fail(e) {
  document.body.innerHTML = '<p class="fatal"></p>';
  document.querySelector('.fatal').textContent = `Can't show the background: ${e.message}`;
  throw e;
}

// ?live: just the background, through the same mount() that Presenter Orbit
// uses. It adapts its resolution to the GPU, and follows #d= changes, so a
// host can switch designs without reloading the page.
function startLive() {
  let design = DEFAULT_STATE;
  const m = location.hash.match(/#d=([\w-]+)/);
  if (m) { try { design = decodeDesign(m[1]); } catch { /* keep default */ } }
  let player;
  try { player = mount(canvas, design, { quality: PREVIEW_QUALITY }); } catch (e) { fail(e); }
  window.addEventListener('hashchange', () => {
    const h = location.hash.match(/#d=([\w-]+)/);
    if (h) { try { player.setDesign(decodeDesign(h[1])); } catch { /* ignore bad codes */ } }
  });
}

if (LIVE) startLive();
else {
  try { engine = new Engine(canvas); } catch (e) { fail(e); }
}

function exportSize() {
  const v = $('ex-size').value;
  if (v === 'custom') return [+$('ex-w').value || 1920, +$('ex-h').value || 1080];
  return v.split('x').map(Number);
}

function sizePreview() {
  const [ew, eh] = exportSize();
  canvas.style.aspectRatio = `${ew} / ${eh}`;
  const wrap = $('preview-wrap');
  const stage = wrap.parentElement;
  const cs = getComputedStyle(stage);
  const avail = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const chrome = 34; // panel side margins + screen border around the canvas
  // keep tall formats from overflowing the viewport
  const maxH = window.innerHeight * 0.6;
  const cssW = Math.max(120, Math.min(avail - chrome, (maxH * ew) / eh));
  $('preview-screen').style.width = `${cssW + 2}px`;
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * PREVIEW_QUALITY;
  const w = Math.max(64, Math.min(Math.round(cssW * dpr), 1600));
  engine.resize(w, Math.round((w * eh) / ew));
}
if (!LIVE) new ResizeObserver(sizePreview).observe(document.querySelector('.stage'));

function tick(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  if (playing) phase = (phase + dt / state.loopSecs) % 1;
  engine.render(state, phase, Math.floor(phase * state.loopSecs * 30));
  $('scrub').value = phase;
  $('time').textContent = `${(phase * state.loopSecs).toFixed(1)}s / ${state.loopSecs}s`;
  requestAnimationFrame(tick);
}

// --------------------------------------------------------------- controls --
function buildChips(el, items, key) {
  el.innerHTML = '';
  for (const it of items) {
    const b = document.createElement('button');
    b.innerHTML = '<span class="ui-led"></span>';
    b.append(it.name);
    b.dataset.id = it.id;
    b.onclick = () => {
      if (key === 'look') switchLook(it.id);
      else state[key] = it.id;
      syncUI();
    };
    el.appendChild(b);
  }
}

function buildSliders() {
  for (const [hostId, list] of Object.entries(CONTROLS)) {
    const host = $(hostId);
    host.innerHTML = '';
    for (const [key, label, min, max, step] of list) {
      const row = document.createElement('div');
      row.className = 'ctl';
      row.innerHTML = `<label></label><input class="fader" type="range" min="${min}" max="${max}" step="${step}"><output></output>`;
      const input = row.querySelector('input');
      input.dataset.key = key;
      row.dataset.label = typeof label === 'function' ? 'fn' : label;
      row._label = label;
      input.oninput = () => {
        state[key] = +input.value;
        row.querySelector('output').textContent = fmt(+input.value, step);
        if (key === 'loopSecs') phase = phase % 1;
        if (key === 'finishAmt' || key === 'finishSize') syncHint();
        scheduleHash();
        syncHistoryButtons();
      };
      input.onchange = commit;
      host.appendChild(row);
    }
  }
}

const fmt = (v, step) => (step >= 1 ? String(Math.round(v)) : v.toFixed(2));

function buildPalettes() {
  const host = $('palettes');
  host.innerHTML = '';
  for (const p of PALETTES) {
    const b = document.createElement('button');
    b.className = 'pal';
    b.title = p.name;
    b.setAttribute('aria-label', `Palette ${p.name}`);
    for (const c of [p.bg, ...p.c]) { const i = document.createElement('i'); i.style.background = c; b.appendChild(i); }
    b.onclick = () => { state.colors = [...p.c]; state.bg = p.bg; syncUI(); };
    host.appendChild(b);
  }
  const sw = $('swatches');
  sw.innerHTML = '';
  const mk = (get, set, title) => {
    const i = document.createElement('input');
    i.type = 'color'; i.title = title;
    i._get = get;
    i.oninput = () => { set(i.value); scheduleHash(); syncHistoryButtons(); };
    i.onchange = commit;
    sw.appendChild(i);
  };
  for (let k = 0; k < 4; k++) mk(() => state.colors[k], (v) => { state.colors[k] = v; }, `Colour ${k + 1}`);
  const sep = document.createElement('span'); sep.className = 'lbl'; sep.textContent = 'bg';
  sw.appendChild(sep);
  mk(() => state.bg, (v) => { state.bg = v; }, 'Background');
}

function syncUI({ record = true } = {}) {
  document.querySelectorAll('#looks button').forEach((b) => b.classList.toggle('on', b.dataset.id === state.look));
  document.querySelectorAll('#finishes button').forEach((b) => b.classList.toggle('on', b.dataset.id === state.finish));
  document.querySelectorAll('.ctl').forEach((row) => {
    const input = row.querySelector('input');
    const key = input.dataset.key;
    const label = typeof row._label === 'function' ? row._label() : row._label;
    row.querySelector('label').textContent = label;
    row.querySelector('label').title = label;
    input.value = state[key];
    row.querySelector('output').textContent = fmt(+state[key], +input.step);
  });
  document.querySelectorAll('#swatches input').forEach((i) => { i.value = i._get(); });
  $('ctl-finish').classList.toggle('hidden', state.finish === 'none');
  syncHint();
  scheduleHash();
  if (record) commit();
  syncHistoryButtons();
}

function syncHint() {
  const [w, h] = exportSize();
  const fps = +$('ex-fps').value;
  const loops = +$('ex-loops').value;
  const frames = Math.round(fps * state.loopSecs) * loops;
  $('ex-hint').textContent = `${w}×${h} · ${frames} frames · ${(state.loopSecs * loops).toFixed(0)}s, loops seamlessly. Finish “${FINISHES.find((f) => f.id === state.finish).name}”.`;
}

// ------------------------------------------------------- share / storage --

let hashTimer;
function scheduleHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => history.replaceState(null, '', `#d=${enc(state)}`), 300);
}

function loadFromHash() {
  const m = location.hash.match(/#d=([\w-]+)/);
  if (!m) return false;
  try {
    state = decodeDesign(m[1]);
    return true;
  } catch { return false; }
}

function readSaved() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch { return []; }
}
function writeSaved(list) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); return true; } catch { return false; }
}

function toast(msg, kind = 'ok') {
  const t = $('toast');
  $('toast-title').textContent = msg;
  $('toast-code').textContent = kind === 'error' ? 'ERR' : 'OK';
  t.classList.toggle('ui-toast--danger', kind === 'error');
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------------------------------------------------------------- gallery --
let thumbEngine;
function thumb(s) {
  if (!thumbEngine) {
    const c = document.createElement('canvas');
    c.width = 384; c.height = 216;
    thumbEngine = new Engine(c, { preserve: true });
  }
  thumbEngine.render(s, 0.15, 0);
  return thumbEngine.canvas.toDataURL('image/jpeg', 0.85);
}

let galleryTab = 'presets';
function renderGallery() {
  const host = $('gallery');
  host.innerHTML = '';
  const items = galleryTab === 'presets'
    ? PRESETS
    : readSaved().map((d, i) => ({ ...d, idx: i }));
  if (!items.length) {
    host.innerHTML = '<div class="empty">No saved designs yet. Press “Save” to keep the current design here (stored in this browser).</div>';
    return;
  }
  // render thumbnails progressively so the page stays responsive
  items.forEach((it, i) => {
    const card = document.createElement('button');
    card.className = 'card';
    card.innerHTML = `<img alt=""><span class="ui-tag ui-tag--tape"></span>`;
    card.querySelector('.ui-tag').textContent = it.name;
    card.onclick = () => { state = { ...structuredClone(DEFAULT_STATE), ...structuredClone(it.state) }; phase = 0; syncUI(); };
    if (galleryTab === 'mine') {
      const del = document.createElement('button');
      del.className = 'del ui-key ui-key--sm ui-key--icon-only'; del.textContent = '✕'; del.title = 'Delete';
      del.onclick = (e) => {
        e.stopPropagation();
        const list = readSaved(); list.splice(it.idx, 1); writeSaved(list); renderGallery();
      };
      card.appendChild(del);
    }
    host.appendChild(card);
    setTimeout(() => { card.querySelector('img').src = thumb({ ...DEFAULT_STATE, ...it.state }); }, 30 * i);
  });
}

// ----------------------------------------------------------------- export --
let abort = null;
async function runExport() {
  const [width, height] = exportSize();
  const opts = {
    width, height,
    fps: +$('ex-fps').value,
    loops: +$('ex-loops').value,
    format: $('ex-format').value,
    mbps: +$('ex-mbps').value * (width * height > 2560 * 1440 ? 2 : 1),
  };
  abort = new AbortController();
  $('btn-export').disabled = true;
  $('ex-progress').classList.remove('hidden');
  const t0 = performance.now();
  const snapshot = structuredClone(state);
  try {
    const res = await exportVideo(snapshot, opts, (done, total) => {
      $('ex-bar').style.width = `${(100 * done) / total}%`;
      const el = (performance.now() - t0) / 1000;
      const eta = done ? (el / done) * (total - done) : 0;
      $('ex-status').textContent = `Frame ${done} / ${total} · ${Math.round(eta)}s left`;
    }, abort.signal);
    const name = `${lookDef().name}-${res.width}x${res.height}-${opts.fps}fps.${res.format}`.replace(/\s+/g, '-');
    download(res.blob, name);
    toast(`Done: ${name} (${(res.blob.size / 1e6).toFixed(1)} MB, ${res.codec})`);
    $('ex-status').textContent = `Done in ${((performance.now() - t0) / 1000).toFixed(1)}s · ${res.codec}`;
  } catch (e) {
    $('ex-status').textContent = e.name === 'AbortError' ? 'Cancelled' : `Failed: ${e.message}`;
    if (e.name !== 'AbortError') toast('Render failed. See the export panel.', 'error');
    if (e.name !== 'AbortError') console.error(e);
  } finally {
    $('btn-export').disabled = false;
    abort = null;
  }
}

// ------------------------------------------------------------------ wire --
function init() {
  buildChips($('looks'), LOOKS, 'look');
  buildChips($('finishes'), FINISHES, 'finish');
  buildSliders();
  buildPalettes();
  loadFromHash();
  syncUI();
  sizePreview();
  requestAnimationFrame(tick);
  renderGallery();

  $('btn-undo').onclick = undo;
  $('btn-redo').onclick = redo;
  $('btn-random').onclick = () => { state = randomize(state); syncUI(); };
  $('btn-play').onclick = () => {
    playing = !playing;
    $('btn-play').textContent = playing ? '❚❚' : '▶';
    $('play-status').classList.toggle('ui-status--accent', playing);
    $('play-status').lastElementChild.textContent = playing ? 'Playing' : 'Paused';
  };
  $('scrub').oninput = (e) => { phase = +e.target.value; };
  $('btn-share').onclick = async () => {
    history.replaceState(null, '', `#d=${enc(state)}`);
    try { await navigator.clipboard.writeText(location.href); toast('Link copied'); } catch { toast('Copy the address bar to share this design'); }
  };
  $('btn-live').onclick = async () => {
    const url = `${location.origin}${location.pathname}?live#d=${enc(state)}`;
    try { await navigator.clipboard.writeText(url); toast('Live link copied: open it in Presenter Orbit, OBS or a browser'); }
    catch { window.open(url, '_blank'); }
  };
  $('btn-save').onclick = () => {
    const name = prompt('Name for this design', `${lookDef().name} ${new Date().toLocaleDateString()}`);
    if (!name) return;
    const list = readSaved();
    list.unshift({ name, state: structuredClone(state) });
    if (writeSaved(list)) { toast('Saved to My designs'); galleryTab = 'mine'; syncTabs(); renderGallery(); }
    else toast('Not saved: browser storage is blocked', 'error');
  };
  const syncTabs = () => document.querySelectorAll('#gallery-tabs button').forEach((b) => b.classList.toggle('is-on', b.dataset.tab === galleryTab));
  document.querySelectorAll('#gallery-tabs button').forEach((b) => {
    b.onclick = () => { galleryTab = b.dataset.tab; syncTabs(); renderGallery(); };
  });

  $('ex-size').onchange = () => {
    $('ex-custom').classList.toggle('hidden', $('ex-size').value !== 'custom');
    sizePreview(); syncHint();
  };
  ['ex-w', 'ex-h'].forEach((id) => { $(id).onchange = () => { sizePreview(); syncHint(); }; });
  ['ex-fps', 'ex-loops'].forEach((id) => { $(id).onchange = syncHint; });
  $('btn-export').onclick = runExport;
  $('btn-cancel').onclick = () => abort?.abort();
  $('btn-still').onclick = async () => {
    const [w, h] = exportSize();
    download(await exportStill(state, w, h, phase), `${lookDef().name}-${w}x${h}.png`);
  };

  window.addEventListener('keydown', (e) => {
    if (e.target.matches?.('input[type=number], input[type=text], select, textarea')) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); redo(); return; }
    if (mod) return;
    if (e.key === 'r' || e.key === 'R') $('btn-random').click();
    if (e.key === ' ') { e.preventDefault(); $('btn-play').click(); }
  });

  supportedFormats().then((f) => {
    if (!f.includes('mp4')) {
      const o = $('ex-format').querySelector('option[value=mp4]');
      o.textContent += ' (not supported here)';
      if (f.includes('webm')) $('ex-format').value = 'webm';
    }
    if (!f.length) $('ex-hint').textContent = 'Video export needs WebCodecs: use a recent Chrome or Edge.';
  });
}

if (!LIVE) init();
