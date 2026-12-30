'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const { test } = require('node:test');
const settingsCopy = require('../utils/settingsCopy');

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const ask = (port, method, body, headers) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, headers: headers || {} }, (res) => {
        let text = '';
        res.on('data', (c) => { text += c; });
        res.on('end', () => resolve({ status: res.statusCode, text }));
    });
    req.on('error', reject);
    req.end(body);
});

test('the copy goes to Vetro without an origin, for TizenTube\'s own page only', async () => {
    const seen = [];
    const vetro = http.createServer((req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => { seen.push([req.method, req.url, req.headers.origin, body]); res.end('{"ok":true}'); });
    });
    const vetroPort = await listen(vetro);
    const app = require('express')();
    app.all('*', settingsCopy('http://localhost:8100', vetroPort));
    const server = http.createServer(app);
    const port = await listen(server);
    const own = { origin: 'http://localhost:8100' };
    try {
        assert.deepEqual(await ask(port, 'GET'), { status: 200, text: '{"ok":true}' });
        assert.equal((await ask(port, 'POST', 'tt1.é', own)).status, 200);
        assert.deepEqual(seen, [['GET', '/tizentube-settings', undefined, ''], ['POST', '/tizentube-settings', undefined, '{"code":"tt1.é"}']]);
        const speed = require('express')();
        speed.all('*', settingsCopy('http://localhost:8100', vetroPort, '/tizentube-speed', 'speed'));
        const other = http.createServer(speed);
        assert.equal((await ask(await listen(other), 'POST', '{}', own)).status, 200);
        other.close();
        assert.deepEqual(seen.pop(), ['POST', '/tizentube-speed', undefined, '{"speed":"{}"}']);
        assert.equal((await ask(port, 'POST', 'tt1.x', { origin: 'https://example.com' })).status, 403);
        assert.equal((await ask(port, 'GET', null, { origin: 'null' })).status, 403);
        assert.equal((await ask(port, 'DELETE', null, own)).status, 405);
        assert.equal((await ask(port, 'POST', 'x'.repeat(300000), own)).status, 413);
        assert.equal(seen.length, 2);
        await new Promise((resolve) => vetro.close(resolve));
        assert.equal((await ask(port, 'GET')).status, 502, 'Vetro is not there');
    } finally {
        server.close();
        vetro.close();
    }
});
