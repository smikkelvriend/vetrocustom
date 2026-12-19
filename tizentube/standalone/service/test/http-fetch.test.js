'use strict';
const assert = require('assert');
const http = require('http');
const zlib = require('zlib');
const { test } = require('node:test');
const fetch = require('../utils/httpFetch');

function serve(handler) {
    return new Promise((resolve) => {
        const server = http.createServer(handler);
        server.listen(0, '127.0.0.1', () => resolve({ server, base: 'http://127.0.0.1:' + server.address().port }));
    });
}

test('GET returns status, headers, text and json, and unzips gzip bodies', async () => {
    const { server, base } = await serve((req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Set-Cookie', ['a=1', 'b=2']);
        res.end(zlib.gzipSync('{"ok":true}'));
    });
    const response = await fetch(base + '/x');
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.headers.get('content-type'), 'application/json');
    assert.deepStrictEqual(response.headers.raw()['set-cookie'], ['a=1', 'b=2']);
    assert.deepStrictEqual(await response.json(), { ok: true });
    server.close();
});

test('redirects are not followed and a POST body is streamed through', async () => {
    const { server, base } = await serve((req, res) => {
        if (req.url === '/go') {
            res.statusCode = 302;
            res.setHeader('Location', '/there');
            return res.end();
        }
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => res.end(req.method + ':' + body));
    });
    const redirect = await fetch(base + '/go', { redirect: 'manual' });
    assert.strictEqual(redirect.status, 302);
    assert.strictEqual(redirect.headers.get('location'), '/there');
    const echoed = await fetch(base + '/echo', { method: 'POST', body: 'hello' });
    assert.strictEqual(await echoed.text(), 'POST:hello');
    server.close();
});

test('a refused connection rejects', async () => {
    await assert.rejects(fetch('http://127.0.0.1:1/'));
});
