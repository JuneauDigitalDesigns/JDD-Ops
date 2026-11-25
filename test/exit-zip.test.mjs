// The exit package's ZIP writer (lib/exit/zip.js). The client's only copy of their site arrives in
// this archive, after which the repo and the Vercel project are deleted. An archive that "writes"
// but doesn't unzip is a lost site, so this reads it back two ways: with a reader written here
// from the spec, and with Python's zipfile when it is on the machine (it is on CI's ubuntu).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { crc32, writeZip } from '../lib/exit/zip.js';

function readZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd >= 0, 'end of central directory');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28);
    const elen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString('utf8');
    const lnlen = buf.readUInt16LE(off + 26);
    const lelen = buf.readUInt16LE(off + 28);
    const body = buf.subarray(off + 30 + lnlen + lelen, off + 30 + lnlen + lelen + csize);
    const data = method === 8 ? inflateRawSync(body) : Buffer.from(body);
    assert.equal(crc32(data), crc, `${name} CRC`);
    files[name] = data;
    p += 46 + nlen + elen + clen;
  }
  return files;
}

test('crc32 matches the published check value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});

test('writes an archive that reads back byte for byte, and the same bytes every time', () => {
  const dir = mkdtempSync(join(tmpdir(), 'exit-zip-'));
  try {
    const big = Buffer.alloc(200_000, 'abc');
    const random = Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 7919) % 251));
    writeFileSync(join(dir, 'big.txt'), big);
    const entries = [
      { name: 'site/src/data/site.ts', data: 'export const CONTENT = {};\n' },
      { name: 'site/README.md', data: '# Acme — café\n' },
      { name: 'site/public/big.txt', file: join(dir, 'big.txt') },
      { name: 'site/public/noise.bin', data: random },
      { name: 'site/empty.txt', data: '' },
    ];
    const a = join(dir, 'a.zip');
    const b = join(dir, 'b.zip');
    writeZip(a, entries);
    writeZip(b, [...entries].reverse());
    assert.deepEqual(readFileSync(a), readFileSync(b), 'entry order and time must not change the bytes');

    const files = readZip(readFileSync(a));
    assert.deepEqual(Object.keys(files).sort(), entries.map((e) => e.name).sort());
    assert.equal(files['site/README.md'].toString('utf8'), '# Acme — café\n');
    assert.deepEqual(files['site/public/big.txt'], big);
    assert.deepEqual(files['site/public/noise.bin'], random);
    assert.equal(files['site/empty.txt'].length, 0);

    for (const py of ['python3', 'py', 'python']) {
      const args = py === 'py' ? ['-3', '-c'] : ['-c'];
      const r = spawnSync(py, [...args, 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(len(z.namelist()))', a], { encoding: 'utf8' });
      if (r.status === null || /not found|was not found|Microsoft Store/i.test(r.stderr ?? '')) continue;
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.stdout.trim(), String(entries.length));
      break;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('refuses paths that would land outside the folder it is unzipped into', () => {
  const dir = mkdtempSync(join(tmpdir(), 'exit-zip-'));
  try {
    for (const name of ['../x', '/abs', 'a\\b', 'a/../../b', '']) {
      assert.throws(() => writeZip(join(dir, 'z.zip'), [{ name, data: 'x' }]), /Unsafe archive path/);
    }
    assert.throws(() => writeZip(join(dir, 'z.zip'), [{ name: 'a', data: '1' }, { name: 'a', data: '2' }]), /Duplicate/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
