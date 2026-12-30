import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const bundle = new vm.Script(readFileSync(
    process.env.TIZENTUBE_TEST_BUNDLE || new URL('../../dist/userScript.js', import.meta.url),
    'utf8'
));

function eventTarget() {
    const listeners = new Map();
    return {
        addEventListener(type, listener) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(listener);
        },
        dispatch(type) {
            for (const listener of listeners.get(type) || []) listener();
        },
    };
}

function element() {
    return {
        ...eventTarget(),
        style: {},
        children: [],
        classList: { contains: () => false },
        appendChild(child) { this.children.push(child); },
        setAttribute() {},
    };
}

// Loads the shipped bundle into a fresh realm that records fetch() URLs and console.error calls.
function page(config = {}, extras = {}) {
    const document = {
        ...eventTarget(),
        readyState: 'complete',
        documentElement: element(),
        head: element(),
        body: extras.noBody ? null : element(),
        createElement: element,
        // core-js's Promise polyfill (Chrome 47 target) schedules microtasks with a text node.
        createTextNode: () => ({}),
        querySelector: () => null,
        getElementById: () => null,
    };
    const fetched = [];
    const errors = [];
    const context = vm.createContext({
        DOMException, // browsers have it; core-js's DOMException polyfill builds on the native one
        ...eventTarget(),
        atob, // browsers have these; a bare vm context does not
        btoa,
        document,
        navigator: {
            language: 'en-US',
            userAgent: extras.userAgent || 'Tizen',
            deviceMemory: extras.deviceMemory,
        },
        location: { hostname: 'www.youtube.com', href: 'https://www.youtube.com/tv', hash: '' },
        localStorage: extras.freshInstall ? {} : { 'ytaf-configuration': JSON.stringify(config) },
        console: { log() {}, info() {}, warn() {}, error(...args) { errors.push(args); } },
        setTimeout() {},
        setInterval() {},
        clearTimeout() {},
        clearInterval() {},
        fetch(url) { fetched.push(String(url)); return new Promise(() => {}); },
        MutationObserver: class { observe() {} },
        Element: class {},
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        CSS: { registerProperty() {} },
        getComputedStyle() { return { getPropertyValue: () => '' }; },
    });
    vm.runInContext('window = self = globalThis;', context);
    bundle.runInContext(context);
    return { context, fetched, errors };
}

function parse(context, value) {
    context.payload = JSON.stringify(value);
    return vm.runInContext('JSON.parse(payload)', context);
}

const shelf = (items, type) => ({ shelfRenderer: { tvhtml5ShelfRendererType: type, content: { horizontalListRenderer: { items } } } });
const tile = (contentId) => ({ tileRenderer: { contentId, onSelectCommand: { watchEndpoint: { videoId: contentId } } } });

test('parsing JSON null or a primitive is a quiet no-op', () => {
    const { context, errors } = page();
    assert.equal(vm.runInContext('JSON.parse("null")', context), null);
    assert.equal(vm.runInContext('JSON.parse("5")', context), 5);
    assert.equal(vm.runInContext('JSON.parse(\'"text"\')', context), 'text');
    assert.deepEqual(errors, [], 'no "error occured while processing the JSON" noise');
});

test('parsing an object whose items array is empty or lacks a guide section does not throw', () => {
    const { context } = page();
    assert.equal(parse(context, { items: [] }).items.length, 0);
    assert.equal(parse(context, { items: [{ other: 1 }] }).items.length, 1);
    assert.equal(parse(context, { items: [{ guideSectionRenderer: { items: [] } }, { other: 1 }] }).items.length, 2);
});

test('consecutive shelves that get removed are all processed', () => {
    const { context } = page({ enableShorts: false });
    const shorts = 'TVHTML5_SHELF_RENDERER_TYPE_SHORTS';
    const result = parse(context, { contents: { sectionListRenderer: { contents: [
        shelf([], shorts),
        shelf([], shorts),
        shelf([tile('keep')]),
    ] } } });
    const remaining = result.contents.sectionListRenderer.contents;
    assert.equal(remaining.filter(s => s.shelfRenderer.tvhtml5ShelfRendererType === shorts).length, 0,
        'the shelf after a removed one used to be skipped');
});

