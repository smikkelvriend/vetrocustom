// The new design (on by default; the "New design" switch at the top of the settings turns it off).
//
// It re-skins YouTube's own TV app rather than replacing it, so every TizenTube feature keeps working:
//  - home: the shelves become one grid of recommended videos (utils/newDesignHome.js reshapes the response);
//  - above the grid's first row a large "featured" area shows the focused video, and YouTube's own inline
//    preview (with sound) is moved into it while it plays;
//  - styling: one stylesheet, scoped to html.tt-nd, removed entirely when the design is turned off.
// See tizentube/DESIGN.md for the decisions behind it.

import { configRead, configChangeEmitter } from '../config.js';
import { t } from '../translations/t.js';
import {
  browseIdOf, browseIdFromHash, isHomeBrowseId, homeToGrid, continuationToGrid,
  heroInfo, heroImage, cellIndex, remOf, videoIdOf, GRID_COLUMNS,
} from '../utils/newDesignHome.js';
import { newDesignCss } from '../ui/newDesignStyle.js';
import resolveCommand from '../resolveCommand.js';

const ROOT = 'tt-nd';
const HOME = 'tt-nd-home';
const HERO = 'tt-nd-hero';
const PREVIEW = 'tt-nd-preview';
const HERO_VISIBLE = 'tt-nd-herovis';
const PANEL = 'tt-nd-panel';

const home = {
  id: null, // browse id of the page that became the grid
  items: [], // hero info per grid cell, in grid order
  seen: new Set(),
};

// Lets the live test rig treat another page as home (guests get no recommendations). Not a setting.
function extraHomeIds() {
  try {
    const raw = window.localStorage && window.localStorage.getItem('tt-nd-test-home');
    return raw ? raw.split(',') : [];
  } catch (e) {
    return [];
  }
}

export function enabled() {
  return configRead('newDesign') !== false;
}

function hashIsHome() {
  const id = browseIdFromHash(window.location && window.location.hash);
  if (id === '') return !!home.id;
  return id === home.id || isHomeBrowseId(id, extraHomeIds());
}

// Called from the response pipeline (features/adblock.js) after TizenTube's own filters have run.
export function applyNewDesign(r) {
  // Never let the design break a response: if YouTube sends something unexpected, the page stays as YouTube made it.
  try {
    reshape(r);
  } catch (e) {
    console.warn('[nd] left the response as it was', e);
  }
}

function reshape(r) {
  if (!r || typeof r !== 'object' || !enabled()) return;
  if (r.contents && r.contents.tvBrowseRenderer) {
    const id = browseIdOf(r);
    if (!isHomeBrowseId(id, extraHomeIds())) return;
    const items = homeToGrid(r);
    if (!items) return;
    home.id = id;
    home.seen = new Set(items.map(videoIdOf));
    home.items = items.map(heroInfo);
    return;
  }
  if (r.continuationContents && r.continuationContents.sectionListContinuation && home.id && hashIsHome()) {
    const items = continuationToGrid(r, home.seen);
    if (items) home.items = home.items.concat(items.map(heroInfo));
  }
}

// ---------------------------------------------------------------- page state

let styleEl = null;
let heroEl = null;
let heroParts = null;
let shownId = null;
let playerObserver = null;
let observedPlayer = null;

function html() {
  return document.documentElement;
}

function setClass(name, on) {
  const el = html();
  if (!el) return;
  const has = (' ' + el.className + ' ').indexOf(' ' + name + ' ') >= 0;
  if (on && !has) el.className = (el.className ? el.className + ' ' : '') + name;
  if (!on && has) el.className = (' ' + el.className + ' ').replace(' ' + name + ' ', ' ').trim();
}

function hasClass(name) {
  const el = html();
  return !!el && (' ' + el.className + ' ').indexOf(' ' + name + ' ') >= 0;
}

function installStyle() {
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'tt-nd-style';
  }
  styleEl.textContent = newDesignCss();
  if (!styleEl.parentNode && document.head) document.head.appendChild(styleEl);
}

