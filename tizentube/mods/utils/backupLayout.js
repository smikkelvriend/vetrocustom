// A backup code is one long run of letters with no spaces, which a TV panel cannot wrap: it runs past the edge and over the QR code.
// Show it in short lines of small groups instead. Spaces are ignored when the code is typed back in.
export const GROUP = 6;
export const GROUPS_PER_LINE = 4;

export function formatCode(code) {
    const text = String(code || '').replace(/\s+/g, '');
    const groups = [];
    for (let i = 0; i < text.length; i += GROUP) groups.push(text.slice(i, i + GROUP));
    const lines = [];
    for (let i = 0; i < groups.length; i += GROUPS_PER_LINE) lines.push(groups.slice(i, i + GROUPS_PER_LINE).join(' '));
    return lines;
}
