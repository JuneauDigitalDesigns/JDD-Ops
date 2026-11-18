'use client';
// The lead card's Notes, with formatting (2026-11-16): bold, italic, underline, paragraph style,
// font, size, bulleted and numbered lists, links, and clear formatting.
//
// Tiptap 3 (ProseMirror), pinned. The editor's schema is the first allowlist: it keeps only the
// nodes and marks configured below, so a paste can't bring in anything else. The server sanitizes
// again before saving and before sending (lib/notesSanitize.ts), against the same lists
// (lib/notesHtml.ts). Loaded only when a lead card opens (LeadModal's dynamic import).
//
// A plain-text note from before this opens line for line (noteToEditorHtml) and stays plain text in
// storage until it is edited and saved.
//
// Images (2026-11-18): drop or paste one and it's kept as one of the lead's files on this machine
// (POST /api/leads/{id}/files?purpose=note, lib/leadFiles.ts), then shown inline from its own
// address. The image node takes only that address for this lead (noteImageAllowed), so pasted HTML
// with a remote or data: image never makes the editor fetch anything.

import { useEffect, useRef, useState } from 'react';
import { EditorContent, Node, mergeAttributes, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import {
  ArrowCounterClockwise,
  LinkSimple,
  ListBullets,
  ListNumbers,
  TextB,
  TextItalic,
  TextUnderline,
} from '@phosphor-icons/react';
import { NOTE_ALLOWLIST, NOTE_FONTS, NOTE_SIZES, noteImageAllowed, noteToEditorHtml, noteToText } from '@/lib/notesHtml';
import { NOTES_UI } from '@/lib/notesCopy';
import NoteImageLightbox from './NoteImageLightbox';

/** The image types a note holds, the same four lib/leadFiles.ts accepts; 10 MB each. */
export const NOTE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const NOTE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** An image in a note: a block of its own, one of this lead's files and nothing else. */
export function noteImageNode(leadId: string) {
  return Node.create({
    name: 'image',
    group: 'block',
    atom: true,
    draggable: true,
    addAttributes() {
      return { src: { default: null }, alt: { default: null } };
    },
    parseHTML() {
      // Any other <img> (a remote address, a data: URI, another lead's file) doesn't become a node.
      return [{ tag: 'img[src]', getAttrs: (el) => (noteImageAllowed((el as HTMLElement).getAttribute('src'), leadId) ? null : false) }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['img', mergeAttributes(HTMLAttributes)];
    },
  });
}

/** The images among dropped or pasted files. */
const imagesIn = (data: DataTransfer | null) => Array.from(data?.files ?? []).filter((f) => f.type.startsWith('image/'));

/** A note's words and its images' addresses: what "the same note" means for an unsaved edit. */
const noteSignature = (html: string | undefined) =>
  `${noteToText(html)}\n${Array.from((html ?? '').matchAll(/<img[^>]*\ssrc="([^"]+)"/gi), (m) => m[1]).join('\n')}`;

export interface NotesEditorProps {
  /** The lead the note belongs to: its images are its own files (lib/leadFiles.ts). */
  leadId: string;
  /** The stored note: HTML, or plain text from before formatting. */
  value: string | undefined;
  /** Every edit: the editor's HTML, and whether it differs from what was last loaded or saved. */
  onChange: (html: string, dirty: boolean) => void;
  /** The sales tool is open and the card is taller: the editor takes the extra room. */
  grow: boolean;
}

const BTN = 'grid h-7 min-w-7 place-items-center rounded-[6px] px-1 text-fg2 transition-colors hover:bg-[var(--surface-2)] hover:text-fg';
const SELECT = 'h-7 rounded-[6px] border border-rule bg-transparent px-1 text-[11.5px] text-fg2';

function ToolButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      // Keep the selection in the editor: a click on the toolbar must not blur it first.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={BTN}
      style={active ? { background: 'rgba(31,111,120,0.12)', color: 'var(--accent)' } : undefined}
    >
      {children}
    </button>
  );
}

