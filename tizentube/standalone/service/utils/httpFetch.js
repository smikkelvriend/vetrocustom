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

function decode(response) {
    const encoding = String(response.headers['content-encoding'] || '').toLowerCase();
    if (encoding === 'gzip' || encoding === 'x-gzip') return response.pipe(zlib.createGunzip());
    if (encoding === 'deflate') return response.pipe(zlib.createInflate());
    if (encoding === 'br' && zlib.createBrotliDecompress) return response.pipe(zlib.createBrotliDecompress());
    return response;
}

function readAll(stream) {
    return new Promise(function (resolve, reject) {
        const chunks = [];
        stream.on('data', function (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        stream.on('end', function () {
            resolve(Buffer.concat(chunks).toString('utf8'));
        });
        stream.on('error', reject);
    });
}

function wrap(response, stream) {
    const raw = {};
    Object.keys(response.headers).forEach(function (name) {
        const value = response.headers[name];
        raw[name] = Array.isArray(value) ? value : [value];
    });
    let used = null;
    function text() {
        if (!used) used = readAll(stream);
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
        text: text,
        json: function () {
            return text().then(JSON.parse);
        },
    };
}

function fetch(target, options) {
    const opts = options || {};
    return new Promise(function (resolve, reject) {
        const parsed = urlModule.parse(String(target));
        const transport = parsed.protocol === 'https:' ? https : http;
        const request = transport.request(
            {
                protocol: parsed.protocol,
                hostname: parsed.hostname,
                port: parsed.port,
                path: parsed.path,
                method: opts.method || 'GET',
                headers: opts.headers || {},
                maxHeaderSize: MAX_HEADER_SIZE,
            },
            function (response) {
                resolve(wrap(response, decode(response)));
            }
        );
        request.on('error', reject);
        // vetrocustom: optional timeout (ms), so a request right after the TV comes on cannot hang forever.
        if (opts.timeout > 0) {
            request.setTimeout(opts.timeout, function () {
                const err = new Error('Request timed out after ' + opts.timeout + ' ms');
                err.code = 'ETIMEDOUT';
                request.abort();
                reject(err);
            });
        }
        const body = opts.body;
        if (body && typeof body.pipe === 'function') body.pipe(request);
        else request.end(body === undefined || body === null ? undefined : body);
    });
}

module.exports = fetch;
