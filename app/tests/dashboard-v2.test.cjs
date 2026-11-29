'use strict';
// The dashboard follows the recorded design system, names its panels for what they do and shows the Vetro icon.
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const root = path.resolve(__dirname, '..');
const html = require('../service/dashboard.js')();
const squash = t => t.replace(/\s+/g, '');

// design-system/tokens.css is the source; every token in its :root block is in the page, unchanged
const tokens = fs.readFileSync(path.join(root, 'design-system', 'tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rootBlock = /:root \{([\s\S]*?)\n\}/.exec(tokens)[1];
const pairs = rootBlock.split(';').map(x => x.trim()).filter(Boolean);
assert.ok(pairs.length > 40, 'the token block was read');
pairs.forEach(p => assert.ok(squash(html).includes(squash(p)), 'token missing from the dashboard: ' + p.slice(0, 50)));
assert.ok(squash(html).includes(squash('--vetro-duration-fast:0ms')), 'reduced motion is honoured');

// Navigation (Part C): nine groups of dashboard-layout.js, in its order, in one menu; each part of a group is a tab under the title.
// This block checked the old menu (Quick settings, Vetro UI, Shards, Remapper, then TV and Connections); it now checks the groups.
const nav = /<nav aria-label="Main">([\s\S]*?)<\/nav>/.exec(html)[1];
assert.deepEqual([...nav.matchAll(/data-nav-group="([\w-]+)"/g)].map(m => m[1]), ['launcher-home', 'picture-sound', 'privacy-ads', 'performance', 'remote', 'apps', 'shards', 'network', 'system']);
assert.match(nav, />Launcher &amp; Home<\/button>/);
assert.doesNotMatch(nav, /chip beta/);
assert.doesNotMatch(html, /<nav aria-label="TV">|<nav aria-label="Connections">|data-tab="/, 'the old menus are gone');
const visible = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/, '');
assert.doesNotMatch(visible, /Debloater/, 'no panel is still called Debloater');
assert.match(html, /remote:\['Remapper'/);
assert.match(html, /tvsettings:\['Settings and controls'/);
assert.doesNotMatch(html, /id="control"|id="diagnostics"|TV controls|aria-label="Monitor"/);
assert.match(html, /data-settings-group="keys"/);
assert.match(html, /<section id="q-system"[^\n]*id="downloadDiagnostics"/, 'the diagnostic report sits in System & maintenance, Updates and backup');
// Session history is a part of System & maintenance; the quiet button at the bottom of the menu leads there, with About Vetro under it
assert.match(html, /<div class="side-low"><button type="button" data-goto="system\/history" class="quiet"[\s\S]*?<button type="button" id="aboutBtn"/);
assert.match(html, /<dialog id="aboutDialog"[\s\S]*https:\/\/discord\.gg\/Pe9BmthUar[\s\S]*https:\/\/github\.com\/andrearicci93\/vetro"/);
// The photo is set when About opens (an inline JPEG decoded with every page load otherwise), with its size fixed beforehand.
assert.match(html, /<img class="about-photo" alt="Andrea Ricci" width="88" height="88">/);assert.doesNotMatch(html, /<img[^>]*src="data:image\/jpeg/, 'no inline photo in the markup');
assert.match(html, /var ABOUT_PHOTO="data:image\/jpeg;base64,/);assert.match(html, /ph\.setAttribute\('src',ABOUT_PHOTO\)/);
assert.match(html, /dns:\['DNS blocking'/);assert.doesNotMatch(html, /Domain blocking|domain blocking/);
assert.match(html, /apps:\['Apps and processes'/);
// The Control center's card keeps the name Task manager: the page of apps and processes must not share it.
assert.match(html, /tasks:\{name:'Task manager'/);
assert.doesNotMatch(html, /betaTag/);

// The icon: in the brand block, as the page icon, and served by the service
assert.match(html, /<link rel="icon" href="\/icon.png">/);
assert.match(html, /<div class="brand"><img src="\/icon.png"/);
// Cards with rounded corners never get a coloured top border (a thicker line on top makes ears at the corners)
assert.doesNotMatch(html, /border-top:\s*[2-9]px solid var\(--(accent|ok|warn|danger)/);
assert.doesNotMatch(html, /border-top-color/);

const handler = require('./service-harness.cjs')(root, {dependencies: {fs: fs}}).router;
const res = new Promise(resolve => {
  const req = new EventEmitter(); req.method = 'GET'; req.url = '/icon.png';
  let head, status;
  handler(req, {writeHead: (n, h) => { status = n; head = h; }, end: data => resolve({status, head, data})});
});
res.then(r => {
  assert.equal(r.status, 200);
  assert.equal(r.head['content-type'], 'image/png');
  assert.deepEqual(r.data, fs.readFileSync(path.join(root, 'icon.png')));
  assert.deepEqual([...r.data.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47], 'a real PNG');
// Markup hygiene: a replaced block once left half of the old Quick settings after the new one, which then showed on every page
{
  const body = html.slice(html.indexOf('<body'), html.indexOf('<script>'));
  const count = re => (body.match(re) || []).length;
  for (const tag of ['section', 'div', 'nav', 'aside', 'main', 'header', 'footer', 'details', 'table'])
    assert.equal(count(new RegExp('<' + tag + '\\b', 'g')), count(new RegExp('</' + tag + '>', 'g')), '<' + tag + '> tags are balanced');
  const ids = [...body.matchAll(/ id="([^"]+)"/g)].map(m => m[1]), dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dup, [], 'no id appears twice');
  // Every panel is a direct child of <main>'s page: a panel must never sit outside its own section
  // Part C: Quick settings is split into the q-* sections (System, Privacy, Performance, Apps, Network); they sit before the monitor.
  const quick = /(<section id="q-system"[\s\S]*?)<section id="dashboard"/.exec(body)[1];
  assert.ok(!/quick-layout|quick-column|Keep the TV as it is/.test(quick), 'no leftover of the old two-column Quick settings');
}
  console.log('PASS dashboard v2: design tokens, nav order, names, beta tag, Vetro icon');
}).catch(e => { console.error(e); process.exitCode = 1; });
