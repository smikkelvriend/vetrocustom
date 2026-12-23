// The designs the viewer can choose from (Settings → "Choose a design"). Pure data: ui/newDesignStyle.js turns one
// into a stylesheet, features/designPicker.js draws its preview in the settings.
//
// All of them are the same re-skin of YouTube's own app: they differ in the featured area above the grid, in colour and
// in where the player shows the title. Positions are px at 1920x1080. `gridShift` is how far the grid moves down while
// its first row has focus; its thumbnails start at 210 px without it, a row is 534 px high.
// `art` is the 1920x1080 player scaled down (YouTube's preview plays in the same place), or null for no picture.

const NEUTRAL = {
  bg: '#0A0A0A', surface: '#141414', rail: '#0F0F0F', hairline: 'rgba(255,255,255,.08)',
  text: '#F4F4F5', text2: '#A1A1AA', text3: '#71717A', accent: '#FF3B30', onAccent: '#F4F4F5',
};

export const GRID_TOP = 210;
export const RAIL = 135; // the guide's collapsed rail, which stays visible

export const DESIGNS = [
  {
    id: 'spotlight',
    tokens: NEUTRAL,
    hero: {
      height: 600, gridShift: 400, headingTop: 548,
      art: { x: 480, y: 0, scale: 0.75, fade: 'left' },
      text: { left: 168, width: 784, bottomAt: 500, title: 64, lines: 2, desc: true },
      buttons: true, clockRight: 64, previewBar: { right: 64, top: 464 },
    },
    player: { title: 48, place: 'bottom' },
  },
  {
    // The picture over the whole width, one row of videos under it.
    id: 'cinema',
    tokens: { ...NEUTRAL, bg: '#000000', surface: '#121212', rail: '#000000', accent: '#F2A93B', onAccent: '#0A0A0A' },
    hero: {
      height: 760, gridShift: 552, headingTop: 704,
      art: { x: 135, y: 0, scale: 0.9296875, fade: 'bottom' },
      text: { left: 168, width: 1040, bottomAt: 664, title: 88, lines: 2, desc: true },
      buttons: true, clockRight: 64, previewBar: { right: 64, top: 616 },
    },
    player: { title: 64, place: 'bottom' },
  },
  {
    // A low band, so the second row of videos is already in view.
    id: 'compact',
    tokens: { ...NEUTRAL, bg: '#0B0E13', surface: '#161B23', rail: '#0B0E13', text2: '#A3ACBA', text3: '#768091', accent: '#2F7BF6', onAccent: '#FFFFFF' },
    hero: {
      height: 372, gridShift: 172, headingTop: 320,
      art: { x: 1324, y: 40, scale: 0.25, fade: null },
      text: { left: 168, width: 1040, bottomAt: 296, title: 44, lines: 1, desc: false },
      buttons: true, clockRight: null, previewBar: null,
    },
    player: { title: 40, place: 'top' },
  },
  {
    // Easy on the eyes in a dark room: no large picture, softer text, only the video you are on at full brightness.
    id: 'night',
    tokens: {
      bg: '#000000', surface: '#0E0E0E', rail: '#000000', hairline: 'rgba(255,255,255,.06)',
      text: '#C9C5BD', text2: '#8C8880', text3: '#6F6B64', accent: '#8A5A2B', onAccent: '#F0EAE0',
    },
    hero: {
      height: 480, gridShift: 280, headingTop: 428,
      art: null,
      text: { left: 168, width: 1400, bottomAt: 392, title: 56, lines: 2, desc: false },
      buttons: true, clockRight: 64, previewBar: null,
    },
    dimTiles: 0.5,
    player: { title: 40, place: 'bottom' },
  },
  {
    // A front page: a numbered list of titles on paper, no rows of thumbnails (ui/ownView.js draws it).
    // The pages YouTube draws itself (search, channels) use the dark tokens, the player's bar is paper as well.
    id: 'paper',
    own: 'paper',
    tokens: {
      bg: '#F4F0E6', surface: '#E6E0D2', rail: '#F4F0E6', hairline: 'rgba(28,26,22,.16)',
      text: '#1C1A16', text2: '#5A554A', text3: '#7A7466', accent: '#9C2B1F', onAccent: '#F4F0E6',
    },
    pages: {
      bg: '#1C1A16', surface: '#2A2721', rail: '#1C1A16', hairline: 'rgba(244,240,230,.10)',
      text: '#F4F0E6', text2: '#B8B09F', text3: '#8F8878', accent: '#C2452F', onAccent: '#FFFFFF',
    },
    hero: {
      height: 1080, gridShift: 0, headingTop: 0,
      art: { x: 1176, y: 224, scale: 0.3375, fade: null }, text: null, buttons: false, clockRight: null, previewBar: null,
    },
    player: { title: 48, place: 'bottom', bar: true },
  },
  {
    // Television: one video over the whole screen, up and down for the next one (ui/ownView.js draws it).
    id: 'zap',
    own: 'zap',
    tokens: { ...NEUTRAL, bg: '#101010', surface: '#1C1C1C', rail: '#101010', text3: '#8A8A93', accent: '#FFD400', onAccent: '#101010' },
    hero: {
      height: 1080, gridShift: 0, headingTop: 0,
      art: { x: 0, y: 0, scale: 1, fade: null }, text: null, buttons: false, clockRight: null, previewBar: null,
    },
    player: { title: 48, place: 'bottom', bar: true },
  },
];

