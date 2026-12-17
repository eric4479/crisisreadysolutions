# DESIGN.md — Crisis Ready Solutions group-training redesign

Status: client preview on branch `preview/group-training`. Production (`main` → Cloudflare Worker) is untouched.
Companions: `PRD.md` (why), `SPEC.md` (how), `SCHEMA.md` (markup + data), `ROADMAP.md`, `HANDOFF.md`.

## 1. Direction: "field guide, not fear"

The old site was a photo-led marketing page with a pulsing red button. The redesign is a calm printed-briefing aesthetic: warm paper ground, firehouse red as an accent rather than a wash, navy ink for structure. It reads like a training brief a safety officer could print, and keeps the *decision* — which class, how many people, which date — above the fold on every page.

- Voice: plain, second person, specific. "Plan for around 12 people", not "group discounts available".
- No invented proof: no star ratings, quotes or pass rates. The Google reviews link goes to the real search.
- Credential honesty wherever money is mentioned: HSI certification ≠ an AHA-issued card.

## 2. Tokens (`src/styles/global.css`)

| Token | Value | Use |
|---|---|---|
| `--ink` | `#142944` | body text, headings, footer |
| `--red` | `#b82d24` | accent, tags, CTA fill, link hover |
| `--paper` | `#f6f5ef` | alternating bands, panels |
| `--muted` | `#43556a` | body copy (5.9:1 on white) |
| `--line` | `#ced5d8` | hairline rules |
| `--pad` | 32 / 24 / 16 px | page gutter ≥1100 / ≥760 / mobile |

Contrast: `--red` on white 5.5:1, white on `--red` 5.5:1, `--muted` on `--paper` 5.4:1. Focus ring: 3px `#1b78cb` outline plus a 4px white halo so it survives paper, photos and the navy footer.

## 3. Type

- Display **Barlow Condensed 700** (self-hosted) for `h1`/`h2` only, leading 0.99–1.03 — signage / incident-command feel.
- Text **Public Sans Variable** (self-hosted), 400 body, 700–800 labels and buttons.
- `h1` clamp `2.9 → 5rem`, `h2` `2.1 → 3.5rem`, body `1rem/1.58`, `.lead` `1.07 → 1.25rem`.
- Measure capped at `68ch` body, `43ch` hero lead.

## 4. Layout

- 1200px container, 8pt rhythm, section padding `48–88px` fluid.
- `.split` 4/6 grid ("decision left, detail right") collapsing to one column at 760px.
- Hero asymmetric: copy on paper left, photograph right inside a red slab with a 12% clipped diagonal. Mobile stacks the photo under the CTA with a 5px red rule.
- No fixed backgrounds or parallax (the previous build's `background-attachment: fixed` caused mobile jank and was removed).

## 5. Components

- `.mast`: emblem, wordmark, five links, persistent "Plan a class". Below 960px a Menu disclosure with `aria-expanded`, Escape to close, focus returned to the trigger.
- `.btn`: ≥48px, 6px radius, red fill, `→` chevron `aria-hidden`; `.btn.outline` on dark bands. Hover darkens to `#921f1b` (never lightens).
- `.list` / `.catalog`: hairline-separated rows, whole row is the link; catalog adds duration and `$rate / person`.
- `.panel`: paper card for "what you'll practise", site-prep notes, estimate receipt.
- `details/summary` FAQ: native disclosure, `+`/`−` marker, one- to three-sentence direct answers for AEO.
- `.crew`: twelve CSS manikin glyphs (`aria-hidden`) reinforcing the recommended size without an image request.
- Forms: label above control, 46–52px targets, hints tied with `aria-describedby`, one `role="alert"` line, native validation plus future-date check.

## 6. Motion & states

- Motion limited to hover underline thickness and colour; no reveal animations, so audits never see false overflow.
- Empty/failure states are explicit: "No saved plans yet", storage failure message, and "No charge, date hold or certificate" in review.

## 7. Content rules for the next agent

1. Never add a testimonial, rating, statistic, pass rate, address or price without written client confirmation.
2. Rates live only in `src/data/courses.ts`; always rendered as `$N / person` and labelled as a list estimate.
3. "Around 12" is a recommendation — never a minimum, cap or eligibility rule.
4. Every page keeps a direct-answer paragraph or FAQ near the top.
5. Legal pages preserve current text verbatim; only chrome changed.
