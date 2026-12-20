'use client';

/**
 * Step 3, Photos (mockup approved "as drawn" by Xander, 2026-11-19): every place the chosen
 * template shows a photo, each with its state, its rules and an upload.
 *
 * Which places show is lib/photo-places.ts's: the sections the site is made of, never a fixed
 * list. What each holds is too: a stand-in is what fillImagePlaceholders puts there, so the step
 * shows exactly what the preview and the export will ship. Nothing here writes a photo the client
 * didn't give: an upload stages the operator's file (/api/build/upload), and removing one puts the
 * place back on the stand-in it had.
 *
 * Every word is lib/photo-wording.ts's, the approved mockup's word for word.
 */
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { CircleNotch, Trash, UploadSimple } from '@phosphor-icons/react';
import type { SiteContent } from '@/data/site';
import type { SetField } from '@/components/fields';
import { previewSrc } from '@/lib/stagedUploads';
import { HERO_MAX, PLACE_PATH, initials, sentenceName, type PhotoPlaceId, type PhotoState } from '@/lib/photo-places';
import { PHOTO_WORDS as W, fill } from '@/lib/photo-wording';
import { VERTICALS, type VerticalId } from '@/lib/verticals';
import { ClientFactRows, useClientFacts } from './ClientFacts';
import { Tag } from './ui';

/** Services shown before "Show N more services". */
const SHOWN_SERVICES = 6;
/** The upload route's own fallback refusal, already the console's wording (ServicesStep). */
const UPLOAD_REFUSED = 'Unsupported image type.';

/** A Still to do jump's path, to the place it opens on. */
const PLACE_FOR_PATH: Record<string, PhotoPlaceId> = {
  'images.hero.slides': 'hero',
  'images.nav.logoImage': 'monogram',
  'images.footer.logoImage': 'logo',
  'images.owner.portrait': 'owner',
  'images.crew.photo': 'crew',
  'images.about.feature': 'about',
  'services.items': 'services',
  'images.testimonials.avatars': 'reviews',
};

/** Stage one file through the console's upload route. `path` lets the monogram and the wordmark be SVGs. */
async function stage(file: File, path: string): Promise<{ ref?: string; error?: string }> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('path', path);
  try {
    const r = await fetch('/api/build/upload', { method: 'POST', body: fd });
    const d = (await r.json()) as { ref?: string; error?: string };
    return d.ref ? { ref: d.ref } : { error: d.error ?? UPLOAD_REFUSED };
  } catch {
    return { error: UPLOAD_REFUSED };
  }
}

/** A photo as the console can show it: a staged upload through the console, the rest as is. */
const src = (url: string) => previewSrc(url) ?? url;