test('the tile after an ad slot is still processed by DeArrow', () => {
    // With ad blocking on, stripAdSlots removes the slot first; this is the path used when it is off.
    const { context, fetched } = page({ enableAdBlock: false });
    parse(context, { contents: { sectionListRenderer: { contents: [
        shelf([{ adSlotRenderer: {} }, tile('AAAAAAAAAAA'), tile('BBBBBBBBBBB')]),
    ] } } });
    assert.ok(fetched.some(url => url.includes('AAAAAAAAAAA')), 'tile right after the ad slot');
    assert.ok(fetched.some(url => url.includes('BBBBBBBBBBB')));
});

test('ad slots in a shelf are removed and playback metadata is left alone', () => {
    const { context } = page();
    const result = parse(context, {
        contents: { sectionListRenderer: { contents: [
            shelf([{ adSlotRenderer: { ad: true } }, tile('CCCCCCCCCCC')]),
        ] } },
        streamingData: { adaptiveFormats: [{ mimeType: 'video/mp4; codecs="avc1"', height: 720 }] },
        responseContext: { adSlotRenderer: { outsideTheShelf: true } },
        onResponseReceivedActions: [{ adSlotRenderer: {} }, { appendContinuationItemsAction: {} }],
    });
    const items = result.contents.sectionListRenderer.contents[0].shelfRenderer.content.horizontalListRenderer.items;
    assert.equal(items.some(item => item.adSlotRenderer), false);
    assert.equal(items.some(item => item.tileRenderer?.contentId === 'CCCCCCCCCCC'), true);
    assert.equal(result.streamingData.adaptiveFormats.length, 1);
    assert.equal(result.responseContext.adSlotRenderer.outsideTheShelf, true);
    assert.equal(result.onResponseReceivedActions.some(action => action.adSlotRenderer), false);
    assert.equal(result.onResponseReceivedActions.length, 1);
});

test('a low-memory TV, including Android TV, still gets full video previews', () => {
    const watchShelf = { contents: { sectionListRenderer: { contents: [shelf([tile('DDDDDDDDDDD')])] } } };
    const { context: lean } = page({}, { deviceMemory: 0.5, userAgent: 'Mozilla/5.0 (Linux; Android 9; AFTMM) Cobalt/25' });
    const command = parse(lean, watchShelf).contents.sectionListRenderer.contents[0]
        .shelfRenderer.content.horizontalListRenderer.items[0]
        .tileRenderer.onFocusCommand.startInlinePlaybackCommand;
    assert.equal(command.durationMs, 40000);
    assert.equal(command.muted, false);
    assert.equal(command.playbackEndpoint.watchEndpoint.videoId, 'DDDDDDDDDDD');
});

test('playback requests are marked ad-free without cloning the payload', () => {
    const { context } = page();
    context.body = { playbackContext: { contentPlaybackContext: { foo: 1 } }, videoId: 'x' };
    const text = vm.runInContext('JSON.stringify(body)', context);
    const out = JSON.parse(text);
    assert.equal(out.playbackContext.contentPlaybackContext.isInlinePlaybackNoAd, true);
    assert.equal(out.playbackContext.contentPlaybackContext.foo, 1);
    assert.equal(out.videoId, 'x');
    assert.equal(context.body.playbackContext.contentPlaybackContext.isInlinePlaybackNoAd, true);
});

test('preferred video codec: default keeps every format, a chosen codec filters and tolerates missing mimeType', () => {
    const streamingData = () => ({ streamingData: { adaptiveFormats: [
        { mimeType: 'video/webm; codecs="vp9"' },
        { mimeType: 'video/mp4; codecs="avc1.4d401f"' },
        { mimeType: 'audio/mp4; codecs="mp4a.40.2"' },
        {},
    ] } });

    const { context: defaults, errors } = page();
    assert.equal(parse(defaults, streamingData()).streamingData.adaptiveFormats.length, 4);
    assert.deepEqual(errors, []);

    const { context: vp9, errors: vp9Errors } = page({ preferredVideoCodec: 'vp9' });
    const formats = parse(vp9, streamingData()).streamingData.adaptiveFormats;
    assert.deepEqual(Array.from(formats, f => f.mimeType?.split(';')[0]), ['video/webm', 'audio/mp4', undefined]);  // formats with no mimeType are kept, never filtered out
    assert.deepEqual(vp9Errors, [], 'a format without mimeType must not abort processing');
});

