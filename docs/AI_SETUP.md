# AI integration: what it does and how to switch it on

BriefReady works fully without AI (Basic mode, rules only). AI adds recall: it can spot requirements phrased in ways the rule engine does not know. It never writes the brief and never decides a label.

## Where AI is used (only these two places)
1. Extraction (src/ai/llm.ts, extractWithModel): the model returns JSON items {kind, label, summary, quote}. Temperature 0, JSON only, validated with Zod.
2. Support check (makeSupportCheck): a yes/no call, "does this quote support this summary?". A "no" downgrades the item to Unclear.

Everything the model returns still passes Gate 1 (quote must be an exact span), Gate 2 and Gate 3. Items whose quote is not in the request are dropped.

## Where AI is not needed
Brief, checklist, questions, Missing decisions, Reply Merge logic, diff, readiness score, client message. These are code and templates.

## Switch it on (about 10 minutes)
1. Create an API key at https://console.anthropic.com (Settings, API keys). Add a small amount of credit; a demo costs very little.
2. Local test:
   - copy .env.example to .env and put the key after ANTHROPIC_API_KEY=
   - run npm run dev:api and open http://localhost:8787/api/health. It must say "ai": true.
   - in another terminal run npm run dev and open http://localhost:5173. The badge in the header changes from "Basic mode (rules only)" to "AI + rules".
3. Vercel (public judge link):
   - push the repo to GitHub, import it in https://vercel.com/new (framework: Vite is detected; vercel.json is included)
   - Project Settings, Environment Variables: add ANTHROPIC_API_KEY (and optionally ANTHROPIC_MODEL, default claude-sonnet-5-5), for Production
   - redeploy, then open https://YOUR-APP.vercel.app/api/health and confirm "ai": true
4. To force Basic mode at any time set AI_DISABLED=1.

## Check that it is really working
- Analyse the "Tricky wording" example. In AI mode, the "Why this label?" panel of some points shows source "ai" and the header badge says AI + rules.
- Unplug test: set a wrong key. The app must still return a result and show "Basic mode" with a reason. This is the fallback you promised in the plan.
- Never put the key in a file that is committed, and never in front-end code. .env is in .gitignore.

## Honest status
The AI path is tested with a mocked model (tests/server.test.ts) but has not been run against a live key by the author of this repository snapshot. Do step 2 before you demo AI mode, and keep Basic mode as the default story: "it works with AI off".
