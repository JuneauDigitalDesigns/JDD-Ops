import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { opsRoot, clientDir } from '@/lib/paths';
import { lockedReason } from '@/lib/onboardingGate';
import { loadIntake } from '@/lib/intake';
import { provisioningRefusal } from '@/lib/mockups';
import { trialProvisioningHold } from '@/lib/trialHold';

// Spawn `npm run onboard -- --schema clients/{slug}/site.ts [--dry-run]` in the jdd-ops
// root, streaming each output line as NDJSON so the UI narrates progress live. Mirrors the
// streaming pattern in studio/preview's export route. Real runs provision real resources —
// the UI gates them behind an explicit confirm; this route defaults to dry-run when unset.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = { slug?: string; dryRun?: boolean; receptionist?: string };

const SLUG_RE = /^[A-Za-z0-9_-]+$/;
const RECEPTIONIST_MODES = new Set(['forwarded', 'published', 'declined']);

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return new Response('Invalid JSON body.', { status: 400 });
  }

  const slug = (body.slug ?? '').trim();
  // Default to a dry run unless the caller explicitly asks for a real one.
  const dryRun = body.dryRun !== false;
  // Optional operator-supplied receptionist mode. Required (by onboard.js's validateIntake) when
  // the intake carries no mode; the UI supplies it. Validated below before it reaches the shell.
  const receptionist = (body.receptionist ?? '').trim();

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n'));

      // Validate before spawning.
      if (!slug || !SLUG_RE.test(slug)) {
        send({ type: 'error', message: 'Invalid or missing client slug.' });
        controller.close();
        return;
      }

      if (receptionist && !RECEPTIONIST_MODES.has(receptionist)) {
        send({ type: 'error', message: `Invalid receptionist mode "${receptionist}" (expected forwarded|published|declined).` });
        controller.close();
        return;
      }

      let root: string;
      try {
        root = opsRoot();
      } catch (err) {
        send({ type: 'error', message: err instanceof Error ? err.message : 'Cannot locate jdd-ops.' });
        controller.close();
        return;
      }

      const schemaRel = `clients/${slug}/site.ts`;
      if (!existsSync(resolve(clientDir(slug), 'site.ts'))) {
        send({ type: 'error', message: `No intake at ${schemaRel}.` });
        controller.close();
        return;
      }

      // Onboarding gate, third layer: this spawns real provisioning (Twilio, Retell, Vercel),
      // which must never run against a placeholder folder from a converted lead.
      const lockedMsg = await lockedReason(slug);
      if (lockedMsg) {
        send({ type: 'error', message: lockedMsg });
        controller.close();
        return;
      }

      // A trade mockup holding a lead's site build, or a client promoted before payment, never
      // reaches provisioning (lib/mockups.ts; onboard.js refuses the same, word for word).
      const intake = await loadIntake(resolve(clientDir(slug), 'site.ts'));
      const notYet = provisioningRefusal(intake?.sites?.[0] ?? null);
      if (notYet) {
        send({ type: 'error', message: notYet });
        controller.close();
        return;
      }

      // A client on a 14-day free trial is provisioned only once the subscription that charges
      // them on day 14 exists (2026-12-03). A dry run buys nothing, so it isn't held.
      const trialHold = dryRun ? null : await trialProvisioningHold(slug);
      if (trialHold) {
        send({ type: 'error', message: trialHold });
        controller.close();
        return;
      }

      const args = ['run', 'onboard', '--', '--schema', schemaRel];
      if (dryRun) args.push('--dry-run');
      if (receptionist) args.push('--receptionist', receptionist);

      send({ type: 'start', dryRun, command: `npm ${args.join(' ')}` });

      // Strip NODE_ENV so it doesn't leak the dev server's "development" into the child.
      const { NODE_ENV: _drop, ...strippedEnv } = process.env;
      // shell:true so Windows resolves npm.cmd; args are validated/not user-controlled.
      const child = spawn('npm', args, { cwd: root, shell: true, env: strippedEnv as NodeJS.ProcessEnv });

      let buffer = '';
      const flush = (chunk: Buffer) => {
        buffer += chunk.toString();
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (line.length) send({ type: 'log', line });
        }
      };
      child.stdout.on('data', flush);
      child.stderr.on('data', flush);
      child.on('error', (e) => {
        send({ type: 'error', message: String(e) });
        controller.close();
      });
      child.on('close', (code) => {
        if (buffer.trim()) send({ type: 'log', line: buffer });
        send({ type: 'exit', code: code ?? 1 });
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
