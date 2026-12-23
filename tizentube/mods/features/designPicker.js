// Preview next to the "Choose a design" menu: while the viewer moves through the list, the free left side of the
// screen shows the home page and the player in the focused design, with the videos from their own home page.
//
// It is a drawing made from the same numbers as the real stylesheet (ui/designs.js), at 1920x1080 and scaled down.
// All styling is inline, so it also works while YouTube's original design is on and no stylesheet is installed.

import { configRead, configChangeEmitter } from '../config.js';
import { t } from '../translations/t.js';
import { ACCENTS, DESIGNS, GRID_TOP, RAIL, designById, withAccent } from '../ui/designs.js';
import { artBox } from '../ui/newDesignStyle.js';
import { createOwnView, ownScreenCss } from '../ui/ownView.js';
import { homeVideos } from './newDesign.js';

const ORIGINAL = {
  id: 'original',
  tokens: { bg: '#0F0F0F', surface: '#272727', rail: '#0F0F0F', text: '#F1F1F1', text2: '#AAAAAA', text3: '#AAAAAA', accent: '#F1F1F1', onAccent: '#0F0F0F' },
};
const TILE_X = [156, 720, 1284];
const ROW = 534;

function box(parent, x, y, w, h, css) {
  const node = document.createElement('div');
  node.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden;${css || ''}`;
  parent.appendChild(node);
  return node;
}

function label(parent, x, y, w, size, color, text, css, lines) {
  const line = Math.round(size * 1.2);
  const node = box(parent, x, y, w, line * (lines || 1), `font-size:${size}px;line-height:${line}px;color:${color};${css || ''}`
    + (lines > 1 ? `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${lines};` : 'white-space:nowrap;text-overflow:ellipsis;'));
  node.textContent = text;
  return node;
}

function picture(parent, x, y, w, h, video, c, css) {
  const frame = box(parent, x, y, w, h, `background:${c.surface};${css || ''}`);
  if (video && video.id) {
    const img = document.createElement('img');
    img.onerror = () => { img.style.visibility = 'hidden'; };
    // Small stills are enough at this size, and light on the TV.
    img.src = `https://i.ytimg.com/vi/${encodeURIComponent(video.id)}/mqdefault.jpg`;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
    frame.appendChild(img);
  }
  return frame;
}

function tiles(page, c, videos, top, first, options) {
  const { dim, focused } = options || {};
  TILE_X.forEach((x, i) => {
    const video = videos[first + i];
    const on = focused && i === 0;
    const o = dim && !on ? `opacity:${dim};` : '';
    if (on) box(page, x - 8, top - 8, 544, 313, `background:${c.text};border-radius:24px;`);
    picture(page, x, top, 528, 297, video, c, `border-radius:16px;${o}`);
    label(page, x, top + 317, 528, 26, c.text, video ? video.title : t('newDesign.picker.sample'), `font-weight:600;${o}`);
    label(page, x, top + 353, 528, 22, c.text2, video ? video.channel : t('newDesign.picker.sampleChannel'), o);
    label(page, x, top + 383, 528, 22, c.text3, video ? video.details : '', o);
  });
}

function rail(page, c, items) {
  box(page, 0, 0, RAIL, 1080, `background:${c.rail};`);
  for (let i = 0; i < items; i++) box(page, 62, 218 + i * 78, 32, 32, `border-radius:8px;border:3px solid ${c.text2};box-sizing:border-box;`);
}

function clockText() {
  const now = new Date();
  return now.getHours() + ':' + ('0' + now.getMinutes()).slice(-2);
}

