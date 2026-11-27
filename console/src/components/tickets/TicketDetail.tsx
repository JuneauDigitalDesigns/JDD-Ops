'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import Link from 'next/link';
import { CaretDown, CaretLeft, CaretUp, X } from '@phosphor-icons/react';
import { TICKET_STATUSES, type Ticket, type TicketStatus } from '@jdd/schema';
import { TICKET_LABEL } from '@/lib/ticket-meta';
import { absoluteTime } from '@/lib/relativeTime';
import { savedReplyLabel, type SavedReply, type TicketConsoleMeta } from '@/lib/ticketConsoleMeta';
import { manageHref, portalInboxHref, type TicketClient, type TicketClients } from '@/lib/ticketClients';
import {
  CATEGORY_LABEL,
  FOLLOW_UP_PRESETS,
  ago,
  dateInputValue,
  followUpAtFor,
  followUpAtFromDate,
  lastActivityAt,
  lastClientMessage,
  lastMessage,
  repliedWhileWaiting,
  threadItems,
  turnOf,
} from '@/lib/ticketView';
import type { MetaBody, TicketPatch } from './TicketsView';
import s from './tickets.module.css';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

function when(at: number) {
  return new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function TicketDetail({
  ticket: t,
  meta,
  client,
  allTickets,
  position,
  total,
  newSince,
  now,
  savedReplies,
  replyRef,
  onBack,
  onStep,
  onOpen,
  onPatch,
  onMeta,
  onDelete,
  onSaveReply,
  onRemoveReply,
}: {
  ticket: Ticket;
  meta?: TicketConsoleMeta;
  client?: TicketClient;
  clients: TicketClients;
  allTickets: Ticket[];
  position: number;
  total: number;
  newSince: number | null;
  now: number;
  savedReplies: SavedReply[];
  replyRef: RefObject<HTMLTextAreaElement>;
  onBack: () => void;
  onStep: (d: number) => void;
  onOpen: (id: string) => void;
  onPatch: (p: TicketPatch) => Promise<boolean>;
  onMeta: (b: MetaBody) => Promise<boolean>;
  onDelete: () => void;
  onSaveReply: (text: string) => void;
  onRemoveReply: (id: string) => void;
}) {
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const savedRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setReply('');
    setNote('');
    setMode('reply');
    setConfirmDelete(false);
    setSavedOpen(false);
  }, [t.id]);

  useEffect(() => {
    if (!savedOpen) return;
    const onDown = (e: MouseEvent) => {
      if (savedRef.current && !savedRef.current.contains(e.target as Node)) setSavedOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [savedOpen]);

  const name = client?.name ?? t.siteSlug;
  const items = threadItems(t, meta?.notes ?? []);
  const others = allTickets.filter((x) => x.siteSlug === t.siteSlug && x.id !== t.id);
  const turn = turnOf(t);
  const lc = lastClientMessage(t);
  const lm = lastMessage(t);

  async function send(status?: TicketStatus) {
    const text = reply.trim();
    if (!text || busy) return;
    setBusy(true);
    const ok = await onPatch({ message: text, ...(status ? { status } : {}) });
    setBusy(false);
    if (ok) setReply('');
  }

  async function saveNote() {
    const text = note.trim();
    if (!text || busy) return;
    setBusy(true);
    const ok = await onMeta({ note: text });
    setBusy(false);
    if (ok) setNote('');
  }

  const text = mode === 'reply' ? reply : note;
  const setText = mode === 'reply' ? setReply : setNote;

  return (
    <>
      <div className={s.dhead}>
        <button type="button" className="btn btn-sm" onClick={onBack}>
          <CaretLeft size={13} weight="bold" />
          Tickets
        </button>
        <span className={s.pos}>
          {position > -1 ? `${position + 1} of ${total}` : 'Outside this view'}{' '}
          <button type="button" className={s.iconbtn} aria-label="Previous ticket" onClick={() => onStep(-1)}>
            <CaretUp size={13} weight="bold" />
          </button>
          <button type="button" className={s.iconbtn} aria-label="Next ticket" onClick={() => onStep(1)}>
            <CaretDown size={13} weight="bold" />
          </button>
        </span>
        <span className={s.dactions}>
          <select
            className={s.select}
            aria-label="Status"
            value={t.status}
            onChange={(e) => onPatch({ status: e.target.value as TicketStatus })}
          >
            {TICKET_STATUSES.map((k) => (
              <option key={k} value={k}>
                {TICKET_LABEL[k]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-sm btn-accent"
            disabled={t.status === 'resolved'}
            onClick={() => onPatch({ status: 'resolved' })}
          >
            Resolve <span className={s.kbd}>e</span>
          </button>
        </span>
      </div>

      <div className={s.dtitle}>
        <h2>{t.subject}</h2>
        <div className={s.dmeta}>
          <span className={cx(s.pill, s[t.status])}>
            <i />
            {TICKET_LABEL[t.status]}
          </span>
          <span>{CATEGORY_LABEL[t.category] ?? t.category}</span>
          <span>·</span>
          <span>{name}</span>
          <span>·</span>
          <span>Opened {when(t.createdAt)}</span>
        </div>
      </div>

      <div className={s.dbody}>
        <div className={s.thread}>
          {repliedWhileWaiting(t) && (
            <div className={s.mismatch}>
              The client replied after the status was set to Waiting on client.
              <button type="button" className="btn btn-sm btn-accent" onClick={() => onPatch({ status: 'open' })}>
                Set to open
              </button>
            </div>
          )}

          {items.map((it, i) => {
            if (it.kind === 'event') {
              return (
                <div key={`e${i}`} className={s.event} title={absoluteTime(it.at)}>
                  {it.text} · {ago(it.at, now)}
                </div>
              );
            }
            if (it.kind === 'note') {
              return (
                <div key={it.note.id} className={cx(s.msg, s.note)}>
                  <div className={s.msgHead}>
                    <b>Internal note</b>
                    <span title={absoluteTime(it.at)}>{ago(it.at, now)}</span>
                  </div>
                  <p>{it.note.text}</p>
                </div>
              );
            }
            const m = it.message;
            const op = m.author === 'operator';
            const fresh = !op && newSince !== null && m.at > newSince;
            return (
              <div key={`m${i}`} className={cx(s.msg, op && s.op)}>
                <div className={s.msgHead}>
                  <b>{op ? 'JDD' : name}</b>
                  <span title={absoluteTime(m.at)}>{ago(m.at, now)}</span>
                  {fresh && <span className={s.newtag}>New</span>}
                  {op && <span>Emailed to client</span>}
                </div>
                <p>{m.text}</p>
              </div>
            );
          })}

          <div className={s.composer}>
            <div className={s.ctabs} role="tablist">
              <button type="button" role="tab" aria-selected={mode === 'reply'} onClick={() => setMode('reply')}>
                Reply to client
              </button>
              <button type="button" role="tab" aria-selected={mode === 'note'} onClick={() => setMode('note')}>
                Internal note
              </button>
              <span className={s.savedWrap} ref={savedRef}>
                <button
                  type="button"
                  className={cx('btn btn-sm', s.ghost)}
                  aria-expanded={savedOpen}
                  onClick={() => setSavedOpen((o) => !o)}
                >
                  Saved replies
                </button>
                {savedOpen && (
                  <div className={cx(s.pop, s.popRight)}>
                    {savedReplies.length === 0 && <p className={s.opt} style={{ cursor: 'default', color: 'var(--fg-3)' }}>No saved replies yet</p>}
                    {savedReplies.map((r) => (
                      <div key={r.id} className={s.savedRow}>
                        <button
                          type="button"
                          className={s.opt}
                          title={r.text}
                          onClick={() => {
                            setMode('reply');
                            setReply((cur) => (cur.trim() ? `${cur.trimEnd()}\n\n${r.text}` : r.text));
                            setSavedOpen(false);
                            requestAnimationFrame(() => replyRef.current?.focus());
                          }}
                        >
                          {savedReplyLabel(r)}
                        </button>
                        <button type="button" className={s.iconbtn} aria-label="Remove saved reply" onClick={() => onRemoveReply(r.id)}>
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                    {reply.trim() && (
                      <>
                        <h4>This reply</h4>
                        <button
                          type="button"
                          className={s.opt}
                          onClick={() => {
                            onSaveReply(reply);
                            setSavedOpen(false);
                          }}
                        >
                          Save as a saved reply
                        </button>
                      </>
                    )}
                  </div>
                )}
              </span>
            </div>
            <textarea
              ref={mode === 'reply' ? replyRef : undefined}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                mode === 'reply'
                  ? `Write a reply. It is emailed to ${t.accountEmail}`
                  : 'Visible in the console only'
              }
              aria-label={mode === 'reply' ? 'Reply to client' : 'Internal note'}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  if (mode === 'reply') send();
                  else saveNote();
                }
              }}
            />
            <div className={s.cfoot}>
              {mode === 'reply' ? (
                <>
                  <span className={s.cnote}>
                    <span className={s.kbd}>Ctrl</span> <span className={s.kbd}>Enter</span> sends
                  </span>
                  <button type="button" className="btn btn-sm" disabled={busy || !reply.trim()} onClick={() => send('waiting_on_client')}>
                    Send and set waiting on client
                  </button>
                  <button type="button" className="btn btn-sm btn-primary" disabled={busy || !reply.trim()} onClick={() => send()}>
                    Send reply
                  </button>
                </>
              ) : (
                <>
                  <span className={s.cnote}>Not emailed</span>
                  <button type="button" className="btn btn-sm btn-primary" disabled={busy || !note.trim()} onClick={saveNote}>
                    Save note
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <aside className={s.side}>
          <div className={s.card}>
            <h4>Client</h4>
            <dl className={s.kv}>
              <dt>Business</dt>
              <dd>{name}</dd>
              <dt>Site</dt>
              <dd className={s.mono}>{t.siteSlug}</dd>
              <dt>Account</dt>
              <dd>{t.accountEmail}</dd>
              <dt>Plan</dt>
              <dd>{client?.planLabel ?? 'Not found'}</dd>
            </dl>
            <div className={s.links}>
              {client && (
                <Link className="btn btn-sm" href={manageHref(client)}>
                  Manage
                </Link>
              )}
              {client?.liveUrl && (
                <a className="btn btn-sm" href={client.liveUrl} target="_blank" rel="noreferrer">
                  Live site
                </a>
              )}
              <a className="btn btn-sm" href={portalInboxHref(t.siteSlug)} target="_blank" rel="noreferrer">
                Inbox
              </a>
            </div>
          </div>

          <div className={s.card}>
            <h4>Ticket</h4>
            <dl className={s.kv}>
              <dt>Waiting</dt>
              <dd>
                {turn === 'needs' && lc
                  ? `Client wrote ${ago(lc.at, now)}`
                  : turn === 'replied' && lm
                    ? `Replied ${ago(lm.at, now)}`
                    : turn === 'needs'
                      ? 'Needs reply'
                      : 'Done'}
              </dd>
              <dt>Messages</dt>
              <dd>{t.messages.length}</dd>
              <dt>Category</dt>
              <dd>{CATEGORY_LABEL[t.category] ?? t.category}</dd>
              <dt>Last change</dt>
              <dd>{when(lastActivityAt(t))}</dd>
            </dl>
          </div>

          <div className={s.card}>
            <h4>Follow up</h4>
            <div className={s.quick}>
              {FOLLOW_UP_PRESETS.map((f) => (
                <button key={f.id} type="button" className="btn btn-sm" onClick={() => onMeta({ followUpAt: followUpAtFor(f.days, Date.now()) })}>
                  {f.label}
                </button>
              ))}
            </div>
            <div className={s.quick}>
              <input
                type="date"
                className={s.datein}
                aria-label="Follow-up date"
                value={dateInputValue(meta?.followUpAt)}
                onChange={(e) => {
                  if (!e.target.value) {
                    onMeta({ followUpAt: null });
                    return;
                  }
                  const at = followUpAtFromDate(e.target.value);
                  if (at !== null) onMeta({ followUpAt: at });
                }}
              />
              {typeof meta?.followUpAt === 'number' && (
                <button type="button" className={cx('btn btn-sm', s.ghost)} onClick={() => onMeta({ followUpAt: null })}>
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className={s.card}>
            <h4>Other tickets from this client</h4>
            {others.length ? (
              <div className={s.mini}>
                {others.map((o) => (
                  <button key={o.id} type="button" onClick={() => onOpen(o.id)}>
                    {o.subject}
                    <span>{TICKET_LABEL[o.status]}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className={s.muted}>None</p>
            )}
          </div>

          <div className={s.card}>
            <h4>Delete</h4>
            <p className={s.muted}>Removes the ticket and its thread for good.</p>
            <div className={s.quick}>
              {confirmDelete ? (
                <>
                  <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>
                    Delete for good
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>
                  Delete ticket
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
