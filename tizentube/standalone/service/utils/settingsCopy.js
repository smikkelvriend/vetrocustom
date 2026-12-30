"use strict";

// vetrocustom: passes the copy of TizenTube's settings, and its speed measurement, on to Vetro on this TV (app/service/app-settings.js). The page cannot
// ask Vetro itself: Vetro refuses requests of web pages. Only TizenTube's own page may use this route.
const http = require('http');
const MAX_BYTES = 256 * 1024;
const TIMEOUT_MS = 4000;

module.exports = function settingsCopy(ownOrigin, port, path, field) {
    return function (req, res) {
        const origin = req.headers.origin;
        if (origin !== undefined && origin !== ownOrigin) return res.status(403).json({ ok: false });
        if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false });
        let answered = false;
        const answer = (status, body) => {
            if (answered) return;
            answered = true;
            res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(body);
        };
        const away = () => answer(502, '{"ok":false}');
        const pass = (body) => {
            const headers = body === null ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) };
            const out = http.request({ host: '127.0.0.1', port: port || 8099, path: path || '/tizentube-settings', method: req.method, headers: headers }, (vetro) => {
                let text = '';
                vetro.setEncoding('utf8');
                vetro.on('data', (chunk) => { text += chunk; });
                vetro.on('end', () => answer(vetro.statusCode, text));
                vetro.on('aborted', away);
            });
            out.setTimeout(TIMEOUT_MS, () => out.abort());
            out.on('error', away);
            out.end(body === null ? undefined : body);
        };
        if (req.method === 'GET') return pass(null);
        let code = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
            if (code.length + chunk.length > MAX_BYTES) return answer(413, '{"ok":false}');
            code += chunk;
        });
        req.on('end', () => { if (!answered) pass(JSON.stringify({ [field || 'code']: code })); });
    };
};
