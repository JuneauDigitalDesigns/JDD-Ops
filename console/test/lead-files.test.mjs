// Files on a lead, and images in its Notes (Xander, 2026-11-18, option A): kept on this machine's
// disk only (console/.state/lead-files/{leadId}/), typed by their bytes, served inline only as
// images and PDFs, loopback only, audited by id and size, gone with the lead, swept when orphaned,
// purged with the client's linked lead at teardown. A note's <img> must be one of that lead's own
// files: never remote, never data:, never another lead's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import {
  LEAD_FILES_ROOT, MAX_FILES_PER_LEAD, MAX_FILE_BYTES, MAX_IMAGE_BYTES, cleanFileName, deleteLeadFile, fileHeaders,
  isLeadId, leadFileUrl, listLeadFiles, purgeLeadFiles, readLeadFile, saveLeadFile, sniffFile, sweepOrphanLeadFiles,
} from '../src/lib/leadFiles.ts';
import { isHtmlNote, noteImageAllowed, noteIsBlank } from '../src/lib/notesHtml.ts';
import { parseNoteInput, sanitizeNote, withSanitizedNotes } from '../src/lib/notesSanitize.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const LEAD = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const tmpRoot = () => mkdtempSync(join(tmpdir(), 'lead-files-'));
const png = await sharp({ create: { width: 4, height: 3, channels: 3, background: '#c0392b' } }).png().toBuffer();
const pdf = Buffer.from('%PDF-1.7\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const zip = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(60, 1)]);
const ole = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(60, 1)]);

test('a file is what its bytes say: four raster image types, PDF, Office, UTF-8 text; nothing else', () => {
  assert.equal(sniffFile(png, 'photo.jpg').mime, 'image/png', 'the bytes win over the name');
  assert.equal(sniffFile(pdf, 'quote.docx').mime, 'application/pdf');
  assert.equal(sniffFile(zip, 'estimate.docx').ext, 'docx');
  assert.equal(sniffFile(zip, 'estimate.zip'), null, 'a zip is only an Office file by its Office name');
  assert.equal(sniffFile(ole, 'old.xls').ext, 'xls');
  assert.equal(sniffFile(Buffer.from('name,phone\nSam,4075550100\n'), 'list.csv').mime, 'text/csv; charset=utf-8');
  // Refused: SVG (it can carry script), HTML, an executable, text with a NUL, text that isn't UTF-8,
  // a text file named as an image.
  assert.equal(sniffFile(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'logo.svg'), null);
  assert.equal(sniffFile(Buffer.from('<html><script>alert(1)</script></html>'), 'page.html'), null);
  assert.equal(sniffFile(Buffer.from('MZ\x90\x00\x03'), 'setup.exe'), null);
  assert.equal(sniffFile(Buffer.from('a\u0000b'), 'notes.txt'), null);
  assert.equal(sniffFile(Buffer.from([0xff, 0xfe, 0xc3, 0x28]), 'notes.txt'), null);
  assert.equal(sniffFile(Buffer.from('just text'), 'photo.png'), null);
  // Images inline, PDFs inline, the rest download.
  assert.deepEqual([png, pdf].map((b) => sniffFile(b, 'x').inline), [true, true]);
  assert.equal(sniffFile(zip, 'x.docx').inline, false);
});