test('turning Shorts off also removes them from grid views, and keeps them when on', () => {
    const short = { tileRenderer: { onSelectCommand: { reelWatchEndpoint: { videoId: 'SSSSSSSSSSS' } } } };
    const grid = () => ({ continuationContents: { gridContinuation: { items: [short, tile('GGGGGGGGGGG')] } } });

    const { context: off, errors } = page({ enableShorts: false });
    const items = parse(off, grid()).continuationContents.gridContinuation.items;
    assert.equal(items.length, 1);
    assert.equal(items[0].tileRenderer.contentId, 'GGGGGGGGGGG');
    assert.deepEqual(errors, []);

    const { context: on } = page({ enableShorts: true });
    assert.equal(parse(on, grid()).continuationContents.gridContinuation.items.length, 2);
});

test('malformed grid items and secondary-nav tabs never abort processing', () => {
    const { context, errors } = page({ enableShorts: false, sortSubscriptionsByAlphabet: true });
    const result = parse(context, {
        contents: { tvBrowseRenderer: { content: { tvSecondaryNavRenderer: { sections: [
            null,
            { tvSecondaryNavSectionRenderer: { tabs: [null, {}, { tabRenderer: { title: 'b' } }, { tabRenderer: { title: 'a' } }] } },
        ] } } } },
        continuationContents: { gridContinuation: { items: [null, {}, tile('HHHHHHHHHHH')] } },
    });
    assert.equal(result.continuationContents.gridContinuation.items.length, 3, 'only Shorts are dropped');
    assert.deepEqual(errors, []);
});

test('resolution-first priority keeps the top resolution when the codec is missing there, codec-first does not', () => {
    const formats = () => [
        { mimeType: 'video/mp4; codecs="av01.0"', width: 1280, height: 720 },
        { mimeType: 'video/mp4; codecs="avc1.64"', width: 1280, height: 720 },
        { mimeType: 'video/mp4; codecs="avc1.64"', width: 1920, height: 1080 },
        { mimeType: 'audio/mp4; codecs="mp4a.40.2"' },
    ];
    const heights = (out) => Array.from(out.filter(f => f.mimeType.startsWith('video/')), f => f.height);
    const codecs = (out) => Array.from(out.filter(f => f.height === 720), f => f.mimeType.split('"')[1].slice(0, 4));

    const { context } = page({ preferredVideoCodec: 'av01' });
    const first = parse(context, { streamingData: { adaptiveFormats: formats() } }).streamingData.adaptiveFormats;
    assert.deepEqual(heights(first), [720], 'codec first drops 1080p');

    const { context: byResolution } = page({ preferredVideoCodec: 'av01', formatPriority: 'resolution' });
    const second = parse(byResolution, { streamingData: { adaptiveFormats: formats() } }).streamingData.adaptiveFormats;
    assert.deepEqual(heights(second), [720, 1080], 'resolution first keeps 1080p');
    assert.deepEqual(codecs(second), ['av01'], 'the codec still wins where it is offered');
});

test('hiding Shorts from the sidebar leaves Search in place', () => {
    const entry = (navigationEndpoint) => ({ guideEntryRenderer: { formattedTitle: { simpleText: 'x' }, navigationEndpoint } });
    const guide = () => ({ items: [{ guideSectionRenderer: { items: [
        entry({ searchEndpoint: { query: '' } }),
        entry({ reelWatchEndpoint: { videoId: 'v' } }),
        entry({ browseEndpoint: { browseId: 'FEsubscriptions' } }),
    ] } }] });
    const { context, errors } = page({ enableShorts: true, disabledSidebarContents: ['shorts'] });
    const items = parse(context, guide()).items[0].guideSectionRenderer.items;
    assert.deepEqual(Array.from(items, i => Object.keys(i.guideEntryRenderer.navigationEndpoint)[0]), ['searchEndpoint', 'browseEndpoint']);
    assert.deepEqual(errors, []);
});

