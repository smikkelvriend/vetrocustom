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
  heroInfo, heroImage, cellIndex, remOf, videoIdOf, GRID_COLUMNS, parseWatchNext, unsubscribedLabelOf,
} from '../utils/newDesignHome.js';
import { newDesignCss } from '../ui/newDesignStyle.js';
import resolveCommand from '../resolveCommand.js';
import { fetchWatchNext, addToWatchLater } from '../utils/innerTubeCalls.js';
import { showToast } from '../ui/ytUI.js';

const ROOT = 'tt-nd';
const HOME = 'tt-nd-home';
const HERO = 'tt-nd-hero';
const PREVIEW = 'tt-nd-preview';
const HERO_VISIBLE = 'tt-nd-herovis';
const PANEL = 'tt-nd-panel';
const CLOCK_OFF = 'tt-nd-noclock';
const ON_BUTTONS = 'tt-nd-onbuttons';
const WATCH = 'tt-nd-watch';
const CONTROLS = 'tt-nd-ctl';
const UNSUBSCRIBED = 'tt-nd-unsub';
// How long YouTube plays a tile preview (utils/deviceBudget.js asks for 40 s).
const PREVIEW_MS = 40000;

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
  if (r.contents && r.contents.singleColumnWatchNextResults) {
    const label = unsubscribedLabelOf(r);
    if (label) unsubscribedLabel = label;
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

function el(tag, cls, parent) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (parent) parent.appendChild(node);
  return node;
}

function buildHero() {
  if (heroEl || !document.body) return;
  // Built node by node: YouTube's page only accepts TrustedHTML for innerHTML.
  heroEl = el('div', '');
  heroEl.id = 'tt-nd-hero';
  const art = el('div', 'tt-nd-hero-art', heroEl);
  const img = el('img', '', art);
  el('div', 'tt-nd-hero-shade', heroEl);
  const clock = el('div', 'tt-nd-clock tt-nd-hero-clock', heroEl);
  const text = el('div', 'tt-nd-hero-text', heroEl);
  const owner = el('div', 'tt-nd-hero-owner', text);
  const avatar = el('div', 'tt-nd-avatar', owner);
  const avatarImg = el('img', '', avatar);
  const initials = el('span', '', avatar);
  const channel = el('span', 'tt-nd-hero-channel', owner);
  const subs = el('span', 'tt-nd-hero-subs', owner);
  const title = el('div', 'tt-nd-hero-title', text);
  const meta = el('div', 'tt-nd-hero-meta', text);
  const desc = el('div', 'tt-nd-hero-desc', text);
  const actions = el('div', 'tt-nd-hero-actions', text);
  const buttons = HERO_ACTIONS.map((name, i) => {
    const b = el('div', 'tt-nd-btn' + (i === 0 ? ' tt-nd-btn-primary' : ''), actions);
    if (i === 0) el('span', 'tt-nd-play-icon', b);
    el('span', '', b).textContent = t('newDesign.hero.' + name);
    return b;
  });
  const preview = el('div', 'tt-nd-hero-preview', heroEl);
  el('span', 'tt-nd-hero-preview-label', preview).textContent = t('newDesign.hero.preview');
  const track = el('div', 'tt-nd-track', preview);
  const fill = el('div', 'tt-nd-track-fill', track);
  el('div', 'tt-nd-sound', preview);
  const heading = el('div', 'tt-nd-hero-heading', heroEl);
  heading.textContent = t('newDesign.hero.recommended');
  heroParts = { img, clock, avatar, avatarImg, initials, channel, subs, title, meta, desc, buttons, fill };
  img.onerror = () => {
    // maxresdefault does not exist for every video; hqdefault always does.
    if (img.src.indexOf('maxresdefault') >= 0 && shownId) img.src = heroImage(shownId, 'hqdefault');
  };
  avatarImg.onerror = () => { avatar.className = 'tt-nd-avatar'; };
  avatarImg.onload = () => { avatar.className = 'tt-nd-avatar tt-nd-avatar-loaded'; };
  document.body.appendChild(heroEl);
  tickClock();
}

