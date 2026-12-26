# Data cleanup report

## Data that is not touched

- The old Render PostgreSQL database. Release 1 starts with an empty Firestore. Nothing is dropped, truncated or migrated. Export it before deleting the Render service if anything in it might matter.
- Git history.
- Drizzle SQL files stay until the Firestore layer passes its tests, then move out with Drizzle in one commit that can be reverted.
- Guest drafts in users' browsers (`localStorage`). The new sign-in keeps reading them.

## Safe to remove, and when

| Item | Why | When |
|---|---|---|
| `vite-plugin-manus-runtime`, debug collector, `client/public/__manus__`, Manus dev hosts | Vendor tooling, about 370 KB per page | Phase 1 |
| `mockDb` and its demo users, subscriptions, marketplace and recruiter rows | Fake data | Phase 2 |
| `server/_core/oauth.ts`, `sdk.ts`, `heartbeat.ts`, `dataApi.ts`, `map.ts`, `imageGeneration.ts`, `voiceTranscription.ts`, `notification.ts`, `references/` | Manus platform code | Phase 2, after checking imports |
| Organizations, marketplace, recruiter and affiliate tables, queries and UI | Outside the product; referral model never decided | Phase 2 |
| Stripe table and notes, AWS S3 storage, unused LLM providers, Drizzle, `pg`, `prisma/` | Replaced | Phase 2 |
| `client/src/components/Map.tsx` | Not imported | Phase 2 |
| Credit ledger and ₹99 bundles | Replaced by the Pro pass; no existing customers to honour in the new database | Phase 5 |
| Root and `features/` Markdown that duplicates or contradicts `docs/` | Misleading | Phase 8, moved to `docs/archive/` |

## Kept

Resume upload, parsing, builder, templates, PDF and filename handling, grounding rules, analyzers, cover letter generation, resume examples pages, legal pages (rewritten for Firebase), usage tracking and AI quotas, admin refund.

**Check before removing the ₹99 credits:** if anyone holds paid credits in the old database, they are owed either the service or a refund.