function drawHome(page, design, videos) {
  const c = design.tokens;
  const video = videos[0];
  page.style.background = c.bg;
  if (design.id === 'original') {
    rail(page, c, 9);
    [0, 1].forEach((row) => {
      label(page, 156, 118 + row * 520, 900, 32, c.text, t(row ? 'newDesign.hero.live' : 'newDesign.hero.recommended'), 'font-weight:600;');
      tiles(page, c, videos, 182 + row * 520, row * 3, { focused: !row });
    });
    return;
  }
  if (design.own) {
    const style = document.createElement('style');
    style.textContent = ownScreenCss(design);
    page.appendChild(style);
    createOwnView(design, page, { small: true }).render({ items: videos, sel: 0, action: -1 });
    return;
  }
  const { hero } = design;
  if (hero.art) {
    const a = artBox(hero);
    picture(page, a.x, a.y, a.width, Math.min(a.height, hero.height - a.y), video, c);
    if (hero.art.fade === 'left') {
      box(page, a.x, 0, 900, hero.height, `background:linear-gradient(90deg, ${c.bg}, transparent);`);
      box(page, 0, hero.height - 240, 1920, 240, `background:linear-gradient(0deg, ${c.bg}, transparent);`);
    } else if (hero.art.fade === 'bottom') {
      box(page, 0, hero.height - 560, 1920, 560, `background:linear-gradient(0deg, ${c.bg} 40px, transparent);`);
    }
  }
  rail(page, c, 5);
  if (hero.text) {
    const x = hero.text;
    const y = x.bottomAt - 64;
    if (hero.buttons) {
      box(page, x.left, y, 180, 64, `border-radius:32px;background:${c.accent};`);
      label(page, x.left, y + 16, 180, 26, c.onAccent, t('newDesign.hero.play'), 'font-weight:600;text-align:center;');
      [0, 1].forEach((i) => {
        const left = x.left + 196 + i * 216;
        box(page, left, y, 200, 64, `border-radius:32px;border:2px solid ${c.text3};box-sizing:border-box;`);
        label(page, left + 10, y + 16, 180, 24, c.text, t(i ? 'newDesign.hero.channel' : 'newDesign.hero.later'), 'font-weight:600;text-align:center;');
      });
    }
    // Stacked from the buttons upwards, so a short title leaves no gap.
    const column = box(page, x.left, 0, x.width, y - 24, 'display:-webkit-box;display:flex;flex-direction:column;justify-content:flex-end;');
    const line = (size, color, text, css, lines) => {
      label(column, 0, 0, x.width, size, color, text, `position:relative;height:auto;flex-shrink:0;margin-top:12px;${css || ''}`, lines);
    };
    line(24, c.text, video ? video.channel : t('newDesign.picker.sampleChannel'), 'font-weight:600;');
    line(x.title, c.text, video ? video.title : t('newDesign.picker.sample'), 'font-weight:700;letter-spacing:-0.02em;', x.lines > 1 ? 2 : 1);
    line(24, c.text2, video ? video.details : '');
  }
  if (hero.clockRight !== null) label(page, 1656, 40, 200, 26, c.text, clockText(), 'text-align:right;');
  label(page, 168, hero.headingTop, 900, 28, c.text, t('newDesign.hero.recommended'), 'font-weight:600;');
  const top = GRID_TOP + hero.gridShift;
  tiles(page, c, videos, top, 0, { dim: design.dimTiles, focused: true });
  if (top + ROW < 1080) tiles(page, c, videos, top + ROW, 3, { dim: design.dimTiles });
}

function drawPlayer(page, design, videos) {
  const c = design.tokens;
  const video = videos[0];
  const original = design.id === 'original';
  const size = original ? 42 : design.player.title;
  const atTop = original || design.player.place === 'top';
  picture(page, 0, 0, 1920, 1080, video, c);
  const bar = !original && design.player.bar;
  if (bar) box(page, 0, 488, 1920, 592, `background:${c.bg};`);
  else box(page, 0, 0, 1920, 1080, 'background:rgba(0,0,0,.5);');
  const title = video ? video.title : t('newDesign.picker.sample');
  const channel = video ? video.channel : t('newDesign.picker.sampleChannel');
  if (!original) {
    label(page, 64, 44, 400, 26, bar ? '#F4F4F5' : c.text, '← ' + t('common.back'));
    label(page, 1656, 44, 200, 26, bar ? '#F4F4F5' : c.text, clockText(), 'text-align:right;');
  }
  const y = atTop ? 120 : 632 - Math.round(size * 1.2);
  if (original) {
    label(page, 96, y, 1728, size, c.text, title, 'font-weight:700;');
    label(page, 96, y + 60, 1728, 24, c.text, channel);
  } else {
    label(page, 96, y - 8, 1728, 24, c.text, channel, 'font-weight:600;');
    label(page, 96, y + 28, 1728, size, c.text, title, 'font-weight:700;letter-spacing:-0.02em;');
  }
  box(page, 96, 712, 1728, 8, `background:${bar ? c.text3 : 'rgba(255,255,255,.35)'};border-radius:4px;`);
  box(page, 96, 712, 520, 8, `background:${c.text};border-radius:4px;`);
  box(page, 387, 753, 180, 72, `border-radius:${bar ? 0 : 36}px;background:${original ? 'rgba(255,255,255,.12)' : c.accent};`);
  box(page, 912, 741, 96, 96, `border-radius:${bar ? 0 : 48}px;background:${c.text};`);
  [858, 1062].forEach((x) => box(page, x - 14, 775, 28, 28, `background:${c.text};border-radius:4px;`));
  [1344, 1416, 1488, 1560, 1632].forEach((x) => box(page, x - 14, 775, 28, 28, `border:3px solid ${c.text};box-sizing:border-box;border-radius:8px;`));
  TILE_X.forEach((x, i) => picture(page, x, 897, 528, 297, videos[i + 1], c, 'border-radius:16px;'));
}