export const DEFAULT_DESIGN = DESIGNS[0].id;

// The accent (play, subscribe, the number in Zapping) can be set by the viewer. `ink` is the shade for light paper,
// where the accent is also used for text.
export const ACCENTS = [
  { id: 'red', color: '#FF3B30', ink: '#9C2B1F' },
  { id: 'orange', color: '#FF8A1F', ink: '#8F4500' },
  { id: 'yellow', color: '#FFD400', ink: '#6F5400' },
  { id: 'green', color: '#3DDC84', ink: '#1E6638' },
  { id: 'blue', color: '#4C8DFF', ink: '#1F4FA8' },
  { id: 'white', color: '#F4F4F5', ink: '#1C1A16' },
];

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function contrast(a, b) {
  const lum = (hex) => channels(hex).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const DARK_INK = '#0A0A0A';
const LIGHT_INK = '#FFFFFF';
const inkOn = (color) => (contrast(color, DARK_INK) >= contrast(color, LIGHT_INK) ? DARK_INK : LIGHT_INK);
const withColor = (tokens, accent) => ({ ...tokens, accent, onAccent: inkOn(accent) });
// Night stays easy on the eyes: the same colour, less bright.
const dimmed = (hex) => '#' + channels(hex).map((v) => ('0' + Math.round(v * 0.7).toString(16)).slice(-2)).join('').toUpperCase();

const made = {};

// The design in another accent. The same question gives the same object, so callers can compare designs with ===.
export function withAccent(design, accentId) {
  const accent = ACCENTS.filter((a) => a.id === accentId)[0];
  if (!accent) return design;
  const key = design.id + '/' + accent.id;
  if (!made[key]) {
    const color = design.dimTiles ? dimmed(accent.color) : accent.color;
    made[key] = {
      ...design,
      tokens: withColor(design.tokens, design.pages ? accent.ink : color),
      ...(design.pages ? { pages: withColor(design.pages, color) } : {}),
    };
  }
  return made[key];
}

// "Night in the evening": from the chosen hour until seven in the morning.
export const NIGHT_HOURS = ['20', '21', '22', '23'];
const NIGHT_ENDS = 7;

export function isNight(from, date) {
  if (NIGHT_HOURS.indexOf(String(from)) < 0) return false;
  const hour = date.getHours();
  return hour >= Number(from) || hour < NIGHT_ENDS;
}

// An unknown name (an old backup, a newer version's design) falls back to the default one.
export function designById(id) {
  return DESIGNS.filter((d) => d.id === id)[0] || DESIGNS[0];
}
