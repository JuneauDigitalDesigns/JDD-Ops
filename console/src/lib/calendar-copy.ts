/**
 * The calendar's words (calendar upgrade, 2026-11-27), taken word for word from the mockup Xander
 * approved ("Build it"). One place, so the screen and its tests read the same strings. Anything
 * added that the mockup did not show is marked NEW below and was sent for approval with the PR.
 */
export const CAL = {
  today: 'Today',
  previous: 'Previous',
  next: 'Next',
  views: { week: 'Week', month: 'Month', agenda: 'Agenda' },
  viewGroup: 'View',
  who: { lead: 'Lead', client: 'Client', other: 'Other' },
  colourKey: 'Colour key',
  shortcuts: 'Keyboard shortcuts',
  newMeeting: 'New meeting',
  followUps: 'Follow-ups',
  overlapsAnother: 'Overlaps another meeting',

  // Tags on a meeting
  noShow: 'No-show',
  done: 'Done',
  needsOutcome: 'Needs an outcome',
  outcomeShort: 'Outcome',

  // Month
  more: (n: number) => `+${n} more`,
  followUpCount: (n: number) => `${n} follow-up${n === 1 ? '' : 's'}`,

  // Agenda
  agendaEmptyTitle: 'Nothing in the next two weeks',
  agendaEmptyBody: 'Booked meetings and dated follow-ups list here by day.',

  // Empty week
  emptyWeekTitle: 'No meetings this week',
  emptyWeekBody: 'Meetings booked from a lead card or from this grid show up here.',

  // Rail
  meetingCount: (n: number) => `${n} meeting${n === 1 ? '' : 's'}`,
  upNext: 'Up next',
  details: 'Details',
  join: 'Join',
  nothingToday: 'Nothing scheduled today.',
  nothingElseToday: 'Nothing else scheduled today.',
  allHaveOutcome: 'Every past meeting has an outcome.',
  readyToBook: 'Ready to book',
  readyHint: 'Contacted, no meeting',
  book: 'Book',
  allBooked: 'Every Contacted lead has a meeting.',
  railLabel: 'Today and meeting detail',

  // Detail
  when: 'When',
  minutes: (n: number) => `${n} min`,
  copy: 'Copy',
  openLead: 'Open lead',
  openClient: 'Open client',
  outcome: 'Outcome',
  nextStep: 'Next step',
  bookFollowUp: 'Book follow-up',
  startClose: 'Start close',
  moveToLost: 'Move to Lost',
  reschedule: 'Reschedule',
  addCallBack: 'Add call-back task',
  notNow: 'Not now',
  fromLeadCard: 'From the lead card',
  fromClientRecord: 'From the client record',
  notLinked: 'Not linked to a lead or client',
  linkLead: 'Link a lead',
  facts: {
    trade: 'Trade',
    town: 'Town',
    website: 'Website',
    google: 'Google',
    interestedIn: 'Interested in',
    siteBuild: 'Site build',
    starredTask: 'Starred task',
    last: 'Last',
    leadNotes: 'Lead notes',
    plan: 'Plan',
  },
  website: 'Website',
  noWebsite: 'No website',
  reviews: (rating: number, count: number | null) => (count === null ? `${rating}` : `${rating} · ${count} reviews`),
  openPreview: 'Open preview',
  meetingNotes: 'Meeting notes',
  notesPlaceholder: 'What the meeting is about, what came of it.',
  deleteMeeting: 'Delete meeting',
  deleteConfirm: 'Delete this meeting?',
  delete: 'Delete',
  cancel: 'Cancel',
  edit: 'Edit',
  close: 'Close',

  // Quick create
  with: 'With',
  withPlaceholder: 'Lead, client or a name',
  day: 'Day',
  time: 'Time',
  length: 'Length',
  kind: 'Kind',
  call: 'Call',
  video: 'Video',
  joinLink: 'Join link',
  create: 'Create',
  change: 'Change',
  other: (name: string) => `Other: ${name}`,
  notLinkedShort: 'Not linked',
  notLinkedToLead: 'Not linked to a lead',
  overlaps: (name: string, time: string) => `Overlaps ${name} at ${time}`,

  // Toasts
  booked: (day: string, time: string, moved: boolean) => `Booked ${day} at ${time}.${moved ? ' Lead moved to Scheduled.' : ''}`,
  moved: (day: string, time: string, clash: string | null) => `Moved to ${day} at ${time}.${clash ? ` Overlaps ${clash}.` : ''}`,
  copied: (v: string) => `Copied ${v}`,
  checkedOff: (t: string) => `Checked off: ${t}`,
  reopened: (t: string) => `Reopened: ${t}`,
  callBackAdded: (day: string) => `Call-back task added for ${day}.`,
  callBackText: (name: string) => `Call back: ${name}`,
  movedToLost: (name: string) => `${name} moved to Lost.`,

  // Shortcuts dialog
  keys: [
    [['T'], 'Today'],
    [['J', 'K'], 'Next, previous'],
    [['←', '→'], 'Next, previous'],
    [['W'], 'Week'],
    [['M'], 'Month'],
    [['A'], 'Agenda'],
    [['C'], 'New meeting'],
    [['Esc'], 'Close'],
    [['?'], 'This list'],
  ] as [string[], string][],

  // Errors (existing calendar wording, kept)
  loading: 'Reading the calendar …',
  loadFailed: "Couldn't load the calendar",
  tryAgain: 'Try again',
  unreachable: "Couldn't reach the console dev server (is it still running?).",
  didNotSave: "That change didn't save.",
  createFailed: "That meeting couldn't be created.",
  deleteFailed: "That meeting couldn't be deleted.",
} as const;
