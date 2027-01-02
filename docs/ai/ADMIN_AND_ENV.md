> **Out of date in places:** Stripe, Manus, Drizzle and Postgres were removed. See [COMPLETE_WORKFLOW_AUDIT.md](../COMPLETE_WORKFLOW_AUDIT.md).

# HexaCV — Super Admin, Admin, and env

## Roles

| Role | How you get it | Powers |
|---|---|---|
| `user` | Default | Own resumes, billing checkout |
| `admin` | `users.role = admin` or OpenID matches owner | `adminProcedure` CRM + `manualGrantSubscription` |

There is no separate DB enum for “super admin”. **Owner** is the OpenID that auto-promotes to `admin` on upsert.

---

## Env keys for admin / owner

| Key | Purpose | Reality today |
|---|---|---|
| `OWNER_OPEN_ID` | Read by `server/_core/env.ts` → promote to admin | **Required** for real owner promotion |
| `VITE_OWNER_OPEN_ID` | Client / admin panel schema | Keep in sync with `OWNER_OPEN_ID` |
| `ADMIN_EMAIL` | Loaded into `ENV` | Mock login target until Clerk; not full auth |
| `ADMIN_PASSWORD` | Loaded into `ENV` | Same — mock / hardcoded path in OAuth helper |
| `AUTH_PROVIDER=clerk` | Marker for future | Runtime still Manus OAuth |

Until Clerk migration: treat `ADMIN_EMAIL` / `ADMIN_PASSWORD` as CRM mock credentials, not production identity.

---

## Admin pages (`/admin`)

Code: `client/src/components/admin/`. Every request goes through `adminProcedure` on the server; the
browser check only decides what to show. Page ids in `?tab=` are stable, so old links keep working.

| Page | `?tab=` | What it covers |
|---|---|---|
| Overview | `overview` | Key numbers against the period before, charts, latest activity |
| Analytics | `analytics` | Accounts, money, sign-up to payment funnel |
| Product Analytics | `product` | CVs, saved jobs, applications and other saved records |
| Marketing & SEO | `seo` | Google Analytics and Search Console |
| Users | `users` | Search, filters, suspend, role, passes |
| Revenue | `payments` | Orders, totals, refunds |
| Support | `support` | Requests and their status |
| AI Intelligence | `ai` | Spend, failures, models, pause and resume |
| Job Management | `jobs` | Listings and sources |
| Automation | `autoApply` | Application emails and Cloud Apply |
| Infrastructure | `health` | Live checks |
| Security & Audit | `audit` | Every sensitive change |
| Settings | `config` | Keys and limits (was "Config & Keys") |

How the numbers are counted:

- Days on screen are IST. AI daily totals are stored per UTC day and say so.
- Money is grouped by **order date**: orders do not store when they were verified or refunded.
- The funnel follows accounts created in the chosen period.
- "Active" means last signed in since the period began, so it has no earlier period to compare with.
- Lists are filtered in memory: up to 5,000 rows, and 2,000 audit entries. The page says when it hits the limit.

How the pages fit each screen:

- Under 768px the menu is a drawer, filters open from the bottom and details are a bottom sheet.
- From 768px to 1023px the menu is a strip of icons, and its names open over the page.
- Tables follow the space they have, not the screen (`ui/DataTable.tsx`): cards, then rows from 672px, then
  every column from 896px. Mark a column `wideOnly` if the drawer also shows it. Tables never scroll sideways.
- `pointer-coarse:` makes controls 44px tall for fingers and leaves them smaller for a mouse.

---

## Related keys (not admin UI)

| Area | Keys |
|---|---|
| Kill switch | `AI_PAUSED` |
| Payments (future) | `RAZORPAY_*`, `PAYMENT_PROVIDER` |
| Auth (future) | `CLERK_*`, `VITE_CLERK_PUBLISHABLE_KEY` |
| LLM | See [`MODELS_AND_KEYS.md`](./MODELS_AND_KEYS.md) |

Deploy checklist: [`docs/ops/VERCEL_ENV.md`](../ops/VERCEL_ENV.md).
