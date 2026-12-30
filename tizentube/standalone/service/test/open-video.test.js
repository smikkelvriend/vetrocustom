'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const openVideo = require('../utils/openVideo');

test('a video asked for by an app on the TV is handed out once, to TizenTube only', () => {
    let clock = 1000;
    const route = openVideo('http://localhost:8100', () => clock);
    const ask = (method, v, origin) => {
        const out = { status: 200 };
        const res = { setHeader() {}, status(code) { out.status = code; return res; }, json(body) { out.body = body; } };
        route({ method, query: { v }, headers: origin === undefined ? {} : { origin } }, res);
        return out;
    };
    assert.deepEqual(ask('GET').body, { v: null });
    assert.equal(ask('POST', 'dQw4w9WgXcQ', 'null').status, 200);
    assert.equal(ask('GET', undefined, 'https://example.com').status, 403);
    assert.deepEqual(ask('GET', undefined, 'http://localhost:8100').body, { v: 'dQw4w9WgXcQ' });
    assert.deepEqual(ask('GET').body, { v: null }, 'once');
    ask('POST', 'dQw4w9WgXcQ', 'file://');
    clock += 61000;
    assert.deepEqual(ask('GET').body, { v: null }, 'not a minute later');
    assert.equal(ask('POST', 'dQw4w9WgXcQ', 'https://example.com').status, 403);
    for (const bad of ['', 'x', 'dQw4w9WgXcQ&x=1', undefined]) assert.equal(ask('POST', bad, 'null').status, 400);
    assert.equal(ask('DELETE').status, 405);
});
