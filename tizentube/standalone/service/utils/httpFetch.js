'use strict';
// A small fetch() for this service, built on http/https. It replaces node-fetch, whose current releases are ESM-only
// and cannot run on the old Node of a TV. Only what the proxy and the injector need is implemented: GET/POST with a
// stream or string body, manual redirects, transparent gzip/deflate/brotli, and a response with
// status, headers.get(), headers.raw(), body (a stream), text() and json().
const http = require('http');
const https = require('https');
const zlib = require('zlib');
const urlModule = require('url');

const MAX_HEADER_SIZE = 5 * 1024 * 1024;

// vetrocustom: connections to YouTube are kept open between requests. Node before 19 opens a new one (TCP and TLS) for every
// request, and every API call, picture and piece of video of the TV app goes through here.
// A connection that was idle for longer than this is not used again: after standby it is dead without anyone having told us.
const IDLE_MS = 20000;
const MAX_BUFFERED_BODY = 1024 * 1024;
const freshAgent = new https.Agent({ keepAlive: false });
const keepAliveAgent = new https.Agent({ keepAlive: true, maxFreeSockets: 6 });
keepAliveAgent.on('free', function (socket) {
    socket.ttIdleSince = Date.now();
});

function dropOldConnections(now) {
    Object.keys(keepAliveAgent.freeSockets).forEach(function (name) {
        const keep = [];
        keepAliveAgent.freeSockets[name].forEach(function (socket) {
            const idle = now - socket.ttIdleSince;
            if (!socket.destroyed && idle >= 0 && idle < IDLE_MS) keep.push(socket);
            else socket.destroy();
        });
        // Taken out here as well: the Node of a TV hands out a closed connection until its close event has passed.
        if (keep.length) keepAliveAgent.freeSockets[name] = keep;
        else delete keepAliveAgent.freeSockets[name];
    });
}

function decode(response) {
    const encoding = String(response.headers['content-encoding'] || '').toLowerCase();
    if (encoding === 'gzip' || encoding === 'x-gzip') return response.pipe(zlib.createGunzip());
    if (encoding === 'deflate') return response.pipe(zlib.createInflate());
    if (encoding === 'br' && zlib.createBrotliDecompress) return response.pipe(zlib.createBrotliDecompress());
    return response;
}

