import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hiddenByNewDesign } from '../utils/guideEntry.js';
import { SETTINGS_ORDER } from '../ui/settingsOrder.js';
import { newDesignCss, artBox, TOKENS } from '../ui/newDesignStyle.js';
import { DESIGNS, GRID_TOP, designById, ACCENTS, contrast, withAccent, isNight } from '../ui/designs.js';
import { ownScreenCss, firstRow, PAPER_ROWS } from '../ui/ownView.js';
import { useChannelKeys } from '../utils/channelKeys.js';
import { onDictionary, setDictionary } from '../translations/t.js';
import { heroInfo, stepKey, removeLikeCount, watchedShare } from '../utils/newDesignHome.js';
import en from '../translations/en.js';
import { MENUS } from '../ui/settingsLayout.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the new design is on by default and its switch back to the original is the first entry of the settings menu', () => {
  assert.match(src('config.js'), /newDesign: true,/);
  assert.match(src('ui/settings.js'), /id: 'design',\n\s*name: t\('settings\.options\.misc\.options\.newDesign'\),\n\s*subtitle: t\('settings\.options\.misc\.options\.newDesignSubtitle'\),\n\s*icon: 'TV',\n\s*value: 'newDesign'/);
  assert.equal(SETTINGS_ORDER[0], 'design');
  assert.ok(!MENUS.some((m) => m.items.includes('newDesign')), 'not also tucked away in a submenu');
});

