// The two designs that do not use YouTube's page layout at all: "paper" (a front page with a numbered list of titles)
// and "zap" (one video over the whole screen with a television-style banner). This file only draws; the page itself is
// run by features/ownScreen.js, and features/designPicker.js uses the same drawing for the preview in the settings.
//
// Every rule is scoped to .tt-own-<id>, so both can be on the page at the same time. 1920x1080, 8 px grid.

import { t } from '../translations/t.js';
import { descriptionUnder } from '../utils/newDesignHome.js';

export const OWN_ACTIONS = ['later', 'channel'];
export const PAPER_ROWS = 7;
const SERIF = "Georgia, 'Noto Serif', 'Times New Roman', serif";

export function ownScreenCss(design) {
  const c = design.tokens;
  const me = `.tt-own-${design.id}`;
  const base = `
${me} { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; color: ${c.text}; font-variant-numeric: tabular-nums; }
${me} div, ${me} span { box-sizing: border-box; }
${me} .o-cut { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${me} .o-art { position: absolute; background: ${c.surface}; overflow: hidden; }
${me} .o-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
${me}.o-playing .o-art { opacity: 0; }
${me} .o-watched { position: absolute; background: ${c.surface}; }
${me} .o-watched-fill { height: 100%; background: ${c.accent}; }
${me} .o-clock { position: absolute; font-weight: 600; }
`;
  if (design.own === 'zap') {
    return base + `
${me} .o-art { left: 0px; top: 0px; width: 1920px; height: 1080px; }
${me} .o-banner { position: absolute; left: 64px; top: 760px; width: 1792px; height: 256px; background: ${c.bg}; }
${me} .o-banner, ${me} .o-clock { transition: opacity .3s linear; }
${me}.o-quiet .o-banner, ${me}.o-quiet .o-clock { opacity: 0; }
${me} .o-watched { left: 256px; right: 0; bottom: 0; height: 8px; }
${me} .o-number { position: absolute; left: 0; top: 0; width: 256px; height: 256px; background: ${c.accent}; color: ${c.onAccent}; font-size: 136px; line-height: 256px; font-weight: 700; letter-spacing: -0.04em; text-align: center; }
${me} .o-main { position: absolute; left: 304px; top: 32px; width: 912px; height: 192px; }
${me} .o-channel { font-size: 26px; line-height: 32px; color: ${c.text2}; }
${me} .o-title { margin-top: 8px; font-size: 44px; line-height: 52px; height: 104px; font-weight: 700; letter-spacing: -0.02em; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
${me} .o-meta { margin-top: 16px; font-size: 24px; line-height: 32px; color: ${c.text2}; }
${me} .o-next { position: absolute; left: 1264px; top: 32px; width: 496px; }
${me} .o-next-label { font-size: 22px; line-height: 32px; color: ${c.text3}; }
${me} .o-next-row { font-size: 24px; line-height: 32px; margin-top: 8px; color: ${c.text}; }
${me} .o-actions { position: absolute; left: 1248px; top: 176px; height: 56px; white-space: nowrap; }
${me} .o-action { display: inline-block; height: 56px; line-height: 56px; padding: 0 16px; font-size: 24px; font-weight: 600; color: ${c.text}; }
${me} .o-on { background: ${c.text}; color: ${c.bg}; }
${me} .o-clock { right: 64px; top: 48px; height: 56px; line-height: 56px; padding: 0 16px; background: ${c.bg}; font-size: 28px; }
`;
  }
  return base + `
${me} .o-date { position: absolute; left: 96px; top: 56px; font-size: 24px; line-height: 32px; color: ${c.text2}; }
${me} .o-clock { right: 96px; top: 56px; font-size: 24px; line-height: 32px; }
${me} .o-head { position: absolute; left: 96px; top: 88px; font-family: ${SERIF}; font-size: 72px; line-height: 88px; font-weight: 700; letter-spacing: -0.02em; }
${me} .o-rule { position: absolute; left: 96px; top: 192px; width: 1728px; height: 4px; background: ${c.text}; }
${me} .o-row { position: absolute; left: 72px; width: 1032px; height: 112px; }
${me} .o-row-line { position: absolute; left: 24px; right: 24px; bottom: 0; height: 1px; background: ${c.hairline}; }
${me} .o-row-number { position: absolute; left: 24px; top: 16px; width: 72px; font-family: ${SERIF}; font-size: 40px; line-height: 48px; color: ${c.text3}; }
${me} .o-row-title { position: absolute; left: 112px; top: 16px; right: 24px; font-family: ${SERIF}; font-size: 36px; line-height: 44px; font-weight: 700; letter-spacing: -0.01em; }
${me} .o-row-meta { position: absolute; left: 112px; top: 64px; right: 24px; font-size: 22px; line-height: 32px; color: ${c.text2}; }
${me} .o-row.o-on { background: ${c.text}; }
${me} .o-row.o-on div { color: ${c.bg}; }
${me} .o-row.o-on .o-row-line { background: transparent; }
${me}.o-in-actions .o-row.o-on { background: ${c.surface}; }
${me}.o-in-actions .o-row.o-on div { color: ${c.text}; }
${me} .o-art { left: 1176px; top: 224px; width: 648px; height: 364.5px; }
${me} .o-watched { left: 1176px; top: 589px; width: 648px; height: 8px; }
${me} .o-side { position: absolute; left: 1176px; top: 616px; width: 648px; height: 328px; overflow: hidden; }
${me} .o-channel { font-size: 24px; line-height: 32px; font-weight: 600; color: ${c.accent}; }
${me} .o-title { margin-top: 8px; font-family: ${SERIF}; font-size: 40px; line-height: 48px; max-height: 144px; font-weight: 700; letter-spacing: -0.02em; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
${me} .o-meta { margin-top: 16px; font-size: 22px; line-height: 32px; color: ${c.text2}; }
${me} .o-desc { margin-top: 8px; font-size: 24px; line-height: 32px; max-height: 64px; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
${me} .o-actions { position: absolute; left: 1176px; top: 960px; height: 56px; white-space: nowrap; }
${me} .o-action { display: inline-block; height: 56px; line-height: 52px; padding: 0 24px; margin-right: 16px; border: 2px solid ${c.text}; font-size: 24px; font-weight: 600; }
${me} .o-action.o-on { background: ${c.text}; color: ${c.bg}; }
`;
}

