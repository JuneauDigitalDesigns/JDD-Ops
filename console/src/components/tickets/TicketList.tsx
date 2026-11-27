'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import type { TicketStatus } from '@jdd/schema';
import { TICKET_LABEL } from '@/lib/ticket-meta';
import { absoluteTime } from '@/lib/relativeTime';
import {
  ALL_GROUPS,
  CATEGORY_LABEL,
  FILTER_MENU,
  QUALIFIER_NAME,
  SEARCH_HINTS,
  SORTS,
  VIEWS,
  VIEW_EMPTY,
  addToken,
  ago,
  chipValue,
  isFollowUpDue,
  isNewTicket,
  lastActivityAt,
  lastClientMessage,
  lastMessage,
  parseQuery,
  rel,
  removeToken,
  snippetOf,
  turnOf,
  viewCounts,
  waitBucket,
  type SortId,
  type TicketRow,
  type ViewId,
} from '@/lib/ticketView';
import s from './tickets.module.css';

interface Props {
  rows: TicketRow[];
  shown: TicketRow[];
  view: ViewId;
  query: string;
  sort: SortId;
  cursor: number;
  selected: Set<string>;
  boardSince: number | null;
  now: number;
  checkedAt: number | null;
  searchRef: RefObject<HTMLInputElement>;
  onView: (v: ViewId) => void;
  onQuery: (q: string) => void;
  onSort: (s: SortId) => void;
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
  onClearSelection: () => void;
  onBulk: (status: TicketStatus) => void;
}

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export default function TicketList(p: Props) {
  const parsed = useMemo(() => parseQuery(p.query), [p.query]);
  const ctx = { boardSince: p.boardSince, now: p.now };
  const counts = useMemo(() => viewCounts(p.rows, parsed, ctx), [p.rows, parsed, p.boardSince, p.now]); // eslint-disable-line react-hooks/exhaustive-deps
  const [focused, setFocused] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  // Close the "+ Filter" menu on an outside click.
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menu]);

  // Keep the keyboard cursor on screen.
  useEffect(() => {
    cursorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [p.cursor]);

  const hasSearch = parsed.qualifiers.length > 0 || parsed.text.length > 0;
  const insert = (tok: string) => p.onQuery(addToken(p.query, tok));

  return (
    <>
      <div className={s.views} role="tablist" aria-label="Views">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={p.view === v.id} onClick={() => p.onView(v.id)}>
            {v.label}
            <span className={cx(s.count, v.hot && counts[v.id] > 0 && s.hot)}>{counts[v.id]}</span>
          </button>
        ))}
      </div>

      <div className={s.search}>
        <MagnifyingGlass size={15} className={s.searchIcon} aria-hidden="true" />
        <input
          ref={p.searchRef}
          type="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Search subject, messages or client"
          aria-label="Search tickets"
          value={p.query}
          onChange={(e) => p.onQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        <span className={cx(s.kbd, s.searchKbd)}>/</span>
        {focused && (
          <div className={s.hint}>
            {SEARCH_HINTS.map(([tok, label]) => (
              <button
                key={tok}
                type="button"
                className={s.hintRow}
                // mousedown, so the bar keeps focus and the list stays open
                onMouseDown={(e) => {
                  e.preventDefault();
                  insert(tok);
                }}
              >
                <code>{tok}</code>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={s.chips}>
        <span className={s.addfilter} ref={menuRef}>
          <button type="button" className="btn btn-sm" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            + Filter
          </button>
          {menu && (
            <div className={s.pop}>
              {FILTER_MENU.map((g) => (
                <div key={g.title}>
                  <h4>{g.title}</h4>
                  {g.options.map(([tok, label]) => (
                    <button
                      key={tok}
                      type="button"
                      className={s.opt}
                      onClick={() => {
                        insert(tok);
                        setMenu(false);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </span>
        {parsed.qualifiers.map((q) => (
          <span key={q.raw} className={s.chip}>
            <b>{QUALIFIER_NAME[q.key]}</b> {chipValue(q)}
            <button type="button" aria-label="Remove filter" onClick={() => p.onQuery(removeToken(p.query, q.raw))}>
              <X size={11} />
            </button>
          </span>
        ))}
        {hasSearch && (
          <button type="button" className={s.clear} onClick={() => p.onQuery('')}>
            Clear
          </button>
        )}
        <span className={s.sortWrap}>
          <label htmlFor="ticket-sort">Sort</label>
          <select id="ticket-sort" className={s.select} value={p.sort} onChange={(e) => p.onSort(e.target.value as SortId)}>
            {SORTS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </span>
      </div>

      {p.selected.size > 0 && (
        <div className={s.bulk}>
          <span className={s.n}>{p.selected.size} selected</span>
          <button type="button" className="btn btn-sm" onClick={() => p.onBulk('in_progress')}>
            In progress
          </button>
          <button type="button" className="btn btn-sm" onClick={() => p.onBulk('waiting_on_client')}>
            Waiting on client
          </button>
          <button type="button" className="btn btn-sm" onClick={() => p.onBulk('resolved')}>
            Resolve
          </button>
          <button type="button" className="btn btn-sm" style={{ marginLeft: 'auto' }} onClick={p.onClearSelection}>
            Clear selection
          </button>
        </div>
      )}

      {p.shown.length === 0 ? (
        <Empty {...p} hasSearch={hasSearch} />
      ) : (
        <>
          <div className={s.list}>
            {p.view === 'all'
              ? ALL_GROUPS.map(([g, label]) => {
                  const inGroup = p.shown.filter((r) => turnOf(r.ticket) === g);
                  if (!inGroup.length) return null;
                  return (
                    <div key={g}>
                      <div className={s.group}>
                        {label} <span className={s.count}>{inGroup.length}</span>
                      </div>
                      {inGroup.map((r) => (
                        <Row key={r.ticket.id} row={r} index={p.shown.indexOf(r)} props={p} cursorRef={cursorRef} />
                      ))}
                    </div>
                  );
                })
              : p.shown.map((r, i) => <Row key={r.ticket.id} row={r} index={i} props={p} cursorRef={cursorRef} />)}
          </div>
          <div className={s.keys}>
            <span><Kbd>j</Kbd><Kbd>k</Kbd> move</span>
            <span><Kbd>Enter</Kbd> open</span>
            <span><Kbd>Esc</Kbd> back</span>
            <span><Kbd>x</Kbd> select</span>
            <span><Kbd>r</Kbd> reply</span>
            <span><Kbd>e</Kbd> resolve</span>
            <span><Kbd>/</Kbd> search</span>
          </div>
        </>
      )}
    </>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <span className={s.kbd}>{children}</span>;
}

function Row({
  row, index, props: p, cursorRef,
}: {
  row: TicketRow;
  index: number;
  props: Props;
  cursorRef: RefObject<HTMLDivElement>;
}) {
  const t = row.ticket;
  const fresh = isNewTicket(t, p.boardSince, row.meta);
  const snip = snippetOf(t);
  const firstOnly = t.messages.length === 1;
  const isCursor = index === p.cursor;
  const sel = p.selected.has(t.id);
  const last = lastActivityAt(t);

  return (
    <div
      ref={isCursor ? cursorRef : undefined}
      className={cx(s.row, fresh && s.unread, isCursor && s.cursor, sel && s.sel)}
      onClick={() => p.onOpen(t.id)}
    >
      <input
        type="checkbox"
        checked={sel}
        aria-label="Select ticket"
        onClick={(e) => e.stopPropagation()}
        onChange={() => p.onToggle(t.id)}
      />
      <span
        className={cx(s.dot, fresh && s.new)}
        title={fresh ? (firstOnly ? 'New ticket since the last look' : 'New client reply since the last look') : undefined}
      />
      <span className={s.subj}>
        <span className={s.t}>{t.subject}</span>
        {snip && (
          <span className={s.s}>
            <span className={s.who}>{snip.who}:</span> {snip.text}
          </span>
        )}
      </span>
      <span className={s.client}>
        <span className={s.n}>{row.clientName}</span>
        <span className={s.slug}>{t.siteSlug}</span>
      </span>
      <span className={s.cat}>{CATEGORY_LABEL[t.category] ?? t.category}</span>
      <span className={s.pillcell}>
        <span className={cx(s.pill, s[t.status])}>
          <i />
          {TICKET_LABEL[t.status]}
        </span>
      </span>
      <TurnCell row={row} now={p.now} />
      <span className={s.when} title={`Last activity ${absoluteTime(last) ?? ''}`}>
        {rel(last, p.now)}
      </span>
    </div>
  );
}

function TurnCell({ row, now }: { row: TicketRow; now: number }) {
  const t = row.ticket;
  const turn = turnOf(t);
  if (turn === 'done') {
    return (
      <span className={cx(s.turn, s.replied)}>
        Done<small>{ago(lastActivityAt(t), now)}</small>
      </span>
    );
  }
  if (turn === 'replied') {
    const fu = row.meta?.followUpAt;
    const lm = lastMessage(t);
    return (
      <span className={cx(s.turn, s.replied)}>
        Replied
        <small>
          {typeof fu === 'number'
            ? `follow up ${isFollowUpDue(t, row.meta, now) ? 'due' : `in ${rel(fu, now)}`}`
            : lm
              ? ago(lm.at, now)
              : ''}
        </small>
      </span>
    );
  }
  const c = lastClientMessage(t);
  const waited = c ? now - c.at : now - t.createdAt;
  return (
    <span className={cx(s.turn, s[waitBucket(waited)])} title={c ? `Client last wrote ${absoluteTime(c.at) ?? ''}` : undefined}>
      Needs reply<small>waiting {rel(now - waited, now)}</small>
    </span>
  );
}

function Empty(p: Props & { hasSearch: boolean }) {
  if (p.hasSearch) {
    const label = VIEWS.find((v) => v.id === p.view)?.label.toLowerCase() ?? '';
    return (
      <div className={s.empty}>
        <h3>No tickets match</h3>
        <p>Nothing in {label} matches this search.</p>
        <div className={s.quick}>
          <button type="button" className="btn btn-sm" onClick={() => p.onQuery('')}>
            Clear search
          </button>
          {p.view !== 'all' && (
            <button type="button" className="btn btn-sm" onClick={() => p.onView('all')}>
              Search all tickets
            </button>
          )}
        </div>
      </div>
    );
  }
  if (p.rows.length === 0) {
    return (
      <div className={s.empty}>
        <h3>No tickets yet</h3>
        <p>Clients open tickets from the Support tab in their portal. Each one lands in Needs reply.</p>
        <div className={s.steps}>
          <div className={s.step}>
            <span className={s.sn}>1</span>
            <b>Client opens a ticket</b>
            <span>Portal, Support tab. Subject, category and a message.</span>
          </div>
          <div className={s.step}>
            <span className={s.sn}>2</span>
            <b>It lands in Needs reply</b>
            <span>Marked new, and counted on the home page Tickets card.</span>
          </div>
          <div className={s.step}>
            <span className={s.sn}>3</span>
            <b>A reply emails the client</b>
            <span>Status changes email them too. Their answer brings it back here.</span>
          </div>
        </div>
        <div className={s.estatus}>
          <span>
            <i />
            Ticket queue connected
          </span>
          {p.checkedAt && (
            <span>Checked {new Date(p.checkedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
          )}
        </div>
      </div>
    );
  }
  const [title, body] = VIEW_EMPTY[p.view];
  return (
    <div className={s.empty}>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {p.view !== 'all' && (
        <div className={s.quick}>
          <button type="button" className="btn btn-sm" onClick={() => p.onView('all')}>
            All tickets
          </button>
        </div>
      )}
    </div>
  );
}
