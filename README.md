# Crisis Ready Solutions — website

On-site HSI CPR/AED/First Aid training site for Titusville, Mims and Central Florida.

Branch `preview/group-training` is the group-training redesign (client preview): a group-first homepage, six course pages, eight service-area pages, a two-step planner with estimate/quote/invoice routes, a device-local organizer dashboard with renewal reminders, and AEO/SEO plumbing.

Docs: [`docs/PRD.md`](docs/PRD.md) · [`docs/SPEC.md`](docs/SPEC.md) · [`docs/DESIGN.md`](docs/DESIGN.md) · [`docs/SCHEMA.md`](docs/SCHEMA.md) · [`docs/ROADMAP.md`](docs/ROADMAP.md) · [`docs/HANDOFF.md`](docs/HANDOFF.md) · [`docs/CLIENT-GUIDE.md`](docs/CLIENT-GUIDE.md)

```bash
npm ci && npm run build && npm run serve   # http://127.0.0.1:4379
npm test && npm run typecheck && npm run journey && npm run gate
```

Preview only: no payments, no live availability, no messages sent. Production (`main`) is unchanged.
