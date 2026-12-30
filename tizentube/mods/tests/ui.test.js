import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import sha256 from '../tiny-sha256.js';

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
        removeEventListener(type, listener) {
            listeners.set(type, (listeners.get(type) || []).filter((l) => l !== listener));
        },
        dispatch(type, event) {
            for (const listener of listeners.get(type) || []) listener(event);
        },
    };
}

function element() {
    return {
        ...eventTarget(),
        style: {},
        children: [],
        classList: { contains: () => false, add() {}, remove() {}, toggle() {} },
        appendChild(child) { child.parentNode = this; this.children.push(child); },
        removeChild(child) { this.children = this.children.filter((c) => c !== child); child.parentNode = null; },
        setAttribute() {},
    };
}

// A fully loaded page, same shape as the one in startup.test.js.
function page(config = {}, extras = {}, documentExtras = {}) {
    const document = {
        ...eventTarget(),
        readyState: 'complete',
        documentElement: element(),
        head: element(),
        body: element(),
        createElement: element,
        // core-js's Promise polyfill (Chrome 47 target) schedules microtasks with a text node.
        createTextNode: () => ({}),
        querySelector: () => null,
        getElementById: () => null,
        getElementsByTagName: () => [],
        ...documentExtras,
    };
    const context = vm.createContext({
        DOMException, // browsers have it; core-js's DOMException polyfill builds on the native one
        ...eventTarget(),
        document,
        navigator: { language: 'en-US', userAgent: 'Tizen' },
        location: { hostname: 'www.youtube.com', href: 'https://www.youtube.com/tv', hash: '' },
        localStorage: { 'ytaf-configuration': JSON.stringify(config) },
        console: { log() {}, info() {}, warn() {}, error() {} },
        setTimeout() {},
        setInterval() {},
        clearTimeout() {},
        clearInterval() {},
        fetch() {},
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        MutationObserver: class { observe() {} },
        Element: class {},
        CSS: { registerProperty() {} },
        getComputedStyle: () => ({ getPropertyValue: () => '' }),
        ...extras,
    });
    vm.runInContext('window = self = globalThis;', context);
    bundle.runInContext(context);
    return context;
}

test('the global JSON.parse hook passes through JSON that is not a guide response', () => {
    const context = page();
    for (const text of ['null', '0', 'true', '"x"', '[]', '{}', '{"items":[]}', '{"items":[1,null]}']) {
        context.text = text;
        assert.doesNotThrow(() => vm.runInContext('JSON.parse(text)', context), `JSON.parse(${text})`);
    }
    context.text = '{"items":[]}';
    assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('JSON.parse(text)', context))), { items: [] });
});

test('guide responses with a non-section entry after the first section survive the hook', () => {
    const context = page({ sidebarContentsOrder: [] });
    context.text = JSON.stringify({
        items: [
            { guideSectionRenderer: { items: [
                { guideEntryRenderer: { navigationEndpoint: { browseEndpoint: { browseId: 'FEwhat_to_watch' } } } },
            ] } },
            { guideCollapsibleSectionRenderer: {} },
        ],
    });
    const guide = vm.runInContext('JSON.parse(text)', context);
    assert.equal(guide.items.length, 2);
    assert.equal(guide.items[0].guideSectionRenderer.items.length, 1);
});