function node(cls, parent, tag) {
  const e = document.createElement(tag || 'div');
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}

function put(e, text) {
  if (e.textContent !== text) e.textContent = text;
}

// Asked at every step through the list, and slow to write on older TVs: kept until the day or the language changes.
let written = { key: '', text: '' };

export function dateLine() {
  try {
    const lang = t('newDesign.picker.locale');
    const now = new Date();
    const key = `${lang} ${now.toDateString()}`;
    if (written.key !== key) written = { key, text: now.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }) };
    return written.text;
  } catch (e) {
    return '';
  }
}

export function timeLine(twelve) {
  const now = new Date();
  const h = now.getHours();
  return (twelve ? ((h + 11) % 12) + 1 : h) + ':' + ('0' + now.getMinutes()).slice(-2);
}

const still = (id, size) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/${size}.jpg`;

// First row of the list so that the chosen one stays in view, with three rows of context above it.
export function firstRow(sel, count, rows) {
  return Math.max(0, Math.min(sel - Math.floor(rows / 2), count - rows));
}

export function createOwnView(design, parent, options) {
  const small = !!(options && options.small); // the preview in the settings: light pictures
  const root = node('', parent);
  const art = node('o-art', root);
  const img = node('', art, 'img');
  let shown = null;
  img.onerror = () => {
    if (shown && img.src.indexOf('maxresdefault') >= 0) img.src = still(shown, 'hqdefault');
    else img.style.visibility = 'hidden'; // no network: rather nothing than a broken picture
  };
  img.onload = () => { img.style.visibility = ''; };
  const p = { clock: node('o-clock', root) };
  const actions = (into) => {
    const bar = node('o-actions', into);
    return OWN_ACTIONS.map((name) => {
      const a = node('o-action', bar);
      a.textContent = t('newDesign.hero.' + name);
      return a;
    });
  };
  if (design.own === 'zap') {
    const banner = node('o-banner', root);
    p.number = node('o-number', banner);
    const main = node('o-main', banner);
    p.channel = node('o-channel o-cut', main);
    p.title = node('o-title', main);
    p.meta = node('o-meta o-cut', main);
    const next = node('o-next', banner);
    node('o-next-label', next).textContent = t('newDesign.own.next');
    p.next = [0, 1].map(() => node('o-next-row o-cut', next));
    p.actions = actions(banner);
  } else {
    p.date = node('o-date', root);
    node('o-head', root).textContent = t('newDesign.hero.recommended');
    node('o-rule', root);
    p.rows = [];
    for (let i = 0; i < PAPER_ROWS; i++) {
      const row = node('o-row', root);
      row.style.top = 212 + i * 112 + 'px';
      p.rows.push({
        row,
        number: node('o-row-number', row),
        title: node('o-row-title o-cut', row),
        meta: node('o-row-meta o-cut', row),
        line: node('o-row-line', row),
      });
    }
    const side = node('o-side', root);
    p.channel = node('o-channel o-cut', side);
    p.title = node('o-title', side);
    p.meta = node('o-meta o-cut', side);
    p.desc = node('o-desc', side);
    p.actions = actions(root);
  }
  p.watched = node('o-watched', design.own === 'zap' ? p.number.parentNode : root);
  p.watchedFill = node('o-watched-fill', p.watched);

  return {
    root,
    // state: { items, sel, action (-1 = on the list), details, playing, quiet, twelve }
    render(state) {
      const { items, sel } = state;
      const info = items[sel];
      const action = state.action >= 0 ? state.action : -1;
      root.className = `tt-own-${design.id}` + (state.playing ? ' o-playing' : '') + (state.quiet ? ' o-quiet' : '') + (action >= 0 ? ' o-in-actions' : '');
      put(p.clock, timeLine(state.twelve));
      p.actions.forEach((a, i) => { a.className = 'o-action' + (i === action ? ' o-on' : ''); });
      if (info && info.id !== shown) {
        shown = info.id;
        img.src = still(info.id, small ? 'mqdefault' : 'maxresdefault');
      }
      p.watched.style.display = info && info.watched ? '' : 'none';
      p.watchedFill.style.width = (info && info.watched || 0) + '%';
      const live = info && info.live ? t('newDesign.hero.live') : '';
      put(p.channel, info ? info.channel || '' : t('newDesign.picker.sampleChannel'));
      put(p.title, info ? info.title || '' : t('newDesign.picker.sample'));
      put(p.meta, info ? [live, info.details, info.duration].filter(Boolean).join(' · ') : '');
      if (design.own === 'zap') {
        put(p.number, String(sel + 1));
        p.next.forEach((e, i) => {
          const n = items[sel + 1 + i];
          put(e, n ? `${sel + 2 + i}  ${n.title}` : '');
        });
        return;
      }
      put(p.date, dateLine());
      put(p.desc, descriptionUnder(info && info.title, state.details && state.details.description));
      const first = firstRow(sel, items.length, PAPER_ROWS);
      p.rows.forEach((r, i) => {
        const v = items[first + i];
        r.row.style.display = v || !items.length ? '' : 'none';
        r.row.className = 'o-row' + (v && first + i === sel ? ' o-on' : '');
        put(r.number, v ? String(first + i + 1) : '');
        put(r.title, v ? v.title || '' : '');
        put(r.meta, v ? [v.channel, v.live ? t('newDesign.hero.live') : v.details].filter(Boolean).join(' · ') : '');
      });
    },
  };
}
