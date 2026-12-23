import test from 'node:test';
import assert from 'node:assert/strict';
import {
  browseIdOf, browseIdFromHash, isHomeBrowseId, isGridVideo, collectVideos, homeToGrid, continuationToGrid,
  heroInfo, cellIndex, remOf, GRID_COLUMNS, descriptionUnder,
} from '../utils/newDesignHome.js';

const video = (id, extra = {}) => ({
  tileRenderer: {
    style: 'TILE_STYLE_YTLR_DEFAULT',
    contentType: 'TILE_CONTENT_TYPE_VIDEO',
    contentId: id,
    onSelectCommand: { watchEndpoint: { videoId: id } },
    metadata: { tileMetadataRenderer: { title: { simpleText: `Title ${id}` }, lines: [] } },
    ...extra,
  },
});
const short = (id) => ({ tileRenderer: { style: 'TILE_STYLE_YTLR_SHORTS', contentType: 'TILE_CONTENT_TYPE_VIDEO', contentId: id, onSelectCommand: { reelWatchEndpoint: { videoId: id } } } });
const playlist = (id) => ({ tileRenderer: { contentType: 'TILE_CONTENT_TYPE_PLAYLIST', contentId: id, onSelectCommand: { watchEndpoint: { videoId: 'x', playlistId: id } } } });
const lockup = (id, type = 'LOCKUP_CONTENT_TYPE_VIDEO') => ({ lockupViewModel: { contentId: id, contentType: type } });
const shelf = (items, type) => ({ shelfRenderer: { tvhtml5ShelfRendererType: type, content: { horizontalListRenderer: { items } } } });
const tracking = (id) => ({ serviceTrackingParams: [{ service: 'GFEEDBACK', params: [{ key: 'browse_id', value: id }] }] });
const homeResponse = (sections, continuations) => ({
  responseContext: tracking('FEwhat_to_watch'),
  contents: { tvBrowseRenderer: { content: { tvSurfaceContentRenderer: {
    header: { tvSurfaceHeaderRenderer: { title: { simpleText: 'Home' } } },
    content: { sectionListRenderer: { contents: sections, continuations } },
  } } } },
});

test('home pages are recognised by browse id, test ids only when given', () => {
  assert.equal(browseIdOf({ responseContext: tracking('FEtopics') }), 'FEtopics');
  assert.equal(browseIdOf({}), null);
  assert.ok(isHomeBrowseId('FEwhat_to_watch'));
  assert.ok(isHomeBrowseId('FEtopics'));
  assert.ok(!isHomeBrowseId('FEtopics_gaming'));
  assert.ok(isHomeBrowseId('FEtopics_gaming', ['FEtopics_gaming']));
  assert.ok(!isHomeBrowseId(null));
});

test('the browse id is read from the app address', () => {
  assert.equal(browseIdFromHash('#/browse?c=FEtopics_gaming'), 'FEtopics_gaming');
  assert.equal(browseIdFromHash('#/browse?foo=1&c=FEwhat_to_watch&x=2'), 'FEwhat_to_watch');
  assert.equal(browseIdFromHash(''), '');
  assert.equal(browseIdFromHash('#/'), '');
  assert.equal(browseIdFromHash('#/watch?v=abc'), null);
  // The start page with parameters YouTube adds on launch is still the start page.
  assert.equal(browseIdFromHash('#/?launch=menu&additionalDataUrl=x'), '');
  assert.equal(browseIdFromHash('#?x=1'), '');
  assert.equal(browseIdFromHash('#/search?q=a'), null);
  assert.equal(browseIdFromHash('#/browse?c=FElibrary'), 'FElibrary');
});

test('only regular videos and live streams go into the grid: no Shorts, playlists or channels', () => {
  assert.ok(isGridVideo(video('a')));
  assert.ok(isGridVideo(lockup('b')));
  assert.ok(!isGridVideo(short('c')));
  assert.ok(!isGridVideo(playlist('d')));
  assert.ok(!isGridVideo(lockup('e', 'LOCKUP_CONTENT_TYPE_SHORT')));
  assert.ok(!isGridVideo(lockup('f', 'LOCKUP_CONTENT_TYPE_PLAYLIST')));
  assert.ok(!isGridVideo({ searchBarRenderer: {} }));
  assert.ok(!isGridVideo(null));
});

