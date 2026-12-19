# Submission checklist

From spec section 14. Tick each one before handing in.

| Item | File or place | Status |
| --- | --- | --- |
| Git repository or source ZIP | GitHub repo link, or `tripsmart-repo.zip` (no `node_modules`, no `.env`) | Ready |
| README with setup and deployment | `README.md` and `docs/back4app-setup.md` | Ready |
| Environment variable example without secrets | `app/.env.example`, `admin/.env.example` | Ready |
| Database schema | `docs/database-schema.md` (source of truth `cloud/lib/schema.js`) | Ready |
| API documentation | `docs/api-inventory.md` | Ready |
| Cloud Code and job configuration | `cloud/` + `cloud/README.md`; jobs in `cloud/functions/jobs.js`; `.github/workflows/weather-job.yml`; Back4App job schedule screenshot | Screenshot to add |
| Screen inventory | `docs/screen-map.md` | Ready |
| Test results | `docs/test-results.md` + your on-device screenshots | Screenshots to add |
| Development log (10+ hours) | `docs/dev-log.md` | Ready (add today's end times) |
| Demo video, 5–10 minutes | Follow `docs/demo-script.md` | To record |
| Evidence of remote push and backend execution | Push on the lock screen; admin Notification history with receipts; API monitoring; Back4App job run; GitHub Actions run | Screenshots to add |
| Planning documents (section 3) | Screen map, wireframes (export PDF), schema, API inventory, permissions matrix, business rules, implementation plan | Ready (export wireframes) |

**Never include:** `app/.env`, `admin/.env`, the master key, `node_modules`, the Firebase service-account private key.
