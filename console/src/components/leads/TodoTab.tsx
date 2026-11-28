'use client';
// The lead card's To do tab (Xander, 2026-11-18; mockup approved, "Approve all"). A checklist of
// tasks for this lead: add, edit, check off, reopen, star, delete. Open tasks first (the starred one
// on top), then a Done group, closed until opened. Each task says when it was added and how long
// ago. At most one task is starred: it shows on the lead's board card. The rules and words are
// lib/leadTasks.ts; every change goes to PATCH /api/leads as one `taskOp`, recorded in the trail.
//
// Changes show at once and are sent one after another, so two quick clicks can't overtake each
// other; the list takes the saved copy back once nothing is waiting.

import { useEffect, useRef, useState } from 'react';
import { CaretDown, CaretRight, PencilSimple, Plus, Star, Trash } from '@phosphor-icons/react';
import { TASK_MAX, TODO_UI, applyTaskOp, doneTasks, openTasks, taskMeta, type TaskOp } from '@/lib/leadTasks';
import type { LeadTask, QueuedLead } from '@/lib/leadTypes';

const newId = () => globalThis.crypto.randomUUID();

export default function TodoTab({ lead, onOp, now: nowProp }: { lead: QueuedLead; onOp: (op: TaskOp) => Promise<void>; now?: number }) {
  const [tasks, setTasks] = useState<LeadTask[]>(lead.tasks ?? []);
  const [draft, setDraft] = useState('');
  const [doneOpen, setDoneOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [now, setNow] = useState(() => nowProp ?? Date.now());
  const pending = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());

  // The saved copy, once no change of ours is still on its way.
  useEffect(() => {
    if (pending.current === 0) setTasks(lead.tasks ?? []);
  }, [lead.tasks]);
  // "3 h ago" keeps up while the card is open.
  useEffect(() => {
    if (nowProp !== undefined) return;
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [nowProp]);

  function send(op: TaskOp) {
    const r = applyTaskOp(tasks, op, Date.now());
    if (!r.ok) return;
    setTasks(r.tasks);
    pending.current += 1;
    queue.current = queue.current
      .then(() => onOp(op))
      .catch(() => {})
      .finally(() => { pending.current -= 1; });
  }

  function add() {
    const text = draft.replace(/\s+/g, ' ').trim();
    if (!text) return;
    send({ kind: 'add', id: newId(), text: text.slice(0, TASK_MAX) });
    setDraft('');
  }

  const open = openTasks(tasks);
  const done = doneTasks(tasks);

  return (
    <div data-todo-tab="" className="flex flex-col gap-3.5">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <label className="relative block flex-1">
          <span className="sr-only">{TODO_UI.addPlaceholder}</span>
          <Plus size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg3" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={TASK_MAX}
            placeholder={TODO_UI.addPlaceholder}
            className="h-8 w-full rounded-[8px] border border-rule bg-[var(--panel)] text-[13px]"
            style={{ paddingLeft: 30, paddingRight: 10 }}
          />
        </label>
        <button type="submit" className="btn btn-sm" disabled={!draft.trim()}>{TODO_UI.add}</button>
      </form>

      {open.length > 0 && (
        <section data-todo-open="" className="flex flex-col gap-1">
          <h3 className="meta mb-0.5">{TODO_UI.open(open.length)}</h3>
          {open.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              now={now}
              editing={editing === t.id}
              onEdit={(on) => setEditing(on ? t.id : null)}
              onSend={send}
            />
          ))}
          {!open.some((t) => t.starred) && <p data-todo-no-star="" className="ml-2.5 mt-1 text-[11.5px] text-fg3">{TODO_UI.noneStarred}</p>}
        </section>
      )}

      {done.length > 0 && (
        <section data-todo-done="" className="flex flex-col gap-1 border-t border-rule pt-2.5">
          <button
            type="button"
            aria-expanded={doneOpen}
            onClick={() => setDoneOpen((o) => !o)}
            className="meta flex items-center gap-1.5 self-start py-0.5 hover:text-fg"
          >
            {doneOpen ? <CaretDown size={11} weight="bold" /> : <CaretRight size={11} weight="bold" />}
            {TODO_UI.done(done.length)}
          </button>
          {doneOpen && done.map((t) => <TaskRow key={t.id} task={t} now={now} editing={false} onEdit={() => {}} onSend={send} />)}
        </section>
      )}
    </div>
  );
}

