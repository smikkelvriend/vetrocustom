"use strict";

// TizenTube Standalone service

const express = require('express');
const app = express();
const PORT = 8100;
const fetch = require('./utils/httpFetch');
const cobaltSetup = require('./utils/cobaltSetup.js');
const startServer = require('./utils/cobaltProxyServer.js');
const URL = require('url');
const path = require('path');
const targetOf = require('./utils/target.js');
const injector = require('./utils/injector.js');
const settingsCopy = require('./utils/settingsCopy.js');
const openVideo = require('./utils/openVideo.js');
const userScriptSource = require('./utils/userScriptSource.js');
const fs = require('fs');

// vetrocustom: the userscript and the translations ship with the widget (build-service.js copies them next to this file).
let bundledUserScript = null;
function getBundledUserScript() {
    if (bundledUserScript === null) {
        try {
            bundledUserScript = fs.readFileSync(path.join(__dirname, 'userScript.js'), 'utf8');
        } catch (e) {
            console.error('Bundled userscript missing', e);
            bundledUserScript = '';
        }
    }
    return bundledUserScript;
}
const LANG_FILE_RE = /^[a-z]{2,8}\.json$/;

// vetrocustom: requests without a body are retried while the network is not up yet (right after the TV comes on).
const NETWORK_ERROR_CODES = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN'];
function isNetworkError(err) {
    return !!err && NETWORK_ERROR_CODES.indexOf(err.code) !== -1;
}
function fetchWithRetry(url, options, attempts, delayMs) {
    return fetch(url, options).catch(function (err) {
        if (attempts <= 1 || !isNetworkError(err)) throw err;
        return new Promise(function (resolve) { setTimeout(resolve, delayMs); }).then(function () {
            return fetchWithRetry(url, options, attempts - 1, delayMs);
        });
    });
}
// Shown instead of "Proxy Connection Broken" when YouTube cannot be reached: it tries again by itself.
function waitingPage(reason) {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
        'body{background:#0f0f0f;color:#fff;font-family:Roboto,Arial,sans-serif;display:flex;flex-direction:column;justify-content:center;align-items:center;height:100vh;margin:0}' +
        'h1{font-size:72px;margin:0}p{font-size:32px;color:#aaa}</style></head><body>' +
        '<h1>TizenTube</h1><p>Waiting for the network... retrying</p><p style="font-size:20px;color:#666">' + String(reason).replace(/[<>&]/g, '') + '</p>' +
        '<script>setTimeout(function(){location.reload()},3000)</script></body></html>';
}

// The token the page last used for its own API calls. YouTube's history reports are sent as image and
// beacon requests, which cannot carry an Authorization header, so they get this one (see the handler).
let lastAuthorization = null;

// YouTube's player sends its history reports (/api/stats/playback, /watchtime and /qoe) to
// //www.youtube.com. From a page served by this proxy that is a plain http request straight to YouTube,
// without the account, so nothing is recorded. This sends them through the proxy instead.
const historyReportsScript = String.raw`<script>(function () {
  function route(u) {
    try {
      var s = String(u);
      if (s.indexOf('/api/stats/') === -1) return u;
      var a = document.createElement('a');
      a.href = s;
      if (a.host !== location.host && /(^|\.)youtube\.com$/.test(a.hostname)) {
        return location.origin + a.pathname + a.search;
      }
    } catch (e) {}
    return u;
  }
  var open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    arguments[1] = route(url);
    return open.apply(this, arguments);
  };
  if (window.fetch) {
    var fetchOriginal = window.fetch;
    window.fetch = function (input, init) {
      return fetchOriginal.call(this, typeof input === 'string' ? route(input) : input, init);
    };
  }
  if (navigator.sendBeacon) {
    var beacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (url, data) { return beacon(route(url), data); };
  }
  var src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (src && src.set) {
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      get: src.get,
      set: function (value) { src.set.call(this, route(value)); }
    });
  }
})();</script>`;

app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    next();
});