function buildHero() {
  if (heroEl || !document.body) return;
  heroEl = document.createElement('div');
  heroEl.id = 'tt-nd-hero';
  // Built node by node: YouTube's page only accepts TrustedHTML for innerHTML.
  const div = (cls, parent) => {
    const el = document.createElement('div');
    el.className = cls;
    parent.appendChild(el);
    return el;
  };
  const art = div('tt-nd-hero-art', heroEl);
  art.appendChild(document.createElement('img'));
  div('tt-nd-hero-shade', heroEl);
  const text = div('tt-nd-hero-text', heroEl);
  ['kicker', 'title', 'channel', 'meta', 'hint'].forEach((name) => div('tt-nd-hero-' + name, text));
  const q = (sel) => heroEl.querySelector(sel);
  heroParts = {
    img: q('.tt-nd-hero-art img'),
    kicker: q('.tt-nd-hero-kicker'),
    title: q('.tt-nd-hero-title'),
    channel: q('.tt-nd-hero-channel'),
    meta: q('.tt-nd-hero-meta'),
    hint: q('.tt-nd-hero-hint'),
  };
  heroParts.img.onerror = () => {
    // maxresdefault does not exist for every video; hqdefault always does.
    if (heroParts.img.src.indexOf('maxresdefault') >= 0 && shownId) heroParts.img.src = heroImage(shownId, 'hqdefault');
  };
  document.body.appendChild(heroEl);
}

function showHero(info) {
  buildHero();
  if (!heroParts || !info || info.id === shownId) return;
  shownId = info.id;
  heroParts.img.src = heroImage(info.id);
  heroParts.kicker.textContent = info.live ? t('newDesign.hero.live') : t('newDesign.hero.recommended');
  heroParts.kicker.className = 'tt-nd-hero-kicker' + (info.live ? ' tt-nd-live' : '');
  heroParts.title.textContent = info.title;
  heroParts.channel.textContent = info.channel;
  const meta = [info.details, info.duration].filter(Boolean).join(' · ');
  heroParts.meta.textContent = meta;
  while (heroParts.hint.firstChild) heroParts.hint.removeChild(heroParts.hint.firstChild);
  const hint = (key, label) => {
    const k = document.createElement('span');
    k.className = 'tt-nd-key';
    k.textContent = key;
    const l = document.createElement('span');
    l.textContent = label;
    heroParts.hint.appendChild(k);
    heroParts.hint.appendChild(l);
  };
  hint('OK', t('newDesign.hero.play'));
  hint(t('newDesign.hero.holdKey'), t('newDesign.hero.more'));
}

// ---------------------------------------------------------------- focus tracking

function findCell(el) {
  // Grid cells are absolutely positioned with translateX; rows with translateY.
  let cell = null;
  let row = null;
  let node = el;
  while (node && node !== document.body) {
    const style = node.getAttribute && node.getAttribute('style');
    if (style) {
      if (!cell && style.indexOf('translateX(') >= 0 && node.parentNode) cell = node;
      else if (cell && !row && style.indexOf('translateY(') >= 0) row = node;
    }
    if (node.tagName === 'YTLR-GRID-RENDERER') return cell && row ? { cell, row } : null;
    node = node.parentNode;
  }
  return null;
}

function columnOf(cell) {
  const x = remOf(cell.getAttribute('style'));
  if (x === null) return -1;
  const siblings = Array.prototype.slice.call(cell.parentNode.children);
  const xs = siblings.map((s) => remOf(s.getAttribute('style'))).filter((v) => v !== null).sort((a, b) => a - b);
  // Rows are filled from the left; a short last row still starts at column 0.
  const stride = xs.length > 1 ? xs[1] - xs[0] : 23.5;
  return Math.max(0, Math.round((x - (xs.length > 1 ? Math.min(xs[0], x) : x)) / stride));
}

function rowOf(rowEl) {
  const y = remOf(rowEl.getAttribute('style'));
  const h = /height:\s*([\d.]+)rem/.exec(rowEl.getAttribute('style') || '');
  if (y === null || !h) return -1;
  return Math.round(y / Number(h[1]));
}

function closest(el, ...tags) {
  for (let node = el; node && node !== document.body; node = node.parentNode) {
    if (tags.indexOf(node.tagName) >= 0) return node;
  }
  return null;
}

function onHomePage() {
  return enabled() && !!home.id && hashIsHome() && !!document.querySelector('ytlr-grid-renderer');
}

