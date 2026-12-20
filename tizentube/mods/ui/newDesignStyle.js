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

// Featured area above the grid (px at 1920x1080). The preview is the 1920x1080 player scaled to artScale and
// placed flush top-right, so the right half of the area is the video and the left half the text.
export const HERO = {
  gridShift: 360, // the grid moves down by this much: first-row thumbnails then start at 570 px
  artScale: 0.5,
  artWidth: 960,
  artHeight: 540,
  left: 120, // the guide's collapsed rail stays visible
  height: 560,
};

export function newDesignCss() {
  const c = TOKENS;
  const artLeft = 1920 - HERO.artWidth;
  const fade = (a) => `rgba(10,10,10,${a})`;
  return `
html.tt-nd, html.tt-nd body { background: ${c.bg} !important; }
html.tt-nd #container { background-color: ${c.bg} !important; }

/* ---- tiles: tabular numbers ---- */
html.tt-nd ytlr-tile-renderer { font-variant-numeric: tabular-nums; }

/* ---- home: featured area above the grid ---- */
#tt-nd-hero { display: none; }
html.tt-nd.tt-nd-home #tt-nd-hero {
  display: block; position: fixed; left: ${HERO.left}px; top: 0; width: ${1920 - HERO.left}px; height: ${HERO.height}px;
  z-index: 1000; pointer-events: none; opacity: 0; transition: opacity .2s linear; overflow: hidden;
}
html.tt-nd.tt-nd-home.tt-nd-herovis #tt-nd-hero { opacity: 1; }
html.tt-nd:not(.tt-nd-home) #tt-nd-hero { display: none; }
#tt-nd-hero .tt-nd-hero-art {
  position: absolute; top: 0; left: ${artLeft - HERO.left}px; width: ${HERO.artWidth}px; height: ${HERO.artHeight}px;
  background: ${c.surface}; transition: opacity .2s linear;
}
#tt-nd-hero .tt-nd-hero-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
/* While YouTube's preview plays (under this layer, in the same place) the still steps aside. */
html.tt-nd-preview #tt-nd-hero .tt-nd-hero-art { opacity: 0; }
html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-art, html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-shade, html.tt-nd.tt-nd-panel #tt-nd-hero .tt-nd-hero-hint { opacity: 0; }
#tt-nd-hero .tt-nd-hero-shade {
  position: absolute; top: 0; left: ${artLeft - HERO.left}px; width: ${HERO.artWidth}px; height: ${HERO.artHeight}px;
  background:
    linear-gradient(90deg, ${c.bg} 0px, ${fade(0.6)} 96px, ${fade(0)} 320px),
    linear-gradient(0deg, ${c.bg} 0px, ${fade(0)} 120px),
    linear-gradient(180deg, ${fade(0.55)} 0px, ${fade(0)} 160px);
}
#tt-nd-hero .tt-nd-hero-text {
  position: absolute; left: ${168 - HERO.left}px; top: 176px; width: ${artLeft - 168 - 24}px;
  color: ${c.text}; font-variant-numeric: tabular-nums;
}
#tt-nd-hero .tt-nd-hero-kicker { font-size: 22px; line-height: 32px; font-weight: 500; color: ${c.text2}; margin-bottom: 8px; }
#tt-nd-hero .tt-nd-hero-kicker.tt-nd-live { color: ${c.text}; }
#tt-nd-hero .tt-nd-hero-kicker.tt-nd-live:before {
  content: ''; display: inline-block; width: 12px; height: 12px; border-radius: 6px; background: ${c.accent};
  margin-right: 12px; vertical-align: 1px;
}
#tt-nd-hero .tt-nd-hero-title {
  font-size: 56px; line-height: 64px; font-weight: 700; letter-spacing: -0.02em; color: ${c.text};
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-height: 128px;
}
#tt-nd-hero .tt-nd-hero-channel { margin-top: 24px; font-size: 26px; line-height: 32px; font-weight: 500; color: ${c.text}; }
#tt-nd-hero .tt-nd-hero-meta { margin-top: 8px; font-size: 24px; line-height: 32px; color: ${c.text2}; }
#tt-nd-hero .tt-nd-hero-hint { margin-top: 32px; font-size: 22px; line-height: 40px; color: ${c.text2}; }
#tt-nd-hero .tt-nd-hero-hint span { vertical-align: middle; }
#tt-nd-hero .tt-nd-key {
  display: inline-block; min-width: 40px; height: 40px; line-height: 38px; padding: 0 12px; margin-right: 12px;
  border-radius: 8px; border: 1px solid rgba(255,255,255,.24); color: ${c.text}; font-weight: 500; text-align: center;
  box-sizing: border-box;
}
#tt-nd-hero .tt-nd-key ~ span + .tt-nd-key { margin-left: 32px; }

/* The grid makes room for the featured area while its first row has focus. */
html.tt-nd.tt-nd-home ytlr-grid-renderer { transition: transform .2s ease-out; }
html.tt-nd.tt-nd-home.tt-nd-hero ytlr-grid-renderer { transform: translateY(${HERO.gridShift}px); }
html.tt-nd.tt-nd-home.tt-nd-herovis ytlr-logo-entity, html.tt-nd.tt-nd-home.tt-nd-herovis ytlr-logo, html.tt-nd.tt-nd-home.tt-nd-herovis .ytLrLogo,
html.tt-nd.tt-nd-home.tt-nd-herovis .ytLrMastheadLogo, html.tt-nd.tt-nd-home.tt-nd-herovis #youtube-logo { opacity: 0; }

/* YouTube plays the preview by shrinking the full-screen player onto the tile: move it into the featured area,
   and keep the tile's own thumbnail (YouTube fades it out to show the video in its place). */
html.tt-nd.tt-nd-home.tt-nd-hero.tt-nd-preview ytlr-player#player-container {
  transform: translateX(${artLeft}px) translateY(0px) scaleX(${HERO.artScale}) scaleY(${HERO.artScale}) !important;
  transition: none !important;
}
html.tt-nd.tt-nd-home.tt-nd-hero.tt-nd-preview ytlr-grid-renderer .fade-out-during-inline { opacity: 1 !important; }
`;
}
