# Artist Booking OS

Swedish-first booking agency workspace (M01 Foundation demo). Synthetic data only. Invitation email delivery and live integrations are disabled.

## Stack
React + TypeScript + Vite UI, Supabase (Postgres Auth Storage) with row-level security. Local API on `http://127.0.0.1:54331` (ports remapped to avoid clashing with other local Supabase projects).

## Quick start
```powershell
# Docker Desktop must be running
npm run setup:local
npm run dev
```

Open `http://127.0.0.1:5173`. Seeded accounts (passwords in `scripts/seed.mjs`):

| Role | Email |
|---|---|
| Agency owner (Northline) | `owner@northline.example` |
| Manager (Band Aurora Demo) | `manager@northline.example` |
| Member (Band Aurora Demo) | `member@northline.example` |
| Agency owner (Southline) | `owner@southline.example` |

## Demo flow
1. Sign in as owner → create artist → create invitation (token shown in UI; no email sent).
2. Sign in/sign up as invitee with the same email → Acceptera inbjudan with the token.
3. Under Affärer: create promoter and optional scen → opportunity → hold → offer → acceptance evidence → confirm gig.
4. Under Kalender: pick artist; see confirmed gigs and holds (Stockholm times); open the underlying affär.
5. Under Spelningar: publish gig sheet. Manager/member portals see logistics only after publish.
6. Under Artister: Återkalla removes portal access on the next request (same signed-in session).

## Checks
```powershell
npm run lint
npm run typecheck
npm run build
npm run test:rls
npm run test:crm
npm run test:e2e
```

## Docs
Start at `AGENTS.md` and `knowledge-base/00_INDEX.md`. Design atmosphere: `knowledge-base/22_DESIGN_GUIDELINES.md`. Traceability: `knowledge-base/23_TRACEABILITY.md`.