test('sidebar Refresh entry: off by default, last when on, never duplicated by sorting or hiding', () => {
    const guideText = JSON.stringify({ items: [{ guideSectionRenderer: { items: [
        { guideEntryRenderer: { navigationEndpoint: { browseEndpoint: { browseId: 'FEwhat_to_watch' } }, formattedTitle: { simpleText: 'Home' } } },
        { guideEntryRenderer: { navigationEndpoint: { browseEndpoint: { browseId: 'FEsubscriptions' } }, formattedTitle: { simpleText: 'Subs' } } },
    ] } }] });
    const titles = (config) => {
        const context = page(config);
        context.text = guideText;
        const guide = vm.runInContext('JSON.parse(text)', context);
        return Array.from(guide.items[0].guideSectionRenderer.items, (i) => i.guideEntryRenderer.formattedTitle.simpleText);
    };
    assert.deepEqual(titles({}), ['Home', 'Subs']);
    assert.deepEqual(titles({ showSidebarRefresh: true }), ['Home', 'Subs', 'Refresh']);
    assert.deepEqual(titles({ showSidebarRefresh: true, sidebarContentsOrder: ['FEsubscriptions', 'FEwhat_to_watch'] }), ['Subs', 'Home', 'Refresh']);
    assert.deepEqual(titles({ showSidebarRefresh: true, disabledSidebarContents: ['FEsubscriptions'] }), ['Home', 'Refresh']);
    // Parsing the same response twice must not stack entries.
    const context = page({ showSidebarRefresh: true });
    context.text = guideText;
    vm.runInContext('JSON.parse(text)', context);
    const again = vm.runInContext('JSON.parse(text)', context);
    assert.equal(again.items[0].guideSectionRenderer.items.length, 3);
});

test('held sidebar commands (Shorts, Refresh) wait for OK and are dropped by any other key', () => {
    const ticks = [];
    const timers = [];
    const ran = [];
    const original = (cmd) => { ran.push(cmd); return true; };
    const context = page({}, {
        setInterval: (fn) => { ticks.push(fn); return 1; },
        clearInterval() {},
        setTimeout: (fn) => { timers.push(fn); return timers.length; },
        _yttv: { app: { instance: { resolveCommand: original } } },
    });
    context.document.querySelector = (selector) => (selector === 'video' ? { ...element(), classList: { add() {}, remove() {}, contains: () => false }, paused: false } : null);
    for (const tick of ticks) { try { tick(); } catch { /* timers unrelated to the patch may need more of the page */ } }
    timers.length = 0;
    const flush = () => timers.splice(0).forEach((fn) => fn());
    const patched = context._yttv.app.instance.resolveCommand;
    const shorts = { reelWatchEndpoint: { watchEndpointSource: 'REEL_WATCH_ENDPOINT_SOURCE_SHORTS_PIVOT_BAR' } };
    const refresh = { customAction: { action: 'REFRESH_HOME' } };

    for (const command of [shorts, refresh]) {
        ran.length = 0;
        context.dispatch('keydown', { keyCode: 39 }); // any other key ends the replay window of the previous OK
        patched(command);
        assert.equal(ran.length, 0, 'focus alone must not run it');
        context.dispatch('keydown', { keyCode: 40 });
        context.dispatch('keydown', { keyCode: 13 });
        flush();
        assert.equal(ran.length, 0, 'a key in between cancels it');

        patched(command);
        context.dispatch('keydown', { keyCode: 13 });
        flush();
        assert.equal(ran.length, 1, 'OK runs it once');
        // YouTube's own handler fails on a command of TizenTube, so what reaches it is the reload itself.
        assert.deepEqual(JSON.parse(JSON.stringify(ran[0])), command === refresh ? { signalAction: { signal: 'RELOAD_PAGE' } } : shorts);
    }
});

test('a command handler that comes after the video element is still patched, and the first page gets time to arrive', () => {
    const start = (config = {}) => {
        const ticks = [];
        const timers = [];
        const ran = [];
        const context = page(config, {
            setInterval: (fn) => { ticks.push(fn); return 1; },
            clearInterval() {},
            setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
            _yttv: {},
        });
        const video = { ...element(), classList: { add() {}, remove() {}, contains: () => false }, paused: false };
        context.document.querySelector = (selector) => (selector === 'video' ? video : null);
        const run = (list) => { for (const fn of list) { try { fn(); } catch { /* unrelated timers may need more of the page */ } } };
        const wait = (ms) => run(timers.splice(0).filter((timer) => timer.ms <= ms).map((timer) => timer.fn));
        run(ticks);
        const original = (cmd) => { ran.push(cmd?.signalAction?.signal || cmd); return true; };
        context._yttv.app = { instance: { resolveCommand: original } };
        return { context, ran, wait, original, reloads: () => ran.filter((cmd) => cmd === 'SOFT_RELOAD_PAGE').length };
    };

    let app = start();
    app.wait(250);
    assert.notEqual(app.context._yttv.app.instance.resolveCommand, app.original, 'patched once it is there');

    app = start({ reloadHomeOnStartup: true });
    app.wait(250);
    assert.equal(app.reloads(), 0, 'not before the first page had its time');
    app.wait(1000);
    assert.equal(app.reloads(), 1, 'a page that missed the filters is loaded again');

    app = start({ reloadHomeOnStartup: true });
    app.wait(250);
    vm.runInContext(`JSON.parse('{"contents":{"tvBrowseRenderer":{}}}')`, app.context);
    app.wait(1000);
    assert.equal(app.reloads(), 0, 'a page that went through the filters stays');
});