test('turning the design off removes its stylesheet and classes', () => {
  const code = src('features/newDesign.js');
  assert.match(code, /function turnOff\(\)/);
  assert.match(code, /styleEl\.parentNode\.removeChild\(styleEl\)/);
  assert.match(code, /setClass\(ROOT, false\)/);
  // Every rule of the design is scoped, so without the class nothing of it applies.
  for (const rule of newDesignCss().split('}').map((r) => r.trim()).filter(Boolean)) {
    const selector = rule.split('{')[0];
    assert.ok(/html\.tt-nd|#tt-nd-(hero|player)\b/.test(selector), `unscoped rule: ${selector}`);
  }
});

test('the hero is built without innerHTML (YouTube only accepts TrustedHTML)', () => {
  assert.doesNotMatch(src('features/newDesign.js'), /\.innerHTML\s*=/);
});

test('one accent colour, kept for primary actions', () => {
  assert.equal(TOKENS.accent, '#FF3B30');
  const css = newDesignCss();
  // Exactly three uses, as in the chosen designs: the Play button, the Subscribe button and the live dot.
  const rules = css.split('}').filter((r) => /#FF3B30/i.test(r)).map((r) => r.split('{')[0]);
  assert.equal(rules.length, 3, rules.join('\n'));
  assert.ok(rules.some((r) => /tt-nd-btn-primary/.test(r)), 'Play');
  assert.ok(rules.some((r) => /ytlr-subscribe-button-renderer/.test(r)), 'Subscribe');
  assert.ok(rules.some((r) => /tt-nd-live/.test(r)), 'live dot');
  assert.doesNotMatch(css.replace(/box-shadow: none !important;/g, ''), /box-shadow/, 'no drop shadows (only removing YouTube\'s own)');
});

test('every design: the featured area, its text and the moved preview line up', () => {
  for (const design of DESIGNS) {
    const { hero, id } = design;
    // first-row thumbnails start at 210 px without the shift; they must stay below the featured area
    if (!design.own) {
      assert.ok(GRID_TOP + hero.gridShift >= hero.height, `${id}: grid clears the featured area`);
      assert.ok(hero.headingTop + 40 <= hero.height, `${id}: heading inside the area`);
    }
    if (hero.text) {
      assert.ok(hero.text.bottomAt <= hero.headingTop - 24, `${id}: text ends above the heading`);
      assert.ok(hero.text.left + hero.text.width <= 1920 - 64, `${id}: text on screen`);
      // channel 40, title, details 48, description 48, buttons 96
      const t = hero.text;
      const needed = 40 + 24 + t.lines * (t.title + 8) + 48 + (t.desc ? 48 : 0) + 96;
      assert.ok(t.bottomAt - needed >= 0, `${id}: the longest text fits (${needed} of ${t.bottomAt})`);
    }
    const css = newDesignCss(design);
    const moved = /player#player-container \{\s*transform: translateX\((\d+)px\) translateY\((\d+)px\) scaleX\(([\d.]+)\)/.exec(css);
    if (!hero.art) {
      assert.equal(moved, null, `${id}: the preview stays in its tile`);
      continue;
    }
    const box = artBox(hero);
    assert.deepEqual(moved.slice(1).map(Number), [box.x, box.y, hero.art.scale]);
    assert.ok(box.x + box.width <= 1920, `${id}: picture on screen`);
    // A preview larger than the area is cut off at its bottom edge, never over the grid.
    const clip = Number(/clip-path: inset\(0px 0px (\d+)px 0px\)/.exec(css)[1]);
    assert.equal(clip, box.clipBottom);
    const end = box.y + (1080 - clip) * hero.art.scale;
    assert.ok(end <= hero.height, `${id}: preview ends at ${end}px`);
    if (clip) assert.ok(end > hero.height - 1);
    if (design.own) {
      // The preview plays exactly where the drawing leaves room for it.
      const own = /\.o-art \{ left: (\d+)px; top: (\d+)px; width: ([\d.]+)px; height: ([\d.]+)px; \}/.exec(ownScreenCss(design));
      assert.deepEqual(own.slice(1).map(Number), [box.x, box.y, box.width, box.height], id);
    }
    if (hero.text && !hero.art.fade) {
      const apart = hero.text.left >= box.x + box.width || hero.text.left + hero.text.width <= box.x;
      assert.ok(apart, `${id}: text next to an unshaded picture, not on it`);
    }
  }
});

test('every design: readable text, one accent, and only its own rules', () => {
  const lum = (hex) => {
    const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  assert.equal(new Set(DESIGNS.map((d) => d.id)).size, 6);
  for (const design of DESIGNS) {
    const c = design.pages || design.tokens;
    for (const k of [design.tokens, c]) {
      assert.ok(contrast(k.text, k.bg) >= 7, `${design.id}: text`);
      assert.ok(contrast(k.text2, k.bg) >= 4.5, `${design.id}: second text`);
      assert.ok(contrast(k.text3, k.bg) >= 3.5, `${design.id}: third text ${contrast(k.text3, k.bg)}`);
      assert.ok(contrast(k.onAccent, k.accent) >= 3, `${design.id}: button label ${contrast(k.onAccent, k.accent)}`);
    }
    const css = newDesignCss(design).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /undefined|NaN|null|\[object/);
    assert.equal(css.split('{').length, css.split('}').length);
    assert.equal((css.match(new RegExp(c.accent, 'g')) || []).length, 3, `${design.id}: accent on Play, Subscribe and live only`);
    for (const rule of css.split('}')) {
      const selector = rule.split('{')[0].trim();
      if (!selector) continue;
      for (const part of selector.split(/,(?![^(]*\))/)) assert.match(part.trim(), /^(html\.tt-nd|#tt-nd-(hero|player))/, `${design.id}: ${part}`);
    }
  }
  assert.equal(designById('something else').id, 'spotlight');
  assert.equal(designById(undefined).id, 'spotlight');
});

test('our layers stay under YouTube\'s menus and messages (z-index 97 and up)', () => {
  for (const [, z] of newDesignCss().matchAll(/z-index: (\d+)/g)) assert.ok(Number(z) < 97, z);
  assert.match(src('features/designPicker.js'), /z-index:96;/);
});

test('the design menu: one row per design plus the original, each with its own texts, shown by the preview', () => {
  const settings = src('ui/settings.js');
  assert.match(settings, /writes: \{ newDesign: true, designStyle: id \}/);
  assert.match(settings, /writes: \{ newDesign: false \}/);
  assert.match(src('config.js'), /designStyle: 'spotlight',/);
  assert.equal(SETTINGS_ORDER[1], 'designs');
  const names = [];
  for (const id of [...DESIGNS.map((d) => d.id), 'original']) {
    const texts = en.newDesign.picker[id];
    assert.ok(texts && texts.name && texts.short && texts.long, id);
    names.push(texts.name);
  }
  // The preview finds the focused row by how its text starts, so no name may start with another one.
  for (const a of names) for (const b of names) assert.ok(a === b || !a.startsWith(b), `${a} / ${b}`);
  assert.doesNotMatch(src('features/designPicker.js'), /innerHTML/);
});

test('every icon in our menus and buttons is one YouTube has (an unknown one leaves a gap)', () => {
  const known = new Set(JSON.parse(src('tests/fixtures/youtube-icons.json')));
  for (const file of ['ui/settings.js', 'ui/settingsLayout.js', 'ui/customUI.js', 'features/updater.js']) {
    for (const [, icon] of src(file).matchAll(/(?:icon|iconType|secondaryIcon)\s*:\s*[^,}\n]*?'([A-Z0-9_]{2,})'/g)) assert.ok(known.has(icon), `${file}: ${icon}`);
  }
  for (const name of ["'NOT_INTERESTED',", "'SYNC')"]) {
    assert.ok(src('ui/customUI.js').includes(name) || src('ui/customGuideAction.js').includes(name), name);
  }
});

test('menu: Shorts and topic pages go, Search, Home, Subscriptions, Library and channels stay', () => {
  for (const key of ['shorts', 'FEshorts', 'FEtopics_music', 'FEtopics_live', 'FEtopics_gaming', 'FEtopics_sports']) {
    assert.ok(hiddenByNewDesign(key), key);
  }
  for (const key of ['search', 'FEwhat_to_watch', 'FEtopics', 'FEsubscriptions', 'FElibrary', 'UCabc', null]) {
    assert.ok(!hiddenByNewDesign(key), String(key));
  }
  assert.match(src('ui/customGuideAction.js'), /newDesign && hiddenByNewDesign\(key\)/);
});

test('SponsorBlock: every segment is drawn on the bar, the minimum length only limits skipping', () => {
  const code = src('features/sponsorblock.js');
  assert.match(code, /this\.allSegments = result\.segments/);
  assert.match(code, /this\.segments = filterShortSegments\(this\.allSegments/);
  assert.match(code, /this\.allSegments\.forEach/);
  assert.doesNotMatch(code, /All segments shorter than the minimum length/);
});

test('the home grid is applied after TizenTube\'s own filters, previews and menus', () => {
  const code = src('features/adblock.js');
  const at = code.indexOf('applyNewDesign(r);');
  assert.ok(at > code.indexOf('gridContinuation?.items'), 'after grid continuation handling');
  assert.ok(at > code.indexOf('processShelves(r.continuationContents.sectionListContinuation.contents)'));
});

test('a side panel (long-press menu, settings) keeps the featured picture and hides the buttons it covers; the hero is gone off the home page', () => {
  const css = newDesignCss();
  assert.doesNotMatch(css, /tt-nd-panel #tt-nd-hero \.tt-nd-hero-art/);
  assert.match(css, /tt-nd-panel #tt-nd-hero \.tt-nd-hero-actions/);
  assert.match(css, /html\.tt-nd:not\(\.tt-nd-home\) #tt-nd-hero \{ display: none; \}/);
  const code = src('features/newDesign.js');
  assert.match(code, /closest\(active, 'YTLR-OVERLAY-PANEL-RENDERER'\)/);
});

test('switching the design reloads a home page that is on screen, so it changes at once', () => {
  const code = src('features/newDesign.js');
  assert.match(code, /const onHome = hashIsHome\(\);[\s\S]*SOFT_RELOAD_PAGE/);
});

test('no like or dislike count under the thumbs, with the design on or off', () => {
  assert.match(src('ui/ui.css'), /ytlr-like-button-renderer yt-formatted-string \{ display: none !important; \}/);
});

test('player buttons have no circles around the icons, and the comments panel keeps its inside width', () => {
  const css = newDesignCss();
  assert.ok(!/transport-controls[^{]*\{[^}]*border: 1px/.test(css), 'no ring on player buttons');
  assert.match(css, /\[idomkey="transport-controls"\] yt-button-container:not\(\.zylon-focus\) \{\s*background-color: transparent !important; border: 0 !important;/);
  const panel = /ytlr-animated-overlay > div:last-child \{([^}]*)\}/.exec(css)[1];
  assert.ok(!/border|box-sizing|padding|width/.test(panel), 'only the colour changes: ' + panel);
});

test('two designs have a layout of their own; YouTube\'s page is hidden but never removed, so it keeps the focus', () => {
  const own = DESIGNS.filter((d) => d.own);
  assert.deepEqual(own.map((d) => d.id), ['paper', 'zap']);
  for (const design of own) {
    const css = newDesignCss(design);
    assert.match(css, /tt-nd-home ytlr-grid-renderer \{ opacity: 0 !important; \}/);
    assert.match(css, /ytlr-guide-response \{ opacity: 0 !important; \}/);
    // The way back to YouTube's own menu when ours cannot be drawn.
    assert.match(css, /tt-nd-rawmenu ytlr-guide-response \{ opacity: 1 !important; \}/);
    assert.doesNotMatch(css, /ytlr-(grid-renderer|guide-response)[^{]*\{[^}]*(display: none|visibility: hidden)/);
    const drawn = ownScreenCss(design).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(drawn, /undefined|NaN|gradient|box-shadow/);
    for (const rule of drawn.split('}')) {
      const selector = rule.split('{')[0].trim();
      if (selector) for (const part of selector.split(',')) assert.ok(part.trim().startsWith(`.tt-own-${design.id}`), part);
    }
  }
  for (const design of DESIGNS.filter((d) => !d.own)) assert.doesNotMatch(newDesignCss(design), /tt-nd-menu|tt-nd-own/);
});

test('own layouts: arrow keys always bring YouTube\'s focus to the chosen video', () => {
  const press = (at, key) => (key === 40 ? (at < 0 ? 0 : at + 3) : key === 38 ? at - 3 : key === 39 ? at + 1 : at - 1);
  for (let from = -1; from < 24; from++) {
    for (let to = 0; to < 24; to++) {
      let at = from;
      let n = 0;
      for (let key = stepKey(at, to); key; key = stepKey(at, to)) {
        // Left from the first column would open the menu, right from the last does nothing.
        if (key === 37) assert.ok(at % 3 > 0);
        if (key === 39) assert.ok(at % 3 < 2);
        at = press(at, key);
        assert.ok(++n < 15, `${from} to ${to}`);
      }
      assert.equal(at, to);
    }
  }
});

test('newspaper list: the chosen title is always in view, without empty rows', () => {
  for (const count of [1, 5, 7, 8, 40]) {
    for (let sel = 0; sel < count; sel++) {
      const first = firstRow(sel, count, PAPER_ROWS);
      assert.ok(first >= 0 && sel >= first && sel < first + PAPER_ROWS);
      if (count >= PAPER_ROWS) assert.ok(first + PAPER_ROWS <= count);
    }
  }
});

test('the still picture stays until the preview really plays, and a leftover player is never shown', () => {
  for (const design of DESIGNS) {
    const css = newDesignCss(design);
    assert.match(css, /html\.tt-nd-playing #tt-nd-hero \.tt-nd-hero-art \{ opacity: 0; \}/);
    assert.match(css, /html\.tt-nd\.tt-nd-novideo ytlr-player#player-container \{ opacity: 0 !important; \}/);
  }
  const code = src('features/newDesign.js');
  assert.match(code, /const playing = on && videoRuns && \(!shownInfo \|\| plays\(shownInfo\.id\)\);/, 'and only the video it belongs to');
  assert.match(src('features/ownScreen.js'), /ctx\.playing\(info\.id\) && ctx\.focus\(\)\.index === sel/);
  assert.match(code, /'playing', 'pause', 'ended', 'emptied', 'error'/);
});

test('white text on a channel banner is readable, and the chosen video survives a visit to another page', () => {
  assert.match(newDesignCss(DESIGNS[0]), /ytlr-surface-page\[style\*="url\("\] \{ background-color: #555 !important; background-blend-mode: multiply/);
  const code = src('features/ownScreen.js');
  assert.match(code, /if \(!visible \|\| leaving\) return;/);
  assert.match(code, /if \(!show\) \{\s+stop\(\);\s+comeBack = true;/);
});

test('our layer in the player never shades the title it lies on top of', () => {
  for (const design of DESIGNS) {
    const css = newDesignCss(design);
    const layer = /#tt-nd-player \{(\s*display: block;[^}]*)\}/.exec(css)[1];
    assert.match(layer, /height: 136px/, design.id);
    if (design.player.place !== 'top') continue;
    assert.doesNotMatch(layer, /background/, design.id);
    assert.match(css, /ytlr-watch-default:before \{[^}]*z-index: -1/, design.id);
  }
});

test('accent colours: readable on every design, the same object every time, unknown ones change nothing', () => {
  for (const design of DESIGNS) {
    assert.equal(withAccent(design, 'auto'), design);
    assert.equal(withAccent(design, 'nope'), design);
    for (const accent of ACCENTS) {
      const made = withAccent(design, accent.id);
      assert.equal(made, withAccent(design, accent.id));
      assert.equal(made.id, design.id);
      for (const c of [made.tokens, made.pages].filter(Boolean)) {
        assert.ok(contrast(c.accent, c.onAccent) >= 4.5, `${design.id} ${accent.id}: text on the accent`);
        assert.ok(contrast(c.accent, c.bg) >= 3, `${design.id} ${accent.id}: accent on the page ${contrast(c.accent, c.bg)}`);
      }
      // On paper the accent is also a text colour.
      if (design.own === 'paper') assert.ok(contrast(made.tokens.accent, made.tokens.bg) >= 4.5, accent.id);
      assert.ok(newDesignCss(made).includes(made.tokens.accent) || !design.hero.buttons);
      assert.ok(en.newDesign.accent[accent.id]);
    }
  }
});

test('night in the evening: from the chosen hour until seven, and off by default', () => {
  const at = (h) => new Date(2026, 0, 5, h, 30);
  assert.deepEqual([21, 22, 23, 0, 6, 7, 12].map((h) => isNight('22', at(h))), [false, true, true, true, true, false, false]);
  for (const from of ['off', undefined, '5', '']) assert.equal(isNight(from, at(23)), false);
  assert.match(src('config.js'), /designAccent: 'auto',/);
  assert.match(src('config.js'), /nightDesign: 'off',/);
});

test('the like count is taken out of the description panel; views and date stay', () => {
  const panel = (factoid) => ({ engagementPanels: [{}, { engagementPanelSectionListRenderer: { content: { structuredDescriptionContentRenderer: { items: [{ videoDescriptionHeaderRenderer: { factoid } }] } } } }] });
  const left = (r) => r.engagementPanels[1].engagementPanelSectionListRenderer.content.structuredDescriptionContentRenderer.items[0].videoDescriptionHeaderRenderer.factoid;
  const full = panel(['likes', 'views', 'date']);
  assert.equal(removeLikeCount(full), true);
  assert.deepEqual(left(full), ['views', 'date']);
  assert.equal(removeLikeCount(full), false);
  assert.deepEqual(left(full), ['views', 'date']);
  for (const odd of [null, {}, { engagementPanels: [null] }]) assert.equal(removeLikeCount(odd), false);
});

test('own layouts know how far a video was watched', () => {
  const tile = (n) => ({ tileRenderer: { header: { tileHeaderRenderer: { thumbnailOverlays: [{ thumbnailOverlayResumePlaybackRenderer: { percentDurationWatched: n } }] } } } });
  assert.equal(watchedShare(tile(42)), 42);
  assert.equal(watchedShare(tile('130')), 100);
  for (const odd of [tile('x'), tile(-3), {}, null]) assert.equal(watchedShare(odd), 0);
});

test('a tile keeps its picture until a video really plays (no black tile while a preview loads)', () => {
  for (const design of DESIGNS) assert.match(newDesignCss(design), /html\.tt-nd:not\(\.tt-nd-runs\) \.fade-out-during-inline \{ opacity: 1 !important; \}/);
  assert.match(src('features/newDesign.js'), /setClass\(RUNS, videoRuns && isOn\);/);
});

test('SponsorBlock segments stay on the bar while seeking', () => {
  const code = src('features/sponsorblock.js');
  assert.match(code, /=== 'false' && !progressBar\.classList\.contains\('zylon-focus'\)/);
  assert.match(code, /attributeFilter: \['hybridnavfocusable', 'class'\]/);
});

test('Zapping: the banner goes quiet by itself, and channel keys belong to the TV elsewhere', () => {
  const calls = [];
  globalThis.window = { tizen: { tvinputdevice: { registerKey: (k) => calls.push('+' + k), unregisterKey: (k) => calls.push('-' + k) } } };
  try {
    useChannelKeys('home', true);
    useChannelKeys('chapters', true);
    useChannelKeys('home', false);
    assert.deepEqual(calls, ['+ChannelUp', '+ChannelDown'], 'still used by the player');
    useChannelKeys('chapters', false);
    useChannelKeys('chapters', false);
    assert.deepEqual(calls.slice(2), ['-ChannelUp', '-ChannelDown']);
  } finally {
    delete globalThis.window;
  }
  assert.match(src('ui/ownView.js'), /o-quiet/);
});

test('turning the design off takes its own elements away, not just its stylesheet', () => {
  assert.match(src('features/newDesign.js'), /\[heroEl, document\.getElementById\('tt-nd-top'\), playerEl\]\.forEach/);
});

test('picking a colour in the evening does not undo a design picked by hand', () => {
  assert.match(src('features/newDesign.js'), /if \(event\.detail\.key !== 'designAccent'\) nightSkipped = event\.detail\.key === 'designStyle';/);
});

test('odd data from YouTube never throws: one strange item must not cost the whole page', () => {
  const odd = [null, 0, '', [], {}, { engagementPanels: {} }, { engagementPanels: [null, { engagementPanelSectionListRenderer: { content: { structuredDescriptionContentRenderer: { items: {} } } } }] },
    { tileRenderer: { contentId: 'x', metadata: { tileMetadataRenderer: { lines: {} } }, header: { tileHeaderRenderer: { thumbnailOverlays: {} } } } },
    { lockupViewModel: { contentId: 'x', contentImage: { thumbnailViewModel: { overlays: 'x' } }, metadata: { lockupMetadataViewModel: { metadata: { contentMetadataViewModel: { metadataRows: {} } } } } } }];
  for (const value of odd) for (const f of [heroInfo, watchedShare, removeLikeCount]) assert.doesNotThrow(() => f(value), JSON.stringify(value));
});

test('a translation that arrives late rebuilds what is on screen', () => {
  let calls = 0;
  onDictionary(() => { calls++; });
  setDictionary({ common: { back: 'Terug' } }, 'nl');
  assert.equal(calls, 1);
  setDictionary(null);
  setDictionary(null);
  assert.equal(calls, 2, 'no change, no rebuild');
  assert.match(src('features/newDesign.js'), /onDictionary\(relabel\);/);
});

test('the featured video is always one that is on the page', () => {
  const code = src('features/newDesign.js');
  assert.equal((code.match(/if \(!stillListed\(shownId\)\) showHero\(/g) || []).length, 2);
});

test('home is only loaded a second time at startup when the first one missed the filters', () => {
  assert.match(src('ui/ui.js'), /if \(filtered\.page\) return;\s*resolveCommand\(\{[^}]*SOFT_RELOAD_PAGE/);
  assert.match(src('features/adblock.js'), /applyNewDesign\(r\);\n\s*if \(r\?\.contents\?\.tvBrowseRenderer\) filtered\.page = true;/);
});

test('player icons without fills get a dark ground, and search titles look like the ones on home', () => {
  const css = newDesignCss(DESIGNS[0]);
  assert.match(css, /ytlr-watch-default > \[idomkey="shadow"\] \{[^}]*rgba\(0,0,0,\.84\) 760px/);
  assert.match(css, /html\.tt-nd yt-button-container \{ box-shadow: none !important; \}/);
  const size = (selector) => /font-size: (\d+)px/.exec(css.slice(css.indexOf(selector)))[1];
  assert.equal(size('ytlr-tile-metadata-renderer > div:first-child yt-formatted-string'), size('yt-lockup-metadata-view-model > yt-core-attributed-string:first-child'));
});

test('back from a submenu of the settings, the featured area is there again', () => {
  assert.match(src('features/newDesign.js'), /if \(inPanel && hasClass\(HERO\) && !hasClass\(BELOW\)\) setClass\(HERO_VISIBLE, true\);\s+setClass\(PANEL/);
});

test('the player layer stays off the end screen, where the controls have no size', () => {
  assert.match(src('features/newDesign.js'), /opacityOf\(controls\) > 0\.5 && \(!buttons \|\| buttons\.offsetWidth > 0\)/);
});

test('the chapter name goes away together with the progress bar', () => {
  assert.match(src('features/newDesign.js'), /const bar = progress && opacityOf\(progress\) > 0\.5 \?/);
});

test('a button inside a tile ("Play all") keeps YouTube\'s own text colour, dark on the light focus fill', () => {
  for (const design of DESIGNS) assert.match(newDesignCss(design), /ytlr-tile-metadata-renderer > div:first-child yt-button-container yt-formatted-string \{ color: inherit !important; \}/);
});
