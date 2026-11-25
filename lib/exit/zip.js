/**
 * lib/exit/zip.js — a small ZIP writer for the exit package, with no dependency.
 *
 * jdd-ops has no archive library and the package is the only thing that needs one. ZIP with
 * DEFLATE (method 8) via node:zlib, CRC-32 computed here because `zlib.crc32` only arrived in
 * Node 22.2 and the engines field allows 20. No ZIP64: the writer refuses an entry or archive
 * past 4 GiB rather than writing one that unzips wrong. Entries are written in sorted order with a
 * fixed timestamp, so the same folder always produces the same bytes (and the same hash).
 */

import { closeSync, openSync, readFileSync, writeSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const LIMIT = 0xffffffff;
/** 2026-01-01 00:00 in DOS date/time. A fixed stamp keeps the archive reproducible. */
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

/**
 * Write a ZIP of `entries` to `outFile`.
 *
 * @param {string} outFile
 * @param {Array<{name: string, file?: string, data?: Buffer|string}>} entries
 *   `name` is the path inside the archive (forward slashes, no leading slash, no `..`).
 * @returns {{ entries: number, bytes: number }}
 */
export function writeZip(outFile, entries) {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const names = new Set();
  const fd = openSync(outFile, 'w');
  let offset = 0;
  const central = [];
  const write = (buf) => {
    writeSync(fd, buf);
    offset += buf.length;
  };
  try {
    for (const entry of sorted) {
      const name = entry.name;
      if (!name || name.startsWith('/') || name.includes('\\') || name.split('/').includes('..')) {
        throw new Error(`Unsafe archive path: ${name}`);
      }
      if (names.has(name)) throw new Error(`Duplicate archive path: ${name}`);
      names.add(name);
      const raw = entry.data !== undefined ? Buffer.from(entry.data) : readFileSync(entry.file);
      if (raw.length >= LIMIT) throw new Error(`${name} is too large for a non-ZIP64 archive.`);
      const deflated = deflateRawSync(raw, { level: 9 });
      const useDeflate = deflated.length < raw.length;
      const body = useDeflate ? deflated : raw;
      const crc = crc32(raw);
      const nameBuf = Buffer.from(name, 'utf8');
      const localOffset = offset;
      if (localOffset >= LIMIT) throw new Error('Archive is too large for a non-ZIP64 archive.');

      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(20, 4); // version needed
      local.writeUInt16LE(0x0800, 6); // UTF-8 names
      local.writeUInt16LE(useDeflate ? 8 : 0, 8);
      local.writeUInt16LE(DOS_TIME, 10);
      local.writeUInt16LE(DOS_DATE, 12);
      local.writeUInt32LE(crc, 14);
      local.writeUInt32LE(body.length, 18);
      local.writeUInt32LE(raw.length, 22);
      local.writeUInt16LE(nameBuf.length, 26);
      local.writeUInt16LE(0, 28);
      write(local);
      write(nameBuf);
      write(body);

      const cd = Buffer.alloc(46);
      cd.writeUInt32LE(0x02014b50, 0);
      cd.writeUInt16LE((3 << 8) | 20, 4); // made by: Unix, 2.0 (so the mode below is read)
      cd.writeUInt16LE(20, 6);
      cd.writeUInt16LE(0x0800, 8);
      cd.writeUInt16LE(useDeflate ? 8 : 0, 10);
      cd.writeUInt16LE(DOS_TIME, 12);
      cd.writeUInt16LE(DOS_DATE, 14);
      cd.writeUInt32LE(crc, 16);
      cd.writeUInt32LE(body.length, 20);
      cd.writeUInt32LE(raw.length, 24);
      cd.writeUInt16LE(nameBuf.length, 28);
      cd.writeUInt16LE(0, 30); // extra
      cd.writeUInt16LE(0, 32); // comment
      cd.writeUInt16LE(0, 34); // disk
      cd.writeUInt16LE(0, 36); // internal attrs
      cd.writeUInt32LE(((0o100644 << 16) >>> 0), 38); // regular file, rw-r--r--
      cd.writeUInt32LE(localOffset, 42);
      central.push(cd, nameBuf);
    }
    const cdStart = offset;
    for (const b of central) write(b);
    const cdSize = offset - cdStart;
    if (sorted.length > 0xffff || cdStart >= LIMIT) throw new Error('Archive is too large for a non-ZIP64 archive.');
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(sorted.length, 8);
    end.writeUInt16LE(sorted.length, 10);
    end.writeUInt32LE(cdSize, 12);
    end.writeUInt32LE(cdStart, 16);
    end.writeUInt16LE(0, 20);
    write(end);
  } finally {
    closeSync(fd);
  }
  return { entries: sorted.length, bytes: offset };
}
