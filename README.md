# BriefReady

Paste a vague client request. Get a draft brief where every CONFIRMED point is backed by a real quote, plus UNCLEAR and MISSING points, a deliverables checklist, and the questions to ask the client. Everything is editable and copyable.

## Run
    npm install
    npm run dev          # web on :5173, API on :8787
    npm test             # 56 tests
    npm run build        # production build to dist/
    npm run build:single # one self-contained file: dist-single/index.html

## AI mode (optional)
Copy .env.example to .env and set ANTHROPIC_API_KEY. Without a key the app runs in rules-only basic mode, which is fully functional. The key stays on the server and is never sent to the browser. If the server is unreachable, the browser runs basic mode by itself.

## Deploy to Vercel
    npm i -g vercel && vercel --prod
Set ANTHROPIC_API_KEY (and optionally ANTHROPIC_MODEL) in the project environment variables. api/analyse.ts and api/health.ts are the serverless functions.

## How it stays honest
Code, not the model, decides labels. Gate 1: the quote must appear verbatim. Gate 2: no negation, hedge, condition or conflict around it. Gate 3: no vague word in the quote. The brief, checklist and questions are built from verified points only. MISSING points come from a fixed decision checklist plus project-type packs.

## Tested and not tested
Tested: rules engine, all three gates, reply merge, diff, server handler (AI path with a mocked model), browser end-to-end with Playwright, single-file build from file://.
Not tested: the AI path against a live Anthropic key, and a real Vercel deployment.

## Features
Readiness score with the open decisions, a client message tab (email or chat) built from Confirmed points and your questions, dark mode, recent requests saved in the browser, .txt file open or drag-and-drop.

## Submission documents
docs/BriefReady_Round2_Submission.pdf, docs/SUBMISSION.md (form answers), docs/AI_SETUP.md (how to switch on and verify AI), docs/eval-results.json (30-request evaluation), docs/screenshots.

## Publish to GitHub and Vercel
    git init && git add . && git commit -m "BriefReady round 2"
    # create an empty repo on github.com, then:
    git remote add origin https://github.com/YOU/briefready.git && git branch -M main && git push -u origin main
Then import the repo at https://vercel.com/new and deploy. Add ANTHROPIC_API_KEY under Environment Variables to switch AI on (see docs/AI_SETUP.md).