test('videos are collected from all shelves in order, once each, skipping Shorts shelves', () => {
  const sections = [
    { searchBarRenderer: {} },
    shelf([video('a'), short('s1'), video('b')]),
    shelf([short('s2'), short('s3')], 'TVHTML5_SHELF_RENDERER_TYPE_SHORTS'),
    { feedNudgeRenderer: {} },
    shelf([video('b'), playlist('p'), video('c'), lockup('d')]),
  ];
  assert.deepEqual(collectVideos(sections).map((i) => i.tileRenderer?.contentId ?? i.lockupViewModel.contentId), ['a', 'b', 'c', 'd']);
});

test('the home response becomes one grid with the list continuations, and the page title goes', () => {
  const continuations = [{ nextContinuationData: { continuation: 'tok1' } }];
  const r = homeResponse([shelf([video('a'), video('b')]), shelf([video('c'), short('s')])], continuations);
  const items = homeToGrid(r);
  assert.equal(items.length, 3);
  const surface = r.contents.tvBrowseRenderer.content.tvSurfaceContentRenderer;
  assert.deepEqual(Object.keys(surface.content), ['gridRenderer']);
  assert.equal(surface.content.gridRenderer.items.length, 3);
  assert.deepEqual(surface.content.gridRenderer.continuations, continuations);
  assert.equal(surface.header, undefined);
});

test('a home page with too few videos (guest sign-in page, error) is left alone', () => {
  const r = homeResponse([{ searchBarRenderer: {} }, { feedNudgeRenderer: {} }]);
  const before = JSON.stringify(r);
  assert.equal(homeToGrid(r), null);
  assert.equal(JSON.stringify(r), before);
  assert.equal(homeToGrid({}), null);
});

test('lockup items (newer layout, drawn by the same grid) go into the grid too', () => {
  const r = homeResponse([shelf([video('a'), lockup('b'), lockup('c', 'LOCKUP_CONTENT_TYPE_SHORT'), video('d')])]);
  const items = homeToGrid(r);
  assert.equal(items.length, 3);
  assert.ok(items[1].lockupViewModel);
});

test('"load more" shelves become a grid continuation without videos already shown', () => {
  const seen = new Set(['a']);
  const r = { continuationContents: { sectionListContinuation: {
    contents: [shelf([video('a'), video('x'), short('s')]), shelf([video('y')])],
    continuations: [{ nextContinuationData: { continuation: 'tok2' } }],
  } } };
  const items = continuationToGrid(r, seen);
  assert.equal(items.length, 2);
  assert.deepEqual(Object.keys(r.continuationContents), ['gridContinuation']);
  assert.deepEqual(r.continuationContents.gridContinuation.continuations, [{ nextContinuationData: { continuation: 'tok2' } }]);
  assert.ok(seen.has('x') && seen.has('y'));
  assert.equal(continuationToGrid({ continuationContents: { gridContinuation: {} } }, seen), null);
});

test('the last page of "load more" has no continuation, so the grid stops asking', () => {
  const r = { continuationContents: { sectionListContinuation: { contents: [shelf([video('z')])] } } };
  continuationToGrid(r, new Set());
  assert.equal(r.continuationContents.gridContinuation.continuations, undefined);
});

test('hero text from a tile with one line per fact', () => {
  const item = video('a', {
    metadata: { tileMetadataRenderer: { title: { simpleText: 'Big video' }, lines: [
      { lineRenderer: { items: [{ lineItemRenderer: { text: { simpleText: 'Channel' } } }] } },
      { lineRenderer: { items: [
        { lineItemRenderer: { text: { simpleText: '7.5M views' } } },
        { lineItemRenderer: { text: { simpleText: '•' } } },
        { lineItemRenderer: { text: { simpleText: '10 hours ago' } } },
      ] } },
    ] } },
    header: { tileHeaderRenderer: { thumbnailOverlays: [{ thumbnailOverlayTimeStatusRenderer: { style: 'DEFAULT', text: { simpleText: '15:00' } } }] } },
  });
  assert.deepEqual(heroInfo(item), { id: 'a', command: { watchEndpoint: { videoId: 'a' } }, title: 'Big video', channel: 'Channel', details: '7.5M views · 10 hours ago', live: false, duration: '15:00', watched: 0 });
});