test('searching normally is untouched; typing a backup code into search restores settings', () => {
    const { context, errors } = page();
    const stringify = (value) => { context.body = value; return vm.runInContext('JSON.stringify(body)', context); };
    assert.equal(stringify({ query: 'cats', n: 1 }), '{"query":"cats","n":1}');
    assert.equal(stringify({ query: 5 }), '{"query":5}');
    const backup = 'tt1.' + Buffer.from(JSON.stringify({ enableClock: true }), 'utf8').toString('base64url');
    assert.equal(stringify({ query: backup }), JSON.stringify({ query: backup }), 'the request itself still goes out unchanged');
    assert.equal(JSON.parse(context.localStorage['ytaf-configuration']).enableClock, true);
    assert.deepEqual(errors, []);
});

test('the clock waits for <body> when the script is injected at document start', () => {
    const { context, errors } = page({ enableClock: true }, { noBody: true });
    assert.deepEqual(errors, [], 'starting without a body must not throw');
    const document = context.document;
    document.body = element();
    document.dispatch('DOMContentLoaded');
    assert.equal(document.body.children.length, 1, 'the clock is added once the body exists');
    assert.equal(document.body.children[0].id, 'tizentube-clock');
});

test('a brand-new install on a lean TV starts with previews off; existing and larger TVs keep the defaults', () => {
    const stored = (ctx) => ctx.localStorage['ytaf-configuration'];

    const { context: lean } = page({}, { freshInstall: true, deviceMemory: 0.5 });
    assert.equal(JSON.parse(stored(lean)).enablePreviews, false, 'lean fresh install');

    const { context: roomy } = page({}, { freshInstall: true, deviceMemory: 4 });
    assert.equal(stored(roomy), undefined, 'a larger TV is left entirely on the defaults');

    const { context: existing } = page({}, { deviceMemory: 0.5 });
    assert.equal(stored(existing), '{}', 'an existing install is never changed');
    const { context: existingPreviews } = page({ enablePreviews: true }, { deviceMemory: 0.5 });
    assert.equal(JSON.parse(stored(existingPreviews)).enablePreviews, true);
});

// ---- Hide watched videos -------------------------------------------------------------------------------
const withProgress = (id, percent) => ({ tileRenderer: { contentId: id, onSelectCommand: { watchEndpoint: { videoId: id } },
    header: { tileHeaderRenderer: { thumbnailOverlays: [{ thumbnailOverlayResumePlaybackRenderer: { percentDurationWatched: percent } }] } } } });
const lockup = (id, startPercent) => ({ lockupViewModel: { contentId: id, contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
    contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: { progressBar: { thumbnailOverlayProgressBarViewModel: { startPercent } } } }] } } } });
const idOf = (item) => item?.tileRenderer?.contentId ?? item?.lockupViewModel?.contentId;
const idsOf = (items) => Array.from(items, idOf);

test('hide watched: completely watched videos go, partly watched and unwatched stay (boundary at 95%)', () => {
    const { context, errors } = page({ enableHideWatchedVideos: true });
    const items = [withProgress('done100', 100), withProgress('done96', 96), withProgress('edge95', 95), withProgress('part94', 94),
        withProgress('half', 50), withProgress('zero', 0), tile('fresh')];
    const result = parse(context, { contents: { sectionListRenderer: { contents: [shelf(items)] } } });
    assert.deepEqual(idsOf(result.contents.sectionListRenderer.contents[0].shelfRenderer.content.horizontalListRenderer.items),
        ['part94', 'half', 'zero', 'fresh']);
    assert.deepEqual(errors, []);
});

test('hide watched: off by default, and turning it off keeps everything', () => {
    const items = () => [withProgress('done', 100), tile('fresh')];
    for (const config of [{}, { enableHideWatchedVideos: false }]) {
        const { context } = page(config);
        const result = parse(context, { contents: { sectionListRenderer: { contents: [shelf(items())] } } });
        assert.equal(result.contents.sectionListRenderer.contents[0].shelfRenderer.content.horizontalListRenderer.items.length, 2);
    }
});

