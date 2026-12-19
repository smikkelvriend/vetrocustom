// Minimal ZIP reader and writer for rewriting APKs without recompressing them.
const zlib = require('zlib');

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

function readZip(buf) {
    const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (eocd < 0) throw new Error('not a zip archive');
    const count = buf.readUInt16LE(eocd + 10);
    let cursor = buf.readUInt32LE(eocd + 16);
    const entries = [];

    for (let index = 0; index < count; index++) {
        if (buf.readUInt32LE(cursor) !== 0x02014b50) throw new Error('bad central directory');
        const versionMade = buf.readUInt16LE(cursor + 4);
        const versionNeeded = buf.readUInt16LE(cursor + 6);
        const flags = buf.readUInt16LE(cursor + 8);
        const method = buf.readUInt16LE(cursor + 10);
        const time = buf.readUInt16LE(cursor + 12);
        const date = buf.readUInt16LE(cursor + 14);
        const crc = buf.readUInt32LE(cursor + 16);
        const compressedSize = buf.readUInt32LE(cursor + 20);
        const uncompressedSize = buf.readUInt32LE(cursor + 24);
        const nameLength = buf.readUInt16LE(cursor + 28);
        const extraLength = buf.readUInt16LE(cursor + 30);
        const commentLength = buf.readUInt16LE(cursor + 32);
        const externalAttr = buf.readUInt32LE(cursor + 38);
        const localOffset = buf.readUInt32LE(cursor + 42);
        const name = buf.subarray(cursor + 46, cursor + 46 + nameLength);
        const comment = buf.subarray(cursor + 46 + nameLength + extraLength, cursor + 46 + nameLength + extraLength + commentLength);
        const localNameLength = buf.readUInt16LE(localOffset + 26);
        const localExtraLength = buf.readUInt16LE(localOffset + 28);
        const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
        entries.push({
            name,
            comment,
            method,
            flags: flags & ~0x8,
            time,
            date,
            versionMade,
            versionNeeded,
            externalAttr,
            crc,
            uncompressedSize,
            compressed: Buffer.from(buf.subarray(dataOffset, dataOffset + compressedSize))
        });
        cursor += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
}

function writeZip(entries) {
    const parts = [];
    let offset = 0;
    for (const entry of entries) {
        entry.localOffset = offset;
        const header = Buffer.alloc(30);
        header.writeUInt32LE(0x04034b50, 0);
        header.writeUInt16LE(entry.versionNeeded, 4);
        header.writeUInt16LE(entry.flags, 6);
        header.writeUInt16LE(entry.method, 8);
        header.writeUInt16LE(entry.time, 10);
        header.writeUInt16LE(entry.date, 12);
        header.writeUInt32LE(entry.crc, 14);
        header.writeUInt32LE(entry.compressed.length, 18);
        header.writeUInt32LE(entry.uncompressedSize, 22);
        header.writeUInt16LE(entry.name.length, 26);
        header.writeUInt16LE(0, 28);
        parts.push(header, entry.name, entry.compressed);
        offset += header.length + entry.name.length + entry.compressed.length;
    }

    const centralOffset = offset;
    for (const entry of entries) {
        const header = Buffer.alloc(46);
        header.writeUInt32LE(0x02014b50, 0);
        header.writeUInt16LE(entry.versionMade, 4);
        header.writeUInt16LE(entry.versionNeeded, 6);
        header.writeUInt16LE(entry.flags, 8);
        header.writeUInt16LE(entry.method, 10);
        header.writeUInt16LE(entry.time, 12);
        header.writeUInt16LE(entry.date, 14);
        header.writeUInt32LE(entry.crc, 16);
        header.writeUInt32LE(entry.compressed.length, 20);
        header.writeUInt32LE(entry.uncompressedSize, 24);
        header.writeUInt16LE(entry.name.length, 28);
        header.writeUInt16LE(0, 30);
        header.writeUInt16LE(entry.comment.length, 32);
        header.writeUInt32LE(entry.externalAttr, 38);
        header.writeUInt32LE(entry.localOffset, 42);
        parts.push(header, entry.name, entry.comment);
        offset += header.length + entry.name.length + entry.comment.length;
    }

    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(offset - centralOffset, 12);
    eocd.writeUInt32LE(centralOffset, 16);
    parts.push(eocd);
    return Buffer.concat(parts);
}

function stored(entry) {
    if (entry.method === 0) return entry.compressed;
    if (entry.method === 8) return zlib.inflateRawSync(entry.compressed);
    throw new Error(`Unsupported compression ${entry.method}`);
}

function store(entry, data, method) {
    entry.uncompressedSize = data.length;
    entry.crc = crc32(data);
    entry.method = method;
    entry.compressed = method === 0 ? data : zlib.deflateRawSync(data);
}

module.exports = { crc32, readZip, writeZip, stored, store };
