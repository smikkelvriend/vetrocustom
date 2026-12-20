// Stylesheet of the new design. Every rule is scoped to html.tt-nd, so turning the design off (removing the class
// and this sheet) restores YouTube's look exactly.
//
// Design tokens (tizentube/DESIGN.md):
//   background #0A0A0A · surface #141414 · hairline rgba(255,255,255,.08)
//   text #F4F4F5 / #A1A1AA / #71717A · accent #FF3B30 (primary actions only) · focus: white outline
//   type: the app's sans-serif, headings -0.02em, tabular numbers · spacing on an 8 px grid (1rem = 24 px here)

export const TOKENS = {
  bg: '#0A0A0A',
  surface: '#141414',
  hairline: 'rgba(255,255,255,.08)',
  text: '#F4F4F5',
  text2: '#A1A1AA',
  text3: '#71717A',
  accent: '#FF3B30',
};

// Featured area above the grid (px at 1920x1080). The picture, and YouTube's preview in its place, is the 1920x1080
// player scaled to artScale, flush top-right and cut off at the bottom of the area; the text sits on its faded left side.
export const HERO = {
  gridShift: 400, // the grid moves down by this much: first-row thumbnails then start at 610 px
  artScale: 0.75,
  artWidth: 1440,
  artHeight: 810,
  left: 135, // flush with the guide's collapsed rail (135 px wide), which stays visible
  height: 600,
};

