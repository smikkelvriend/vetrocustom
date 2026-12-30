import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import sha256 from '../tiny-sha256.js';
import { nextSkip, watchedVideoId } from '../utils/sponsorSegments.js';
import { channelInSidebar, toggledChannel } from '../utils/guideEntry.js';
import { pickQuality } from '../utils/pickQuality.js';

const bundle = new vm.Script(readFileSync(
    process.env.TIZENTUBE_TEST_BUNDLE || new URL('../../dist/userScript.js', import.meta.url),
    'utf8'
));

test('only a watch page has a video to ask segments for', () => {
    assert.equal(watchedVideoId('#/watch?v=abcdefghijk'), 'abcdefghijk');
    assert.equal(watchedVideoId('#/watch?v=abcdefghijk&list=PL1'), 'abcdefghijk');
    assert.equal(watchedVideoId('#/watch?list=PL1&v=abcdefghijk'), 'abcdefghijk');
    for (const hash of ['', '#/', '#/?c=FEsubscriptions', '#/search?q=v=1', '#/channel?c=UC1&v=abc', undefined]) assert.equal(watchedVideoId(hash), '');
});

test('a segment that is not skipped does not stand in the way of one at the same time', () => {
    const at = (category, ...segment) => ({ category, segment });
    const segments = [at('poi_highlight', 60, 60), at('intro', 60, 65), at('sponsor', 60, 90), at('sponsor', 200, 230)];
    assert.deepEqual(nextSkip(segments, ['sponsor'], 10, false).segment, [60, 90]);
    assert.deepEqual(nextSkip(segments, ['sponsor'], 60.2, false).segment, [60, 90], 'just past the start');
    assert.deepEqual(nextSkip(segments, ['sponsor'], 70, false).segment, [200, 230], 'the viewer went into it: play it');
    assert.deepEqual(nextSkip(segments, ['sponsor'], 70, true).segment, [60, 90], 'the segments came late');
    assert.deepEqual(nextSkip(segments, ['sponsor'], 89.5, true).segment, [200, 230], 'about to end anyway');
    assert.equal(nextSkip(segments, ['sponsor'], 240, true), null);
    assert.equal(nextSkip(segments, ['poi_highlight'], 0, true), null, 'a highlight is a moment, not a part');
    assert.equal(nextSkip(null, ['sponsor'], 0, true), null);
});

function target(extra) {
    const listeners = {};
    return Object.assign({
        addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
        removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter((l) => l !== fn); },
        emit(type) { (listeners[type] || []).slice().forEach((fn) => fn({ type })); },
    }, extra);
}

function element() {
    return target({
        style: { setProperty() {}, removeProperty() {} }, children: [], classList: { contains: () => false, add() {}, remove() {} },
        appendChild(c) { this.children.push(c); }, setAttribute() {}, getAttribute: () => null, remove() {},
    });
}

async function watch({ segments, currentTime = 0, rate = 1, playing = 'abcdefghijk', hash = '#/watch?v=abcdefghijk' }) {
    const asked = [];
    const timers = [];
    const video = target({ tagName: 'VIDEO', paused: false, currentTime, duration: 600, playbackRate: rate });
    const player = target({ getVideoData: () => ({ video_id: playing }) });
    const win = target();
    const context = vm.createContext({
        ...win, DOMException, queueMicrotask, console: { log() {}, info() {}, warn() {}, error() {} },
        document: target({
            readyState: 'complete', documentElement: element(), head: element(), body: element(),
            createElement: element, createTextNode: () => ({}), getElementById: () => null, getElementsByTagName: () => [],
            querySelector: (q) => (q === 'video' ? video : q === '.html5-video-player' ? player : null),
        }),
        navigator: { language: 'en-US', userAgent: 'Tizen' },
        location: { hostname: 'www.youtube.com', href: 'https://www.youtube.com/tv' + hash, hash },
        localStorage: { 'ytaf-configuration': '{}' },
        setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].off = true; },
        setInterval() {}, clearInterval() {},
        fetch: (url) => {
            asked.push(String(url));
            return Promise.resolve({ ok: true, json: () => Promise.resolve([{ videoID: 'abcdefghijk', segments }]) });
        },
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        MutationObserver: class { observe() {} disconnect() {} }, Element: class {}, CSS: { registerProperty() {} },
        getComputedStyle: () => ({ getPropertyValue: () => '' }),
    });
    vm.runInContext('window = self = globalThis;', context);
    bundle.runInContext(context);
    win.emit('hashchange');
    for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
    const before = timers.length;
    video.emit('timeupdate');
    return { video, asked: asked.filter((u) => u.includes('skipSegments')), skip: timers.slice(before).filter((timer) => !timer.off).pop() };
}

const sponsor = (...segment) => ({ category: 'sponsor', UUID: 'u' + segment, segment });

test('a sponsor at the very start is skipped although its times arrive after the start', async () => {
    const { video, asked, skip } = await watch({ segments: [sponsor(0, 40)], currentTime: 3 });
    assert.equal(asked.length, 1);
    assert.match(asked[0], new RegExp(`skipSegments/${sha256('abcdefghijk').substring(0, 4)}\\?`));
    assert.equal(skip.ms, 0);
    skip.fn();
    assert.equal(video.currentTime, 40);
});

test('at double speed the skip comes in half the time', async () => {
    const { skip } = await watch({ segments: [sponsor(10, 40)], currentTime: 8, rate: 2 });
    assert.equal(skip.ms, 1000);
});

test('a preview of another video in the same player is left alone', async () => {
    const { skip } = await watch({ segments: [sponsor(10, 40)], currentTime: 8, playing: 'other123456' });
    assert.equal(skip, undefined);
});

test('pages without a video ask the SponsorBlock server nothing', async () => {
    const { asked } = await watch({ segments: [], hash: '#/?c=FEsubscriptions' });
    assert.equal(asked.length, 0);
});

test('the channel button removes what it says: a pinned channel goes, YouTube\'s own entry is hidden and comes back', () => {
    const channel = { browseId: 'UC1', title: 'One' };
    const pinned = toggledChannel(['FEa'], [], channel);
    assert.deepEqual(pinned, { order: ['FEa', channel], hidden: [] });
    assert.ok(channelInSidebar(pinned.order, pinned.hidden, 'UC1'));
    assert.deepEqual(toggledChannel(pinned.order, pinned.hidden, channel), { order: ['FEa'], hidden: [] });

    const hidden = toggledChannel(['FEa', 'UC1'], [], channel);
    assert.deepEqual(hidden, { order: ['FEa', 'UC1'], hidden: ['UC1'] });
    assert.ok(!channelInSidebar(hidden.order, hidden.hidden, 'UC1'));
    assert.deepEqual(toggledChannel(hidden.order, hidden.hidden, channel), { order: ['FEa', 'UC1'], hidden: [] });
});

test('a preferred quality the video does not have gives the best one below it, not the highest there is', () => {
    const offered = [['hd2160', '2160p60'], ['hd1440', '1440p60'], ['large', '480p'], ['medium', '360p']].map(([quality, qualityLabel]) => ({ quality, qualityLabel }));
    assert.equal(pickQuality(offered, '1440p'), 'hd1440');
    assert.equal(pickQuality(offered, '1080p'), 'large');
    assert.equal(pickQuality(offered, '144p'), 'medium', 'only better ones: the lowest');
    assert.equal(pickQuality([], '1080p'), 'highres');
    assert.equal(pickQuality(undefined, '1080p'), 'highres');
});