let pending = 0;
function scheduleUpdate() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = 0;
    update();
  }, 30);
}

function update() {
  if (!enabled()) return;
  const onHome = onHomePage();
  setClass(HOME, onHome);
  if (!onHome) {
    setClass(HERO, false);
    setClass(HERO_VISIBLE, false);
    setClass(PREVIEW, false);
    setClass(PANEL, false);
    return;
  }
  const active = document.activeElement;
  const inPanel = !!(active && closest(active, 'YTLR-OVERLAY-PANEL-RENDERER'));
  setClass(PANEL, inPanel && hasClass(HERO_VISIBLE));
  const found = active ? findCell(active) : null;
  if (!found) {
    if (active && closest(active, 'YTLR-SEARCH-BAR')) {
      // The search box sits above the featured area (it is where focus starts on the page).
      setClass(HERO, true);
      setClass(HERO_VISIBLE, true);
      if (!shownId && home.items[0]) showHero(home.items[0]);
    } else if (active && closest(active, 'YTLR-GUIDE-RESPONSE', 'YTLR-GUIDE-ENTRY-RENDERER')) {
      // The guide opens over the page and pushes it aside: show the plain grid, as YouTube does.
      setClass(HERO, false);
      setClass(HERO_VISIBLE, false);
    } else if (inPanel) {
      // The side panel (long-press menu, TizenTube settings) covers the right half: only the picture steps aside,
      // the featured text on the left stays, so the top of the screen is not left empty.
    } else {
      // Any other menu or dialog: the grid stays where it is, the featured area steps aside.
      setClass(HERO_VISIBLE, false);
    }
    return;
  }
  const row = rowOf(found.row);
  const col = columnOf(found.cell);
  setClass(HERO, row === 0);
  setClass(HERO_VISIBLE, row === 0);
  const info = home.items[cellIndex(col, row, GRID_COLUMNS)];
  if (row === 0 && info) showHero(info);
  watchPlayer();
}

// ---------------------------------------------------------------- inline preview

function scaleOf(transform) {
  const m = /scale(?:X)?\(([\d.]+)\)/.exec(String(transform || ''));
  return m ? Number(m[1]) : 1;
}

function checkPlayer() {
  const player = observedPlayer;
  const scale = player ? scaleOf(player.style.transform) : 1;
  // YouTube shrinks the full-screen player onto the focused tile for a preview; full screen is scale 1.
  setClass(PREVIEW, hasClass(HERO) && scale > 0 && scale < 0.9);
}

function watchPlayer() {
  const player = document.querySelector('ytlr-player#player-container');
  if (player === observedPlayer) return checkPlayer();
  if (playerObserver) playerObserver.disconnect();
  observedPlayer = player;
  if (!player || typeof MutationObserver === 'undefined') return;
  playerObserver = new MutationObserver(checkPlayer);
  playerObserver.observe(player, { attributes: true, attributeFilter: ['style'] });
  checkPlayer();
}

// ---------------------------------------------------------------- on / off

function turnOn() {
  installStyle();
  setClass(ROOT, true);
  update();
}

function turnOff() {
  setClass(ROOT, false);
  setClass(HOME, false);
  setClass(HERO, false);
  setClass(HERO_VISIBLE, false);
  setClass(PREVIEW, false);
  setClass(PANEL, false);
  if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
  if (playerObserver) playerObserver.disconnect();
  playerObserver = null;
  observedPlayer = null;
}

function start() {
  if (enabled()) turnOn();
  document.addEventListener('focusin', scheduleUpdate, true);
  document.addEventListener('keydown', scheduleUpdate, true);
  window.addEventListener('hashchange', scheduleUpdate);
  configChangeEmitter.addEventListener('configChange', (event) => {
    if (!event.detail || event.detail.key !== 'newDesign') return;
    const onHome = hashIsHome();
    if (enabled()) turnOn();
    else turnOff();
    // The home page on screen was built for the other design: load it again so it switches at once.
    if (onHome) {
      try { resolveCommand({ signalAction: { signal: 'SOFT_RELOAD_PAGE' } }); } catch (e) { console.warn('[nd] reload failed', e); }
    }
  });
}

if (typeof document !== 'undefined') {
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
}

// For tests.
export const _internal = { home, findCell, columnOf, rowOf, scaleOf };
