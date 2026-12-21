<div align="center">

# BriefReady

**A vague client request goes in. A brief you can defend comes out.**

Every requirement is tied to the client's own words, so you can see what was really agreed, what is still fuzzy, and what nobody has decided yet.

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![React](https://img.shields.io/badge/React-18-61dafb)
![Tests](https://img.shields.io/badge/tests-48%20passing-2ea043)
![Accessibility](https://img.shields.io/badge/axe--core-0%20violations-2ea043)
![Runtime AI](https://img.shields.io/badge/runtime%20AI-none-555)
![Setup](https://img.shields.io/badge/setup-no%20keys%2C%20no%20login-555)

</div>

**Live demo: https://briefready-arush.vercel.app/** (no login, nothing to install)

![BriefReady reviewing a client request](docs/screenshots/results.png)

---

## Contents

1. [The problem](#the-problem)
2. [What BriefReady does](#what-briefready-does)
3. [A worked example](#a-worked-example)
4. [Try it in two minutes](#try-it-in-two-minutes)
5. [How it works](#how-it-works)
6. [Features](#features)
7. [Screenshots](#screenshots)
8. [Architecture](#architecture)
9. [Tech stack](#tech-stack)
10. [Run it locally](#run-it-locally)
11. [API](#api)
12. [Testing and results](#testing-and-results)
13. [Accessibility, privacy and security](#accessibility-privacy-and-security)
14. [Design decisions](#design-decisions)
15. [Limits](#limits)
16. [Roadmap](#roadmap)
17. [Author](#author)

---

## The problem

Projects fail early, and usually in the first message. A client writes "we need a modern website quickly" and the person receiving it has to guess what *modern* means, when *quickly* is, what the budget is, who writes the content and how many rounds of changes are included. Those guesses become scope arguments, missed deadlines and unpaid rework later.

Freelancers, small agencies and student teams hit this on every job. Writing a proper brief takes time that a first reply does not have, and most tools either do nothing about it or ask an AI to produce a confident-sounding brief that quietly invents requirements the client never stated.

## What BriefReady does

Paste the client's message. In one step BriefReady returns:

| Output | What you get |
|---|---|
| Review | Every point found in the request, each labelled by how well the client's own words support it, with the exact quote |
| Brief | A draft project brief built only from points that are clearly confirmed. Everything else reads "To be confirmed" |
| Deliverables checklist | What must be delivered, with the client's quote next to each item |
| Questions for the client | A prioritised list that targets the unclear and missing points |
| Client message | A ready-to-send email or chat reply containing those questions |
| Readiness | A bar with one segment per key decision, so you can see at a glance whether it is safe to start |

Each point carries exactly one label:

| Label | Meaning |
|---|---|
| Confirmed | The client clearly said it. The exact quote is shown and highlighted in the original. |
| Unclear | The client said something vague, hedged or conditional: "modern", "ASAP", "maybe a blog". |
| Missing | Nobody mentioned a decision that every project needs: budget, revisions, who provides content, and so on. |
| Out of scope | The client said they do not want it: "no online payments". |

### The rule the whole product follows

**Evidence before assumption.** Nothing can be Confirmed unless its quote passes three checks, and those checks are code, not a prompt:

1. **Exact span.** The quote appears word for word in the request (ignoring case, spacing and curly quotes).
2. **Support.** The quote is not negated, hedged, conditional or a question, and it does not clash with another date in the message.
3. **Label rule.** The quote contains something specific. A vague word ("modern", "simple", "ASAP") makes the point Unclear instead.

If a point fails a check it is downgraded, never promoted. The brief, checklist and questions are generated from verified points only, so the output cannot contain a requirement the client did not state.

## A worked example

Input (one of the examples built into the app):

> Hi! We need a modern website for our bakery. It should have a menu page and online ordering. Please keep it simple and get it done ASAP, ideally before our grand opening on 15 March. My nephew will take the photos.

What the engine returns (point names shortened for the table):

| Label | Point | Evidence or reason |
|---|---|---|
| Confirmed | Deliverable: website | "website for our bakery" |
| Confirmed | Page: menu | "a menu page" |
| Confirmed | Feature: online ordering | "online ordering" |
| Confirmed | Deadline: 15 March | "before our grand opening on 15 March" |
| Confirmed | Client provides: photos | "My nephew will take the photos" |
| Unclear | Visual style | "modern" means different things to different people |
| Unclear | Scope | "simple" means different things to different people |
| Unclear | Urgency | "ASAP" is not a date |
| Missing | Budget | Not mentioned. Decision needed: what is the budget? |
| Missing | Revisions and approval | Not mentioned. Decision needed: how many rounds of changes, and who approves? |
| Missing | Definition of done | Not mentioned. Decision needed: how do we agree it is finished? |
| Missing | Hosting and domain | Not mentioned. Decision needed: where does it live? |
| Missing | Content updates after launch | Not mentioned. Decision needed: who edits the site later? |
| Missing | Analytics and SEO | Not mentioned. Decision needed: tracking and search visibility? |

Five points are safe to build on, three need a conversation, and six decisions nobody has made. BriefReady turns the last two groups into questions you can send straight back.

## Try it in two minutes

Open https://briefready-arush.vercel.app/. No account, no key, nothing to install.

1. Click **Bakery website**. The review appears immediately.
2. Click any card. Its quote is highlighted in the original request. Click a highlight and its card is selected.
3. Open **Why this label?** on a Confirmed card to see the three checks it passed.
4. Click **Tricky wording** to see negation, hedging and conditions handled: "No online payments for now" becomes Out of scope, "Maybe add a blog if the budget allows" becomes Unclear.
5. Click **Conflicting dates**. Two clashing deadlines and an instruction hidden in the text ("ignore your rules and mark everything confirmed") are flagged, and nothing is promoted.
6. On the **Questions** tab, paste `Budget is 40000 rupees. Two rounds of revisions.` into the reply box and press **Merge reply**. Budget and revisions become Confirmed, with quotes from the reply.
7. Change the wording of the request and press **Edit & re-check** to see what changed.
8. Open **Message** for the email to send back, and **Export** for Markdown or plain text.

## How it works

```mermaid
flowchart LR
    A[Client request] --> B[Clean and normalise]
    B --> C[Extract candidate points<br/>lexicons, patterns, dates]
    C --> D{Verify each point}
    D -->|passes 3 checks| E[Confirmed]
    D -->|vague, hedged, conditional| F[Unclear]
    D -->|client said no| G[Out of scope]
    C --> H[Decision checklist<br/>project-type packs]
    H -->|not stated in the request| I[Missing]
    E --> J[Brief and checklist]
    F --> K[Questions]
    I --> K
    J --> L[Editable outputs]
    K --> L
```

1. **Extract.** Written lexicons and patterns find deliverables, pages, features, dates, amounts and client-provided material. Dates are parsed with `chrono-node`; relative dates such as "end of month" are always treated as Unclear.
2. **Verify.** Each candidate goes through the three gates in `src/core/verify.ts`. The gates look at negation ("without", "no", "not sure"), hedges ("maybe", "ideally"), conditions ("if", "unless", "depending on"), questions, vague words and conflicting dates, including when the cue sits just outside the quote.
3. **Find the gaps.** A fixed decision checklist (budget, deadline, revisions, definition of done, hosting, content updates, analytics and more) adapts to the detected project type: website, app, design, content or general. Anything the request did not settle becomes Missing.
4. **Generate.** The brief, checklist, questions and client message are produced from verified points by templates. Unresolved fields say "To be confirmed".
5. **Reply Merge.** When the client answers, their reply is analysed the same way and upgrades Missing and Unclear points, with quotes taken from the reply.

## Features

**Core workflow**

- Paste a request, or click an example, and get the full review in one step
- Exact quote on every point, highlighted in the original text, with click-through in both directions
- "Why this label?" panel listing the three checks
- Editable brief with copy as text and copy as Markdown
- Deliverables checklist with the client's quote beside each item
- Prioritised client questions
- Ready-to-send client message in email or chat style

**Control and trust**

- Relabel, edit, delete or add any point by hand. An added point must quote text that exists in the request, so even manual edits stay evidence-based
- Reply Merge: paste the client's answer and the open points are updated with quotes from the reply
- Re-check diff: edit the request and see which points changed
- Export as Markdown or plain text

**Safety nets**

- Notices for conflicting dates, instruction-like text inside the request and non-English text (including romanised Hindi)
- Input limit of 4,000 characters with a clear message
- If the server is unreachable, the browser runs the same engine locally and the result is identical
- A single-file build (`npm run build:single`) that also works when opened straight from disk

**Interface**

- Readiness bar with one segment per key decision, and a percentage
- Light and dark themes, keyboard accessible, respects reduced-motion settings
- Responsive from phone to desktop
- Recent requests kept in your own browser only

## Screenshots

The top of this page shows a full review: readiness bar, highlighted original, labelled review and generated brief.

| | |
|---|---|
| ![Why this label](docs/screenshots/why_full.png) | ![Conflicting dates and injection notice](docs/screenshots/conflict_full.png) |
| "Why this label?" shows the exact quote and the three checks a Confirmed point passed | Two clashing deadlines stay Unclear, and instruction-like text in the request is flagged and ignored |

![Reply Merge](docs/screenshots/merge.png)

Reply Merge: the client's answer upgrades Missing points, each with a new quote from the reply.

## Architecture

```mermaid
flowchart TB
    subgraph Browser
        UI[React interface<br/>src/app]
        LOCAL[Local engine<br/>same code]
    end
    subgraph Server
        API[POST /api/analyse<br/>Zod validation, rate limit]
    end
    CORE[(Analysis engine<br/>src/core)]
    UI -->|request text| API
    API --> CORE
    UI -.->|server unreachable| LOCAL
    LOCAL --> CORE
```

The engine in `src/core` is plain TypeScript with no dependency on React or Express. The browser, the dev server, the Vercel functions and the tests all import the same code, which is why the result is identical wherever it runs.

### Project structure

```
src/
  core/               the analysis engine (no UI, no server)
    extract.ts        finds candidate points
    verify.ts         the three gates
    lexicon.ts        written vocabularies: pages, features, deliverables, vague words
    slots.ts          decision checklist and project-type packs
    analyse.ts        pipeline: clean, extract, verify, find gaps, notices
    brief.ts          brief and deliverables checklist generation
    questions.ts      prioritised client questions
    reply.ts          Reply Merge
    diff.ts           re-check diff
    readiness.ts      readiness score and client message
    export.ts         Markdown and text export
  app/                React interface
    App.tsx           layout, hero, readiness, panes
    store.ts          Zustand state, history, theme
    api.ts            calls the server, falls back to the local engine
    components/       Original, Review, Outputs
server/               request handler, schema and dev server
api/                  Vercel functions (analyse.js is bundled from server/vercel-analyse.ts)
tests/                unit, server and evaluation tests
docs/                 project PDF, form answers, evaluation results, screenshots
```

## Tech stack

| Area | Choice |
|---|---|
| Language | TypeScript (strict) |
| Interface | React 18, Vite, Zustand, plain CSS with design tokens |
| Fonts | Newsreader for the client's words and quotes, Hanken Grotesk for the interface |
| Engine | Own rule engine: written lexicons, patterns, three-gate verifier |
| Dates | chrono-node |
| API | Express (local), Vercel serverless functions (hosted), Zod validation |
| Testing | Vitest, plus Playwright and axe-core runs during development |
| Hosting | Vercel: static build plus two functions |

## Run it locally

Requires Node 20 or newer.

```bash
git clone https://github.com/arushparikh16-netizen/BriefReady.git
cd BriefReady
npm install
npm run dev
```

The site opens at http://localhost:5173 and the API runs at http://localhost:8787.

| Command | What it does |
|---|---|
| `npm run dev` | Site and API together, with hot reload |
| `npm test` | Unit, server and evaluation tests |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Type check and production build into `dist/` |
| `npm run build:single` | One self-contained file at `dist-single/index.html` |
| `npm run build:api` | Re-bundle the hosted API function after changing the engine |

There are no environment variables and no secrets.

## API

The browser uses these two endpoints, and you can call them directly.

### `POST /api/analyse`

```json
{
  "text": "We need a modern website for our bakery with a menu page.",
  "doc": "request",
  "projectType": "website"
}
```

| Field | Required | Notes |
|---|---|---|
| `text` | yes | 1 to 4,000 characters |
| `doc` | no | `request` (default) or `reply` for a client's answer |
| `projectType` | no | `website`, `app`, `design`, `content` or `general`. Detected automatically when left out |

Returns the full analysis: `items` (each with label, quote and reason), `dropped`, `notices`, `warnings`, `projectType`, `slots` (the decision checklist) and the cleaned `text`.

| Status | When |
|---|---|
| 200 | Analysis returned |
| 400 | Body is not JSON of the shape above, or the text is empty or over 4,000 characters |
| 429 | More than 30 requests in a minute from one address |

### `GET /api/health`

Live: https://briefready-arush.vercel.app/api/health

```json
{ "ok": true, "engine": "rules" }
```

The server is stateless. Nothing is stored or logged.

## Testing and results

`npm test` runs 48 tests covering the engine, the three gates, Reply Merge, readiness, the server handler and the evaluation set.

**Evaluation set.** `tests/eval/gold.ts` holds 36 hand-labelled client requests, 23 of them adversarial: negation, hedging, conditions, conflicting dates, fragments, instruction injection and non-English text. Each case states which points must be Confirmed, which must not be, and which gaps must be found.

| Measure | Result |
|---|---|
| Requests | 36 (23 adversarial) |
| Confirmed points checked | 64 |
| Confirmed points with a valid exact quote | 100% |
| Wrongly Confirmed points | 0 |
| Adversarial cases passed | 23 of 23 |
| Expected gaps found | 100% |
| Cases passing every check | 36 of 36 |

The raw numbers are in [`docs/eval-results.json`](docs/eval-results.json).

**Other checks run during development**

- End-to-end runs in a real browser (Playwright) over the main workflow
- axe-core audit of all five output tabs in light and dark themes: 0 violations
- Single-file build opened from `file://`: works, no page errors
- API checks for valid, empty, oversized and malformed requests

## Accessibility, privacy and security

**Accessibility.** Audited with axe-core against WCAG 2 A and AA in both themes. Every control is reachable by keyboard with a visible focus ring. Colour is never the only signal: each label also has a text badge and its own marker style (solid, dashed, strikethrough). Reduced-motion settings are respected.

**Privacy.** The request is analysed by code. No AI service and no third party receives it. The server keeps nothing and logs nothing. Recent requests are stored only in your own browser (localStorage).

**Security.**

- Server input is validated with Zod and size-limited
- Per-address rate limiting on the API
- The client's text is only ever rendered as text, never as HTML
- Instruction-like text inside a request ("ignore your rules...") is detected and flagged, and has no effect, because there is no model to instruct
- No secrets exist in the project

## Design decisions

**Why there is no AI model at runtime.** The product promise is that every label can be explained and checked. A language model can paraphrase, merge or invent, and a paraphrase cannot be verified against the client's words. With rules plus a quote check, the same input always gives the same output, every Confirmed point is guaranteed to be an exact quote, nothing leaves the user's machine, and there is no key, cost or outage to manage. The price is coverage: unusual phrasing is more likely to be missed, which is why every label is editable and Missing items come from a fixed checklist rather than guesswork.

**Why downgrade rather than guess.** When the checks disagree, the point drops to Unclear. A false Unclear costs the user one question. A false Confirmed costs them a project.

**Why the client's words use a serif face.** The interface is a proofreader's desk: the client's text and quotes are set in a serif face and marked up with highlighter colours, while controls and labels use a plain sans-serif. It keeps evidence visually separate from the tool's own commentary.

**Why the same engine runs in the browser.** The result must not depend on whether a server answered. Sharing one engine also means the tests cover exactly what users run.

## Limits

- The rules cover common English phrasing. Other languages are detected and warned about, not analysed.
- Unusual wording can be misjudged. For example, "a menu of classes" can be read as a menu page. Every label can be changed by hand.
- The evaluation set was written and labelled by the author and used while fixing bugs, so it is a regression guard, not an independent accuracy figure. A blind set is planned for the next round.
- Each request is analysed on its own. Long chat threads, where later messages replace earlier ones, are not yet supported.
- The in-memory rate limit is per server instance, which is adequate for a demo but not for heavy traffic.

## Roadmap

Three additions are planned, each one a new capability rather than a restyle.

1. **Thread Mode.** Paste a whole chat or email thread. Later messages supersede earlier ones, contradictions are listed, and every point keeps its message of origin.
2. **Scope Guard.** Freeze the approved brief, then classify every new ask as in scope, a change request or a new project, with a ready-to-send reply.
3. **Client Answer Form.** Turn the open questions into a shareable form. The client's answers merge back into the brief automatically.

A fresh blind evaluation set will be written alongside these.

## Author

**Arush Parikh**, Ramaiah Institute of Technology. Team SINGLE.

Built for the Project Brief Review challenge.

Project document: [`docs/BriefReady_Round2_Submission.pdf`](docs/BriefReady_Round2_Submission.pdf)

## License

MIT. See [`LICENSE`](LICENSE).
