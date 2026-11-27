import FinancesView from '@/components/finances/FinancesView';
import { getFinanceSettings, financeSettingsConfigured } from '@/lib/financeSettings';
import { financeStoreConfigured, listEntries } from '@/lib/financeStore';
import {
  StripeNotConfiguredError,
  StripeScopeError,
  getIncomeSnapshot,
} from '@/lib/stripeIncome';
import { TY2026_SETTINGS, type IncomeSnapshot, type LedgerEntry } from '@/lib/financeTypes';
import { loadStripeKey } from '@/lib/opsSecrets';
import { getClientsSnapshot, StripeClientsScopeError } from '@/lib/stripeClients';
import { getCostModel } from '@/lib/financeCostModelStore';
import { defaultCostModel } from '@/lib/financeCostModel';
import type { ClientSub } from '@/lib/financeClients';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Finances — JDD Console',
};

/**
 * Server-rendered first paint for /finances.
 *
 * Everything is loaded here rather than fetched from the client on mount so the headline figure
 * is correct in the first frame — a tax number that flashes $0 and then corrects itself is worse
 * than a slightly slower page.
 *
 * Every source degrades independently. Stripe being unreachable must not cost the operator
 * access to their expense ledger, and KV being unconfigured must not hide the income chart. Each
 * failure contributes a message to `errors` and its own empty value, and the page renders.
 */
export default async function FinancesPage() {
  const taxYear = new Date().getFullYear();
  const errors: string[] = [];

  const settings = financeSettingsConfigured()
    ? await getFinanceSettings().catch((e) => {
        console.error('[finances] settings read failed', e);
        errors.push('Could not read settings; showing the built-in TY2026 defaults.');
        return TY2026_SETTINGS;
      })
    : TY2026_SETTINGS;

  let expenses: LedgerEntry[] = [];
  let draws: LedgerEntry[] = [];
  let reserve: LedgerEntry[] = [];
  let taxPayments: LedgerEntry[] = [];

  if (financeStoreConfigured()) {
    const [e, d, r, t] = await Promise.all([
      listEntries('expense').catch(() => null),
      listEntries('draw').catch(() => null),
      listEntries('reserve').catch(() => null),
      listEntries('taxPayment').catch(() => null),
    ]);
    if (e === null || d === null || r === null || t === null) {
      errors.push('Could not read one or more ledgers from storage. Check the server log.');
    }
    expenses = e ?? [];
    draws = d ?? [];
    reserve = r ?? [];
    taxPayments = t ?? [];
  } else {
    errors.push(
      'Finances storage not configured: ' +
        'KV_REST_API_URL and KV_REST_API_TOKEN were not found in jdd-ops/.env (the same pair the lead queue uses). Expenses, draws, transfers and tax payments cannot be saved until then.',
    );
  }

  const { key, restricted, mode } = loadStripeKey();

  let income: IncomeSnapshot = {
    taxYear,
    months: Array.from({ length: 12 }, (_, i) => ({
      month: `${taxYear}-${String(i + 1).padStart(2, '0')}`,
      grossCents: 0,
      feesCents: 0,
    })),
    fetchedAt: 0,
    restricted,
  };

  try {
    income = await getIncomeSnapshot(taxYear);
  } catch (e) {
    if (e instanceof StripeScopeError || e instanceof StripeNotConfiguredError) {
      errors.push(e.message);
    } else {
      console.error('[finances] income read failed', e);
      errors.push('Could not read income from Stripe. Check the server log.');
    }
  }

  // Subscriptions for the Clients tab. Their failure only empties that tab.
  let subs: ClientSub[] | null = null;
  let subsError: string | null = null;
  if (key) {
    try {
      subs = (await getClientsSnapshot()).subs;
    } catch (e) {
      subsError =
        e instanceof StripeClientsScopeError ? e.message : 'Could not read subscriptions from Stripe. Check the server log.';
    }
  } else {
    subsError = 'No Stripe key configured.';
  }

  const costModel = await getCostModel().catch((e) => {
    console.error('[finances] cost model read failed', e);
    return defaultCostModel();
  });

  return (
    <FinancesView
      initialSettings={settings}
      initialIncome={income}
      initialExpenses={expenses}
      initialDraws={draws}
      initialReserve={reserve}
      initialTaxPayments={taxPayments}
      initialSubs={subs}
      initialSubsError={subsError}
      stripeMode={mode}
      initialCostModel={costModel}
      initialErrors={errors}
      stripeConfigured={Boolean(key)}
      stripeRestricted={restricted}
    />
  );
}
