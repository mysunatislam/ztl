# FirstPass

Every rule shown. Every fact cited. A person signs.

FirstPass is a prior authorization copilot for small clinics. It checks coverage, matches each plan rule to a line in the chart, shows what is missing, predicts the risk of a denial, writes a cited request, and tracks the deadline.

**Live demo:** https://mysunatislam.github.io/ztl/ (no login; start at [Features](https://mysunatislam.github.io/ztl/features/))

Everything runs in the visitor's browser. There is no server, key or paid service. All data is synthetic, and sending to a plan is simulated.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install |
| `npm run dev` | Run locally |
| `npm test` | Rules, dates, AI scores and ten attacks |
| `npm run build` | Static site, one page per route |
| `npm run smoke` | Browser test of the built site (needs Chrome or Edge) |

Test results are written to `public/test-results.json` with a fingerprint of the source. The site shows "Not run" if the fingerprint does not match.

## Where things are

- `src/data`: rules, policies, cases, training and test sentences
- `src/engine`: dates, reader, risk model, agents, guard, audit chain, access rules
- `src/pages`: screens
- `public/data/schema.sql`: production Postgres design with row-level security

Synthetic demo data. Not affiliated with CMS, the AMA or any health plan. Not medical or legal advice.