test('kept, listed, read and removed on disk; ids are UUIDs, so no path can escape the folder', () => {
  const root = tmpRoot();
  try {
    const a = saveLeadFile(LEAD, png, 'C:\\Users\\Sam\\Desktop\\roof\u0007.png', { imageOnly: true, now: 1000, root });
    const b = saveLeadFile(LEAD, pdf, 'estimate.pdf', { imageOnly: false, now: 2000, root });
    assert.ok(a.ok && b.ok);
    assert.equal(a.file.name, 'roof.png', 'no folders or control characters in a name');
    assert.deepEqual(listLeadFiles(LEAD, root).map((f) => f.name), ['estimate.pdf', 'roof.png'], 'newest first');
    assert.deepEqual(readLeadFile(LEAD, a.file.id, root).bytes, png, 'the bytes exactly as uploaded');
    assert.deepEqual(readdirSync(join(root, LEAD)).sort(), [`${a.file.id}.bin`, `${a.file.id}.json`, `${b.file.id}.bin`, `${b.file.id}.json`].sort());
    // Ids that aren't UUIDs reach nothing.
    for (const bad of ['../etc', '..', `${LEAD}/..`, 'x', '']) {
      assert.equal(isLeadId(bad), false, bad);
      assert.equal(readLeadFile(bad, a.file.id, root), null);
      assert.equal(readLeadFile(LEAD, bad, root), null);
      assert.deepEqual(saveLeadFile(bad, png, 'x.png', { imageOnly: false, root }), { ok: false, code: 'bad-lead' });
    }
    assert.equal(deleteLeadFile(LEAD, a.file.id, root), true);
    assert.equal(deleteLeadFile(LEAD, a.file.id, root), false);
    assert.deepEqual(listLeadFiles(LEAD, root).map((f) => f.id), [b.file.id]);
    assert.equal(cleanFileName('   ', 'pdf'), 'file.pdf');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('limits: 10 MB an image, 25 MB anything else, 50 files a lead; Notes takes images only', () => {
  const root = tmpRoot();
  try {
    assert.equal(MAX_IMAGE_BYTES, 10 * 1024 * 1024);
    assert.equal(MAX_FILE_BYTES, 25 * 1024 * 1024);
    const bigImage = Buffer.concat([png, Buffer.alloc(MAX_IMAGE_BYTES)]);
    assert.deepEqual(saveLeadFile(LEAD, bigImage, 'big.png', { imageOnly: false, root }), { ok: false, code: 'size' });
    const bigPdf = Buffer.concat([pdf, Buffer.alloc(MAX_FILE_BYTES)]);
    assert.deepEqual(saveLeadFile(LEAD, bigPdf, 'big.pdf', { imageOnly: false, root }), { ok: false, code: 'size' });
    assert.deepEqual(saveLeadFile(LEAD, pdf, 'quote.pdf', { imageOnly: true, root }), { ok: false, code: 'image-only' });
    assert.deepEqual(saveLeadFile(LEAD, Buffer.from('<svg></svg>'), 'x.svg', { imageOnly: true, root }), { ok: false, code: 'type' });
    for (let i = 0; i < MAX_FILES_PER_LEAD; i++) assert.ok(saveLeadFile(LEAD, Buffer.from(`row ${i}\n`), `r${i}.txt`, { imageOnly: false, root }).ok);
    assert.deepEqual(saveLeadFile(LEAD, Buffer.from('one more\n'), 'more.txt', { imageOnly: false, root }), { ok: false, code: 'count' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('served nosniff and no-store; inline only for images and PDFs, and never when downloading', () => {
  const root = tmpRoot();
  try {
    const img = saveLeadFile(LEAD, png, 'roof.png', { imageOnly: false, root }).file;
    const doc = saveLeadFile(LEAD, zip, 'Sam’s estimate.docx', { imageOnly: false, root }).file;
    const h = fileHeaders(img, false);
    assert.equal(h['Content-Type'], 'image/png');
    assert.equal(h['X-Content-Type-Options'], 'nosniff');
    assert.equal(h['Cache-Control'], 'no-store');
    assert.match(h['Content-Disposition'], /^inline; /);
    assert.match(fileHeaders(img, true)['Content-Disposition'], /^attachment; /);
    assert.match(fileHeaders(doc, false)['Content-Disposition'], /^attachment; filename="Sam_s estimate\.docx"; filename\*=UTF-8''Sam%E2%80%99s%20estimate\.docx$/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('lifecycle: a lead\'s folder goes with it, an orphaned one is swept, a doubtful one is kept', async () => {
  const root = tmpRoot();
  try {
    saveLeadFile(LEAD, png, 'a.png', { imageOnly: false, root });
    saveLeadFile(OTHER, pdf, 'b.pdf', { imageOnly: false, root });
    const THIRD = '33333333-3333-4333-8333-333333333333';
    saveLeadFile(THIRD, pdf, 'c.pdf', { imageOnly: false, root });
    const swept = await sweepOrphanLeadFiles(async (id) => {
      if (id === THIRD) throw new Error('KV down');
      return id === LEAD;
    }, root);
    assert.deepEqual(swept, [OTHER], 'the lead that is gone; the one that could not be checked stays');
    assert.ok(existsSync(join(root, LEAD)) && existsSync(join(root, THIRD)) && !existsSync(join(root, OTHER)));
    assert.equal(purgeLeadFiles(LEAD, root), 1);
    assert.ok(!existsSync(join(root, LEAD)));
    assert.equal(purgeLeadFiles(LEAD, root), 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  // The folder: console/.state/lead-files, gitignored with the rest of .state/.
  assert.match(LEAD_FILES_ROOT.replace(/\\/g, '/'), /\/\.state\/lead-files$/);
  assert.match(readFileSync(fileURLToPath(new URL('../.gitignore', import.meta.url)), 'utf8').replace(/\r\n/g, '\n'), /^\.state\/$/m);
});

test('a note keeps only this lead\'s own images: never remote, data:, srcset, a handler or another lead\'s', () => {
  const FILE = '44444444-4444-4444-8444-444444444444';
  const own = leadFileUrl(LEAD, FILE);
  assert.equal(own, `/api/leads/${LEAD}/files/${FILE}`);
  assert.equal(noteImageAllowed(own, LEAD), true);
  for (const src of ['https://evil.example/x.png', 'data:image/png;base64,AAAA', `/api/leads/${OTHER}/files/${FILE}`, `${own}?x=1`, `//evil.example${own}`, `${own}/../x`]) {
    assert.equal(noteImageAllowed(src, LEAD), false, src);
  }
  assert.equal(
    sanitizeNote(`<p>a</p><img src="${own}" alt="roof" srcset="https://evil.example/x.png 2x" onerror="alert(1)">`, LEAD),
    `<p>a</p><img src="${own}" alt="roof" />`,
  );
  assert.equal(sanitizeNote('<p>a</p><img src="https://evil.example/x.png"><img src="data:image/png;base64,AAAA">', LEAD), '<p>a</p>');
  assert.equal(sanitizeNote(`<p>a</p><img src="${own}">`, OTHER), '<p>a</p>', "another lead's image goes");
  assert.equal(sanitizeNote(`<p>a</p><img src="${own}">`), '<p>a</p>', 'no lead, no images');
  // On the way out, each lead by its own id; on the way in, the id PATCH names.
  assert.equal(withSanitizedNotes({ id: LEAD, notes: `<img src="${own}">` }).notes, `<img src="${own}" />`);
  assert.deepEqual(parseNoteInput(`<img src="${own}">`, LEAD), { ok: true, notes: `<img src="${own}" />` });
  // A note can start with an image, and a note that's only an image isn't blank.
  assert.equal(isHtmlNote(`<img src="${own}"><p>x</p>`), true);
  assert.equal(noteIsBlank(`<img src="${own}" />`), false);
});

test('the routes: loopback only (GET too), image decode before writing, audit by id and size, nothing to Vercel', () => {
  const list = read('app/api/leads/[id]/files/route.ts');
  const one = read('app/api/leads/[id]/files/[fileId]/route.ts');
  for (const [name, src] of [['list', list], ['one', one]]) {
    for (const m of src.matchAll(/export async function (GET|POST|DELETE)\([^)]*\) \{\s*([^\n]*)/g)) {
      assert.match(m[2], /^if \(!isLoopback\(req\)\) return NextResponse\.json\(\{ error: 'local-only' \}, \{ status: 403 \}\);$/, `${name} ${m[1]}: loopback first`);
    }
  }
  assert.match(list, /if \(sniffFile\(buf, name\)\?\.image && !\(await checkUpload\(buf, name, \{ allowSvg: false \}\)\)\.ok\)/);
  assert.ok(list.indexOf('checkUpload(') < list.indexOf('saveLeadFile(params.id'), 'decoded before anything is written');
  // Notes, and since 2026-11-18 the board Site preview's section photos: an image or nothing.
  assert.match(list, /const purpose = new URL\(req\.url\)\.searchParams\.get\('purpose'\);\n {2}const imageOnly = purpose === 'note' \|\| purpose === 'preview';/);
  assert.match(one, /new NextResponse\(new Uint8Array\(found\.bytes\), \{ status: 200, headers: fileHeaders\(found\.file, download\) \}\)/);
  // The audit has ids and sizes, never a name.
  for (const src of [list, one, read('app/api/leads/route.ts')]) {
    for (const m of src.matchAll(/detail: \{([^}]*)\}/g)) assert.ok(!/name/i.test(m[1]), m[1]);
  }
  // Disk only: no Blob, no fetch, nothing to another service.
  for (const src of [read('lib/leadFiles.ts'), list, one]) assert.ok(!/@vercel\/blob|fetch\(|agencyOrders|BLOB_READ_WRITE_TOKEN/.test(src));
  // Writes also pass the middleware's loopback check: it covers every API route but the recording upload.
  assert.match(read('middleware.ts'), /matcher: '\/api\/\(\(\?!manage\/agreement\/upload\/\)\.\*\)'/);
});

test('wired in: the lead\'s files go when it\'s deleted, the sweep runs on load, teardown purges the linked lead', () => {
  const route = read('app/api/leads/route.ts');
  assert.match(route, /const found = await deleteLead\(body\.id\);\s*if \(!found\)[^\n]*\n[^\n]*\n\s*const purged = purgeLeadFiles\(body\.id\);/);
  assert.match(route, /sweepOrphanLeadFiles\(leadExists\)/);
  assert.match(route, /\(\{ leads, moved \} = await moveDueClientCards\(leads\)\);[\s\S]{0,120}sweepLeadFilesSoon\(\);/);
  const teardown = read('app/api/manage/teardown/route.ts');
  const files = teardown.indexOf("`Remove the lead's files`");
  assert.ok(files > 0 && files < teardown.indexOf('`Remove the client record`'), 'before the record that names the lead');
  assert.match(teardown, /const leadId = existing\?\.leadId \?\? null;[\s\S]{0,300}const removed = purgeLeadFiles\(leadId\);/);
});

test('Notes: dropped and pasted images are kept as the lead\'s files and shown from their own address', () => {
  const editor = read('components/leads/NotesEditor.tsx');
  assert.match(editor, /getAttrs: \(el\) => \(noteImageAllowed\(\(el as HTMLElement\)\.getAttribute\('src'\), leadId\) \? null : false\)/);
  assert.match(editor, /handleDrop: \(view, event, _slice, moved\) => \{/);
  assert.match(editor, /handlePaste: \(view, event\) => \{/);
  assert.match(editor, /fetch\(`\/api\/leads\/\$\{leadId\}\/files\?purpose=note`/);
  assert.match(editor, /export const NOTE_IMAGE_TYPES = \['image\/png', 'image\/jpeg', 'image\/webp', 'image\/gif'\];/);
  assert.match(read('components/leads/LeadModal.tsx'), /<LeadFiles leadId=\{lead\.id\} \/>/);
});