export default function PhotosStep({
  content, setField, vertical, places, state, focusPath, onServicePhotos, onNext,
}: {
  content: SiteContent;
  setField: SetField;
  vertical: VerticalId;
  places: readonly PhotoPlaceId[];
  state: PhotoState;
  /** A Still to do jump: the place to open on. */
  focusPath?: string;
  /** "Job photos ›": that service's Photos part in the Services step. */
  onServicePhotos: (serviceIndex: number) => void;
  onNext: () => void;
}) {
  const label = VERTICALS.find((v) => v.id === vertical)?.label ?? vertical;
  const root = useRef<HTMLDivElement>(null);
  const clientFacts = useClientFacts();

  useEffect(() => {
    const place = focusPath ? PLACE_FOR_PATH[focusPath] : undefined;
    if (place) root.current?.querySelector(`[data-photo-place="${place}"]`)?.scrollIntoView({ block: 'start' });
  }, [focusPath]);

  const servicesGiven = state.services.filter((s) => s.url && !s.standIn).length;
  const aboutGiven = Boolean(state.about.url) && !state.about.standIn;
  const reviewsGiven = state.reviews.filter((r) => r.url).length;
  const railValue: Record<PhotoPlaceId, string> = {
    hero: state.hero.client.length ? W.given : W.rail.standIn,
    monogram: state.monogram.url ? W.given : W.rail.notGiven,
    logo: state.logo.url ? W.given : W.rail.notGiven,
    owner: state.owner.url ? W.given : W.rail.notGiven,
    crew: state.crew.url ? W.given : W.rail.notGiven,
    about: aboutGiven ? W.given : W.rail.notGiven,
    services: fill(W.rail.count, { given: servicesGiven, total: state.services.length }),
    reviews: reviewsGiven ? fill(W.rail.count, { given: reviewsGiven, total: state.reviews.length }) : W.rail.optional,
  };
  const railLabel: Record<PhotoPlaceId, string> = {
    hero: W.hero.title, monogram: W.monogram.title, logo: W.wordmark.title, owner: W.owner.title, crew: W.crew.title, about: W.about.title, services: W.services.title, reviews: W.reviews.title,
  };

  return (
    <div ref={root} className="grid h-full min-h-0 gap-3.5 px-6 py-4 lg:grid-cols-[minmax(0,1fr)_320px]" data-photos-step>
      <div className="no-scrollbar flex min-h-0 flex-col gap-3.5 overflow-y-auto pb-4">
        <header className="flex shrink-0 flex-col gap-1.5">
          <h2 className="font-display text-[28px] font-bold leading-none text-uiInk">{W.title}</h2>
          <p className="max-w-[70ch] text-[13.5px] text-uiFg2">{fill(W.intro, { template: sentenceName(label) })}</p>
          <p className="max-w-[70ch] text-[13.5px] font-semibold text-uiInk" data-photo-shot-list>{W.shotList}</p>
        </header>

        {places.includes('hero') && <HeroPlace state={state} setField={setField} />}
        {places.includes('monogram') && <MonogramPlace url={state.monogram.url} setField={setField} />}
        {places.includes('logo') && <WordmarkPlace url={state.logo.url} name={content.brand?.name ?? ''} setField={setField} />}
        {places.includes('owner') && <PhotoPlace id="owner" words={W.owner} aspect="aspect-[4/5]" url={state.owner.url} setField={setField} />}
        {places.includes('crew') && <PhotoPlace id="crew" words={W.crew} aspect="aspect-[3/2]" url={state.crew.url} setField={setField} />}
        {places.includes('about') && <PhotoPlace id="about" words={W.about} aspect="aspect-[4/5]" url={aboutGiven ? state.about.url : ''} setField={setField} />}
        {places.includes('services') && state.services.length > 0 && (
          <ServicesPlace state={state} setField={setField} onServicePhotos={onServicePhotos} />
        )}
        {places.includes('reviews') && state.reviews.length > 0 && <ReviewsPlace state={state} setField={setField} />}
      </div>

      <aside className="flex min-h-0 flex-col gap-3 self-start rounded-xl border border-uiCardRule bg-uiBg p-4" data-photos-rail>
        <span className="font-chromeMono text-2xs tracking-[0.14em] text-uiFg2">{W.rail.title}</span>
        <ul className="flex flex-col gap-2.5 text-[13.5px]">
          {places.map((id) => (
            <li key={id} className="flex justify-between gap-2.5">
              <span className="text-uiInk">{railLabel[id]}</span>
              <span className="font-semibold text-uiFg2">{railValue[id]}</span>
            </li>
          ))}
        </ul>
        <div className="h-px bg-uiCardRule" />
        <p className="text-[13px] text-uiFg2">{W.rail.portal}</p>
        <ClientFactRows
          items={clientFacts.items.filter((f) => f.kind === 'photo')}
          content={content}
          setField={setField}
          decide={clientFacts.decide}
        />
        <button type="button" onClick={onNext} className="btn btn-sm btn-primary w-full justify-center">{W.rail.next}</button>
      </aside>
    </div>
  );
}

function Place({ id, title, chip, line, rules, children }: {
  id: PhotoPlaceId; title: string; chip: ReactNode; line: string; rules: string; children: ReactNode;
}) {
  return (
    <section data-photo-place={id} className="flex shrink-0 scroll-mt-2 flex-col gap-3 rounded-xl border border-uiCardRule bg-uiBg p-[18px]">
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 className="text-[18px] font-bold text-uiInk">{title}</h3>
        {chip}
        <span className="ml-auto font-chromeMono text-xs text-uiFg3">{PLACE_PATH[id]}</span>
      </div>
      <p className="text-[13.5px] text-uiFg2">{line}</p>
      {children}
      <p className="font-chromeMono text-xs text-uiFg3">{rules}</p>
    </section>
  );
}