test('the sign-in reminder goes from between the videos, but stays when it is all there is', () => {
    const sections = (contents) => {
        const context = page();
        context.text = JSON.stringify({ contents: { tvBrowseRenderer: { content: { tvSurfaceContentRenderer: { content: { sectionListRenderer: { contents } } } } } } });
        const content = vm.runInContext('JSON.parse(text)', context).contents.tvBrowseRenderer.content.tvSurfaceContentRenderer.content;
        return Array.from(content.sectionListRenderer.contents, (section) => Object.keys(section)[0]);
    };
    const nudge = { feedNudgeRenderer: {} };
    const search = { searchBarRenderer: {} };
    const videos = { shelfRenderer: { content: { horizontalListRenderer: { items: [{ tileRenderer: { contentId: 'a', contentType: 'TILE_CONTENT_TYPE_VIDEO' } }] } } } };
    assert.deepEqual(sections([search, nudge]), ['searchBarRenderer', 'feedNudgeRenderer']);
    assert.deepEqual(sections([search, nudge, videos]), ['searchBarRenderer', 'shelfRenderer']);
});

// ---- PIN lock ------------------------------------------------------------------------------------------
const pinHash = (pin, salt = 'abc123') => `${salt}:${sha256(`${salt}:${pin}`)}`;
const keyEvent = (keyCode, type = 'keydown') => ({ type, keyCode, prevented: 0, stopped: 0, preventDefault() { this.prevented++; }, stopImmediatePropagation() { this.stopped++; } });

function lockedPage(pin = '1234') {
    const paused = [];
    const video = { paused: false, pause() { this.paused = true; paused.push(1); } };
    const context = page({ pinHash: pinHash(pin) }, { setInterval() { return 1; } }, { getElementsByTagName: () => [video] });
    return { context, video, overlays: () => context.document.body.children.filter((c) => c.id === 'tizentube-pin') };
}
const press = (context, digits) => {
    const events = [];
    for (const d of digits) {
        const e = keyEvent(48 + Number(d));
        context.dispatch('keydown', e);
        events.push(e);
    }
    return events;
};

test('PIN lock: no PIN set means no overlay at all', () => {
    const context = page({});
    assert.equal(context.document.body.children.filter((c) => c.id === 'tizentube-pin').length, 0);
});

test('PIN lock: shows at startup, swallows every key, and opens only for the right PIN', () => {
    const { context, overlays } = lockedPage('1234');
    assert.equal(overlays().length, 1);

    const other = keyEvent(37);
    context.dispatch('keydown', other);
    assert.equal(other.stopped, 1, 'arrow keys never reach the app');
    const up = keyEvent(13, 'keyup');
    context.dispatch('keyup', up);
    assert.equal(up.stopped, 1);

    press(context, '9999');
    assert.equal(overlays().length, 1, 'still locked after a wrong PIN');

    const events = press(context, '1234');
    assert.ok(events.every((e) => e.stopped === 1));
    assert.equal(overlays().length, 0, 'unlocked');
    const after = keyEvent(39);
    context.dispatch('keydown', after);
    assert.equal(after.stopped, 0, 'keys flow to the app again');
});

