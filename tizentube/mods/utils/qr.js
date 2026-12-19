import qrcode from 'qrcode-generator';

// Makes a QR code image (data URL) that fits the screen: the cell size is chosen from how many modules the code needs, so a short
// link gets big, easy-to-scan cells and a longer backup shrinks instead of spilling out of the panel. Returns null when the
// code would need cells too small to scan reliably (the caller then shows the text only).
export const MIN_CELL = 3;
export const MARGIN_CELLS = 2;

// Target side length in pixels: about 40% of the shorter screen side, kept between 200 and 360.
export function targetSize(viewportWidth, viewportHeight) {
    const shorter = Math.min(viewportWidth || 1080, viewportHeight || 1080);
    return Math.max(200, Math.min(360, Math.floor(shorter * 0.4)));
}

export function qrDataUrl(text, options) {
    const o = options || {};
    try {
        const qr = qrcode(0, o.level || 'M');
        qr.addData(String(text));
        qr.make();
        const modules = qr.getModuleCount();
        const cell = Math.min(o.maxCell || 8, Math.floor((o.size || 320) / (modules + MARGIN_CELLS * 2)));
        if (cell < MIN_CELL) return null;
        return qr.createDataURL(cell, MARGIN_CELLS);
    } catch (err) {
        return null;
    }
}
