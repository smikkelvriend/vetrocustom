// Stylesheet of the new design. Every rule is scoped to html.tt-nd, so turning the design off (removing the class
// and this sheet) restores YouTube's look exactly.
//
// The colours and measurements come from ui/designs.js; the rules here are shared by every design.

import { DESIGNS, RAIL } from './designs.js';

export const TOKENS = DESIGNS[0].tokens;

const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;

// Where the scaled player (and the still in its place) sits, and how much of it falls below the featured area.
export function artBox(hero) {
  const { x, y, scale } = hero.art;
  return {
    x, y, width: 1920 * scale, height: 1080 * scale,
    // In the player's own (unscaled) pixels.
    clipBottom: Math.max(0, Math.ceil(1080 - (hero.height - y) / scale)),
  };
}

function shadeOf(design) {
  const { hero } = design;
  if (!hero.art || !hero.art.fade) return 'none';
  const bg = design.tokens.bg;
  const fade = (a) => rgba(bg, a);
  const x = hero.art.x - RAIL;
  const bottom = `linear-gradient(0deg, ${bg} 0px, ${fade(0.85)} 56px, ${fade(0)} 240px)`;
  const top = `linear-gradient(180deg, ${fade(0.5)} 0px, ${fade(0)} 144px)`;
  if (hero.art.fade === 'bottom') {
    return `linear-gradient(0deg, ${bg} 0px, ${bg} 48px, ${fade(0.7)} 240px, ${fade(0)} 560px), ${top},
    linear-gradient(90deg, ${fade(0.85)} 0px, ${fade(0.5)} 640px, ${fade(0)} 1240px)`;
  }
  return `${bottom}, ${top},
    linear-gradient(90deg, ${bg} 0px, ${bg} ${x}px, ${fade(0.8)} ${x + 200}px, ${fade(0.35)} ${x + 560}px, ${fade(0)} ${x + 880}px)`;
}