test('PIN lock: five wrong tries force a wait, even the right PIN is refused during it', () => {
    const { context, overlays } = lockedPage('1234');
    for (let i = 0; i < 5; i++) press(context, '0000');
    press(context, '1234');
    assert.equal(overlays().length, 1, 'locked out');
});

test('PIN lock: the video is held paused while locked', () => {
    const { video } = lockedPage('1234');
    assert.equal(video.paused, true);
});

test('PIN lock: a stored value that is not a salted hash does not lock the app', () => {
    for (const bad of ['', 'plain', 'abc:123', null, 5]) {
        const context = page({ pinHash: bad });
        assert.equal(context.document.body.children.filter((c) => c.id === 'tizentube-pin').length, 0, String(bad));
    }
});

// ---- Caption auto-select -------------------------------------------------------------------------------
function captionPlayer(config, tracks, { videoId = 'v1' } = {}) {
    const handlers = {};
    const set = [];
    const player = {
        ...element(),
        addEventListener(type, fn) { (handlers[type] ||= []).push(fn); },
        getVideoData: () => ({ video_id: player.videoId, author: player.author }),
        getDuration: () => player.duration ?? 0,
        getPlayerStateObject: () => ({}),
        getAvailableQualityLevels: () => [],
        setPlaybackQualityRange() {},
        getPlaybackQuality: () => 'auto',
        getOption: (module, option) => (module === 'captions' && option === 'tracklist' ? player.tracks : undefined),
        setOption: (module, option, value) => { set.push([module, option, value]); },
        videoId,
        tracks,
    };
    const context = page(config, { setTimeout() { return 1; } }, {
        querySelector: (selector) => (selector === '.html5-video-player' ? player : null),
    });
    const fire = (type) => (handlers[type] || []).forEach((fn) => fn());
    return { player, set, fire, context };
}
const ccConfig = { captionAutoSelect: true, captionLanguages: ['hu', 'en'] };

test('captions auto-select: off by default', () => {
    const { set, fire } = captionPlayer({}, [{ languageCode: 'hu' }]);
    fire('onStateChange');
    assert.equal(set.length, 0);
});

test('captions auto-select: picks the first matching language once per video', () => {
    const { set, fire, player } = captionPlayer(ccConfig, [{ languageCode: 'en' }, { languageCode: 'hu' }]);
    fire('onStateChange');
    fire('onStateChange');
    fire('onCaptionsTrackListChanged');
    assert.equal(set.length, 1);
    assert.deepEqual(set[0].slice(0, 2), ['captions', 'track']);
    assert.equal(set[0][2].languageCode, 'hu');

    player.videoId = 'v2';
    fire('onStateChange');
    assert.equal(set.length, 2, 'the next video is handled again');
});

test('captions auto-select: waits for the track list, and never throws without one', () => {
    const { set, fire, player } = captionPlayer(ccConfig, undefined);
    assert.doesNotThrow(() => fire('onStateChange'));
    player.tracks = [];
    fire('onStateChange');
    assert.equal(set.length, 0);
    player.tracks = [{ languageCode: 'en' }];
    fire('onCaptionsTrackListChanged');
    assert.equal(set.length, 1);
});

test('captions auto-select: a change the viewer makes stops the rules for that video', () => {
    const { set, fire, player } = captionPlayer(ccConfig, undefined);
    fire('onStateChange');
    fire('captionssettingschanged'); // not caused by us: the viewer picked something
    player.tracks = [{ languageCode: 'hu' }];
    fire('onCaptionsTrackListChanged');
    assert.equal(set.length, 0);
});

test('captions auto-select: our own change is not mistaken for the viewer', () => {
    const { set, fire, player } = captionPlayer(ccConfig, [{ languageCode: 'hu' }]);
    fire('onStateChange');
    fire('captionssettingschanged'); // fired by our own setOption
    player.videoId = 'v2';
    fire('onStateChange');
    assert.equal(set.length, 2);
});

