'use strict';
// Where a request of the TV app goes. The app talks to this service only; the address says what it is for.
const DIAL_PORT = 8095; // service/service.js when it runs inside TizenTube

module.exports = function target(url) {
    if (url.indexOf('/cors-bypass/') === 0) {
        const raw = url.substring('/cors-bypass/'.length);
        return { kind: 'bypass', url: raw.indexOf('http') === 0 ? raw : 'https://' + raw };
    }
    // vetrocustom: YouTube reports its screen id here ("additionalDataUrl" of the start page), and phones on the network read it
    // from the DIAL service to connect. It went to youtube.com, which refused it, so phones never learned which screen this is.
    if (url.indexOf('/dial/') === 0) return { kind: 'dial', url: 'http://127.0.0.1:' + DIAL_PORT + url };
    return { kind: 'youtube', url: 'https://www.youtube.com' + url };
};
