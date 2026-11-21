// Stopping the headless Chrome the real-browser tests use (test/helpers/real-browser.mjs).
//
// call-bar.test.mjs failed in full console runs with `kill EPERM` (#219, #221) and passed alone.
// Every assertion had passed: the failure was in cleanup. stop() saw Chrome still running
// (exitCode null), but by the time it called kill() the process was already on its way out, and
// Windows answers TerminateProcess on an exiting process with "access denied", which Node raises as
// EPERM. Under the full suite's load, with browser tests in parallel, that window is wide enough to
// hit. #220 made the test wait for the bar's state, which was never the problem.
//
// A process that is already exiting (EPERM) or gone (ESRCH) is stopped: stopProcess waits for its
// exit (briefly, as the exit may already have been reported) and never throws for it. Any other
// error still throws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { stopProcess } from './helpers/real-browser.mjs';

/** A child process whose kill() fails with `code`, and which reports its exit after `exitAfter` ms (null: never). */
function fakeProc(code, exitAfter) {
  const proc = new EventEmitter();
  proc.exitCode = null;
  proc.signalCode = null;
  proc.kills = 0;
  proc.kill = () => {
    proc.kills += 1;
    if (exitAfter !== null) setTimeout(() => { proc.exitCode = 0; proc.emit('exit', 0); }, exitAfter);
    const e = new Error(`kill ${code}`);
    e.code = code;
    throw e;
  };
  return proc;
}

test('a Chrome already exiting when it is stopped (Windows: kill EPERM) is waited for, not an error', async () => {
  const proc = fakeProc('EPERM', 20);
  await stopProcess(proc, { grace: 2000 });
  assert.equal(proc.exitCode, 0, 'stop returned after the process had exited');
});

test('a Chrome already gone (kill ESRCH) whose exit was never seen still stops, after a short grace', async () => {
  const proc = fakeProc('ESRCH', null);
  const t0 = Date.now();
  await stopProcess(proc, { grace: 100 });
  assert.ok(Date.now() - t0 < 2000, 'no hang waiting for an exit that already happened');
});

test('any other kill error is still an error', async () => {
  await assert.rejects(stopProcess(fakeProc('EINVAL', 20), { grace: 100 }), /kill EINVAL/);
});
