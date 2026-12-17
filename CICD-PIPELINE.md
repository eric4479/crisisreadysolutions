# Web CICD Pipeline — audits, checks, review, and a release gate

A reusable CI/CD pipeline for **all** static websites/projects: run audits and checks
on every change, produce a review report with suggestions, and **block merge/deploy
unless the gate passes** — then deploy only after owner approval and confirm the
live site serves the new code.

This follows the `web-release-gate` and `web-layout-verification` skills:
**branch first → verify → owner approval → merge/deploy → confirm live.**

---

## 1. Pipeline stages

On every pull request and branch push (and manually):

1. **Checkout & setup** — Node + site deps, build the site (`npm ci && npm run build`
   for Astro), then gate dependencies (playwright, axe-core).
2. **Build & serve** — for Astro/build-step sites the build outputs to `dist/`; the
   gate starts a local static server for that dir (no separate server needed).
3. **Run checks** (desktop 1512×900 + mobile 390×844, scrolling to trigger lazy images):
   - **Asset integrity** — every same-origin resource returns 200 (no 404s/failed requests).
   - **Image audit** — broken images, missing `alt`, missing `width`/`height`.
   - **HTML/SEO basics** — `<title>`, meta description, single `<h1>`, `lang`.
   - **Layout** — no horizontal overflow (`scrollWidth === clientWidth`).
   - **Accessibility** — axe-core WCAG 2.0/2.1 A/AA violations (serious/critical block).
   - **Sitemap coverage** — every page listed in `sitemap.xml`.
4. **Report** — Markdown + JSON with per-page findings and a suggestion for each
   issue; uploaded as a CI artifact.
5. **Gate** — exits non-zero if any *blocking* rule fails → PR check red → no merge.
6. **Review** — a human reviews the report and the diff.
7. **Deploy** (after merge to `main`, environment-approved) — via the host
   (GitHub Pages and/or Cloudflare Pages), then **confirm the live domain serves
   the new code** (fetch the built asset / check behavior).

### Blocking vs warning (configurable — `tools/webgate/webgate.config.json`)
Blocking by default: broken assets, broken images, missing `alt`, horizontal overflow,
missing `<title>`, multiple `<h1>`, axe serious/critical. Warnings: missing
`width`/`height` (unless enabled), missing meta description, sitemap gaps.

### Compliance
- **WCAG 2.x AA** (axe-core) is the accessibility floor.
- **Legal pages** (`privacy.html`, `terms.html`) exist and are in the sitemap.
- **Sitemap/robots** kept in sync; metadata (title/description) present.
- Extend with per-site rules (e.g. consent banner, accessibility statement) in config.

---

## 2. Files

- `tools/webgate/webgate.js` — the gate (serve → check → axe → report → exit code).
- `tools/webgate/webgate.config.json` — per-site thresholds/exclusions.
- `tools/webgate/package.json` + `package-lock.json` — gate deps.
- `.github/workflows/web-ci.yml` — builds Astro (`npm ci && npm run build`) then runs
  the gate on `dist/`; uploads the report + build output.
- `package.json` / `astro.config.mjs` / `public/` — Astro site (sources in `src/`,
  static assets in `public/`).
- `.gitignore` — excludes `.astro/`, `dist/`, `node_modules/`, `legacy/`, `webgate-report/`.

## 3. Using it for any project

1. Copy `tools/webgate/` and `.github/workflows/web-ci.yml` into the repo.
2. Adjust `tools/webgate/webgate.config.json` (`siteDir`, pages to exclude, thresholds).
   For a build-step site, point `siteDir` at the build output (e.g. `dist`) and add a
   build step before the gate.
3. Optionally extract the workflow into a **central reusable workflow** (org repo) and
   call it with `uses: org/repo/.github/workflows/web-ci.yml@main` so one definition
   covers all projects.
4. Branch protection: require the `Gate (audits + a11y + checks)` check before merging
   to `main`.
5. Deploy: wire the host-specific deploy (GitHub Pages `deploy-pages` or Cloudflare
   Pages) behind an `environment: production` that requires reviewer approval, then
   verify the live URL serves the new build.

## 4. Release gate (merge/deploy)

Per `web-release-gate`:
- **Branch first**; never push `main`/deploy as the first move.
- **Confirm the target** (domain, repo, host) before deploying — don't assume.
- **Verify the branch** (this gate + layout/functional checks) and get **owner approval**.
- **Merge → deploy → confirm live** serves the new code (fetch the built asset, not
  just deploy status).

## 5. What this gate caught on Crisis Ready Solutions

### Astro migration (`feat/astro-migration`)
- Ported all 8 static pages to Astro (identical markup/classes + `public/style.css`
  + `public/script.js`, so the look and the hero flashing-lights animation are preserved),
  self-hosted Bootstrap 5.3.0 + Font Awesome 6.0.0 (no CDN), fixed the pre-existing
  pricing `</h1>`→`</h2>` tag error, and added 8 location pages + a hub via a dynamic
  route. Built 17 pages; web gate **PASS (0 blocking)**; sitemap + robots generated.
- A width/height injection that had swallowed closing quotes and polluted `alt`/`class`
  attributes (caught as missing dimensions/alt integrity) → repaired by restoring and
  re-applying safely.
- `services.html` had 7 `<h1>` (one per price) → reduced to a single `<h1>`, cards to `<h2>`.
- Contact page link contrast (#0d6efd on #f5f5f5 = 4.12:1, AA needs 4.5) → darkened to #0a58ca.
- Sitemap coverage logic (home `/index.html` vs `/`) → normalized.
- Earlier: 5 broken 29-byte images, oversized images, missing dimensions/lazy loading,
  `background-attachment: fixed`, and a flashing-light animation with no
  reduced-motion guard.

## 6. Verify the live deploy

After deploy: fetch the built asset/grep for the change and/or check the live page in a
browser — a green deploy alone does not prove the new code is served.
