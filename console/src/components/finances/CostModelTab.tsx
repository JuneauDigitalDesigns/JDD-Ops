'use client';

import { useState } from 'react';
import { PLAN_LABELS } from '@jdd/schema';
import {
  COST_LINE_LABELS,
  COST_RATES,
  HEAVY_ASSUMPTIONS,
  MEASURED,
  OVERAGE_PER_MINUTE,
  PLAN_FACTS,
  PLAN_ORDER,
  RATES_CHECKED_AT,
  planMaxCost,
  planMaxUsage,
  type CostLineId,
  type CostModel,
  type HeavyId,
  type RateId,
} from '@/lib/financeCostModel';
import { dateLabel, money, moneyRound, pct } from '@/lib/financeFormat';
import { Th } from './OverviewTab';
import { Panel, PanelHead, PlanChip } from './ui';

/**
 * What each plan can cost at most, and every rate and assumption behind it, editable.
 *
 * Edits apply on the page at once and save when a field loses focus. A rate that could not be
 * verified stays open (no number) until one is typed, and adds nothing to a total meanwhile.
 */
export default function CostModelTab({
  model,
  onChange,
  onSave,
  onReset,
  saving,
}: {
  model: CostModel;
  onChange: (m: CostModel) => void;
  onSave: (patch: { rates?: Partial<Record<RateId, number>>; heavy?: Partial<Record<HeavyId, number>> }) => Promise<void>;
  onReset: () => Promise<void>;
  saving: boolean;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  // Bumped by a reset so every input remounts with the restored value.
  const [version, setVersion] = useState(0);
  const maxes = PLAN_ORDER.map((p) => ({ p, u: planMaxUsage(p, model), L: planMaxCost(p, model) }));
  const minuteCost =
    (model.rates.retellInfra ?? 0) + (model.rates.retellVoice ?? 0) + (model.rates.retellLlm ?? 0) + (model.rates.callbackLeg ?? 0);
  const basis: Record<CostLineId, string> = {
    stripe: `${model.rates.stripePct ?? 0}% plus $${(model.rates.stripeFixed ?? 0).toFixed(2)} a payment`,
    voice: `Whole allowance at $${minuteCost.toFixed(4)} a callback minute; inbound on Starter + AI`,
    forwarding: 'Calls × owner share × minutes, both Twilio legs',
    texts: `Owner text ${MEASURED.segmentsPerOwnerText} segments; customer segments per site`,
    numbers: `$${(model.rates.twNumber ?? 0).toFixed(2)} a site`,
    campaign: 'Plans that text customers',
    hosting: 'Storage share a site, plus domain once its price is set',
  };
  const lineIds = Object.keys(COST_LINE_LABELS) as CostLineId[];

  const setRate = (id: RateId, v: number) => onChange({ ...model, rates: { ...model.rates, [id]: v } });
  const setHeavy = (id: HeavyId, v: number) => onChange({ ...model, heavy: { ...model.heavy, [id]: v } });

  return (
    <div className="space-y-6">
      <Panel>
        <PanelHead title="Most one client can cost a month" meta="Per account, whole allowance and heavy use" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-[var(--rule-strong)] text-left">
                <Th>Line</Th>
                {PLAN_ORDER.map((p) => (
                  <th key={p} className="py-1.5 text-right">
                    <PlanChip plan={p} />
                  </th>
                ))}
                <Th className="pl-4">How it is worked out</Th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--rule-weak)] text-xs text-fg3">
                <td className="py-1.5">Price a month</td>
                {PLAN_ORDER.map((p) => (
                  <td key={p} className="py-1.5 text-right tabular-nums">{moneyRound(PLAN_FACTS[p].monthlyCents)}</td>
                ))}
                <td className="py-1.5 pl-4">Schedule A</td>
              </tr>
              <tr className="border-b border-[var(--rule-weak)] text-xs text-fg3">
                <td className="py-1.5">Included minutes</td>
                {PLAN_ORDER.map((p) => (
                  <td key={p} className="py-1.5 text-right tabular-nums">
                    {PLAN_FACTS[p].minutes ? `${PLAN_FACTS[p].minutes.toLocaleString()}${p === 'enterprise' ? ' pooled' : ''}` : 'None'}
                  </td>
                ))}
                <td className="py-1.5 pl-4">Schedule A; Enterprise costed at 3 sites</td>
              </tr>
              {lineIds.map((k) => (
                <tr key={k} className="border-b border-[var(--rule-weak)]">
                  <td className="py-2">{COST_LINE_LABELS[k]}</td>
                  {maxes.map(({ p, L }) => (
                    <td key={p} className={`py-2 text-right tabular-nums ${L[k] ? '' : 'text-fg3'}`}>{money(L[k])}</td>
                  ))}
                  <td className="py-2 pl-4 text-xs text-fg3">{basis[k]}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">Most a month</td>
                {maxes.map(({ p, L }) => (
                  <td key={p} className="py-2 text-right tabular-nums">{money(L.total)}</td>
                ))}
                <td />
              </tr>
              <tr className="text-xs text-fg3">
                <td className="py-1">Margin at the most</td>
                {maxes.map(({ p, L }) => (
                  <td key={p} className="py-1 text-right tabular-nums">
                    {money(PLAN_FACTS[p].monthlyCents - L.total)}
                    <br />
                    {pct((PLAN_FACTS[p].monthlyCents - L.total) / PLAN_FACTS[p].monthlyCents)}
                  </td>
                ))}
                <td className="py-1 pl-4">Before shared platform costs and owner time</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="meta mt-3">
          Past the allowance a minute is billed at ${OVERAGE_PER_MINUTE.toFixed(2)} and costs about ${minuteCost.toFixed(2)}, so
          overage adds margin. Forwarding and texts have no allowance, so the heavy case below sets them.
        </p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead title="Heavy-use assumptions" meta={saving ? 'Saving' : undefined} />
          <table className="w-full text-sm">
            <tbody>
              {HEAVY_ASSUMPTIONS.map((h) => (
                <tr key={h.id} className="border-b border-[var(--rule-weak)]">
                  <td className="py-2 pr-3">
                    <label htmlFor={`heavy-${h.id}`}>{h.label}</label>
                    <span className="meta block">{h.basis}</span>
                  </td>
                  <td className="py-2 text-right">
                    <NumberCell
                      key={`heavy-${h.id}-${version}`}
                      id={`heavy-${h.id}`}
                      value={model.heavy[h.id]}
                      onChange={(v) => setHeavy(h.id, v)}
                      onCommit={(v) => onSave({ heavy: { [h.id]: v } })}
                    />
                  </td>
                </tr>
              ))}
              <tr className="border-b border-[var(--rule-weak)]">
                <td className="py-2">
                  Minutes per AI call<span className="meta block">Measured, 15 real calls</span>
                </td>
                <td className="py-2 text-right tabular-nums">{MEASURED.minutesPerAiCall}</td>
              </tr>
              <tr>
                <td className="py-2">
                  Segments per owner text<span className="meta block">Measured, 21 segments over 8 texts</span>
                </td>
                <td className="py-2 text-right tabular-nums">{MEASURED.segmentsPerOwnerText}</td>
              </tr>
            </tbody>
          </table>
        </Panel>

        <Panel>
          <PanelHead title="Once, at onboarding" />
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--rule-strong)] text-left">
                <Th>Item</Th>
                {PLAN_ORDER.map((p) => (
                  <Th key={p} right>
                    {PLAN_LABELS[p].short}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--rule-weak)]">
                <td className="py-2">Setup fee</td>
                {PLAN_ORDER.map((p) => (
                  <td key={p} className="py-2 text-right tabular-nums">{moneyRound(PLAN_FACTS[p].setupCents)}</td>
                ))}
              </tr>
              <tr className="border-b border-[var(--rule-weak)]">
                <td className="py-2">Stripe on the fee</td>
                {PLAN_ORDER.map((p) => (
                  <td key={p} className="py-2 text-right tabular-nums">
                    {money(Math.round(PLAN_FACTS[p].setupCents * ((model.rates.stripePct ?? 0) / 100) + (model.rates.stripeFixed ?? 0) * 100))}
                  </td>
                ))}
              </tr>
              <tr className="border-b border-[var(--rule-weak)]">
                <td className="py-2">
                  Texting brand and campaign vetting
                  <span className="meta block">$15 campaign vetting, plus $4.50 sole-prop brand or $41.50 standard vetting (Twilio)</span>
                </td>
                {PLAN_ORDER.map((p) => (
                  <td key={p} className="py-2 text-right text-xs tabular-nums">{p === 'growth' || p === 'enterprise' ? '$19.50 to $56.50' : '$0'}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2">
                  Prompt writing and test calls<span className="meta block">Estimate</span>
                </td>
                {PLAN_ORDER.map((p) => (
                  <td key={p} className="py-2 text-right text-xs tabular-nums">{p === 'website' ? 'Under $1' : 'About $1'}</td>
                ))}
              </tr>
            </tbody>
          </table>
          <h3 className="mb-2 mt-5 text-sm font-semibold">Add-ons</h3>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-[var(--rule-weak)]">
                <td className="py-2">
                  Search Growth, a site
                  <span className="meta block">Search Console is free; the weekly job runs inside Vercel Pro. Any model calls in that job are not costed yet.</span>
                </td>
                <td className="py-2 text-right tabular-nums">$197</td>
                <td className="py-2 pl-3 text-right tabular-nums text-fg3">
                  {money(Math.round(19_700 * ((model.rates.stripePct ?? 0) / 100) + (model.rates.stripeFixed ?? 0) * 100))} Stripe
                </td>
              </tr>
              <tr>
                <td className="py-2">Overage minute</td>
                <td className="py-2 text-right tabular-nums">${OVERAGE_PER_MINUTE.toFixed(2)}</td>
                <td className="py-2 pl-3 text-right tabular-nums text-fg3">${minuteCost.toFixed(4)} cost</td>
              </tr>
            </tbody>
          </table>
        </Panel>
      </div>

      <Panel>
        <PanelHead title="Vendor rates" meta={`Checked ${dateLabel(RATES_CHECKED_AT)}`}>
          {confirmReset ? (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={async () => {
                await onReset();
                setConfirmReset(false);
                setVersion((n) => n + 1);
              }}
            >
              Restore every checked rate
            </button>
          ) : (
            <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(true)}>
              Restore defaults
            </button>
          )}
        </PanelHead>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-[var(--rule-strong)] text-left">
                <Th>Vendor</Th>
                <Th>Item</Th>
                <Th right>Rate</Th>
                <Th className="pl-3">Status</Th>
                <Th className="pl-3">Source</Th>
              </tr>
            </thead>
            <tbody>
              {COST_RATES.map((r) => {
                const v = model.rates[r.id];
                const edited = r.value !== null && v !== r.value;
                return (
                  <tr key={r.id} className="border-b border-[var(--rule-weak)] align-top">
                    <td className="py-2 pr-3">{r.vendor}</td>
                    <td className="py-2 pr-3">
                      <label htmlFor={`rate-${r.id}`}>{r.item}</label>
                      {r.note && <span className="meta block max-w-md">{r.note}</span>}
                    </td>
                    <td className="py-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <NumberCell
                          key={`rate-${r.id}-${version}`}
                          id={`rate-${r.id}`}
                          value={v}
                          step={0.0001}
                          onChange={(n) => setRate(r.id, n)}
                          onCommit={(n) => onSave({ rates: { [r.id]: n } })}
                        />
                        <span className="meta w-16 text-left">{r.unit}</span>
                      </div>
                    </td>
                    <td className="py-2 pl-3">
                      {v === null ? (
                        <span className="badge badge-warn">Open</span>
                      ) : edited ? (
                        <span className="badge badge-accent">Edited</span>
                      ) : (
                        <span className="badge badge-ok">Checked</span>
                      )}
                    </td>
                    <td className="py-2 pl-3 text-xs">
                      <a href={r.source} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline underline-offset-2">
                        {new URL(r.source).hostname.replace(/^www\./, '')}
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="meta mt-3">
          An open rate adds nothing to any total until a number is entered. Shared platform bills (Vercel, Airtable, Make, the
          owner-text campaign) are not modelled per client: log them as expenses in a category that counts as a client cost.
        </p>
      </Panel>
    </div>
  );
}

/** A number input that updates on every keystroke and saves on blur when the value changed. */
function NumberCell({
  id,
  value,
  onChange,
  onCommit,
  step = 1,
}: {
  id: string;
  value: number | null;
  onChange: (v: number) => void;
  onCommit: (v: number) => void;
  step?: number;
}) {
  const [text, setText] = useState(value === null ? '' : String(value));
  const [committed, setCommitted] = useState(value);
  return (
    <input
      id={id}
      type="number"
      step={step}
      min={0}
      value={text}
      placeholder="Open"
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== '' && Number.isFinite(n) && n >= 0) onChange(n);
      }}
      onBlur={() => {
        const n = Number(text);
        if (text === '' || !Number.isFinite(n) || n < 0) {
          setText(committed === null ? '' : String(committed));
          return;
        }
        if (n !== committed) {
          setCommitted(n);
          onCommit(n);
        }
      }}
      className="input h-8 w-24 px-2 text-right text-sm tabular-nums"
    />
  );
}