const HERO_ACTIONS = ['play', 'later', 'channel'];

function initialsOf(name) {
  // Letters and digits only (emoji and punctuation make poor initials); kept simple for old TV browsers.
  const words = String(name || '').split(/\s+/).map((w) => w.replace(/^[^0-9A-Za-z\u00C0-\u024F\u0370-\u1FFF\u3040-\uFFEF]+/, '')).filter(Boolean);
  return ((words[0] || '').charAt(0) + (words[1] || '').charAt(0)).toUpperCase() || '·';
}

function showHero(info) {
  buildHero();
  if (!heroParts || !info || info.id === shownId) return;
  shownId = info.id;
  shownInfo = info;
  const p = heroParts;
  p.img.src = heroImage(info.id);
  p.channel.textContent = info.channel;
  p.subs.textContent = '';
  p.initials.textContent = initialsOf(info.channel);
  p.avatar.className = 'tt-nd-avatar';
  p.avatarImg.removeAttribute('src');
  p.title.textContent = info.title;
  p.meta.textContent = '';
  if (info.live) el('span', 'tt-nd-live', p.meta).textContent = t('newDesign.hero.live');
  p.meta.appendChild(document.createTextNode([info.details, info.duration].filter(Boolean).join(' · ')));
  p.desc.textContent = '';
  const cached = detailsCache.get(info.id);
  if (cached) fillDetails(cached);
  else requestDetails(info.id);
}

// ---------------------------------------------------------------- details (avatar, subscribers, description)

const detailsCache = new Map();
let detailsTimer = 0;
let shownInfo = null;

function fillDetails(d) {
  if (!d || !heroParts) return;
  const p = heroParts;
  if (d.channel) {
    p.channel.textContent = d.channel;
    p.initials.textContent = initialsOf(d.channel);
  }
  p.subs.textContent = d.subscribers ? '· ' + d.subscribers : '';
  if (d.avatar) p.avatarImg.src = d.avatar;
  p.desc.textContent = d.description || '';
}

function requestDetails(id) {
  clearTimeout(detailsTimer);
  // Only for a video the user stays on, so moving along the row does not fire a request per tile.
  detailsTimer = setTimeout(() => {
    if (id !== shownId) return;
    fetchWatchNext(id).then((r) => {
      const d = parseWatchNext(r) || {};
      if (detailsCache.size > 40) detailsCache.delete(detailsCache.keys().next().value);
      detailsCache.set(id, d);
      if (id === shownId) fillDetails(d);
    }).catch((e) => console.warn('[nd] details', e));
  }, 450);
}

// ---------------------------------------------------------------- hero buttons

// The buttons are drawn by us, so YouTube cannot focus them; their keys are handled here, before YouTube sees them.
// Two ways onto them: Up from the grid's first row (YouTube keeps focus on that tile, we take the keys until Down or
// Back), or focus landing on the search bar, which some pages have above the grid and which this design hides.
let heroFocus = -1;
let heroMode = null; // 'tile' | 'bar' | null

function setHeroFocus(index, mode) {
  heroFocus = index;
  heroMode = index < 0 ? null : (mode || heroMode || 'bar');
  setClass(ON_BUTTONS, heroMode === 'tile');
  if (!heroParts) return;
  heroParts.buttons.forEach((b, i) => {
    const cls = 'tt-nd-btn' + (i === 0 ? ' tt-nd-btn-primary' : '') + (i === index ? ' tt-nd-btn-focus' : '');
    if (b.className !== cls) b.className = cls;
  });
}

function heroAction(index) {
  const info = shownInfo;
  if (!info) return;
  const name = HERO_ACTIONS[index];
  if (name === 'play') {
    resolveCommand(info.command || { watchEndpoint: { videoId: info.id } });
  } else if (name === 'later') {
    addToWatchLater(info.id)
      .then(() => showToast(t('newDesign.hero.savedLater'), info.title))
      .catch(() => showToast(t('newDesign.hero.savedLaterFailed'), ''));
  } else if (name === 'channel') {
    const go = (d) => {
      if (d && d.channelEndpoint) resolveCommand(d.channelEndpoint);
    };
    const cached = detailsCache.get(info.id);
    if (cached && cached.channelEndpoint) go(cached);
    else fetchWatchNext(info.id).then((r) => go(parseWatchNext(r))).catch((e) => console.warn('[nd] channel', e));
  }
}

