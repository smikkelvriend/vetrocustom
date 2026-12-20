import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hiddenByNewDesign } from '../utils/guideEntry.js';
import { SETTINGS_ORDER } from '../ui/settingsOrder.js';
import { newDesignCss, TOKENS, HERO } from '../ui/newDesignStyle.js';
import { MENUS } from '../ui/settingsLayout.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the new design is on by default and its switch back to the original is the first entry of the settings menu', () => {
  assert.match(src('config.js'), /newDesign: true,/);
  assert.match(src('ui/settings.js'), /id: 'design',\n\s*name: t\('settings\.options\.misc\.options\.newDesign'\),\n\s*icon: 'TV',\n\s*value: 'newDesign'/);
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

test('the featured area and the moved preview line up', () => {
  assert.equal(HERO.artWidth, 1920 * HERO.artScale);
  assert.equal(HERO.artHeight, 1080 * HERO.artScale);
  // The preview is larger than the area and is cut off exactly at its bottom edge, never over the grid.
  const clip = Number(/clip-path: inset\(0px 0px (\d+)px 0px\)/.exec(newDesignCss())[1]);
  const visible = (1080 - clip) * HERO.artScale;
  assert.ok(visible <= HERO.height && visible > HERO.height - 1, `preview ends at ${visible}px`);
  // first-row thumbnails start at 210 px without the shift; they must stay below the featured area
  assert.ok(210 + HERO.gridShift >= HERO.height, 'grid clears the featured area');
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
  assert.match(code, /\(this\.allSegments \|\| this\.segments\)\.forEach/);
  assert.doesNotMatch(code, /All segments shorter than the minimum length/);
});

test('the home grid is applied after TizenTube\'s own filters, previews and menus', () => {
  const code = src('features/adblock.js');
  const at = code.indexOf('applyNewDesign(r);');
  assert.ok(at > code.indexOf('gridContinuation?.items'), 'after grid continuation handling');
  assert.ok(at > code.indexOf('processShelves(r.continuationContents.sectionListContinuation.contents)'));
});

test('a side panel (long-press menu, settings) only hides the featured picture; the hero is gone off the home page', () => {
  const css = newDesignCss();
  assert.match(css, /html\.tt-nd\.tt-nd-panel #tt-nd-hero \.tt-nd-hero-art/);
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
