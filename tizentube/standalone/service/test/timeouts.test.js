'use strict';
// A request never waits for ever when the network is away, and a paused video is not taken for a dead connection.
const assert = require('node:assert/strict');
const dns = require('node:dns');
const http = require('node:http');
const net = require('node:net');
const { Writable } = require('node:stream');
const { test } = require('node:test');
const fetch = require('../utils/httpFetch');

test('no answer from the address book, and no connection: given up after the timeout', async (t) => {
    t.mock.method(dns, 'lookup', () => {});
    await assert.rejects(fetch('http://example.test/', { timeout: 60 }), { code: 'ETIMEDOUT' });
    t.mock.method(net.Socket.prototype, 'connect', function () { this.connecting = true; return this; });
    await assert.rejects(fetch('http://127.0.0.1:9/', { timeout: 60 }), { code: 'ETIMEDOUT' });
});

test('a download that stops halfway fails, one whose reader pauses goes on', async () => {
    const big = Buffer.alloc(3e7);
    const server = http.createServer((req, res) => { if (req.url === '/stops') { res.write('part'); } else res.end(big); });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const stops = await fetch(base + '/stops', { timeout: 60 });
    await assert.rejects(stops.text(), { code: 'ECONNRESET' });

    const response = await fetch(base + '/', { timeout: 60 });
    let read = 0, paused = false, failed = null;
    response.onFail((err) => { failed = err; });
    await new Promise((resolve) => {
        const slow = new Writable({ write(chunk, encoding, next) {
            read += chunk.length;
            if (paused || read < 1e6) return next();
            paused = true;
            setTimeout(next, 300);
        } });
        response.onFail(resolve);
        slow.on('finish', resolve);
        response.body.pipe(slow);
    });
    assert.equal(failed, null);
    assert.equal(read, big.length);
    server.closeAllConnections();
    server.close();
});