function readAll(stream, onFail) {
    return new Promise(function (resolve, reject) {
        const chunks = [];
        stream.on('data', function (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        stream.on('end', function () {
            resolve(Buffer.concat(chunks).toString('utf8'));
        });
        onFail(reject);
    });
}

// The connection can break halfway a body, and a zipped body can be damaged. Without a listener the first left the reader
// waiting for ever and the second ended the whole service.
function failures(response, stream) {
    const listeners = [];
    let failed = null;
    function fail(err) {
        if (failed) return;
        failed = err || Object.assign(new Error('The connection was closed halfway the response'), { code: 'ECONNRESET' });
        listeners.splice(0).forEach(function (listener) { listener(failed); });
    }
    response.on('aborted', function () { fail(); });
    response.on('error', fail);
    if (stream !== response) stream.on('error', fail);
    return function (listener) {
        if (failed) listener(failed);
        else listeners.push(listener);
    };
}

function wrap(response, stream) {
    const onFail = failures(response, stream);
    const raw = {};
    Object.keys(response.headers).forEach(function (name) {
        const value = response.headers[name];
        raw[name] = Array.isArray(value) ? value : [value];
    });
    let used = null;
    function text() {
        if (!used) used = readAll(stream, onFail);
        return used;
    }
    return {
        status: response.statusCode,
        statusText: response.statusMessage,
        ok: response.statusCode >= 200 && response.statusCode < 300,
        headers: {
            raw: function () {
                return raw;
            },
            get: function (name) {
                const value = raw[String(name).toLowerCase()];
                return value ? value.join(', ') : null;
            },
        },
        body: stream,
        onFail: onFail, // vetrocustom: called once when the body cannot be read to its end
        text: text,
        json: function () {
            return text().then(JSON.parse);
        },
    };
}

function readBody(body) {
    return new Promise(function (resolve, reject) {
        const chunks = [];
        body.on('data', function (chunk) { chunks.push(chunk); });
        body.on('end', function () { resolve(Buffer.concat(chunks)); });
        body.on('error', reject);
        body.on('aborted', function () { reject(new Error('The request was closed halfway its body')); });
    });
}

function fetch(target, options) {
    const opts = options || {};
    const parsed = urlModule.parse(String(target));
    const body = opts.body;
    const isStream = !!body && typeof body.pipe === 'function';
    if (parsed.protocol !== 'https:') return send(parsed, opts, body, undefined);
    if (!isStream) return send(parsed, opts, body, keepAliveAgent);
    // A small body (YouTube's API calls) is read first, so it can be sent again when a kept connection turns out to be closed.
    const length = Number((opts.headers || {})['content-length']);
    if (!(length >= 0 && length <= MAX_BUFFERED_BODY)) return send(parsed, Object.assign({}, opts, { timeout: 0 }), body, freshAgent); // an upload may take long
    return readBody(body).then(function (data) { return send(parsed, opts, data, keepAliveAgent); });
}

function send(parsed, opts, body, agent) {
    return new Promise(function (resolve, reject) {
        const transport = parsed.protocol === 'https:' ? https : http;
        if (agent === keepAliveAgent) dropOldConnections(Date.now());
        let answered = false;
        let givenUp = false;
        let reused = false;
        let waiting = null; // the response, once it is there
        let timer = null;
        const request = transport.request(
            {
                protocol: parsed.protocol,
                hostname: parsed.hostname,
                port: parsed.port,
                path: parsed.path,
                method: opts.method || 'GET',
                headers: opts.headers || {},
                maxHeaderSize: MAX_HEADER_SIZE,
                agent: agent,
            },
            function (response) {
                answered = true;
                waiting = response;
                clearTimeout(timer);
                resolve(wrap(response, decode(response)));
            }
        );
        request.on('socket', function (socket) { reused = socket.ttIdleSince !== undefined; });
        request.on('error', function (err) {
            clearTimeout(timer);
            // YouTube closed the kept connection just as it was used again: nothing was answered, so ask once more on a new one.
            if (reused && !answered && !givenUp && (err.code === 'ECONNRESET' || err.code === 'EPIPE')) {
                return send(parsed, opts, body, freshAgent).then(resolve, reject);
            }
            reject(err);
        });
        function giveUp(message, code) {
            const err = new Error(message);
            err.code = code;
            givenUp = true;
            clearTimeout(timer);
            request.abort();
            reject(err);
        }
        // vetrocustom: optional timeout (ms), so a request right after the TV comes on cannot hang forever.
        if (opts.timeout > 0) {
            const expired = function () { giveUp('Request timed out after ' + opts.timeout + ' ms', 'ETIMEDOUT'); };
            // Until the answer comes this service keeps the time itself: request.setTimeout only starts counting once there is a
            // connection, so with the Wi-Fi away a request waited minutes for the address or the connection.
            timer = setTimeout(expired, opts.timeout);
            // After that: when nothing arrives any more, but not while the reader has paused the download.
            request.setTimeout(opts.timeout, function () { if (waiting && !waiting.isPaused()) expired(); });
        }
        // vetrocustom: gives the caller a way to stop a download nobody waits for any more.
        if (opts.onStart) opts.onStart(function () { giveUp('Request stopped', 'ESTOPPED'); });
        if (body && typeof body.pipe === 'function') body.pipe(request);
        else request.end(body === undefined || body === null ? undefined : body);
    });
}

module.exports = fetch;
module.exports.IDLE_MS = IDLE_MS;
module.exports.agents = [keepAliveAgent, freshAgent]; // for the tests