const StandIn = () => <Tag tone="warn">{W.stockStandIn}</Tag>;

/** A hidden file input and the state of one upload: busy, and the route's refusal if any. */
function useUploader(path: string, onStaged: (refs: string[]) => void, multiple = false) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function take(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    setError(null);
    const refs: string[] = [];
    for (const f of files) {
      const r = await stage(f, path);
      if (r.ref) refs.push(r.ref);
      else setError(r.error ?? UPLOAD_REFUSED);
    }
    if (refs.length) onStaged(refs);
    setBusy(false);
  }
  const picker = (
    <input
      ref={input}
      type="file"
      accept={path === PLACE_PATH.logo || path === PLACE_PATH.monogram ? 'image/*,.svg' : 'image/*'}
      multiple={multiple}
      className="hidden"
      onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ''; void take(fs); }}
    />
  );
  const alert = error ? <p role="alert" className="text-2xs text-danger">{error}</p> : null;
  return { open: () => input.current?.click(), take, busy, picker, alert };
}

const RemoveButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" aria-label="Remove photo" onClick={onClick} className="rounded p-1 text-uiFg3 hover:text-uiInk"><Trash size={13} /></button>
);

function HeroPlace({ state, setField }: { state: PhotoState; setField: SetField }) {
  const client = state.hero.client;
  const room = HERO_MAX - client.length;
  const up = useUploader(PLACE_PATH.hero, (refs) => {
    setField(PLACE_PATH.hero, [...client, ...refs.map((url) => ({ url, alt: '' }))].slice(0, HERO_MAX));
  }, true);
  const remove = (url: string) => setField(PLACE_PATH.hero, client.filter((c) => c.url !== url));
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/')).slice(0, room);
    void up.take(files);
  };
  return (
    <Place id="hero" title={W.hero.title} chip={client.length ? <Tag tone="ok">{W.given}</Tag> : <StandIn />} line={W.hero.line} rules={W.hero.rules}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {state.hero.slides.slice(0, HERO_MAX).map((s, i) => (
          <figure key={`${s.url}-${i}`} className="flex flex-col gap-1.5" data-hero-slide={s.standIn ? 'stand-in' : 'client'}>
            <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-uiSurface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src(s.url)} alt="" className="h-full w-full object-cover" />
              {s.standIn && (
                <span className="absolute bottom-2 left-2 rounded-md bg-[#14120c] px-1.5 py-0.5 font-chromeMono text-[11px] tracking-[0.08em] text-[#f4ecd8]">{W.hero.standInBadge}</span>
              )}
            </div>
            <figcaption className="flex items-center justify-between gap-2 text-xs text-uiFg2">
              <span>{fill(s.standIn ? W.hero.stockCaption : W.hero.clientCaption, { n: i + 1 })}</span>
              {!s.standIn && <RemoveButton onClick={() => remove(s.url)} />}
            </figcaption>
          </figure>
        ))}
        {room > 0 && (
          <button
            type="button"
            onClick={up.open}
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            disabled={up.busy}
            className="col-span-2 flex aspect-[32/10] flex-col items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-dashed border-ruleStrong text-uiInk disabled:opacity-60"
          >
            {up.busy ? <CircleNotch size={22} className="animate-spin text-accent" /> : <UploadSimple size={22} className="text-accent" />}
            <span className="font-semibold">{W.hero.upload}</span>
            <span className="text-xs text-uiFg2">{W.hero.drop}</span>
          </button>
        )}
      </div>
      {up.picker}
      {up.alert}
    </Place>
  );
}

/** The nav's mark: square. Without one the nav shows the name alone, so the box stays empty. */
function MonogramPlace({ url, setField }: { url: string; setField: SetField }) {
  const up = useUploader(PLACE_PATH.monogram, ([ref]) => setField(PLACE_PATH.monogram, ref));
  return (
    <Place id="monogram" title={W.monogram.title} chip={url ? <Tag tone="ok">{W.given}</Tag> : <Tag>{W.notGiven}</Tag>} line={W.monogram.line} rules={W.monogram.rules}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-lg border border-uiCardRule bg-white p-1.5" data-mark-preview="monogram">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={src(url)} alt="" className="max-h-full max-w-full object-contain" /> : null}
        </div>
        <button type="button" onClick={up.open} disabled={up.busy} className="btn btn-sm disabled:opacity-60">
          {up.busy ? <CircleNotch size={13} className="animate-spin" /> : <UploadSimple size={13} />} {W.monogram.upload}
        </button>
        {url && <RemoveButton onClick={() => setField(PLACE_PATH.monogram, '')} />}
      </div>
      {up.picker}
      {up.alert}
    </Place>
  );
}

