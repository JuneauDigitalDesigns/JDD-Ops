'use client';
// What the build intake's "Their words" step knows about the client's lead card, for the website
// field inside the copy brief's Website block (lib/intakeWebsite.ts has the rules). Provided by
// WordsStep only: outside the intake, WebsiteBlockEditor gets null and stays as it was.
import { createContext, useContext } from 'react';
import type { ClientLead } from '@/lib/intakeWebsite';

export type LeadSave = 'idle' | 'saving' | 'saved' | 'kept' | 'failed';

export interface WebsiteLeadValue {
  /** False until the lead card has been looked up. */
  loaded: boolean;
  lead: ClientLead | null;
  save: LeadSave;
  /** The website field lost focus with this value: save it to the lead card if the card has none. */
  onTyped: (url: string) => void;
}

export const WebsiteLeadContext = createContext<WebsiteLeadValue | null>(null);
export const useWebsiteLead = () => useContext(WebsiteLeadContext);