export function newDesignCss() {
  const c = TOKENS;
  const artLeft = 1920 - HERO.artWidth;
  const inLayer = artLeft - HERO.left;
  // Part of the scaled player below the featured area, in the player's own (unscaled) pixels.
  const clipBottom = Math.ceil(1080 - HERO.height / HERO.artScale);
  const fade = (a) => `rgba(10,10,10,${a})`;
  return `
html.tt-nd, html.tt-nd body { background: ${c.bg} !important; }
html.tt-nd #container { background-color: ${c.bg} !important; }

/* ---- tiles: a calm title in white, then the channel, then "views · age" in grey (see twoLineMetadata) ---- */
html.tt-nd ytlr-tile-renderer { font-variant-numeric: tabular-nums; }
html.tt-nd ytlr-tile-metadata-renderer > div:first-child { height: auto !important; margin-bottom: 8px; }
html.tt-nd ytlr-tile-metadata-renderer > div:first-child yt-formatted-string {
  font-size: 26px !important; line-height: 32px !important; font-weight: 600 !important; letter-spacing: -0.01em; color: ${c.text} !important;
  white-space: normal !important; display: -webkit-box !important; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
}
html.tt-nd ytlr-tile-metadata-renderer ytlr-line, html.tt-nd ytlr-tile-metadata-renderer ytlr-line * { font-size: 22px !important; line-height: 30px !important; color: ${c.text2} !important; }
html.tt-nd ytlr-tile-metadata-renderer ytlr-line + ytlr-line, html.tt-nd ytlr-tile-metadata-renderer ytlr-line + ytlr-line * { color: ${c.text3} !important; }
html.tt-nd ytlr-tile-metadata-renderer ytlr-line yt-icon { width: 22px !important; height: 22px !important; font-size: 22px !important; vertical-align: -4px; }

/* ---- home: featured area above the grid ---- */
#tt-nd-hero { display: none; }
html.tt-nd.tt-nd-home #tt-nd-hero {
  display: block; position: fixed; left: ${HERO.left}px; top: 0; width: ${1920 - HERO.left}px; height: ${HERO.height}px;
  z-index: 1000; pointer-events: none; opacity: 0; transition: opacity .2s linear; overflow: hidden;
  color: ${c.text}; font-variant-numeric: tabular-nums;
}
html.tt-nd.tt-nd-home.tt-nd-herovis #tt-nd-hero { opacity: 1; }
html.tt-nd:not(.tt-nd-home) #tt-nd-hero { display: none; }
#tt-nd-hero .tt-nd-hero-art {
  position: absolute; top: 0; left: ${inLayer}px; width: ${HERO.artWidth}px; height: ${HERO.artHeight}px;
  background: ${c.surface}; transition: opacity .2s linear;
}
#tt-nd-hero .tt-nd-hero-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
/* While YouTube's preview plays (under this layer, in the same place) the still steps aside. */
html.tt-nd-preview #tt-nd-hero .tt-nd-hero-art { opacity: 0; }
#tt-nd-hero .tt-nd-hero-shade {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  background:
    linear-gradient(0deg, ${c.bg} 0px, ${fade(0.85)} 56px, ${fade(0)} 240px),
    linear-gradient(180deg, ${fade(0.5)} 0px, ${fade(0)} 144px),
    linear-gradient(90deg, ${c.bg} 0px, ${c.bg} ${inLayer}px, ${fade(0.8)} ${inLayer + 200}px, ${fade(0.35)} ${inLayer + 560}px, ${fade(0)} ${inLayer + 880}px);
}
#tt-nd-hero .tt-nd-hero-clock {
  position: absolute; top: 40px; right: 64px; font-size: 26px; line-height: 32px; font-weight: 500; color: ${c.text};
}
html.tt-nd-noclock .tt-nd-clock { display: none; }
#tt-nd-hero .tt-nd-hero-text {
  position: absolute; left: ${168 - HERO.left}px; bottom: ${HERO.height - 500}px; width: 784px;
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
  margin-top: 24px; font-size: 64px; line-height: 72px; font-weight: 700; letter-spacing: -0.02em; color: ${c.text};
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-height: 144px;
}
#tt-nd-hero .tt-nd-hero-meta { margin-top: 16px; font-size: 24px; line-height: 32px; color: ${c.text2}; }
#tt-nd-hero .tt-nd-live { color: ${c.text}; font-weight: 600; margin-right: 16px; }
#tt-nd-hero .tt-nd-live:before {
  content: ''; display: inline-block; width: 12px; height: 12px; border-radius: 6px; background: ${c.accent};
  margin-right: 12px; vertical-align: 1px;
}
#tt-nd-hero .tt-nd-hero-desc {
  margin-top: 16px; font-size: 24px; line-height: 32px; color: ${c.text};
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-height: 64px;
}
#tt-nd-hero .tt-nd-hero-desc:empty { display: none; }
#tt-nd-hero .tt-nd-hero-actions { margin-top: 32px; height: 64px; white-space: nowrap; }
#tt-nd-hero .tt-nd-btn {
  position: relative; display: inline-block; height: 64px; line-height: 62px; padding: 0 32px; margin-right: 16px;
  border-radius: 32px; border: 1px solid rgba(255,255,255,.24); box-sizing: border-box;
  font-size: 26px; font-weight: 600; color: ${c.text}; vertical-align: top;
}
#tt-nd-hero .tt-nd-btn-primary { background: ${c.accent}; border-color: transparent; }
/* Focus: a white ring with a gap, drawn as a border on a pseudo-element (outlines ignore rounded corners on old TVs). */
#tt-nd-hero .tt-nd-btn-focus:after {
  content: ''; position: absolute; left: -9px; top: -9px; right: -9px; bottom: -9px;
  border: 4px solid ${c.text}; border-radius: 41px;
}
#tt-nd-hero .tt-nd-btn:not(.tt-nd-btn-primary).tt-nd-btn-focus { background: ${c.text}; color: ${c.bg}; border-color: transparent; }
#tt-nd-hero .tt-nd-play-icon {
  display: inline-block; width: 0; height: 0; margin-right: 16px; vertical-align: -1px;
  border-left: 16px solid ${c.text}; border-top: 10px solid transparent; border-bottom: 10px solid transparent;
}
#tt-nd-hero .tt-nd-hero-preview {
  position: absolute; right: 64px; top: 464px; height: 48px; line-height: 48px; font-size: 22px; color: ${c.text};
  opacity: 0; transition: opacity .2s linear; white-space: nowrap;
}
html.tt-nd-preview #tt-nd-hero .tt-nd-hero-preview { opacity: 1; }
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
  position: absolute; left: ${168 - HERO.left}px; top: 548px; font-size: 28px; line-height: 36px; font-weight: 600;
  letter-spacing: -0.02em; color: ${c.text};
}
/* A side panel (long-press menu, TizenTube settings) covers the right half: the picture, preview and buttons step aside. */
html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-art, html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-preview,
html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-actions, html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-clock { opacity: 0; }
/* On the featured area's buttons YouTube keeps focus on the first-row tile: the grid steps back so it does not look focused. */
html.tt-nd.tt-nd-home ytlr-grid-renderer { transition: transform .2s ease-out, opacity .2s linear; }
html.tt-nd.tt-nd-home.tt-nd-onbuttons ytlr-grid-renderer { opacity: .45; }
/* The search bar stands in for the featured area's buttons (see features/newDesign.js); search is in the guide. */
html.tt-nd.tt-nd-home ytlr-search-bar { opacity: 0 !important; }

/* The grid makes room for the featured area while its first row has focus. */
html.tt-nd.tt-nd-home.tt-nd-hero ytlr-grid-renderer { transform: translateY(${HERO.gridShift}px); }
html.tt-nd.tt-nd-home.tt-nd-herovis ytlr-logo-entity, html.tt-nd.tt-nd-home.tt-nd-herovis ytlr-logo, html.tt-nd.tt-nd-home.tt-nd-herovis .ytLrLogo,
html.tt-nd.tt-nd-home.tt-nd-herovis .ytLrMastheadLogo, html.tt-nd.tt-nd-home.tt-nd-herovis #youtube-logo { opacity: 0; }

/* ---- player: YouTube's own controls, rearranged and restyled (every button and key keeps working) ---- */
#tt-nd-player { display: none; }
html.tt-nd.tt-nd-watch #tt-nd-player {
  display: block; position: fixed; left: 0; top: 0; width: 1920px; height: 136px; z-index: 1000; pointer-events: none;
  color: ${c.text}; opacity: 0; transition: opacity .2s linear;
  background: linear-gradient(180deg, ${fade(0.55)} 0px, ${fade(0)} 136px);
}
html.tt-nd.tt-nd-watch.tt-nd-ctl #tt-nd-player { opacity: 1; }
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

/* Channel line above the title, both moved from the top of the screen to just above the progress bar. */
html.tt-nd.tt-nd-watch [idomkey="Metadata-Section"] { transform: translateY(424px); }
html.tt-nd.tt-nd-watch ytlr-watch-metadata { width: 1728px !important; max-width: 1728px !important; }
html.tt-nd.tt-nd-watch ytlr-watch-metadata ytlr-video-title-tray { display: flex !important; flex-direction: column-reverse !important; }
html.tt-nd.tt-nd-watch ytlr-watch-metadata [idomkey="title-text"] {
  width: 1728px !important; max-width: 1728px !important; margin-top: 8px;
  font-size: 48px !important; line-height: 56px !important; font-weight: 700 !important; letter-spacing: -0.02em;
  white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; color: ${c.text} !important;
}
html.tt-nd.tt-nd-watch ytlr-watch-metadata [idomkey="details-container"] { font-size: 24px; color: ${c.text2}; font-variant-numeric: tabular-nums; }
html.tt-nd.tt-nd-watch ytlr-watch-metadata [idomkey="detail-text-0"] { color: ${c.text}; font-weight: 600; }

/* Time: elapsed and length together on the left ("17:24 / 1:02:44"). */
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] { display: flex !important; justify-content: flex-start !important; font-variant-numeric: tabular-nums; }
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] [idomkey="elapsedTime"] { position: static !important; color: ${c.text} !important; font-weight: 600; }
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] [idomkey="duration"] { position: static !important; color: ${c.text2} !important; margin-left: 8px; }
html.tt-nd.tt-nd-watch ytlr-progress-bar > [idomkey="time-label"] [idomkey="duration"]:before { content: '/ '; }

/* Buttons: hairline rings instead of grey fills; focus stays YouTube's white. */
html.tt-nd.tt-nd-watch [idomkey="transport-controls"] yt-button-container:not(.zylon-focus) {
  background-color: transparent !important; border: 1px solid rgba(255,255,255,.24) !important; box-sizing: border-box !important;
}
html.tt-nd.tt-nd-watch [idomkey="like-dislike-container"] yt-button-container:not(.zylon-focus) { border-color: transparent !important; }
/* Subscribe is the one primary action in the player: the accent, while the viewer is not subscribed. */
html.tt-nd.tt-nd-watch.tt-nd-unsub [idomkey="transport-controls"] ytlr-subscribe-button-renderer yt-button-container:not(.zylon-focus) {
  background-color: ${c.accent} !important; border-color: transparent !important; color: ${c.text} !important;
}
html.tt-nd.tt-nd-watch.tt-nd-unsub [idomkey="transport-controls"] ytlr-subscribe-button-renderer yt-button-container:not(.zylon-focus) * { color: ${c.text} !important; }

/* Comments (video left, panel right, as YouTube already lays it out): a flat surface, no cards; the comment
   you are on is lighter with a white ring, the same focus as everywhere else. */
html.tt-nd ytlr-engagement-panel-section-list-renderer ytlr-animated-overlay > div:last-child {
  background-color: ${c.surface} !important; border: 1px solid ${c.hairline} !important; border-radius: 16px !important; box-sizing: border-box !important;
}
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

/* YouTube plays the preview by shrinking the full-screen player onto the tile: move it into the featured area,
   and keep the tile's own thumbnail (YouTube fades it out to show the video in its place). */
html.tt-nd.tt-nd-home.tt-nd-hero.tt-nd-preview ytlr-player#player-container {
  transform: translateX(${artLeft}px) translateY(0px) scaleX(${HERO.artScale}) scaleY(${HERO.artScale}) !important;
  -webkit-clip-path: inset(0px 0px ${clipBottom}px 0px); clip-path: inset(0px 0px ${clipBottom}px 0px);
  transition: none !important;
}
html.tt-nd.tt-nd-home.tt-nd-hero.tt-nd-preview ytlr-grid-renderer .fade-out-during-inline { opacity: 1 !important; }
`;
}