// ---------------------------------------------------------------- showing it

let layer = null;
let shown = null;
let timer = 0;

function scaled(x, y, scale) {
  const frame = box(layer, x, y, Math.round(1920 * scale), Math.round(1080 * scale), 'border-radius:12px;');
  return box(frame, 0, 0, 1920, 1080, `transform:scale(${scale});transform-origin:0 0;-webkit-transform-origin:0 0;`);
}

function show(design) {
  if (shown === design && layer) return;
  hide();
  if (!document.body) return;
  shown = design;
  layer = document.createElement('div');
  layer.id = 'tt-design-preview';
  // Above the page, under YouTube's menus (z-index 97); the menu starts at 1200 px.
  layer.style.cssText = 'position:fixed;left:0;top:0;width:1920px;height:1080px;z-index:96;pointer-events:none;background:#050505;overflow:hidden;';
  const videos = homeVideos();
  const ink = '#F4F4F5';
  const grey = '#A1A1AA';
  label(layer, 64, 40, 1048, 24, grey, t('newDesign.picker.home'));
  drawHome(scaled(64, 80, 0.5458), design, videos);
  label(layer, 64, 696, 560, 24, grey, t('newDesign.picker.player'));
  drawPlayer(scaled(64, 736, 0.2917), design, videos);
  label(layer, 672, 736, 440, 40, ink, t(`newDesign.picker.${design.id}.name`), 'font-weight:700;letter-spacing:-0.02em;');
  label(layer, 672, 800, 440, 26, grey, t(`newDesign.picker.${design.id}.long`), '', 6);
  document.body.appendChild(layer);
}

function hide() {
  if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
  layer = null;
  shown = null;
}

function up(node, tag) {
  for (let n = node; n && n !== document.body; n = n.parentNode) if (n.tagName === tag) return n;
  return null;
}

// The design of the focused row, or null when the focus is anywhere else.
export function focusedDesign(active) {
  const panel = active && up(active, 'YTLR-OVERLAY-PANEL-RENDERER');
  const row = panel && up(active, 'YTLR-COMPACT-LINK-RENDERER');
  const header = row && panel.querySelector('ytlr-overlay-panel-header-renderer');
  const title = header ? (header.textContent || '').trim() : '';
  const text = row ? (row.textContent || '').trim() : '';
  if (title.indexOf(t('newDesign.accent.title')) === 0) {
    const accent = ACCENTS.filter((a) => text.indexOf(t(`newDesign.accent.${a.id}`)) === 0)[0];
    return withAccent(designById(configRead('designStyle')), accent && accent.id);
  }
  if (title.indexOf(t('newDesign.picker.title')) !== 0) return null;
  const found = DESIGNS.concat(ORIGINAL).filter((d) => text.indexOf(t(`newDesign.picker.${d.id}.name`)) === 0)[0];
  return found && found !== ORIGINAL ? withAccent(found, configRead('designAccent')) : found || null;
}

function check() {
  const design = focusedDesign(document.activeElement);
  if (design) show(design);
  else hide();
  // While it is up, keep looking: a menu can close without the focus moving by a key.
  if (design && !timer) timer = setInterval(check, 300);
  if (!design && timer) {
    clearInterval(timer);
    timer = 0;
  }
}

let pending = 0;
function schedule() {
  if (pending) return;
  pending = setTimeout(() => { pending = 0; check(); }, 40);
}

if (typeof document !== 'undefined') {
  document.addEventListener('focusin', schedule, true);
  configChangeEmitter.addEventListener('configChange', (event) => {
    // The names and texts follow the language.
    if (event.detail && event.detail.key === 'language') hide();
  });
}
