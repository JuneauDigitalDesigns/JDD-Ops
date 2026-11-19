'use client';
// The provisioning run as the runbook sees it.
//
// The run itself lives in onboardRunStore, outside React, so it outlives this hook: Build's
// steps unmount the runbook on every switch, and a run (and its live log) must survive that.
// This hook only subscribes to the client's entry and passes its controls through.
//
// Mount this ONCE, in OnboardWizard. Mounting is also how a run that ended off screen gets
// its completion delivered: the effect below takes it and hands it to `onComplete`.

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { IDLE_ENTRY, onboardRuns, type RunResult } from './onboardRunStore';
import type { RunState } from './onboard-parse';
import type { ClientContext, ReceptionistMode } from './types';

export interface OnboardRun {
  run: RunState | null;
  running: boolean;
  dryRun: boolean;
  setDryRun: (v: boolean) => void;
  /**
   * The receptionist mode the run will pass to onboard.js (`--receptionist`). Defaults to the
   * client's stated mode; undefined when the intake predates the field — onboard.js then refuses
   * to run until the operator sets one, so the launch UI must collect it first.
   */
  receptionist: ReceptionistMode | undefined;
  setReceptionist: (m: ReceptionistMode) => void;
  launch: () => Promise<void>;
  /** Clear the last run's result (e.g. when leaving the launch screen after a failure). */
  reset: () => void;
  /**
   * A run is on, or one ended while the runbook was off screen. Read once, when the runbook
   * mounts, to open on the launch screen: coming back to a run shows its log.
   */
  openOnRun: boolean;
}

export function useOnboardRun(
  ctx: ClientContext,
  onComplete: (result: RunResult) => void,
): OnboardRun {
  const { slug } = ctx;
  // Idempotent and silent, so it can run in render: the first mount sets the client's defaults,
  // and every later one finds the entry the run has been writing to.
  onboardRuns.ensure(slug, { receptionist: ctx.receptionistMode });

  const subscribe = useCallback((fn: () => void) => onboardRuns.subscribe(slug, fn), [slug]);
  const entry = useSyncExternalStore(
    subscribe,
    () => onboardRuns.get(slug) ?? IDLE_ENTRY,
    () => IDLE_ENTRY,
  );

  // onComplete is re-created every render by the caller; hold it in a ref so the handler the
  // store calls is always the current one.
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    const unwatch = onboardRuns.watch(slug, (r) => completeRef.current(r));
    // The run ended while nothing was on screen to hear it: close the loop now.
    const missed = onboardRuns.takeUnseen(slug);
    if (missed) completeRef.current(missed);
    return unwatch;
  }, [slug]);

  const launch = useCallback(async () => { await onboardRuns.launch(slug); }, [slug]);
  const setDryRun = useCallback((v: boolean) => onboardRuns.setDryRun(slug, v), [slug]);
  const setReceptionist = useCallback((m: ReceptionistMode) => onboardRuns.setReceptionist(slug, m), [slug]);
  const reset = useCallback(() => onboardRuns.reset(slug), [slug]);

  return {
    run: entry.run,
    running: entry.running,
    dryRun: entry.dryRun,
    setDryRun,
    receptionist: entry.receptionist,
    setReceptionist,
    launch,
    reset,
    openOnRun: entry.running || entry.unseen != null,
  };
}
