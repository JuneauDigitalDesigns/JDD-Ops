/**
 * One copywriter call in generate-copy: how large a reply may be, and what its stop reason means.
 *
 * What happened (_e2e_test_starter, 2026-11-18): service pages and town pages failed every run
 * with "No copy returned.". Claude Opus 5 thinks before it writes (adaptive thinking is on unless
 * turned off), and each call was capped at 4000 output tokens. The servicePages + townPages chunk
 * (11 service pages, 3 town pages) spent all 4000 thinking: stop_reason "max_tokens", a thinking
 * block and no text. Given room, the same chunk used 23,092 tokens and took 290 s
 * (test/fixtures/anthropic/copy-chunk-starter.json). Every other chunk was small enough to fit,
 * which is why only the page sections failed, and together, since they share a call.
 *
 * So each call is streamed (the SDK's finalMessage(): a long reply never meets an HTTP timeout),
 * with room for thinking and a large reply. A reply cut off at the ceiling says so, rather than
 * "No copy returned.". And while calls run, the route sends a heartbeat line: the Prompt stage
 * gives up after 90 s of silence, and one of these calls can run for minutes.
 */

/** The output ceiling per call: thinking plus the reply. The measured chunk used 23,092. Billing
 *  is by what is used; this only stops a reply being cut off. */
export const COPY_MAX_TOKENS = 64_000;

/** How often the route writes a heartbeat line while calls run: well inside the 90 s the readers
 *  (RunControls, read-copy-stream) wait before giving up. */
export const COPY_HEARTBEAT_MS = 15_000;

export const COPY_REFUSAL = '__refusal__';

/** NEW UI strings (2026-11-18). Internal, console only. */
export const COPY_CALL_TEXT = {
  cutOff: (tokens: number) => `The reply hit its length limit (${tokens.toLocaleString('en-US')} tokens) before the copy was written.`,
  noCopy: 'No copy returned.',
} as const;

type Reply = {
  stop_reason?: string | null;
  content: { type: string; text?: string }[];
  usage?: { output_tokens?: number };
};

/** The reply's text, or an error that says what happened. Read the stop reason before the content. */
export function copyReplyText(res: Reply): string {
  if (res.stop_reason === 'refusal') throw new Error(COPY_REFUSAL);
  if (res.stop_reason === 'max_tokens') throw new Error(COPY_CALL_TEXT.cutOff(res.usage?.output_tokens ?? 0));
  const tb = res.content.find((b) => b.type === 'text');
  if (!tb || typeof tb.text !== 'string') throw new Error(COPY_CALL_TEXT.noCopy);
  return tb.text;
}
