"use strict";

// vetrocustom: "Continue watching" in Arn0 Launcher. When TizenTube is closed, Arn0 opens it with the video as an argument; when it
// is still open in the background it only comes back on screen, and asks here which video it was opened for.
const VIDEO_ID = /^[\w-]{11}$/;
const KEEP_MS = 60000;

module.exports = function openVideo(ownOrigin, now) {
    const time = now || Date.now;
    let wanted = null;
    return function (req, res) {
        const origin = req.headers.origin;
        res.setHeader('Cache-Control', 'no-store');
        if (req.method === 'POST') {
            // An app on the TV has no web address of its own; a web site always sends one.
            if (origin !== undefined && /^https?:/i.test(origin)) return res.status(403).json({ ok: false });
            const id = String(req.query.v || '');
            if (!VIDEO_ID.test(id)) return res.status(400).json({ ok: false });
            wanted = { id: id, at: time() };
            return res.json({ ok: true });
        }
        if (req.method !== 'GET') return res.status(405).json({ ok: false });
        if (origin !== undefined && origin !== ownOrigin) return res.status(403).json({ ok: false });
        const age = wanted ? time() - wanted.at : -1;
        const id = age >= 0 && age < KEEP_MS ? wanted.id : null;
        wanted = null;
        res.json({ v: id });
    };
};