const BACK_KEYS = [8, 27, 461, 10009];

function firstRowFocused() {
  const active = document.activeElement;
  const found = active ? findCell(active) : null;
  return !!found && rowOf(found.row) === 0;
}

function onHeroKey(event) {
  if (!enabled() || !hasClass(HOME)) return;
  const key = event.keyCode;
  const swallow = () => {
    event.preventDefault();
    event.stopPropagation();
    if (event.stopImmediatePropagation) event.stopImmediatePropagation();
  };
  const down = event.type === 'keydown';
  const active = document.activeElement;
  if (heroFocus < 0) {
    // Up from the first row: onto the buttons (YouTube itself has nowhere to go from there).
    if (key === 38 && hasClass(HERO_VISIBLE) && shownInfo && firstRowFocused()) {
      swallow();
      if (down) setHeroFocus(0, 'tile');
    }
    return;
  }
  if (heroMode === 'tile') {
    if (!firstRowFocused()) {
      setHeroFocus(-1);
      return;
    }
    if (key === 40 || BACK_KEYS.indexOf(key) >= 0) {
      swallow();
      if (down) setHeroFocus(-1);
      return;
    }
    if (key === 37 && heroFocus === 0) {
      swallow();
      return;
    }
  } else if (!active || !closest(active, 'YTLR-SEARCH-BAR')) {
    return;
  }
  if (key === 13) {
    swallow();
    if (down && !event.repeat) heroAction(heroFocus);
  } else if (key === 39) {
    swallow();
    if (down && heroFocus < HERO_ACTIONS.length - 1) setHeroFocus(heroFocus + 1);
  } else if (key === 37) {
    if (heroFocus > 0) {
      swallow();
      if (down) setHeroFocus(heroFocus - 1);
    }
  } else if (key === 38) {
    swallow();
  }
}

// ---------------------------------------------------------------- player

let unsubscribedLabel = '';
let playerEl = null;
let watchTimer = 0;

function buildPlayerOverlay() {
  if (playerEl || !document.body) return;
  playerEl = el('div', '');
  playerEl.id = 'tt-nd-player';
  const back = el('div', 'tt-nd-back', playerEl);
  el('span', 'tt-nd-back-arrow', back);
  el('span', '', back).textContent = t('common.back');
  el('div', 'tt-nd-clock tt-nd-player-clock', playerEl);
  document.body.appendChild(playerEl);
  tickClock();
}

function opacityOf(node) {
  let op = 1;
  for (let n = node; n && n !== document.body && n.nodeType === 1; n = n.parentNode) op *= Number(getComputedStyle(n).opacity);
  return op;
}

// YouTube shows and hides the player bar by fading it; the overlay (Back, clock) follows it.
function watchTick() {
  const controls = document.querySelector('yt-focus-container[idomkey="controls"]');
  setClass(CONTROLS, !!controls && opacityOf(controls) > 0.5);
  const sub = document.querySelector('[idomkey="transport-controls"] ytlr-subscribe-button-renderer');
  const label = sub ? (sub.textContent || '').trim() : '';
  setClass(UNSUBSCRIBED, !!label && !!unsubscribedLabel && label === unsubscribedLabel);
}

function updateWatch() {
  const onWatch = enabled() && /^#\/watch/.test((window.location && window.location.hash) || '');
  setClass(WATCH, onWatch);
  if (onWatch) {
    buildPlayerOverlay();
    if (!watchTimer) watchTimer = setInterval(watchTick, 250);
    watchTick();
  } else {
    if (watchTimer) clearInterval(watchTimer);
    watchTimer = 0;
    setClass(CONTROLS, false);
    setClass(UNSUBSCRIBED, false);
  }
}

