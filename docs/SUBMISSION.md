# Round 2 submission answers (copy into the form)

Working project link: <YOUR VERCEL URL>
Source-code repository link: <YOUR GITHUB URL>
Updated project PDF: docs/BriefReady_Round2_Submission.pdf

## List of completed features
- Paste one client request (or pick one of 7 examples, or open a .txt file); original shown beside the review
- Every point labelled Confirmed, Unclear, Missing or Out of scope, with the client's exact quote and a reason
- Three-gate verifier in code: exact span, support (negation, hedge, condition, conflict, question form), label rule (vague or nothing specific)
- Vague-word flags (modern, simple, ASAP, flexible budget) and a fixed decision checklist for what is missing
- Project-type packs (website, app, design, content)
- Editable draft brief, deliverables checklist and prioritised client questions, all built only from Confirmed points
- Copy buttons everywhere; manual relabel, edit, delete, add a point (quote must exist in the request), mark a decision
- Two-way click highlighting between the original text and the review
- Reply Merge: paste the client's reply and Missing or Unclear points update with new quotes
- Export (Markdown, text, copy all) and a re-check diff after editing the request
- Readiness score, client-ready message (email or chat), dark mode, recent requests, keyboard and screen-reader support
- Safe fallback: works with AI off or the server down (rule engine in the browser)
- Safety: input cap, rate limit, PII masking, prompt-injection notice, plain-text rendering, key kept on the server

## Technology and implementation details
React 18 + TypeScript + Vite + Zustand front end. Node/Express and Vercel serverless functions with Zod validation. Own TypeScript verification core (shared by browser and server). chrono-node for dates. Anthropic Messages API at temperature 0 with JSON output for optional extraction and a yes/no support check. Vitest (56 tests), Playwright end-to-end, axe-core accessibility audit (0 violations, light and dark). Vercel hosting.
Design principle: the model never writes the brief. Code verifies every quote; templates generate the outputs.

## Explanation of changes made to the original plan
- Reply Merge, project-type packs and export with re-check diff were planned as Round 3 improvements; they were small once the core existed, so they are already working. The Round 3 list is new work.
- Click-text-to-see-item pulled forward from Round 3.
- Plain CSS instead of Tailwind (dark mode and contrast audit were simpler).
- Added: readiness score, client message tab, dark mode, recent requests (browser only), conflicting-date detection, non-English and injection notices.
- Test set: 36 requests written by me (not public ones); results 36 of 36 after fixing bugs found at 24 of 30 and one more found in my own testing, so the number is a regression guard, not an independent accuracy claim.

## Three major improvements for Round 3
1. Thread Mode: analyse a whole chat or email thread, tag each point with its source message, let later messages supersede earlier ones and flag contradictions.
2. Scope Guard: freeze an approved brief, paste a new client message, classify each ask as in scope, new request or changing an approved item, and generate a change-request note.
3. Client Answer Form: turn the questions into a shareable form; per-question answers merge automatically through the same three gates.