test('hero text from a tile with everything on one line uses the spoken labels', () => {
  const item = video('b', {
    metadata: { tileMetadataRenderer: { title: { simpleText: 'Live show' }, lines: [{ lineRenderer: { items: [
      { lineItemRenderer: { text: { simpleText: 'Channel' } } },
      { lineItemRenderer: { text: { simpleText: ' \u00a0 ' } } },
      { lineItemRenderer: { icon: { iconType: 'PLAY_ARROW_OUTLINED' } } },
      { lineItemRenderer: { text: { simpleText: '7.5M', accessibility: { accessibilityData: { label: '7.5 million views' } } } } },
      { lineItemRenderer: { text: { simpleText: '10h ago', accessibility: { accessibilityData: { label: '10 hours ago' } } } } },
    ] } }] } },
    header: { tileHeaderRenderer: { thumbnailOverlays: [{ thumbnailOverlayTimeStatusRenderer: { style: 'LIVE', text: { simpleText: 'LIVE' } } }] } },
  });
  const info = heroInfo(item);
  assert.equal(info.channel, 'Channel');
  assert.equal(info.details, '7.5 million views · 10 hours ago');
  assert.equal(info.live, true);
  assert.equal(info.duration, '');
});

test('hero text from a lockup item', () => {
  const item = { lockupViewModel: {
    contentId: 'k', contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
    rendererContext: { commandContext: { onTap: { innertubeCommand: { watchEndpoint: { videoId: 'k' } } } } },
    contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: { badges: [{ thumbnailBadgeViewModel: { text: '28:17' } }] } }] } },
    metadata: { lockupMetadataViewModel: { title: { content: 'A game' }, metadata: { contentMetadataViewModel: { metadataRows: [
      { metadataParts: [{ text: { content: 'SMii7Y' } }] },
      { metadataParts: [{ text: { content: '582K views' } }, { text: { content: '7 hours ago' } }] },
    ] } } } },
  } };
  assert.deepEqual(heroInfo(item), { id: 'k', command: { watchEndpoint: { videoId: 'k' } }, title: 'A game', channel: 'SMii7Y', details: '582K views · 7 hours ago', live: false, duration: '28:17', watched: 0 });
});

test('grid cells map to the right video', () => {
  assert.equal(GRID_COLUMNS, 3);
  assert.equal(cellIndex(0, 0), 0);
  assert.equal(cellIndex(2, 0), 2);
  assert.equal(cellIndex(1, 3), 10);
  assert.equal(cellIndex(-1, 0), -1);
  assert.equal(remOf('position: absolute; transform: translateX(29.5rem); transition: none;'), 29.5);
  assert.equal(remOf('transform: translateY(22.25rem)'), 22.25);
  assert.equal(remOf('width: 22rem'), null);
});

import { parseWatchNext, shortDescription } from '../utils/newDesignHome.js';
import { readFileSync as readFixture } from 'node:fs';

test('the hero reads channel, avatar, subscribers, channel link, description and comment count from a real /next response', () => {
  const r = JSON.parse(readFixture(new URL('./fixtures/watchNext.json', import.meta.url), 'utf8'));
  const d = parseWatchNext(r);
  assert.equal(d.channel, 'SMii7Y');
  assert.match(d.avatar, /^https:\/\/yt3\.ggpht\.com\/.*s88/);
  assert.equal(d.subscribers, '9.17M subscribers');
  assert.equal(d.channelId, 'UCzXwjTI6c6mVn6oui_p6oiw');
  assert.ok(d.channelEndpoint.browseEndpoint);
  assert.equal(d.comments, '1.8K');
  assert.ok(d.description.startsWith('Dumpster Gang is a game'), d.description);
  assert.doesNotMatch(d.description, /https?:|MERCH/);
  assert.ok(d.description.length <= 171);
  assert.ok(!('likes' in d), 'never the like count');
  assert.equal(parseWatchNext({}), null);
  assert.equal(parseWatchNext(null), null);
});