function blockOf(editor: Editor): 'paragraph' | 'h2' | 'h3' {
  if (editor.isActive('heading', { level: 2 })) return 'h2';
  if (editor.isActive('heading', { level: 3 })) return 'h3';
  return 'paragraph';
}

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      link: e.isActive('link'),
      block: blockOf(e),
      font: (e.getAttributes('textStyle').fontFamily as string | undefined) ?? '',
      size: (e.getAttributes('textStyle').fontSize as string | undefined) ?? '',
    }),
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');
  const chain = () => editor.chain().focus();

  function openLink() {
    setHref((editor.getAttributes('link').href as string | undefined) ?? '');
    setLinkOpen(true);
  }
  function applyLink() {
    const t = href.trim();
    if (!t) { chain().extendMarkRange('link').unsetLink().run(); setLinkOpen(false); return; }
    const url = /^(https?:|mailto:|tel:)/i.test(t) ? t : `https://${t}`;
    if (!NOTE_ALLOWLIST.schemes.includes(url.split(':')[0].toLowerCase())) return;
    if (editor.state.selection.empty && !editor.isActive('link')) {
      // Nothing selected: put the address in as linked text, so the link is there to see.
      chain().insertContent({ type: 'text', text: t, marks: [{ type: 'link', attrs: { href: url } }] }).run();
    } else {
      chain().extendMarkRange('link').setLink({ href: url }).run();
    }
    setLinkOpen(false);
  }

  return (
    <div className="flex flex-col gap-1 border-b border-rule px-1.5 py-1" role="toolbar" aria-label={NOTES_UI.toolbar}>
      <div className="flex flex-wrap items-center gap-0.5">
        <select
          aria-label={NOTES_UI.style}
          title={NOTES_UI.style}
          value={s.block}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'paragraph') chain().setParagraph().run();
            else chain().setHeading({ level: v === 'h2' ? 2 : 3 }).run();
          }}
          className={SELECT}
        >
          <option value="paragraph">{NOTES_UI.normal}</option>
          <option value="h2">{NOTES_UI.heading}</option>
          <option value="h3">{NOTES_UI.subheading}</option>
        </select>
        <select
          aria-label={NOTES_UI.font}
          title={NOTES_UI.font}
          value={s.font}
          onChange={(e) => (e.target.value ? chain().setFontFamily(e.target.value).run() : chain().unsetFontFamily().run())}
          className={SELECT}
        >
          <option value="">{NOTES_UI.defaultFont}</option>
          {NOTE_FONTS.map((f) => <option key={f.id} value={f.css}>{f.label}</option>)}
        </select>
        <select
          aria-label={NOTES_UI.size}
          title={NOTES_UI.size}
          value={s.size}
          onChange={(e) => (e.target.value ? chain().setFontSize(e.target.value).run() : chain().unsetFontSize().run())}
          className={SELECT}
        >
          <option value="">{NOTES_UI.defaultSize}</option>
          {NOTE_SIZES.map((z) => <option key={z.id} value={z.css}>{z.label}</option>)}
        </select>
        <span className="mx-0.5 h-4 w-px" style={{ background: 'var(--rule)' }} aria-hidden="true" />
        <ToolButton label={NOTES_UI.bold} active={s.bold} onClick={() => chain().toggleBold().run()}><TextB size={14} weight="bold" /></ToolButton>
        <ToolButton label={NOTES_UI.italic} active={s.italic} onClick={() => chain().toggleItalic().run()}><TextItalic size={14} /></ToolButton>
        <ToolButton label={NOTES_UI.underline} active={s.underline} onClick={() => chain().toggleUnderline().run()}><TextUnderline size={14} /></ToolButton>
        <ToolButton label={NOTES_UI.bullets} active={s.bullet} onClick={() => chain().toggleBulletList().run()}><ListBullets size={14} /></ToolButton>
        <ToolButton label={NOTES_UI.numbers} active={s.ordered} onClick={() => chain().toggleOrderedList().run()}><ListNumbers size={14} /></ToolButton>
        <ToolButton label={NOTES_UI.link} active={s.link} onClick={openLink}><LinkSimple size={14} /></ToolButton>
        <ToolButton label={NOTES_UI.clear} onClick={() => chain().unsetAllMarks().clearNodes().run()}><ArrowCounterClockwise size={14} /></ToolButton>
      </div>
      {linkOpen && (
        <div className="flex items-center gap-1.5 pb-0.5">
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            value={href}
            placeholder={NOTES_UI.linkPlaceholder}
            aria-label={NOTES_UI.linkAddress}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
              // preventDefault is what the card checks; see LeadModal's Esc listener.
              if (e.key === 'Escape') { e.preventDefault(); setLinkOpen(false); }
            }}
            className="h-7 min-w-0 flex-1 rounded-[6px] border border-rule bg-transparent px-2 text-xs"
          />
          <button type="button" className="btn btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={applyLink}>{NOTES_UI.applyLink}</button>
          {s.link && (
            <button type="button" className="btn btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { chain().extendMarkRange('link').unsetLink().run(); setLinkOpen(false); }}>
              {NOTES_UI.removeLink}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function NotesEditor({ leadId, value, onChange, grow }: NotesEditorProps) {
  const baseline = useRef('');
  const dirty = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const editorRef = useRef<Editor | null>(null);
  /** "Adding image…", or why an image wasn't added. */
  const [imageStatus, setImageStatus] = useState<{ busy: boolean; text: string } | null>(null);

  /** Keep each image as one of the lead's files, then put them in the note at `pos`, in order. */
  async function addImages(files: File[], pos: number) {
    const urls: { src: string; alt: string }[] = [];
    let error: string | null = null;
    setImageStatus({ busy: true, text: NOTES_UI.imageAdding });
    for (const f of files) {
      if (!NOTE_IMAGE_TYPES.includes(f.type)) { error = 'type'; continue; }
      if (f.size > NOTE_IMAGE_MAX_BYTES) { error = 'size'; continue; }
      try {
        const res = await fetch(`/api/leads/${leadId}/files?purpose=note`, {
          method: 'POST',
          headers: { 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(f.name) },
          body: f,
        });
        const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
        if (res.ok && body.url) urls.push({ src: body.url, alt: f.name });
        else error = body.error ?? 'failed';
      } catch {
        error = 'failed';
      }
    }
    const ed = editorRef.current;
    if (ed && urls.length) {
      ed.chain().focus().insertContentAt(pos, urls.map((attrs) => ({ type: 'image', attrs }))).run();
    }
    if (error) {
      setImageStatus({ busy: false, text: NOTES_UI.imageErrors[error] ?? NOTES_UI.imageErrors.failed });
      setTimeout(() => setImageStatus(null), 5000);
    } else {
      setImageStatus(null);
    }
  }
  const addImagesRef = useRef(addImages);
  addImagesRef.current = addImages;

  /** The full-screen preview of a clicked image (NoteImageLightbox), or none. */
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const openLightboxRef = useRef(setLightbox);
  openLightboxRef.current = setLightbox;
  function closeLightbox() {
    setLightbox(null);
    // Back to the image: the click that opened the preview also selected it in the note.
    // ProseMirror's own focus, at once and keeping that selection, once the preview (and its X,
    // which may hold the focus) is gone. Tiptap's focus command waits for an animation frame.
    setTimeout(() => editorRef.current?.view.focus(), 0);
  }

  const editor = useEditor({
    // Next renders this on the server first: build the editor in the browser only.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ['mailto', 'tel'],
          isAllowedUri: (url) => NOTE_ALLOWLIST.schemes.includes(url.split(':')[0].toLowerCase()),
          HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' },
        },
      }),
      TextStyle,
      FontFamily,
      FontSize,
      noteImageNode(leadId),
    ],
    content: noteToEditorHtml(value),
    editorProps: {
      attributes: {
        'aria-label': NOTES_UI.label,
        class: 'lead-notes min-h-full px-2.5 py-2 text-xs leading-relaxed outline-none',
      },
      // A dropped image goes where it's dropped; a pasted one at the cursor. Anything else dropped
      // or pasted is the editor's as before (text, and an image already in this note being moved).
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = imagesIn(event.dataTransfer);
        if (!files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? view.state.selection.from;
        void addImagesRef.current(files, pos);
        return true;
      },
      // A click on one of the lead's own images opens it full screen (2026-11-18). The editor still
      // selects it (false: not handled), so the focus comes back to that image on close.
      handleClickOn: (_view, _pos, node, _nodePos, _event, direct) => {
        if (!direct || node.type.name !== 'image') return false;
        const src = node.attrs.src as string | null;
        if (!noteImageAllowed(src, leadId)) return false;
        openLightboxRef.current({ src: src as string, alt: (node.attrs.alt as string | null) ?? '' });
        return false;
      },
      handlePaste: (view, event) => {
        const files = imagesIn(event.clipboardData);
        if (!files.length) return false;
        event.preventDefault();
        void addImagesRef.current(files, view.state.selection.from);
        return true;
      },
    },
    onCreate: ({ editor: e }) => {
      editorRef.current = e;
      baseline.current = e.getHTML();
    },
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML();
      dirty.current = html !== baseline.current;
      onChangeRef.current(html, dirty.current);
    },
  });

  // The stored note changed (a save, a refresh, another tab). Take it unless there's an edit here;
  // after a save, the server's copy reads the same as the editor's, so the edit counts as saved.
  useEffect(() => {
    if (!editor) return;
    if (!dirty.current) {
      editor.commands.setContent(noteToEditorHtml(value), { emitUpdate: false });
      baseline.current = editor.getHTML();
      return;
    }
    // Words and images both: an added image is an edit even if no word changed.
    if (noteSignature(value) === noteSignature(editor.getHTML())) {
      baseline.current = editor.getHTML();
      dirty.current = false;
      onChangeRef.current(editor.getHTML(), false);
    }
  }, [value, editor]);

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-[8px] border border-rule ${grow ? 'min-h-[160px] flex-1' : ''}`}
      style={{ background: 'var(--panel)' }}
    >
      {editor && <Toolbar editor={editor} />}
      <div
        className="no-scrollbar relative min-h-0 flex-1 cursor-text overflow-y-auto"
        style={grow ? undefined : { minHeight: 132, maxHeight: 240 }}
        onClick={() => editor?.chain().focus().run()}
      >
        {editor ? (
          <EditorContent editor={editor} className="h-full" />
        ) : (
          <p className="whitespace-pre-wrap px-2.5 py-2 text-xs leading-relaxed text-fg2">{noteToText(value)}</p>
        )}
        {editor?.isEmpty && (
          <p className="pointer-events-none absolute left-0 top-0 px-2.5 py-2 text-xs leading-relaxed text-fg3">{NOTES_UI.placeholder}</p>
        )}
      </div>
      {lightbox && <NoteImageLightbox src={lightbox.src} alt={lightbox.alt} onClose={closeLightbox} />}
      {imageStatus && (
        <p role="status" className="border-t border-rule px-2.5 py-1.5 text-[11.5px]" style={{ color: imageStatus.busy ? 'var(--fg-2)' : 'var(--danger)' }}>
          {imageStatus.text}
        </p>
      )}
    </div>
  );
}
