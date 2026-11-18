'use client';
// The Build wizard's banner for a site.ts rewritten outside it (lib/siteDrift.ts has the rules).
//
// Shown while the draft holds an older copy of clients/{slug}/site.ts than the file on disk. Two
// choices: reload the file under the draft (one undo step), after reviewing any of the operator's
// own changes that would hide what changed; or keep the draft as it is, which hides the banner until
// site.ts changes again. Until one is chosen, the export refuses (api/build/export).

import { useMemo, useState } from 'react';
import { ArrowsClockwise, Warning } from '@phosphor-icons/react';
import { SITE_DRIFT_TEXT as T, type HidingLayer } from '@/lib/siteDrift';

type Choice = 'keep' | 'drop';
const layerId = (l: Pick<HidingLayer, 'kind' | 'key'>) => `${l.kind}:${l.key}`;

function describe(value: unknown): string {
  if (value === '') return T.emptyText;
  if (Array.isArray(value)) return value.length ? `${value.length} item${value.length === 1 ? '' : 's'}` : T.emptyList;
  if (typeof value === 'string') return value.length > 60 ? `“${value.slice(0, 60)}…”` : `“${value}”`;
  if (value && typeof value === 'object') return `${Object.keys(value).length} field${Object.keys(value).length === 1 ? '' : 's'}`;
  return String(value);
}

export default function SiteDriftBanner({
  slug, layers, onKeep, onReload, onRepoBaseline = false,
}: {
  slug: string;
  /** The operator's edits and generated sections that would hide what site.ts changed. */
  layers: HidingLayer[];
  onKeep: () => void;
  onReload: (drop: Pick<HidingLayer, 'kind' | 'key'>[]) => void;
  /** The draft shows the repo's content, so the difference may be the export's own (lib/siteDrift.ts). */
  onRepoBaseline?: boolean;
}) {
  const [reviewing, setReviewing] = useState(false);
  const initial = useMemo(() => Object.fromEntries(layers.map((l) => [layerId(l), l.suggested])) as Record<string, Choice>, [layers]);
  const [choices, setChoices] = useState<Record<string, Choice>>(initial);
  const choiceOf = (l: HidingLayer): Choice => choices[layerId(l)] ?? l.suggested;

  return (
    <div data-site-drift className="shrink-0 border-b px-6 py-2.5" style={{ borderColor: 'rgba(200,132,42,.45)', background: 'var(--warn-glow)' }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Warning size={16} weight="fill" style={{ color: 'var(--warn)' }} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">{T.banner}</p>
          <p className="text-xs text-fg2">{onRepoBaseline ? T.bannerDetailRepo(slug) : T.bannerDetail(slug)}</p>
        </div>
        {!reviewing && (
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" className="btn btn-sm btn-primary" onClick={() => (layers.length ? setReviewing(true) : onReload([]))}>
              <ArrowsClockwise size={13} weight="bold" /> {T.useUpdated}
            </button>
            <button type="button" className="btn btn-sm" onClick={onKeep}>{T.keepDraft}</button>
          </div>
        )}
      </div>

      {reviewing && (
        <div data-site-drift-review className="mt-2.5 rounded-lg border border-rule bg-[var(--panel)] p-3">
          <p className="mb-2 text-xs font-semibold text-fg">{layers.length ? T.reviewTitle : T.reviewNone}</p>
          <ul className="flex flex-col gap-2">
            {layers.map((l) => {
              const id = layerId(l);
              const choice = choiceOf(l);
              return (
                <li key={id} data-site-drift-layer={id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <div className="min-w-0 flex-1">
                    <p className="mono text-xs text-fg">
                      {l.kind === 'edit' ? T.editLabel(l.key) : T.generatedLabel(l.key)}
                      <span className="ml-2 text-fg3">{describe(l.value)}</span>
                    </p>
                    <p className="text-2xs text-fg3">{T.hides(l.hides)}</p>
                  </div>
                  <div className="flex shrink-0 overflow-hidden rounded-md border border-rule text-xs" role="radiogroup" aria-label={l.key}>
                    {(['keep', 'drop'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={choice === c}
                        data-choice={c}
                        onClick={() => setChoices((prev) => ({ ...prev, [id]: c }))}
                        className="px-2.5 py-1"
                        style={choice === c ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}
                      >
                        {c === 'keep' ? T.keep : T.drop}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onReload(layers.filter((l) => choiceOf(l) === 'drop').map((l) => ({ kind: l.kind, key: l.key })))}
            >
              <ArrowsClockwise size={13} weight="bold" /> {T.reload}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setReviewing(false)}>{T.cancel}</button>
          </div>
        </div>
      )}
    </div>
  );
}
