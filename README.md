# jdd-ops

Provisioning orchestrator for Juneau Digital Designs. Local-only — never deployed.

## Layout

```
jdd-ops/
├── .env                # master creds (gitignored)
├── .env.example        # copy to .env and fill in
├── CLAUDE.md           # session context for Claude Code
├── RUNBOOK.md          # full operator runbook (read this for the end-to-end flow)
├── onboard.js          # provisioning orchestrator
├── template/           # blank-slate client site, copied per client (no GitHub template repo)
├── console/            # the operator console: builder, onboarding, /manage (localhost:3040)
├── scripts/            # new-client, hydrate, update-agent-prompt, sync-vercel-env, teardown
└── clients/
    └── {slug}/         # one folder per client
        ├── site.ts     # intake schema (INTAKE / legacy CONTENT)
        ├── .env.local  # per-client secrets
        ├── agent-prompt.txt
        └── repo/       # local client site (gitignored)
```

## Using it

- First-time setup, provisioning, everyday changes and fixing problems: `RUNBOOK.md`.
- How the pieces work and the rules that must not be broken: `CLAUDE.md`.
- Tests: `npm test` here, and `cd console && npm test`.
