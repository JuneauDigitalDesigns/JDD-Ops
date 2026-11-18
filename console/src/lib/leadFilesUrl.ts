/**
 * The client-safe part of lib/leadFiles.ts (which reads the disk): the id checks and a file's
 * address. Split out on 2026-11-18 so the preview's section photos (lib/leadPreviewPhotos.ts) can
 * build an upload's address in the browser too. lib/leadFiles.ts re-exports all of it.
 *
 * CLIENT-SAFE.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Every lead id is a crypto.randomUUID() (the agency's /api/lead, its demo-call ingest, and this console). */
export const isLeadId = (id: unknown): id is string => typeof id === 'string' && UUID.test(id);
export const isFileId = (id: unknown): id is string => typeof id === 'string' && UUID.test(id);

/** The address a note's image points at, and the only one the notes sanitizer lets through. */
export const leadFileUrl = (leadId: string, fileId: string) => `/api/leads/${leadId}/files/${fileId}`;