function TaskRow({
  task, now, editing, onEdit, onSend,
}: {
  task: LeadTask;
  now: number;
  editing: boolean;
  onEdit: (on: boolean) => void;
  onSend: (op: TaskOp) => void;
}) {
  const done = Boolean(task.doneAt);
  const [text, setText] = useState(task.text);
  useEffect(() => { if (!editing) setText(task.text); }, [task.text, editing]);

  const save = () => {
    const next = text.replace(/\s+/g, ' ').trim();
    onEdit(false);
    if (next && next !== task.text) onSend({ kind: 'edit', id: task.id, text: next.slice(0, TASK_MAX) });
  };

  return (
    <div
      data-task={task.id}
      data-task-starred={task.starred ? '' : undefined}
      className="flex items-start gap-2.5 rounded-[9px] border px-2.5 py-2"
      style={task.starred ? { background: 'rgba(200,132,42,0.14)', borderColor: 'rgba(200,132,42,0.35)' } : { borderColor: 'transparent' }}
    >
      <input
        type="checkbox"
        checked={done}
        onChange={() => onSend({ kind: done ? 'uncheck' : 'check', id: task.id })}
        aria-label={done ? TODO_UI.reopen(task.text) : TODO_UI.checkOff(task.text)}
        className="mt-0.5 h-4 w-4 shrink-0"
        style={{ accentColor: 'var(--accent)' }}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {editing ? (
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            value={text}
            maxLength={TASK_MAX}
            onChange={(e) => setText(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); save(); }
              // Esc cancels the edit; the card doesn't close (LeadModal skips a handled Esc).
              if (e.key === 'Escape') { e.preventDefault(); setText(task.text); onEdit(false); }
            }}
            aria-label={TODO_UI.edit}
            className="w-full rounded-[6px] border border-rule bg-transparent px-2 py-0.5 text-[13.5px]"
          />
        ) : (
          <span className="text-[13.5px]" style={done ? { color: 'var(--fg-3)', textDecoration: 'line-through' } : { color: 'var(--fg)' }}>
            {task.text}
          </span>
        )}
        <span data-task-meta="" className="text-[11.5px] text-fg3">{taskMeta(task, now)}</span>
      </div>
      {task.starred && <span className="mt-0.5 whitespace-nowrap text-[11px] font-semibold" style={{ color: '#8a5a17' }}>{TODO_UI.shownOnCard}</span>}
      {!done && (
        // Calendar upgrade (2026-11-27): a dated task shows in that day's Follow-ups row on /calendar.
        <input
          type="date"
          data-task-due=""
          value={task.dueDay ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            if ((v || null) !== (task.dueDay ?? null)) onSend({ kind: 'date', id: task.id, dueDay: v || null });
          }}
          aria-label={TODO_UI.followUpDate}
          title={TODO_UI.followUpDate}
          className="h-6 shrink-0 rounded-[6px] border border-rule bg-transparent px-1 text-[11.5px]"
          style={{ color: task.dueDay ? 'var(--fg)' : 'var(--fg-3)', width: 118 }}
        />
      )}
      {!done && (
        <button
          type="button"
          aria-pressed={Boolean(task.starred)}
          aria-label={task.starred ? TODO_UI.starred : TODO_UI.star}
          title={task.starred ? TODO_UI.starred : TODO_UI.star}
          onClick={() => onSend({ kind: task.starred ? 'unstar' : 'star', id: task.id })}
          className="rounded p-0.5"
          style={{ color: task.starred ? 'var(--warn)' : 'var(--fg-3)' }}
        >
          <Star size={16} weight={task.starred ? 'fill' : 'regular'} />
        </button>
      )}
      {!done && (
        <button type="button" aria-label={TODO_UI.edit} title={TODO_UI.edit} onClick={() => onEdit(true)} className="rounded p-0.5 text-fg3 hover:text-fg">
          <PencilSimple size={15} />
        </button>
      )}
      <button type="button" aria-label={TODO_UI.remove} title={TODO_UI.remove} onClick={() => onSend({ kind: 'delete', id: task.id })} className="rounded p-0.5 text-fg3 hover:text-fg">
        <Trash size={15} />
      </button>
    </div>
  );
}