// The designs with a layout of their own: YouTube's page and menu stay in place and keep the focus, but are not seen.
function ownCss(design) {
  const p = design.tokens;
  const paper = design.own === 'paper';
  const watch = 'html.tt-nd.tt-nd-watch';
  const buttons = `${watch} [idomkey="transport-controls"]`;
  return `
/* ---- a layout of its own (ui/ownView.js) ---- */
html.tt-nd.tt-nd-home, html.tt-nd.tt-nd-home body, html.tt-nd.tt-nd-home #container { background: ${p.bg} !important; background-color: ${p.bg} !important; }
html.tt-nd.tt-nd-home ytlr-tv-browse-renderer, html.tt-nd.tt-nd-home ytlr-search-bar, html.tt-nd.tt-nd-home ytlr-grid-renderer { opacity: 0 !important; }
html.tt-nd ytlr-guide-response { opacity: 0 !important; }
html.tt-nd.tt-nd-rawmenu ytlr-guide-response { opacity: 1 !important; }
html.tt-nd #tt-nd-own { display: none; position: fixed; left: 0; top: 0; width: 1920px; height: 1080px; z-index: 90; pointer-events: none; }
html.tt-nd #tt-nd-menu {
  position: fixed; left: 0; top: 0; width: 640px; height: 1080px; padding: 64px 0; box-sizing: border-box; z-index: 91; pointer-events: none;
  background: ${p.bg}; border-right: 1px solid ${p.hairline}; color: ${p.text};
}
html.tt-nd #tt-nd-menu .tt-nd-menu-row {
  height: 80px; line-height: 80px; padding: 0 64px 0 96px; font-size: 40px; font-weight: 700; letter-spacing: -0.02em;
  ${paper ? "font-family: Georgia, 'Noto Serif', 'Times New Roman', serif;" : ''} white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
html.tt-nd #tt-nd-menu .tt-nd-menu-on { background: ${p.text}; color: ${p.bg}; }

/* The pages YouTube draws itself (search, channels, library) get the same square shapes; :after is the focus ring. */
html.tt-nd ytlr-text-box, html.tt-nd ytlr-tv-surface-content-renderer yt-button-container, html.tt-nd ytlr-search-suggestions-chip yt-button-container,
html.tt-nd ytlr-tile-header-renderer, html.tt-nd ytlr-tile-header-renderer:after, html.tt-nd ytlr-tile-header-renderer div,
html.tt-nd yt-lockup-view-model > thumbnail, html.tt-nd yt-lockup-view-model > thumbnail:after, html.tt-nd yt-lockup-view-model > thumbnail > div, html.tt-nd yt-lockup-view-model > thumbnail image,
html.tt-nd yt-thumbnail-bottom-overlay-view-model, html.tt-nd yt-keyboard-key,
html.tt-nd ytlr-animated-overlay > div, html.tt-nd ytlr-sidesheet-item, html.tt-nd ytlr-compact-link-renderer, html.tt-nd ytlr-compact-link-renderer ytlr-button,
html.tt-nd ytlr-overlay-panel-header-renderer ytlr-thumbnail-details, html.tt-nd ytlr-comment-thread-renderer ytlr-comment-renderer { border-radius: 0 !important; }
${paper ? "html.tt-nd ytlr-shelf-header yt-formatted-string { font-family: Georgia, 'Noto Serif', 'Times New Roman', serif !important; }" : ''}

/* Player: a solid bar across the screen instead of controls on a dimmed picture. */
${watch} ytlr-watch-default > [idomkey="shadow"] {
  background-color: transparent !important; background-image: linear-gradient(180deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 488px, ${p.bg} 488px, ${p.bg} 1080px) !important;
}
${watch} ytlr-watch-metadata [idomkey="title-text"], ${watch} ytlr-watch-metadata [idomkey="title-text"] * { color: ${p.text} !important; text-shadow: none !important; ${paper ? "font-family: Georgia, 'Noto Serif', 'Times New Roman', serif !important;" : ''} }
${watch} ytlr-watch-default yt-icon-button > div > yt-formatted-string { color: ${p.text} !important; }
${watch} ytlr-watch-metadata [idomkey="details-container"] * { color: ${p.text2} !important; text-shadow: none !important; }
${watch} ytlr-progress-bar > [idomkey="time-label"] [idomkey="elapsedTime"] { color: ${p.text} !important; }
${watch} ytlr-progress-bar > [idomkey="time-label"] [idomkey="duration"] { color: ${p.text2} !important; }
${watch} ytlr-progress-bar [idomkey="slider"] { background-color: ${paper ? '#CFC8B8' : '#4A4A4A'} !important; }
${watch} ytlr-progress-bar [idomkey="slider"] > div:nth-child(1) { background-color: ${paper ? '#A8A08E' : '#6E6E6E'} !important; }
${watch} ytlr-progress-bar [idomkey="slider"] > div:nth-child(2) { background-color: ${p.text} !important; background-image: none !important; }
${paper ? `${watch} ytlr-playhead [idomkey="playheadKnob"] > div { background-color: ${p.text} !important; }
${watch} ytlr-storyboard [idomkey="time-label"] { color: ${p.text} !important; text-shadow: none !important; }` : ''}
${buttons} yt-button-container { border-radius: 0 !important; }
${buttons} yt-button-container:not(.zylon-focus), ${buttons} yt-button-container:not(.zylon-focus) * { color: ${p.text} !important; }
${buttons} yt-button-container.zylon-focus { background-color: ${p.text} !important; box-shadow: none !important; }
${buttons} yt-button-container.zylon-focus * { color: ${p.bg} !important; }
${paper ? `${watch}.tt-nd-unsub [idomkey="transport-controls"] ytlr-subscribe-button-renderer yt-button-container:not(.zylon-focus) { background-color: ${p.accent} !important; }
${watch}.tt-nd-unsub [idomkey="transport-controls"] ytlr-subscribe-button-renderer yt-button-container:not(.zylon-focus) * { color: ${p.onAccent} !important; }` : ''}
${watch} [idomkey="pivot"] ytlr-shelf-header * { color: ${p.text} !important; }
`;
}

