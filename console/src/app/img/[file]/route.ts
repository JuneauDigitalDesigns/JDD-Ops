import { readFileSync } from 'node:fs';
import { listClients, resolveRepoRoot } from '@/lib/export';
import { findLocalImage, LOCAL_IMAGE_TYPES, slugFromReferer } from '@/lib/studioLocalImage';

// Serves an exported photo (`/img/<hash>-<width>.webp|avif`) from the client's repo so the Studio
// and the other previews can show a draft whose images were localized by an export
// (lib/studioLocalImage.ts). Pipeline file names only. The console binds 127.0.0.1 only.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { file: string } }) {
  const file = (params.file ?? '').toLowerCase();
  const repoRoot = resolveRepoRoot();
  const path = findLocalImage(repoRoot, file, slugFromReferer(req.headers.get('referer')), listClients(repoRoot));
  if (!path) return new Response('Not found', { status: 404 });
  const ext = file.split('.').pop() as keyof typeof LOCAL_IMAGE_TYPES;
  return new Response(readFileSync(path), {
    headers: {
      'Content-Type': LOCAL_IMAGE_TYPES[ext],
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