test('the short description skips links and promotion lines and is cut on a word', () => {
  assert.equal(shortDescription('Hello world.\nSecond line.\n\nhttps://x.y'), 'Hello world. Second line.');
  assert.equal(shortDescription('https://shop.example\nSubscribe @me\nReal text here'), 'Real text here');
  assert.equal(shortDescription('Other channels:\nReal text here'), 'Real text here');
  const long = shortDescription('word '.repeat(80));
  assert.ok(long.endsWith('…') && long.length <= 171, long);
  assert.equal(shortDescription(''), '');
});

import { unsubscribedLabelOf } from '../utils/newDesignHome.js';

test('the subscribe button label for "not subscribed" comes from the watch response', () => {
  const r = JSON.parse(readFixture(new URL('./fixtures/watchNext.json', import.meta.url), 'utf8'));
  assert.equal(unsubscribedLabelOf(r), 'Subscribe');
  assert.equal(unsubscribedLabelOf({ contents: { x: { subscribeButtonRenderer: { subscribed: true, buttonText: { simpleText: 'Subscribed' } } } } }), '');
  assert.equal(unsubscribedLabelOf({}), '');
});

test('tile metadata: channel on its own line, then views · age (spoken age)', async () => {
  const { twoLineMetadata } = await import('../utils/newDesignHome.js');
  const t = (simpleText, label) => ({ lineItemRenderer: { text: label ? { simpleText, accessibility: { accessibilityData: { label } } } : { simpleText } } });
  const icon = { lineItemRenderer: { icon: { iconType: 'PLAY_ARROW_OUTLINED' } } };
  const item = { tileRenderer: { metadata: { tileMetadataRenderer: { lines: [{ lineRenderer: { items: [
    t('Foltyn'), t(' \u00a0 '), icon, t('585K', '585 thousand views'), t(' \u00a0 '), t('12h ago', '12 hours ago'),
  ] } }] } } } };
  assert.equal(twoLineMetadata(item), true);
  const lines = item.tileRenderer.metadata.tileMetadataRenderer.lines.map((l) => l.lineRenderer.items.map((p) => p.lineItemRenderer.icon ? '[icon]' : p.lineItemRenderer.text.simpleText).join(''));
  assert.deepEqual(lines, ['Foltyn', '[icon]585K · 12 hours ago']);
  // Left alone: already several lines, or no channel first.
  const two = { tileRenderer: { metadata: { tileMetadataRenderer: { lines: [{ lineRenderer: { items: [t('a')] } }, { lineRenderer: { items: [t('b')] } }] } } } };
  assert.equal(twoLineMetadata(two), false);
  const badgeFirst = { tileRenderer: { metadata: { tileMetadataRenderer: { lines: [{ lineRenderer: { items: [icon, t('LIVE'), t(' '), t('Chan')] } }] } } } };
  assert.equal(twoLineMetadata(badgeFirst), false);
  assert.equal(twoLineMetadata({ lockupViewModel: {} }), false);
});

test('a description that only repeats the title is not shown under it; promotion lines are skipped', () => {
  assert.equal(descriptionUnder('6 HOURS OF THE "BEST" MOMENTS!', '6 hours of the best moments'), '');
  assert.equal(descriptionUnder('A very long title that goes on', 'A very long title…'), '');
  assert.equal(descriptionUnder('Zombies', 'We play zombies tonight.'), 'We play zombies tonight.');
  assert.equal(descriptionUnder('Zombies', undefined), '');
  assert.equal(shortDescription('Send stuff to my PO BOX address! 1 Some St\nWe build a boat.'), 'We build a boat.');
  assert.equal(shortDescription('Today we subscribe to a magazine.'), 'Today we subscribe to a magazine.');
});
