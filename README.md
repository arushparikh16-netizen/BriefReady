# BriefReady

Paste a vague client request. BriefReady returns a review of every requirement, a draft brief, a deliverables checklist and the questions to ask the client. Each point is labelled by how well the client's own words support it.

| Label | Meaning |
|---|---|
| Confirmed | The client clearly said it. The exact quote is shown. |
| Unclear | The client said something vague, hedged or conditional ("modern", "ASAP", "maybe a blog"). |
| Missing | Nobody mentioned a decision that every project needs (budget, revisions, who provides content...). |
| Out of scope | The client said they do not want it ("no online payments"). |

Evidence before assumption: a point can only be Confirmed if its quote passes three checks written in code.

1. Exact span: the quote appears word for word in the request.
2. Support: the quote is not negated, hedged, conditional, a question or in conflict with another date.
3. Label rule: the quote contains something specific, not just a vague word.

The brief, checklist and questions are generated from verified points only. Anything unresolved reads "To be confirmed". There is no AI model at runtime, no account, no database and nothing to configure.

## Try it

Open the live site, click "Bakery website" and read the review. Then:

1. Click a card to see its quote highlighted in the original (and click a highlight to find its card).
2. Open the Questions tab, paste `Budget is 40000 rupees. Two rounds of revisions.` into the reply box and press Merge reply. Budget and revisions become Confirmed.
3. Open the Message tab for a ready-to-send reply to the client.

## Features

- Review with exact quotes, reasons and a "Why this label?" panel showing the three checks
- Fixed decision checklist with project-type packs (website, app, design, content)
- Editable brief, deliverables checklist and prioritised client questions, all copyable
- Manual relabel, edit, delete and add (an added point must quote text that exists in the request)
- Reply Merge: the client's reply upgrades Missing and Unclear points, with quotes from the reply
- Export (Markdown, text) and a re-check diff after you edit the request
- Readiness bar (one segment per key decision), client message (email or chat), dark mode
- Notices for conflicting dates, instruction-like text and non-English text
- Works with the server down: the same engine runs in the browser

## Run locally

Requires Node 20 or newer.

```
npm install
npm run dev          # site on http://localhost:5173, API on http://localhost:8787
npm test             # unit, server and evaluation tests
npm run build        # production build in dist/
npm run build:single # one self-contained file: dist-single/index.html
npm run typecheck
```

## Deploy to Vercel

1. Push this repo to GitHub.
2. Import it at https://vercel.com/new and press Deploy. `vercel.json` already sets the build.
3. Open `/api/health`. It should answer `{"ok":true,"engine":"rules"}`.

There are no environment variables to set.

## How it is built

| Part | Where | Notes |
|---|---|---|
| Interface | `src/app` | React, TypeScript, Vite, Zustand, plain CSS |
| Analysis engine | `src/core` | Rules, lexicons, the three gates, brief and question templates, Reply Merge, diff |
| API | `server`, `api` | One stateless endpoint (`POST /api/analyse`), Zod validation, rate limiting. Same handler for local Express and Vercel functions |
| Tests | `tests` | Vitest: engine, server, and a 36-request hand-labelled evaluation |

The browser calls `/api/analyse`. If the server is unreachable, it runs the same engine locally, so the single-file build also works offline.

Key files: `src/core/extract.ts` (candidate points), `src/core/verify.ts` (the gates), `src/core/slots.ts` (decision checklist), `src/core/reply.ts` (Reply Merge).

## Testing and honest limits

- `npm test` runs 48 tests. The evaluation set (`tests/eval/gold.ts`, results in `docs/eval-results.json`) has 36 requests I wrote and labelled by hand, 23 of them adversarial (negation, hedging, conditions, conflicting dates, injection). All pass.
- That set was used while fixing bugs, so treat it as a regression guard, not an independent accuracy figure.
- The rules cover common English phrasing. Other languages are detected and warned about, not analysed. Unusual wording can be misjudged, which is why every label is editable.
- Accessibility was checked with axe-core (WCAG 2 A and AA) in light and dark themes.

## Privacy

The request is analysed by code. No AI service is called and nothing is stored or logged. Recent requests are kept only in your own browser (localStorage) and can be cleared from the page.

## Documents

`docs/BriefReady_Round2_Submission.pdf` (project document), `docs/SUBMISSION.md` (form answers), `docs/screenshots`.