/** The footer's wordmark, in place 'logo' (the single logo's field). Without one, the name as text. */
function WordmarkPlace({ url, name, setField }: { url: string; name: string; setField: SetField }) {
  const up = useUploader(PLACE_PATH.logo, ([ref]) => setField(PLACE_PATH.logo, ref));
  return (
    <Place id="logo" title={W.wordmark.title} chip={url ? <Tag tone="ok">{W.given}</Tag> : <Tag>{W.notGiven}</Tag>} line={W.wordmark.line} rules={W.wordmark.rules}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-[72px] w-[200px] items-center justify-center overflow-hidden rounded-lg border border-uiCardRule bg-uiSurface px-3 font-bold text-uiInk" data-mark-preview="wordmark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={src(url)} alt="" className="max-h-full max-w-full object-contain" /> : <span className="truncate">{name}</span>}
        </div>
        <button type="button" onClick={up.open} disabled={up.busy} className="btn btn-sm disabled:opacity-60">
          {up.busy ? <CircleNotch size={13} className="animate-spin" /> : <UploadSimple size={13} />} {W.wordmark.upload}
        </button>
        {url && <RemoveButton onClick={() => setField(PLACE_PATH.logo, '')} />}
      </div>
      {up.picker}
      {up.alert}
    </Place>
  );
}

/** One photo, the client's or none (2026-12-20: only the hero has a stand-in): the About photo,
 *  the owner's, and the crew or truck. */
function PhotoPlace({ id, words, aspect, url, setField }: {
  id: 'about' | 'owner' | 'crew';
  words: { title: string; line: string; rules: string };
  aspect: string;
  url: string;
  setField: SetField;
}) {
  const up = useUploader(PLACE_PATH[id], ([ref]) => setField(PLACE_PATH[id], ref));
  return (
    <Place id={id} title={words.title} chip={url ? <Tag tone="ok">{W.given}</Tag> : <Tag tone="warn">{W.notGiven}</Tag>} line={words.line} rules={words.rules}>
      <div className="flex flex-wrap items-end gap-3">
        <div className={`relative ${aspect} w-[140px] overflow-hidden rounded-lg bg-uiSurface`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url && <img src={src(url)} alt="" className="h-full w-full object-cover" />}
        </div>
        <button type="button" onClick={up.open} disabled={up.busy} className="btn btn-sm disabled:opacity-60">
          {up.busy ? <CircleNotch size={13} className="animate-spin" /> : <UploadSimple size={13} />} {W.services.upload}
        </button>
        {url && <RemoveButton onClick={() => setField(PLACE_PATH[id], '')} />}
      </div>
      {up.picker}
      {up.alert}
    </Place>
  );
}