// ---------------------------------------------------------------- clock and preview progress

let clockTimer = 0;
function tickClock() {
  const now = new Date();
  let h = now.getHours();
  const m = ('0' + now.getMinutes()).slice(-2);
  if (configRead('isClock12HourFormat')) h = ((h + 11) % 12) + 1;
  const text = h + ':' + m;
  const nodes = typeof document.querySelectorAll === 'function' ? document.querySelectorAll('.tt-nd-clock') : [];
  for (let i = 0; i < nodes.length; i++) if (nodes[i].textContent !== text) nodes[i].textContent = text;
  // TizenTube's own clock, when turned on, takes over.
  setClass(CLOCK_OFF, !!configRead('enableClock'));
  clearTimeout(clockTimer);
  clockTimer = setTimeout(tickClock, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
}

let previewStart = 0;
let previewTimer = 0;
function trackPreview(on) {
  clearInterval(previewTimer);
  previewTimer = 0;
  if (!on || !heroParts) return;
  previewStart = Date.now();
  heroParts.fill.style.width = '0%';
  previewTimer = setInterval(() => {
    const share = Math.min(1, (Date.now() - previewStart) / PREVIEW_MS);
    heroParts.fill.style.width = (share * 100).toFixed(1) + '%';
    if (share >= 1) clearInterval(previewTimer);
  }, 250);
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
  updateWatch();
  const onHome = onHomePage();
  setClass(HOME, onHome);
  if (!onHome) {
    setClass(HERO, false);
    setClass(HERO_VISIBLE, false);
    setClass(PREVIEW, false);
    setClass(PANEL, false);
    if (heroFocus >= 0) setHeroFocus(-1);
    return;
  }
  const active = document.activeElement;
  const inPanel = !!(active && closest(active, 'YTLR-OVERLAY-PANEL-RENDERER'));
  setClass(PANEL, inPanel && hasClass(HERO_VISIBLE));
  const found = active ? findCell(active) : null;
  const onBar = !found && !!(active && closest(active, 'YTLR-SEARCH-BAR'));
  if (onBar && heroFocus < 0) setHeroFocus(0, 'bar');
  if (heroMode === 'bar' && !onBar) setHeroFocus(-1);
  if (heroMode === 'tile' && !(found && rowOf(found.row) === 0)) setHeroFocus(-1);
  if (!found) {
    if (active && closest(active, 'YTLR-SEARCH-BAR')) {
      // Focus on the (hidden) search bar means: on the featured area's buttons, for the video last shown there.
      setClass(HERO, true);
      setClass(HERO_VISIBLE, true);
      if (!shownId && home.items[0]) showHero(home.items[0]);
      if (heroParts) setHeroFocus(heroFocus < 0 ? 0 : heroFocus, 'bar');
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
  // On the buttons, YouTube's focus stays on the tile below: the shown video must not change under them.
  if (heroMode === 'tile' && row === 0) {
    watchPlayer();
    return;
  }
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
  const on = hasClass(HERO) && scale > 0 && scale < 0.9;
  if (on !== hasClass(PREVIEW)) trackPreview(on);
  setClass(PREVIEW, on);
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
  tickClock();
  update();
}

function turnOff() {
  setClass(ROOT, false);
  setClass(HOME, false);
  setClass(HERO, false);
  setClass(HERO_VISIBLE, false);
  setClass(PREVIEW, false);
  setClass(PANEL, false);
  setClass(CLOCK_OFF, false);
  setHeroFocus(-1);
  setClass(ON_BUTTONS, false);
  updateWatch();
  trackPreview(false);
  clearTimeout(clockTimer);
  if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
  if (playerObserver) playerObserver.disconnect();
  playerObserver = null;
  observedPlayer = null;
}

function start() {
  if (enabled()) turnOn();
  // Before YouTube's own key handling, so the featured area's buttons get OK, left and right.
  ['keydown', 'keypress', 'keyup'].forEach((type) => window.addEventListener(type, onHeroKey, true));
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