test('captions auto-select: translation fallback and a player without the option API', () => {
    const { set, fire } = captionPlayer({ ...ccConfig, captionTranslateFallback: true }, [{ languageCode: 'fr' }]);
    fire('onStateChange');
    assert.equal(set[0][2].translationLanguage.languageCode, 'hu');

    const bare = captionPlayer(ccConfig, [{ languageCode: 'hu' }]);
    delete bare.player.getOption;
    assert.doesNotThrow(() => bare.fire('onStateChange'));
    assert.equal(bare.set.length, 0);
});

// ---- Watch Later cleanup -------------------------------------------------------------------------------
function watchLaterPage(config, { list = 'WL', state = 0, fail = false } = {}) {
    const queue = [];
    const handlers = {};
    const calls = [];
    const player = {
        ...element(),
        addEventListener(type, fn) { (handlers[type] ||= []).push(fn); },
        getVideoData: () => ({ video_id: player.videoId, list }),
        getPlayerState: () => player.state,
        getPlayerStateObject: () => ({}),
        videoId: 'abc', state,
    };
    const client = { fetch: (request) => ({ subscribe: (ok, bad) => { calls.push(request); if (fail) bad(new Error('x')); else ok({}); } }) };
    const context = page(config, { setTimeout: (fn) => { queue.push(fn); return queue.length; }, _yttv: { app: { mappings: true, get: () => client } } }, {
        querySelector: (selector) => (selector === '.html5-video-player' ? player : null),
    });
    // Drains a few rounds of queued timers, which is how the page's Promise polyfill delivers results.
    const settle = () => { for (let i = 0; i < 5; i++) queue.splice(0, 20).forEach((fn) => fn()); };
    return { player, calls, settle, fire: () => (handlers.onStateChange || []).forEach((fn) => fn()), context };
}

test('Watch Later cleanup: removes a finished video once, only when the option is on', async () => {
    const off = watchLaterPage({});
    off.fire();
    assert.equal(off.calls.length, 0);

    const on = watchLaterPage({ autoRemoveWatchLater: true });
    on.fire();
    on.fire();
    assert.equal(on.calls.length, 1, 'ended can be reported twice');
    assert.equal(on.calls[0].path, '/youtubei/v1/browse/edit_playlist');
    assert.deepEqual(JSON.parse(JSON.stringify(on.calls[0].payload)), {
        playlistId: 'WL', actions: [{ action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: 'abc' }],
    });
    on.player.videoId = 'def';
    on.fire();
    assert.equal(on.calls.length, 2);
});

test('Watch Later cleanup: ignores unfinished videos and other playlists', () => {
    const playing = watchLaterPage({ autoRemoveWatchLater: true }, { state: 1 });
    playing.fire();
    assert.equal(playing.calls.length, 0);

    const other = watchLaterPage({ autoRemoveWatchLater: true }, { list: 'PLxyz' });
    other.fire();
    assert.equal(other.calls.length, 0);
});

test('Watch Later cleanup: a failed request never throws, and a missing client is survived', () => {
    const failing = watchLaterPage({ autoRemoveWatchLater: true }, { fail: true });
    assert.doesNotThrow(() => failing.fire());
    assert.equal(failing.calls.length, 1);

    const noClient = watchLaterPage({ autoRemoveWatchLater: true });
    noClient.context._yttv.app.get = () => { throw new Error('no client'); };
    assert.doesNotThrow(() => noClient.fire());
});

test('captions: off when the spoken language is one the viewer listed', () => {
    const cfg = { ...ccConfig, captionOffWhenNative: true };
    const { set, fire } = captionPlayer(cfg, [{ languageCode: 'hu', kind: 'asr' }, { languageCode: 'en' }]);
    fire('onStateChange');
    assert.equal(set.length, 1);
    assert.equal(JSON.stringify(set[0]), '["captions","track",{}]');
});

test('captions: native-audio rule is off by default and ignores human tracks', () => {
    const a = captionPlayer(ccConfig, [{ languageCode: 'hu', kind: 'asr' }, { languageCode: 'en' }]);
    a.fire('onStateChange');
    assert.equal(a.set[0][2].languageCode, 'en', 'rule off: normal pick (human before auto)');
    const b = captionPlayer({ ...ccConfig, captionOffWhenNative: true }, [{ languageCode: 'de', kind: 'asr' }, { languageCode: 'en' }]);
    b.fire('onStateChange');
    assert.equal(b.set[0][2].languageCode, 'en', 'foreign audio still gets captions');
});