app.get('/tizentube/getState', (req, res) => {
    injector.canConnectToDaemon().then(r => {
        // vetrocustom: lets the start page tell a service started before an update (still running the old files) from this one.
        r.serviceVersion = 2;
        res.json(r);
    });
});

app.get('/tizentube/userScript.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(getBundledUserScript());
});

app.get('/tizentube/lang/:file', (req, res) => {
    const file = String(req.params.file || '');
    if (!LANG_FILE_RE.test(file)) return res.status(404).end();
    fs.readFile(path.join(__dirname, 'lang', file), 'utf8', (err, text) => {
        if (err) return res.status(404).end();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.send(text);
    });
});

// When the app was opened and when this service answered, as the start page saw it, for the speed measurement in the settings.
// Handed out once: a reload of YouTube's page is not a start.
let launch = {};
app.get('/tizentube/launch', (req, res) => {
    res.json(launch);
    launch = {};
});

// Lets the start page wait until YouTube is reachable before it opens it.
app.get('/tizentube/ready', (req, res) => {
    if (req.query.launch) launch = { launch: Number(req.query.launch), service: Number(req.query.service) };
    fetch('https://www.youtube.com/tv', { method: 'HEAD', timeout: 4000, headers: { host: 'www.youtube.com' } })
        .then(r => { if (r.body && r.body.resume) r.body.resume(); res.json({ online: true }); })
        .catch(e => res.json({ online: false, error: String(e && (e.code || e.message)) }));
});

app.all('/tizentube/settings-copy', settingsCopy(`http://localhost:${PORT}`));
app.all('/tizentube/speed', settingsCopy(`http://localhost:${PORT}`, null, '/tizentube-speed', 'speed'));

app.all('/tizentube/recent', settingsCopy(`http://localhost:${PORT}`, null, '/tizentube-recent', 'recent'));
app.all('/tizentube/open', openVideo(`http://localhost:${PORT}`));

app.get('/tizentube/debugger', (req, res) => {
    const args = req.originalUrl.split('?')[1] || '';
    // Answer right away; the client doesn't wait for the debugger (a hanging request leaks a socket per launch).
    res.end();
    const interval = setInterval(() => {
        tizen.application.getAppsContext((appsContext) => {
            const packageId = tizen.application.getAppInfo().packageId;
            const app = appsContext.find(app => app.appId === `${packageId}.TizenTubeStandalone`);
            if (!app) {
                clearInterval(interval);
                injector.startDebugger(args);
            }
        });
    }, 50);
});