export function newDesignCss(design = DESIGNS[0]) {
  // YouTube's own pages in the paper design are dark: their texts are made for a dark page.
  const c = design.pages || design.tokens;
  const { hero, player } = design;
  const art = hero.art ? artBox(hero) : null;
  const text = hero.text;
  const fade = (a) => `rgba(10,10,10,${a})`;
  const longTitle = text ? Math.round((text.title * 0.75) / 8) * 8 : 48; // three quarters, on the 8 px grid
  return `
html.tt-nd, html.tt-nd body { background: ${c.bg} !important; }
html.tt-nd #container { background-color: ${c.bg} !important; }
html.tt-nd ytlr-guide-response > div { background-color: ${c.rail} !important; }
${design.dimTiles ? `
/* Only the video you are on is at full brightness. */
html.tt-nd ytlr-tile-renderer, html.tt-nd yt-lockup-view-model { opacity: ${design.dimTiles}; transition: opacity .2s linear; }
html.tt-nd ytlr-tile-renderer.zylon-focus, html.tt-nd yt-lockup-view-model.zylon-focus { opacity: 1; }
` : ''}

/* A channel's banner lies right behind white text; on a light banner YouTube leaves that unreadable. Multiply with
   #555 makes even a white banner dark enough, also for the grey lines (7.5:1 and 3.2:1). */
html.tt-nd ytlr-surface-page[style*="url("] { background-color: #555 !important; background-blend-mode: multiply !important; }

/* YouTube takes the focused tile's picture away as soon as it starts loading a preview, which leaves a black tile on a
   slow connection. Here the picture stays until a video really plays. */
html.tt-nd:not(.tt-nd-runs) .fade-out-during-inline { opacity: 1 !important; }

/* In the menu or on the search page: no small player left over from a preview. */
html.tt-nd.tt-nd-novideo ytlr-player#player-container { opacity: 0 !important; }
/* The mini player stays above the featured area and our own layouts. */
html.tt-nd.tt-nd-mini ytlr-player-container { z-index: 92 !important; }

/* Signed out: the grey boxes behind "Sign in to see ..." fade to YouTube's own background colour, which is not ours. */
html.tt-nd ytlr-generic-promo-renderer > div:not([idomkey]) { opacity: 0 !important; }
html.tt-nd ytlr-generic-promo-renderer:before { background-image: none !important; }

/* ---- tiles: a calm title in white, then the channel, then "views · age" in grey (see twoLineMetadata) ---- */
html.tt-nd ytlr-tile-renderer { font-variant-numeric: tabular-nums; }
html.tt-nd ytlr-tile-metadata-renderer > div:first-child { height: auto !important; margin-bottom: 8px; }
html.tt-nd ytlr-tile-metadata-renderer > div:first-child yt-formatted-string {
  font-size: 26px !important; line-height: 32px !important; font-weight: 600 !important; letter-spacing: -0.01em; color: ${c.text} !important;
  white-space: normal !important; display: -webkit-box !important; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
}
/* A large tile can hold a button ("Play all"): its text follows the button, which turns light under the focus. */
html.tt-nd ytlr-tile-metadata-renderer > div:first-child yt-button-container yt-formatted-string { color: inherit !important; }
html.tt-nd ytlr-tile-metadata-renderer ytlr-line, html.tt-nd ytlr-tile-metadata-renderer ytlr-line * { font-size: 22px !important; line-height: 30px !important; color: ${c.text2} !important; }
html.tt-nd ytlr-tile-metadata-renderer ytlr-line + ytlr-line, html.tt-nd ytlr-tile-metadata-renderer ytlr-line + ytlr-line * { color: ${c.text3} !important; }
html.tt-nd ytlr-tile-metadata-renderer ytlr-line yt-icon { width: 22px !important; height: 22px !important; font-size: 22px !important; vertical-align: -4px; }
/* Search, channels and the library use YouTube's other kind of tile: the same titles there. */
html.tt-nd:not(.tt-nd-watch) yt-lockup-metadata-view-model > yt-core-attributed-string:first-child {
  font-size: 26px !important; line-height: 32px !important; font-weight: 600 !important; letter-spacing: -0.01em; color: ${c.text} !important; height: auto !important; max-height: 64px; margin-bottom: 8px;
}
html.tt-nd:not(.tt-nd-watch) yt-lockup-metadata-view-model yt-content-metadata-view-model, html.tt-nd:not(.tt-nd-watch) yt-lockup-metadata-view-model yt-content-metadata-view-model * { font-size: 22px !important; line-height: 30px !important; color: ${c.text2} !important; }

/* ---- home: featured area above the grid ---- */
#tt-nd-hero { display: none; }
html.tt-nd.tt-nd-home #tt-nd-hero {
  display: block; position: fixed; left: ${RAIL}px; top: 0; width: ${1920 - RAIL}px; height: ${hero.height}px;
  z-index: 90; pointer-events: none; opacity: 0; transition: opacity .2s linear; overflow: hidden;
  color: ${c.text}; font-variant-numeric: tabular-nums;
}
html.tt-nd.tt-nd-home.tt-nd-herovis #tt-nd-hero { opacity: 1; }
html.tt-nd:not(.tt-nd-home) #tt-nd-hero { display: none; }
#tt-nd-hero .tt-nd-hero-art {
  ${art ? `position: absolute; top: ${art.y}px; left: ${art.x - RAIL}px; width: ${art.width}px; height: ${art.height}px;
  background: ${c.surface}; transition: opacity .2s linear;` : 'display: none;'}
}
#tt-nd-hero .tt-nd-hero-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
/* While YouTube's preview plays (under this layer, in the same place) the still steps aside. */
html.tt-nd-playing #tt-nd-hero .tt-nd-hero-art { opacity: 0; }
#tt-nd-hero .tt-nd-hero-shade {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  background: ${shadeOf(design)};
}
#tt-nd-hero .tt-nd-hero-clock {
  ${hero.clockRight === null ? 'display: none;' : `position: absolute; top: 32px; right: ${hero.clockRight - 12}px; padding: 8px 12px; border-radius: 8px; background: rgba(10,10,10,.72);`} font-size: 26px; line-height: 32px; font-weight: 500; color: ${c.text};
}
html.tt-nd-noclock .tt-nd-clock { display: none; }
#tt-nd-hero .tt-nd-hero-text {
  ${text ? `position: absolute; left: ${text.left - RAIL}px; bottom: ${hero.height - text.bottomAt}px; width: ${text.width}px;` : 'display: none;'}
}
#tt-nd-hero .tt-nd-hero-owner { height: 40px; line-height: 40px; font-size: 24px; white-space: nowrap; overflow: hidden; }
#tt-nd-hero .tt-nd-hero-owner > * { display: inline-block; vertical-align: middle; }
#tt-nd-hero .tt-nd-avatar {
  position: relative; width: 40px; height: 40px; border-radius: 20px; overflow: hidden; margin-right: 16px;
  background: rgba(255,255,255,.12); color: ${c.text2}; font-size: 15px; font-weight: 600; text-align: center;
}
#tt-nd-hero .tt-nd-avatar img { position: absolute; left: 0; top: 0; width: 40px; height: 40px; opacity: 0; }
#tt-nd-hero .tt-nd-avatar.tt-nd-avatar-loaded img { opacity: 1; }
#tt-nd-hero .tt-nd-hero-channel { font-weight: 600; color: ${c.text}; }
#tt-nd-hero .tt-nd-hero-subs { margin-left: 8px; color: ${c.text2}; }
#tt-nd-hero .tt-nd-hero-title {
  margin-top: ${text && text.title > 48 ? 24 : 16}px; font-size: ${text ? text.title : 64}px; line-height: ${text ? text.title + 8 : 72}px; font-weight: 700; letter-spacing: -0.02em; color: ${c.text};
  display: -webkit-box; -webkit-line-clamp: ${text ? text.lines : 2}; -webkit-box-orient: vertical; overflow: hidden; max-height: ${text ? text.lines * (text.title + 8) : 144}px;
}
#tt-nd-hero .tt-nd-hero-title-long { font-size: ${longTitle}px; line-height: ${longTitle + 8}px; }
#tt-nd-hero .tt-nd-hero-meta { margin-top: 16px; font-size: 24px; line-height: 32px; color: ${c.text2}; }
#tt-nd-hero .tt-nd-live { color: ${c.text}; font-weight: 600; margin-right: 16px; }
#tt-nd-hero .tt-nd-live:before {
  content: ''; display: inline-block; width: 12px; height: 12px; border-radius: 6px; background: ${c.accent};
  margin-right: 12px; vertical-align: 1px;
}
#tt-nd-hero .tt-nd-hero-desc {
  margin-top: 16px; font-size: 24px; line-height: 32px; color: ${c.text};
  display: ${text && text.desc ? '-webkit-box' : 'none'}; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-height: 64px;
}
#tt-nd-hero .tt-nd-hero-desc:empty { display: none; }
#tt-nd-hero .tt-nd-hero-actions { ${hero.buttons ? '' : 'display: none; '}margin-top: ${text && text.desc ? 32 : 24}px; height: 64px; white-space: nowrap; }
#tt-nd-hero .tt-nd-btn {
  position: relative; display: inline-block; height: 64px; line-height: 62px; padding: 0 32px; margin-right: 16px;
  border-radius: 32px; border: 1px solid rgba(255,255,255,.24); box-sizing: border-box;
  font-size: 26px; font-weight: 600; color: ${c.text}; vertical-align: top;
}
#tt-nd-hero .tt-nd-btn-primary { background: ${c.accent}; border-color: transparent; color: ${c.onAccent}; }
/* Focus: a white ring with a gap, drawn as a border on a pseudo-element (outlines ignore rounded corners on old TVs). */
#tt-nd-hero .tt-nd-btn-focus:after {
  content: ''; position: absolute; left: -9px; top: -9px; right: -9px; bottom: -9px;
  border: 4px solid ${c.text}; border-radius: 41px;
}
#tt-nd-hero .tt-nd-btn:not(.tt-nd-btn-primary).tt-nd-btn-focus { background: ${c.text}; color: ${c.bg}; border-color: transparent; }
#tt-nd-hero .tt-nd-play-icon {
  display: inline-block; width: 0; height: 0; margin-right: 16px; vertical-align: -1px;
  border-left: 16px solid ${c.onAccent}; border-top: 10px solid transparent; border-bottom: 10px solid transparent;
}
#tt-nd-hero .tt-nd-hero-preview {
  ${hero.previewBar ? `position: absolute; right: ${hero.previewBar.right}px; top: ${hero.previewBar.top}px;` : 'display: none;'} height: 48px; line-height: 48px; font-size: 22px; color: ${c.text};
  opacity: 0; transition: opacity .2s linear; white-space: nowrap;
}
html.tt-nd-playing #tt-nd-hero .tt-nd-hero-preview { opacity: 1; }
#tt-nd-hero .tt-nd-hero-preview > * { display: inline-block; vertical-align: middle; }
#tt-nd-hero .tt-nd-track { position: relative; width: 160px; height: 4px; margin: 0 24px 0 16px; border-radius: 2px; background: rgba(255,255,255,.24); }
#tt-nd-hero .tt-nd-track-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: 2px; background: ${c.text}; }
#tt-nd-hero .tt-nd-sound { position: relative; width: 48px; height: 48px; border-radius: 24px; border: 1px solid rgba(255,255,255,.24); box-sizing: border-box; }
#tt-nd-hero .tt-nd-sound:before { content: ''; position: absolute; left: 13px; top: 19px; width: 7px; height: 9px; background: ${c.text}; }
#tt-nd-hero .tt-nd-sound:after {
  content: ''; position: absolute; left: 14px; top: 13px; width: 0; height: 0;
  border-right: 14px solid ${c.text}; border-top: 10px solid transparent; border-bottom: 10px solid transparent;
}
#tt-nd-hero .tt-nd-hero-heading {
  position: absolute; left: ${168 - RAIL}px; top: ${hero.headingTop}px; font-size: 28px; line-height: 36px; font-weight: 600;
  letter-spacing: -0.02em; color: ${c.text};
}
/* A side panel (long-press menu, TizenTube settings) covers the right part: the picture stays, the preview line, buttons and clock step aside. */
html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-preview,
html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-actions, html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-clock { opacity: 0; }
/* On the featured area's buttons YouTube keeps focus on the first-row tile: the grid steps back so it does not look focused. */
html.tt-nd.tt-nd-home ytlr-grid-renderer { transition: transform .2s ease-out, opacity .2s linear; }
html.tt-nd.tt-nd-home.tt-nd-onbuttons ytlr-grid-renderer { opacity: .45; }
/* The search bar stands in for the featured area's buttons (see features/newDesign.js); search is in the guide. */
${hero.buttons ? 'html.tt-nd.tt-nd-home ytlr-search-bar { opacity: 0 !important; }' : ''}

/* Further down the page: one line at the top, on the same left edge as the videos. */
html.tt-nd #tt-nd-top {
  position: fixed; left: 156px; right: 64px; top: 112px; height: 56px; line-height: 56px; z-index: 90; pointer-events: none;
  opacity: 0; transition: opacity .2s linear; color: ${c.text}; font-variant-numeric: tabular-nums;
}
html.tt-nd.tt-nd-home.tt-nd-below #tt-nd-top { opacity: 1; }
html.tt-nd #tt-nd-top .tt-nd-top-heading { font-size: 40px; font-weight: 700; letter-spacing: -0.02em; }
html.tt-nd #tt-nd-top .tt-nd-top-clock { position: absolute; right: 0; top: 0; font-size: 26px; font-weight: 500; }

/* The grid makes room for the featured area while its first row has focus. */
html.tt-nd.tt-nd-home.tt-nd-hero ytlr-grid-renderer { transform: translateY(${hero.gridShift}px); }
html.tt-nd.tt-nd-home.tt-nd-herovis ytlr-logo-entity, html.tt-nd.tt-nd-home.tt-nd-herovis ytlr-logo, html.tt-nd.tt-nd-home.tt-nd-herovis .ytLrLogo,
html.tt-nd.tt-nd-home.tt-nd-herovis .ytLrMastheadLogo, html.tt-nd.tt-nd-home.tt-nd-herovis #youtube-logo { opacity: 0; }

/* ---- player: YouTube's own controls, rearranged and restyled (every button and key keeps working) ---- */
#tt-nd-player { display: none; }
html.tt-nd.tt-nd-watch #tt-nd-player {
  display: block; position: fixed; left: 0; top: 0; width: 1920px; height: 136px; z-index: 90; pointer-events: none;
  color: ${c.text}; opacity: 0; transition: opacity .2s linear;
${player.place === 'top' ? '' : `  background: linear-gradient(180deg, ${fade(0.55)} 0px, ${fade(0)} 136px);`}
}
html.tt-nd.tt-nd-watch.tt-nd-ctl #tt-nd-player { opacity: 1; }
${player.place === 'top' ? `/* The title is YouTube's and lies under our layer, so the shade behind it has to be in YouTube's own page. */
html.tt-nd.tt-nd-watch.tt-nd-ctl ytlr-watch-default:before {
  content: ''; position: fixed; left: 0; top: 0; width: 1920px; height: 320px; z-index: -1; pointer-events: none;
  background: linear-gradient(180deg, ${fade(0.85)} 0px, ${fade(0.7)} 176px, ${fade(0)} 320px);
}` : ''}
#tt-nd-player .tt-nd-back { position: absolute; left: 64px; top: 40px; height: 40px; line-height: 40px; font-size: 26px; font-weight: 500; }
#tt-nd-player .tt-nd-back > span { display: inline-block; vertical-align: middle; }
#tt-nd-player .tt-nd-back-arrow { position: relative; width: 24px; height: 24px; margin-right: 16px; }
#tt-nd-player .tt-nd-back-arrow:before { content: ''; position: absolute; left: 3px; top: 11px; width: 20px; height: 3px; background: ${c.text}; }
#tt-nd-player .tt-nd-back-arrow:after {
  content: ''; position: absolute; left: 5px; top: 6px; width: 10px; height: 10px; box-sizing: border-box;
  border-left: 3px solid ${c.text}; border-bottom: 3px solid ${c.text};
  -webkit-transform: rotate(45deg); transform: rotate(45deg);
}
#tt-nd-player .tt-nd-player-clock { position: absolute; right: 64px; top: 40px; font-size: 26px; line-height: 40px; font-weight: 500; font-variant-numeric: tabular-nums; }

/* The chapter you are in, on the line of the time, and a gap in the bar where each one starts. */
#tt-nd-player .tt-nd-chapter {
  position: absolute; right: 96px; top: 660px; width: 1100px; font-size: 24px; line-height: 32px; font-weight: 500; text-align: right;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: ${player.bar ? design.tokens.text : c.text};
}
#tt-nd-player .tt-nd-marks { display: none; position: absolute; }
#tt-nd-player .tt-nd-marks span { position: absolute; top: 0; width: 4px; height: 100%; background: ${player.bar ? design.tokens.bg : c.bg}; }

/* Channel line above the title${player.place === 'bottom' ? ', both moved from the top of the screen to just above the progress bar' : ', at the top under Back'}. */
html.tt-nd.tt-nd-watch [idomkey="Metadata-Section"] { transform: translateY(${player.place === 'bottom' ? 480 - (player.title + 8) : 16}px); }
html.tt-nd.tt-nd-watch ytlr-watch-metadata { width: 1728px !important; max-width: 1728px !important; }
html.tt-nd.tt-nd-watch ytlr-watch-metadata ytlr-video-title-tray { display: flex !important; flex-direction: column-reverse !important; }
html.tt-nd.tt-nd-watch ytlr-watch-metadata [idomkey="title-text"] {
  width: 1728px !important; max-width: 1728px !important; margin-top: 8px;
  font-size: ${player.title}px !important; line-height: ${player.title + 8}px !important; font-weight: 700 !important; letter-spacing: -0.02em;
  white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; color: ${c.text} !important;
}
html.tt-nd.tt-nd-watch ytlr-watch-metadata [idomkey="details-container"] { font-size: 24px; color: ${c.text2}; font-variant-numeric: tabular-nums; }
html.tt-nd.tt-nd-watch ytlr-watch-metadata [idomkey="detail-text-0"] { color: ${c.text}; font-weight: 600; }

/* Time: elapsed and length together on the left ("17:24 / 1:02:44"). */
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] { display: flex !important; justify-content: flex-start !important; font-variant-numeric: tabular-nums; }
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] [idomkey="elapsedTime"] { position: static !important; color: ${c.text} !important; font-weight: 600; }
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] [idomkey="duration"] { position: static !important; color: ${c.text2} !important; margin-left: 8px; }
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] [idomkey="duration"]:before { content: '/ '; }

/* The part already played is neutral, also while seeking (YouTube turns it red), so the SponsorBlock colours stand out. */
html.tt-nd.tt-nd-watch ytlr-progress-bar [idomkey="slider"] > div:nth-child(2) { background-color: ${c.text} !important; background-image: none !important; }

/* The name under an icon button: one line of plain text, no grey box behind the letters. */
html.tt-nd.tt-nd-watch ytlr-watch-default yt-icon-button > div > yt-formatted-string { background-color: transparent !important; font-size: 20px !important; white-space: nowrap !important; }

/* YouTube puts a white glow around the focused button; its solid fill already shows the focus. */
html.tt-nd yt-button-container { box-shadow: none !important; }

/* Without fills the icons need a dark ground on any picture: darkest behind title, bar and buttons, light above. */
html.tt-nd.tt-nd-watch ytlr-watch-default > [idomkey="shadow"] {
  background-color: transparent !important;
  background-image: linear-gradient(180deg, rgba(0,0,0,.4) 0px, rgba(0,0,0,.24) 200px, rgba(0,0,0,.24) 340px, rgba(0,0,0,.64) 520px, rgba(0,0,0,.76) 620px, rgba(0,0,0,.84) 760px, rgba(0,0,0,.92) 1080px) !important;
}

/* Buttons: no circles or fills around the icons (owner: "die rondjes om de iconen moeten weg"); focus stays YouTube's white. */
html.tt-nd.tt-nd-watch [idomkey="transport-controls"] yt-button-container:not(.zylon-focus) {
  background-color: transparent !important; border: 0 !important; box-shadow: none !important;
}
html.tt-nd.tt-nd-watch [idomkey="transport-controls"] > div > div { background-color: transparent !important; }
/* Subscribe is the one primary action in the player: the accent, while the viewer is not subscribed. */
html.tt-nd.tt-nd-watch.tt-nd-unsub [idomkey="transport-controls"] ytlr-subscribe-button-renderer yt-button-container:not(.zylon-focus) {
  background-color: ${c.accent} !important; border-color: transparent !important; color: ${c.onAccent} !important;
}
html.tt-nd.tt-nd-watch.tt-nd-unsub [idomkey="transport-controls"] ytlr-subscribe-button-renderer yt-button-container:not(.zylon-focus) * { color: ${c.onAccent} !important; }

/* Comments (video left, panel right, as YouTube already lays it out): a flat surface, no cards; the comment
   you are on is lighter with a white ring, the same focus as everywhere else. */
/* Only the colour: a border or box-sizing here narrows the panel's inside and its items stick out on the right. */
html.tt-nd ytlr-engagement-panel-section-list-renderer ytlr-animated-overlay > div:last-child, html.tt-nd ytlr-overlay-panel-renderer ytlr-animated-overlay > div:last-child { background-color: ${c.surface} !important; }
html.tt-nd ytlr-engagement-panel-title-header-renderer { letter-spacing: -0.02em; }
html.tt-nd ytlr-engagement-panel-title-header-renderer [idomkey="header-contextualInfo"] { color: ${c.text2} !important; font-variant-numeric: tabular-nums; }
html.tt-nd ytlr-comment-thread-renderer ytlr-comment-renderer {
  background-color: transparent !important; border: 2px solid transparent !important; border-radius: 16px !important; box-sizing: border-box !important;
}
html.tt-nd ytlr-comment-thread-renderer.zylon-focus ytlr-comment-renderer {
  background-color: rgba(255,255,255,.08) !important; border-color: ${c.text} !important;
}
html.tt-nd ytlr-comment-thread-renderer ytlr-comment-renderer * { color: ${c.text} !important; font-variant-numeric: tabular-nums; }
html.tt-nd ytlr-comment-thread-renderer ytlr-comment-renderer yt-formatted-string, html.tt-nd ytlr-comment-thread-renderer ytlr-comment-renderer yt-icon { color: ${c.text2} !important; }

${art ? `/* YouTube plays the preview by shrinking the full-screen player onto the tile: move it into the featured area,
   and keep the tile's own thumbnail (YouTube fades it out to show the video in its place). */
html.tt-nd.tt-nd-home.tt-nd-hero.tt-nd-preview ytlr-player#player-container {
  transform: translateX(${art.x}px) translateY(${art.y}px) scaleX(${hero.art.scale}) scaleY(${hero.art.scale}) !important;
  -webkit-clip-path: inset(0px 0px ${art.clipBottom}px 0px); clip-path: inset(0px 0px ${art.clipBottom}px 0px);
  transition: none !important;
}
html.tt-nd.tt-nd-home.tt-nd-hero.tt-nd-preview ytlr-grid-renderer .fade-out-during-inline { opacity: 1 !important; }` : ''}
${design.own ? ownCss(design) : ''}`;
}
