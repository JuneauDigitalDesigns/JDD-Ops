import { NextResponse } from 'next/server';
import { loadKvCredentials } from '@/lib/opsSecrets';
import { deleteSavedReply, readSavedReplies, saveSavedReply } from '@/lib/ticketConsoleStore';
import { SAVED_REPLY_MAX } from '@/lib/ticketConsoleMeta';
import { sampleMode } from '@/lib/ticketSamples';

/**
 * The operator's saved replies (console KV, `jdd:console:ticket-saved-replies:v1`).
 *   GET              — the list
 *   POST { text }    — add one
 *   DELETE { id }    — remove one
 * A saved reply is only text the reply box can insert; sending it is still a normal reply.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function configured() {
  return Boolean(sampleMode()) || loadKvCredentials();
}

export async function GET() {
  if (!configured()) return NextResponse.json({ savedReplies: [], error: 'KV not configured.' });
  try {
    return NextResponse.json({ savedReplies: await readSavedReplies() });
  } catch {
    return NextResponse.json({ savedReplies: [], error: "Couldn't read saved replies." });
  }
}

export async function POST(req: Request) {
  if (!configured()) return NextResponse.json({ error: 'KV not configured.' }, { status: 503 });
  let body: { text?: unknown };
  try {
    body = (await req.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  if (typeof body.text !== 'string' || !body.text.trim()) {
    return NextResponse.json({ error: 'text must be a non-empty string.' }, { status: 400 });
  }
  if (body.text.length > SAVED_REPLY_MAX) {
    return NextResponse.json({ error: `A saved reply is at most ${SAVED_REPLY_MAX} characters.` }, { status: 400 });
  }
  try {
    return NextResponse.json({ savedReplies: await saveSavedReply(body.text) });
  } catch {
    return NextResponse.json({ error: 'Could not save that reply.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!configured()) return NextResponse.json({ error: 'KV not configured.' }, { status: 503 });
  let body: { id?: unknown };
  try {
    body = (await req.json()) as { id?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  if (typeof body.id !== 'string' || !body.id) return NextResponse.json({ error: 'id is required.' }, { status: 400 });
  try {
    return NextResponse.json({ savedReplies: await deleteSavedReply(body.id) });
  } catch {
    return NextResponse.json({ error: 'Could not remove that reply.' }, { status: 500 });
  }
}
