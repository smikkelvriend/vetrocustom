'use strict';
// The connection to YouTube is kept open between requests, and that never costs a request: not after standby, not when
// YouTube closes it first, not when a download is cut off or stopped.
const assert = require('node:assert/strict');
const https = require('node:https');
const zlib = require('node:zlib');
const { test, before, after } = require('node:test');
const forge = require('node-forge');
const fetch = require('../utils/httpFetch');

let server, base, connections = 0, handler, sockets = [];
before(async () => {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date(Date.now() - 1000);
    cert.validity.notAfter = new Date(Date.now() + 86400000);
    cert.setSubject([{ name: 'commonName', value: 'localhost' }]);
    cert.setIssuer(cert.subject.attributes);
    cert.setExtensions([{ name: 'basicConstraints', cA: true }, { name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }] }]);
    cert.sign(keys.privateKey, forge.md.sha256.create());
    const pem = forge.pki.certificateToPem(cert);
    fetch.agents.forEach((agent) => { agent.options.ca = pem; });
    server = https.createServer({ key: forge.pki.privateKeyToPem(keys.privateKey), cert: pem }, (req, res) => handler(req, res));
    server.keepAliveTimeout = 0;
    server.on('secureConnection', (socket) => { connections++; sockets.push(socket); });
    await new Promise((resolve) => server.listen(0, 'localhost', resolve));
    base = 'https://localhost:' + server.address().port;
});
after(() => { sockets.forEach((s) => s.destroy()); server.close(); });

const echo = (req, res) => { let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => res.end(req.method + ':' + body)); };
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
const get = async (options) => { const r = await fetch(base + '/', options); const t = await r.text(); await settle(); return t; };

test('requests after each other share one connection', async () => {
    handler = echo;
    const start = connections;
    for (let i = 0; i < 4; i++) assert.equal(await get(), 'GET:');
    assert.equal(connections - start, 1);
});

test('a connection that was idle too long (standby) is not used again', async () => {
    handler = echo;
    await get();
    const start = connections, now = Date.now;
    Date.now = () => now() + fetch.IDLE_MS + 1000;
    try { assert.equal(await get(), 'GET:'); } finally { Date.now = now; }
    assert.equal(connections - start, 1);
    Date.now = () => now() - 60000; // the clock was set back, as after a boot
    try { assert.equal(await get(), 'GET:'); } finally { Date.now = now; }
    assert.equal(connections - start, 2);
});

test('YouTube closing the kept connection as it is used again: the request, body included, is sent once more', async () => {
    const { Readable } = require('node:stream');
    handler = echo;
    await get();
    let seen = 0;
    handler = (req, res) => { if (++seen === 1) req.socket.destroy(); else echo(req, res); };
    const body = Readable.from([Buffer.from('hel'), Buffer.from('lo')]);
    const answer = await fetch(base + '/', { method: 'POST', body, headers: { 'content-length': '5' } });
    assert.equal(await answer.text(), 'POST:hello');
    assert.equal(seen, 2);
});

test('a new connection that is closed without an answer is an error, not a second try', async () => {
    await settle();
    sockets.forEach((s) => s.destroy());
    await settle();
    let seen = 0;
    handler = (req) => { seen++; req.socket.destroy(); };
    await assert.rejects(fetch(base + '/'));
    assert.equal(seen, 1);
});

test('a body cut off halfway and a damaged zipped body fail instead of hanging or ending the service', async () => {
    handler = (req, res) => { res.setHeader('Content-Length', '100'); res.write('half'); setTimeout(() => req.socket.destroy(), 20); };
    await assert.rejects((await fetch(base + '/')).text());
    handler = (req, res) => { res.setHeader('Content-Encoding', 'gzip'); const z = zlib.gzipSync('x'.repeat(5000)); z.fill(0xff, 12, 30); res.end(z); };
    await assert.rejects((await fetch(base + '/')).text());
    const unread = await fetch(base + '/');
    await new Promise((resolve) => { unread.onFail(resolve); unread.body.resume(); });
});

test('a stopped download closes its connection and is not tried again', async () => {
    let seen = 0, closed;
    const gone = new Promise((resolve) => (closed = resolve));
    handler = (req, res) => { seen++; res.write('first'); req.socket.on('close', closed); };
    let stop;
    const response = await fetch(base + '/', { onStart: (abort) => (stop = abort) });
    const failed = new Promise((resolve) => response.onFail(resolve));
    stop();
    await gone;
    await failed;
    assert.equal(seen, 1);
});