test('hide watched: applies to home shelves, search/grids, row continuations, watch-next and both tile layouts', () => {
    const { context, errors } = page({ enableHideWatchedVideos: true });
    const mixed = () => [withProgress('seen', 100), lockup('seenL', 100), lockup('partL', 40), tile('new')];

    const home = parse(context, { contents: { tvBrowseRenderer: { content: { tvSurfaceContentRenderer: { content: { sectionListRenderer: { contents: [shelf(mixed())] } } } } } } });
    assert.deepEqual(idsOf(home.contents.tvBrowseRenderer.content.tvSurfaceContentRenderer.content.sectionListRenderer.contents[0].shelfRenderer.content.horizontalListRenderer.items), ['partL', 'new']);

    const grid = parse(context, { contents: { tvBrowseRenderer: { content: { tvSurfaceContentRenderer: { content: { gridRenderer: { items: mixed() } } } } } } });
    assert.deepEqual(idsOf(grid.contents.tvBrowseRenderer.content.tvSurfaceContentRenderer.content.gridRenderer.items), ['partL', 'new']);

    const gridMore = parse(context, { continuationContents: { gridContinuation: { items: mixed() } } });
    assert.deepEqual(idsOf(gridMore.continuationContents.gridContinuation.items), ['partL', 'new']);

    const rowMore = parse(context, { continuationContents: { horizontalListContinuation: { items: mixed() } } });
    assert.deepEqual(idsOf(rowMore.continuationContents.horizontalListContinuation.items), ['partL', 'new']);

    const search = parse(context, { contents: { sectionListRenderer: { contents: [shelf(mixed())] } } });
    assert.deepEqual(idsOf(search.contents.sectionListRenderer.contents[0].shelfRenderer.content.horizontalListRenderer.items), ['partL', 'new']);

    const watchNext = parse(context, { contents: { singleColumnWatchNextResults: { pivot: { sectionListRenderer: { contents: [shelf(mixed())] } } } } });
    assert.deepEqual(idsOf(watchNext.contents.singleColumnWatchNextResults.pivot.sectionListRenderer.contents.find(c => c.shelfRenderer).shelfRenderer.content.horizontalListRenderer.items), ['partL', 'new']);

    const tabbed = parse(context, { contents: { tvBrowseRenderer: { content: { tvSecondaryNavRenderer: { sections: [{ tvSecondaryNavSectionRenderer: { tabs: [
        { tabRenderer: { title: 'Subs', content: { tvSurfaceContentRenderer: { content: { gridRenderer: { items: mixed() } } } } } }] } }] } } } } });
    assert.deepEqual(idsOf(tabbed.contents.tvBrowseRenderer.content.tvSecondaryNavRenderer.sections[0].tvSecondaryNavSectionRenderer.tabs[0].tabRenderer.content.tvSurfaceContentRenderer.content.gridRenderer.items), ['partL', 'new']);
    assert.deepEqual(errors, []);
});

test('hide watched: a shelf whose videos were all hidden disappears, an originally empty one is left alone', () => {
    const { context, errors } = page({ enableHideWatchedVideos: true });
    const result = parse(context, { contents: { sectionListRenderer: { contents: [
        shelf([withProgress('a', 100), withProgress('b', 99)]),
        shelf([]),
        shelf([tile('keep')]),
        shelf([withProgress('c', 100)]),
    ] } } });
    const shelves = result.contents.sectionListRenderer.contents;
    assert.equal(shelves.length, 2);
    assert.equal(shelves[0].shelfRenderer.content.horizontalListRenderer.items.length, 0, 'the empty one was already empty');
    assert.deepEqual(idsOf(shelves[1].shelfRenderer.content.horizontalListRenderer.items), ['keep']);
    assert.deepEqual(errors, []);
});

