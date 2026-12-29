import assert from 'node:assert/strict';
import { test } from 'node:test';

const listeners = {};
const video = {
    currentTime: 0, duration: NaN, playbackRate: 1,
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
};
const emit = (type) => (listeners[type] || []).forEach((fn) => fn());
let playing = '';
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.localStorage = {};
globalThis.location = { hash: '', search: '' };
Object.assign(console, { info() {}, log() {}, warn() {} });

const realInterval = globalThis.setInterval;
globalThis.setInterval = () => 0; // the module looks for the page's own video; this test hands it one
globalThis.document = { querySelector: (s) => (s === '.html5-video-player' ? { getVideoData: () => ({ video_id: playing }) } : null), addEventListener() {}, documentElement: {}, body: null };

const { configRead, configWrite } = await import('../config.js');
const speed = await import('../utils/channelSpeed.js');
const { attach } = await import('../features/localResume.js');
const { isOverdue } = await import('../utils/playbackFormat.js');
globalThis.setInterval = realInterval;
attach(video);
const open = (id) => { location.hash = `#/watch?v=${id}`; };
const load = (id, duration) => { playing = id; Object.assign(video, { duration, currentTime: 0 }); emit('loadedmetadata'); };

test('a position is stored for the video it belongs to, not for the one that opens next', () => {
    configWrite('resumeLocally', true);
    configWrite('resumePositions', { videoB: 200 });
    open('videoA');
    load('videoA', 1200);
    video.currentTime = 600;
    open('videoB'); // the address is ahead: A is still in the player
    emit('pause');
    assert.deepEqual(configRead('resumePositions'), { videoB: 200, videoA: 600 });
    Object.assign(video, { currentTime: 0, duration: NaN }); // A makes way
    playing = 'videoB';
    emit('emptied');
    emit('pause');
    assert.equal(configRead('resumePositions').videoB, 200, 'B keeps its place');
    load('videoB', 900);
    assert.equal(video.currentTime, 200);
});

test('leaving for the home page keeps the position, and a preview there stores nothing', () => {
    configWrite('resumePositions', {});
    open('videoA');
    load('videoA', 1200);
    video.currentTime = 300;
    location.hash = '#/';
    emit('pause');
    assert.deepEqual(configRead('resumePositions'), { videoA: 300 });
    emit('emptied');
    load('videoC', 500);
    video.currentTime = 100;
    emit('pause');
    assert.deepEqual(configRead('resumePositions'), { videoA: 300 });
});

test('a speed picked in a video lasts through jumps in that video only', () => {
    configWrite('resetSpeedEachVideo', true);
    configWrite('videoSpeed', 1.5);
    speed.pickSpeed('videoA', 1.5);
    assert.equal(speed.speedFor('videoA'), 1.5);
    assert.equal(speed.speedFor('videoB'), 1);
    speed.pickSpeed('', 2);
    assert.equal(speed.speedFor(''), 1, 'no video, no pick');
});

test('a sleep timer that standby held up does nothing any more', () => {
    assert.equal(isOverdue(1000, 1500), false);
    assert.equal(isOverdue(1000, 3600000), true);
});