function ServicesPlace({ state, setField, onServicePhotos }: {
  state: PhotoState; setField: SetField; onServicePhotos: (i: number) => void;
}) {
  const [all, setAll] = useState(false);
  const rows = all ? state.services : state.services.slice(0, SHOWN_SERVICES);
  const more = state.services.length - rows.length;
  const given = state.services.filter((s) => s.url && !s.standIn).length;
  const target = useRef<{ index: number; name: string } | null>(null);
  const up = useUploader('services.items', ([ref]) => {
    const t = target.current;
    if (t) setField(`services.items.${t.index}.image`, { url: ref, alt: t.name });
  });
  const chip = <Tag tone={given === state.services.length ? 'ok' : 'warn'}>{fill(W.services.given, { given, total: state.services.length })}</Tag>;
  return (
    <Place id="services" title={W.services.title} chip={chip} line={W.services.line} rules={W.services.rules}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13.5px]">
          <thead>
            <tr className="text-left font-chromeMono text-[11px] tracking-[0.1em] text-uiFg3">
              <th className="py-2 pr-2 font-medium">{W.services.colService}</th>
              <th className="p-2 font-medium">{W.services.colPhoto}</th>
              <th className="p-2 font-medium">{W.services.colJobs}</th>
              <th className="py-2 pl-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.index} className="border-t border-uiCardRule/60" data-service-photo={s.url && !s.standIn ? 'client' : 'none'}>
                <td className="py-2.5 pr-2 font-semibold text-uiInk">{s.name}</td>
                <td className="p-2">
                  <div className="flex items-center gap-2.5">
                    <span className="aspect-[3/2] w-[72px] overflow-hidden rounded-md bg-uiSurface">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {s.url && !s.standIn && <img src={src(s.url)} alt="" className="h-full w-full object-cover" />}
                    </span>
                    <span className={`text-xs font-semibold ${s.url && !s.standIn ? 'text-uiFg2' : 'text-[#7d500f]'}`}>{s.url && !s.standIn ? W.services.clientPhoto : W.notGiven}</span>
                  </div>
                </td>
                <td className="p-2 text-uiFg2">{s.jobs ? String(s.jobs) : W.services.noJobs}</td>
                <td className="whitespace-nowrap py-2 pl-2 text-right">
                  {s.url && !s.standIn && <RemoveButton onClick={() => setField(`services.items.${s.index}.image`, { url: '', alt: '' })} />}
                  <button
                    type="button"
                    disabled={up.busy}
                    onClick={() => { target.current = { index: s.index, name: s.name }; up.open(); }}
                    className="btn btn-sm disabled:opacity-60"
                  >
                    {up.busy && target.current?.index === s.index ? <CircleNotch size={12} className="animate-spin" /> : null}{W.services.upload}
                  </button>
                  <button type="button" onClick={() => onServicePhotos(s.index)} className="ml-2.5 text-[13px] font-semibold text-accent hover:underline">
                    {W.services.jobPhotos}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more > 0 && (
        <button type="button" onClick={() => setAll(true)} className="self-start text-[13.5px] font-semibold text-accent hover:underline">
          {fill(W.services.more, { n: more })}
        </button>
      )}
      {up.picker}
      {up.alert}
    </Place>
  );
}

function ReviewsPlace({ state, setField }: { state: PhotoState; setField: SetField }) {
  const given = state.reviews.filter((r) => r.url).length;
  const target = useRef<number | null>(null);
  /** The avatars, by review index, with this one changed. Review sections read avatars[i]. */
  const withAvatar = (index: number, url: string) => {
    const len = Math.max(0, ...state.reviews.map((r) => r.index + 1));
    return Array.from({ length: len }, (_, k) => (k === index ? url : state.reviews.find((r) => r.index === k)?.url ?? ''));
  };
  const up = useUploader(PLACE_PATH.reviews, ([ref]) => {
    if (target.current !== null) setField(PLACE_PATH.reviews, withAvatar(target.current, ref));
  });
  const chip = given
    ? <Tag tone="ok">{fill(W.services.given, { given, total: state.reviews.length })}</Tag>
    : <Tag>{W.optional}</Tag>;
  return (
    <Place id="reviews" title={W.reviews.title} chip={chip} line={W.reviews.line} rules={W.reviews.rules}>
      <div className="flex flex-wrap gap-3.5">
        {state.reviews.map((r) => (
          <div key={r.index} className="flex items-center gap-2.5 rounded-full border border-uiCardRule py-2 pl-2 pr-3" data-review-photo={r.url ? 'client' : 'none'}>
            <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-[13px] font-bold text-[#f4ecd8]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.url ? <img src={src(r.url)} alt="" className="h-full w-full object-cover" /> : initials(r.name)}
            </span>
            <span className="max-w-[220px] truncate text-uiFg2">{r.name || `“${r.quote}”`}</span>
            {r.url ? (
              <RemoveButton onClick={() => setField(PLACE_PATH.reviews, withAvatar(r.index, ''))} />
            ) : (
              <button
                type="button"
                disabled={up.busy}
                onClick={() => { target.current = r.index; up.open(); }}
                className="btn btn-sm disabled:opacity-60"
              >
                {W.reviews.add}
              </button>
            )}
          </div>
        ))}
      </div>
      {up.picker}
      {up.alert}
    </Place>
  );
}