test('hide watched: malformed progress data never hides a video or aborts parsing', () => {
    const { context, errors } = page({ enableHideWatchedVideos: true });
    const odd = (id, overlays) => ({ tileRenderer: { contentId: id, header: { tileHeaderRenderer: { thumbnailOverlays: overlays } } } });
    const items = [
        odd('nullOverlays', [null, undefined, {}]),
        odd('noOverlays', undefined),
        odd('stringPercent', [{ thumbnailOverlayResumePlaybackRenderer: { percentDurationWatched: 'lots' } }]),
        odd('negative', [{ thumbnailOverlayResumePlaybackRenderer: { percentDurationWatched: -50 } }]),
        odd('nan', [{ thumbnailOverlayResumePlaybackRenderer: { percentDurationWatched: NaN } }]),
        odd('numericString', [{ thumbnailOverlayResumePlaybackRenderer: { percentDurationWatched: '100' } }]),
        { lockupViewModel: { contentId: 'bareLockup' } },
        {}, null,
    ];
    const result = parse(context, { continuationContents: { gridContinuation: { items } } });
    const kept = Array.from(result.continuationContents.gridContinuation.items, idOf);
    assert.deepEqual(kept, ['nullOverlays', 'noOverlays', 'stringPercent', 'negative', 'nan', 'bareLockup', undefined, undefined],
        'only the numeric-string 100 counts as watched; nothing malformed is hidden');
    assert.deepEqual(errors, []);
});

test('hide watched works together with Shorts hiding and blocked channels', () => {
    const { context, errors } = page({ enableHideWatchedVideos: true, enableShorts: false, hiddenVideos: ['MANUALHIDE1'] });
    const short = { tileRenderer: { contentId: 'short', onSelectCommand: { reelWatchEndpoint: { videoId: 'short' } } } };
    const manuallyHidden = { tileRenderer: { style: 'TILE_STYLE_YTLR_DEFAULT', contentId: 'MANUALHIDE1', onSelectCommand: { watchEndpoint: { videoId: 'MANUALHIDE1' } } } };
    const result = parse(context, { continuationContents: { gridContinuation: { items: [short, manuallyHidden, withProgress('seen', 100), tile('fresh')] } } });
    assert.deepEqual(idsOf(result.continuationContents.gridContinuation.items), ['fresh']);
    assert.deepEqual(errors, []);
});

test('the old threshold and page-list settings are gone from the defaults', async () => {
    const src = readFileSync(new URL('../config.js', import.meta.url), 'utf8');
    assert.equal(/hideWatchedVideosThreshold|hideWatchedVideosPages/.test(src), false);
    assert.ok(src.includes('enableHideWatchedVideos: false'), 'the feature is off by default');
});

test('the queue under the player: a long press takes a video out, and the queue itself stays as it was', () => {
    const queued = (id) => ({ lockupViewModel: {
        contentId: id, contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
        contentImage: { thumbnailViewModel: { image: { sources: [{ url: 'u' }] } } },
        metadata: { lockupMetadataViewModel: { title: { content: id }, metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: 'Channel' } }] }] } } } },
        rendererContext: { commandContext: { onTap: { innertubeCommand: { watchEndpoint: { videoId: id } } } } },
    } });
    const { context, errors } = page();
    context.queuedVideos.videos = [queued('q1'), queued('q2')];
    const before = JSON.stringify(context.queuedVideos.videos);
    const r = parse(context, { contents: { singleColumnWatchNextResults: { pivot: { sectionListRenderer: { contents: [shelf([tile('related')])] } } } } });
    const items = r.contents.singleColumnWatchNextResults.pivot.sectionListRenderer.contents[0].shelfRenderer.content.horizontalListRenderer.items;
    assert.deepEqual(idsOf(items).slice(1), ['q1', 'q2'], 'after the tile that clears the queue');
    const actions = items[2].lockupViewModel.rendererContext.commandContext.onLongPress.innertubeCommand.showMenuCommand.menu.menuRenderer.items
        .map((entry) => entry.menuServiceItemRenderer?.serviceEndpoint.playlistEditEndpoint?.customAction).filter(Boolean);
    assert.ok(!actions.some((a) => a.action === 'ADD_TO_QUEUE'));
    assert.equal(actions.find((a) => a.action === 'REMOVE_FROM_QUEUE').parameters.videoId, 'q2');
    assert.equal(JSON.stringify(context.queuedVideos.videos), before);
    assert.deepEqual(errors, []);
});