app.all('*', (req, res) => {
    const target = targetOf(req.url);
    const targetUrl = target.url;
    const isCorsBypass = target.kind === 'bypass';

    const headers = {};
    for (const key in req.headers) {
        if (Object.prototype.hasOwnProperty.call(req.headers, key)) {
            if (key === 'cookie') {
                headers[key] = req.headers[key]
                    .replace(/__LocalSecure-/g, '__Secure-')
                    .replace(/__LocalHost-/g, '__Host-');
                continue;
            }
            headers[key] = req.headers[key]
        }
    }

    try {
        const parsedUrl = URL.parse(targetUrl);
        headers['host'] = parsedUrl.host;
    } catch (e) {
        headers['host'] = isCorsBypass ? 'www.youtube.com' : 'www.youtube.com';
    }

    headers['origin'] = 'https://www.youtube.com';
    if (headers['referer']) {
        headers['referer'] = 'https://www.youtube.com/tv';
    }

    headers['accept-encoding'] = 'gzip, deflate';

    // History reports cannot carry an Authorization header themselves, so give them the token
    // the page used for its own API calls.
    if (req.path.indexOf('/youtubei/') === 0 && headers['authorization']) {
        lastAuthorization = headers['authorization'];
    }
    if (req.path.indexOf('/api/stats/') === 0 && !headers['authorization'] && lastAuthorization) {
        headers['authorization'] = lastAuthorization;
    }

    const hasBody = ['POST', 'PUT', 'PATCH'].indexOf(req.method) !== -1;
    const fetchOptions = {
        method: req.method,
        headers: headers,
        body: hasBody ? req : undefined,
        redirect: 'manual'
    };

    // vetrocustom: after a jump in the video, or Back, the player drops the piece it was loading. Stop its download too: it used
    // to stay open and unread. Only for video; YouTube's history reports must go through when the page closes.
    if (isCorsBypass && /\.googlevideo\.com$/.test(String(headers['host']).split(':')[0])) {
        let stop = null;
        let state = 'open';
        res.on('finish', () => { state = 'sent'; });
        res.on('close', () => {
            if (state !== 'open') return;
            state = 'closed';
            if (stop) stop();
        });
        fetchOptions.onStart = (abort) => {
            stop = abort;
            if (state === 'closed') abort();
        };
    }

    const isPage = target.kind === 'youtube' && req.url.indexOf('/tv') === 0 && req.url.indexOf('/tv_config') === -1;
    const doFetch = hasBody ? fetch(targetUrl, Object.assign({ timeout: 30000 }, fetchOptions))
        : fetchWithRetry(targetUrl, Object.assign({ timeout: isPage ? 15000 : 30000 }, fetchOptions), isPage ? 5 : 3, 1000);
    doFetch
        .then((response) => {
            if (req.method === 'OPTIONS') {
                res.status(200);
            } else {
                res.status(response.status);
            }

            const headerKeys = response.headers.raw();
            for (const key in headerKeys) {
                if (Object.prototype.hasOwnProperty.call(headerKeys, key)) {
                    const lowerKey = key.toLowerCase();
                    const skipHeaders = ['content-encoding', 'content-length', 'transfer-encoding', 'content-security-policy', 'alt-svc'];
                    if (isCorsBypass) skipHeaders.push('access-control-allow-origin');

                    if (skipHeaders.indexOf(lowerKey) !== -1) continue;

                    const value = response.headers.get(key);
                    if (lowerKey === 'set-cookie') {
                        const rawCookies = headerKeys[key];
                        if (Array.isArray(rawCookies)) {
                            const modifiedCookies = rawCookies.map(cookieStr => {
                                return cookieStr
                                    .replace(/^__Secure-/i, '__LocalSecure-')
                                    .replace(/^__Host-/i, '__LocalHost-')
                                    .replace(/Domain=[^;]+/i, 'Domain=localhost')
                                    .replace(/;\s*Secure/i, '')
                                    .replace(/;\s*SameSite=None/i, '')
                                    .replace(/;\s*;/g, ';')
                                    .replace(/;\s*$/, '');
                            });
                            res.setHeader('Set-Cookie', modifiedCookies);
                            continue;
                        }
                    }

                    res.setHeader(key, value);
                }
            }

            res.setHeader('Access-Control-Allow-Origin', '*');

            const contentType = response.headers.get('content-type') || '';

            if (contentType.indexOf('text/html') !== -1 ||
                contentType.indexOf('application/json') !== -1 ||
                contentType.indexOf('javascript') !== -1 ||
                contentType.indexOf('text/css') !== -1) {

                return response.text().then((text) => {
                    if (req.url.indexOf('/tv') === 0 && req.url.indexOf('/tv_config') === -1) {
                        // Insert the userscript for TizenTube
                        text += `<script src="${userScriptSource}"></script>`;
                        text += historyReportsScript;
                    }

                    const proxyPrefix = `http://localhost:${PORT}/cors-bypass/`;

                    // Rewrite rules for replacing URLs so CORS and presumably YT is happy.
                    text = text.replace(/https:\/\/([a-zA-Z0-9-.]+)\.googlevideo\.com/g, `${proxyPrefix}https://$1.googlevideo.com`);
                    text = text.replace(/https:\\\/\\\/([a-zA-Z0-9-.]+)\.googlevideo\.com/g, `http:\\\/\\\/localhost:${PORT}\\\/cors-bypass\\\/https:\\\/\\\/$1.googlevideo.com`);
                    text = text.replace(/"\/\/([a-zA-Z0-9-.]+)\.googlevideo\.com/g, `"${proxyPrefix}https://$1.googlevideo.com`);

                    text = text.replace(/https:\/\/www\.gstatic\.com/g, `${proxyPrefix}https://www.gstatic.com`);
                    text = text.replace(/http:\/\/www\.gstatic\.com/g, `${proxyPrefix}https://www.gstatic.com`);
                    text = text.replace(/"\/\/www\.gstatic\.com/g, `"${proxyPrefix}https://www.gstatic.com`);
                    text = text.replace(/\(\/\/www\.gstatic\.com/g, `(${proxyPrefix}https://www.gstatic.com`);

                    text = text.replace(/https:\/\/yt3\.ggpht\.com/g, `${proxyPrefix}https://yt3.ggpht.com`);

                    text = text.replace(/https:\/\/clients1\.google\.com/g, `${proxyPrefix}https://clients1.google.com`);
                    text = text.replace(/http:\/\/clients1\.google\.com/g, `${proxyPrefix}https://clients1.google.com`);
                    text = text.replace(/"\/\/clients1\.google\.com/g, `"${proxyPrefix}https://clients1.google.com`);

                    text = text.replace('Set(["www.youtube.com","accounts.google.com"]);', 'Set(["www.youtube.com", "accounts.google.com", "localhost"]);');
                    text = text.replace(/:document\.location\.toString\(\)/g, `:document.location.toString().replace("http://localhost:${PORT}", "https://www.youtube.com")`);
                    text = text.replace(/euri:[^,]+,/g, `euri:document.location.toString().replace("http://localhost:${PORT}", "https://www.youtube.com"),`)
                    text = text.replace(/https:\/\/s\.youtube\.com/g, `${proxyPrefix}https://s.youtube.com`);
                    text = text.replace(/redirector.googlevideo.com/g, `${proxyPrefix}https://redirector.googlevideo.com`);
                    text = text.replace(/this.scheme="https"/, 'this.scheme="http"');
                    text = text.replace(/https\:\/\/jnn-pa.googleapis.com/g, `${proxyPrefix}https://jnn-pa.googleapis.com`);
                    text = text.replace(/https:\/\/yt3\.googleusercontent\.com/g, `${proxyPrefix}https://yt3.googleusercontent.com`);
                    text = text.replace(/"\/\/yt3\.googleusercontent\.com/g, `"${proxyPrefix}https://yt3.googleusercontent.com`);

                    // In order to fix history not working
                    text = text.replace(/=window\.location\.href;/, `=window.location.href.replace("http://localhost:${PORT}", "https://www.youtube.com");`)
                    text = text.replace(/=document\.location\.href/, `=document.location.href.replace("http://localhost:${PORT}", "https://www.youtube.com")`)

                    res.send(text);
                });
            } else {
                if (response.body) {
                    // Cut off halfway: say so to the player, which then asks again, instead of leaving it waiting.
                    response.onFail(() => res.destroy());
                    response.body.pipe(res);
                } else {
                    res.end();
                }
            }
        })
        .catch((error) => {
            console.error(`Proxy Error for [${targetUrl}]: ${error}`);
            console.error(error.stack)
            if (!res.headersSent) {
                if (isPage) { // whatever went wrong: with a clock that is not set yet after a power cut, for one, every certificate is refused
                    res.status(503).setHeader('Content-Type', 'text/html; charset=utf-8');
                    res.send(waitingPage(error.code || error.message));
                } else {
                    res.status(500).send('Proxy Connection Broken');
                }
            }
        });
});

app.listen(PORT, '127.0.0.1');


if (cobaltSetup()) {
    startServer();
} else {
    // Start the DIAL server
    global.isTizenTube = true;
    require(path.join(__dirname, '../../../dist/service.js'));
}

// To avoid issues on newer versions of Tizen.
module.exports = {
    onStart: () => {},
    onRequest: () => {},
    onStop: () => {}
};