test('captions: music Topic channels and short videos can be skipped', () => {
    const music = captionPlayer({ ...ccConfig, captionSkipMusic: true }, [{ languageCode: 'hu' }]);
    music.player.author = 'Some Artist - Topic';
    music.fire('onStateChange');
    assert.equal(music.set.length, 0);
    const short = captionPlayer({ ...ccConfig, captionSkipShorts: true }, [{ languageCode: 'hu' }]);
    short.player.duration = 30;
    short.fire('onStateChange');
    assert.equal(short.set.length, 0);
    const longer = captionPlayer({ ...ccConfig, captionSkipShorts: true }, [{ languageCode: 'hu' }]);
    longer.player.duration = 600;
    longer.fire('onStateChange');
    assert.equal(longer.set.length, 1);
    const unknown = captionPlayer({ ...ccConfig, captionSkipShorts: true }, [{ languageCode: 'hu' }]);
    unknown.fire('onStateChange');
    assert.equal(unknown.set.length, 1, 'unknown duration is not treated as short');
});

test('an evening with the queue: play next, watching something else, queued again, cleared and filled again', () => {
    const ticks = [];
    const timers = [];
    const opened = [];
    const listeners = [];
    let id = '';
    let state = {};
    const player = { ...element(), addEventListener: (type, fn) => { if (type === 'onStateChange') listeners.push(fn); },
        getVideoData: () => ({ video_id: id }), getPlayerStateObject: () => state };
    const context = page({}, {
        setInterval: (fn) => { ticks.push(fn); return 1; },
        clearInterval() {},
        setTimeout: (fn) => { timers.push(fn); return timers.length; },
        _yttv: { app: { instance: { resolveCommand: (cmd) => { if (cmd.watchEndpoint) opened.push(cmd.watchEndpoint.videoId); return true; } } } },
    });
    const run = () => { for (const fn of timers.splice(0)) { try { fn(); } catch { /* timers that need more of the page */ } } };
    context.document.querySelector = (s) => (s === 'video' ? { ...element(), classList: { add() {}, remove() {}, contains: () => false } } : s === '.html5-video-player' ? player : null);
    for (const tick of ticks) { try { tick(); } catch { /* the same */ } }
    run();
    context.location.hash = '#/watch?v=x';
    const change = (next) => { state = next; for (const fn of listeners) { try { fn(player); } catch { /* the same */ } } };
    const play = (video) => { id = video; change({ isPlaying: true }); };
    const end = () => { opened.length = 0; change({ isEnded: true }); run(); return opened[0]; };
    const act = (action, video) => context._yttv.app.instance.resolveCommand({ customAction: { action,
        parameters: video && { tileRenderer: { contentId: video, onSelectCommand: { watchEndpoint: { videoId: video } } } } } });

    play('x');
    act('ADD_TO_QUEUE', 'a'); act('ADD_TO_QUEUE', 'b'); act('ADD_TO_QUEUE', 'c');
    assert.equal(end(), 'a');
    play('a');
    play('y'); // something else in between
    act('PLAY_NEXT', 'n');
    assert.equal(end(), 'n', 'play next plays next, also after a video that is not in the queue');
    play('n');
    assert.equal(end(), 'b');
    play('b');
    play('y');
    act('ADD_TO_QUEUE', 'b');
    assert.equal(end(), 'c');
    play('c');
    assert.equal(end(), 'b', 'queued again after it was watched');
    play('b');
    act('CLEAR_QUEUE');
    play('y');
    act('ADD_TO_QUEUE', 'b'); act('ADD_TO_QUEUE', 'a');
    assert.equal(end(), 'b', 'a new queue starts at its first video');
    play('b');
    assert.equal(end(), 'a');
    play('a');
    assert.equal(end(), undefined);
    assert.equal(context.queuedVideos.videos.length, 0, 'finished');
});
