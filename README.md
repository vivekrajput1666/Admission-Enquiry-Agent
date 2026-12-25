# Admission Enquiry Agent

Website, admissions chat, lead form and admin dashboard for an AI / full stack training institute.
Next.js (App Router), TypeScript, Tailwind CSS, Neon Postgres.

## Edit institute details

Everything (name, courses, fees, durations, batches, call times, FAQ, contact, placement text)
is in `data/institute.json`. The website and the chat both read it.

- Set `isSampleData` to `false` once the real details are in. This removes the sample banner.
- Keep placement wording truthful; the chat repeats it.
- Demo-mode answers about coding experience use the first FAQ entry (its Hindi and Hinglish
  versions are in `lib/agent.ts`).
- After editing, run `npm test` (some tests expect the sample fees) and redeploy: `npx vercel --prod`.

## Run locally

```powershell
npm install
```

Copy `.env.example` to `.env.local`, fill it in, then:

```powershell
npm run db:migrate
```

```powershell
npm run dev
```

## Admin

Open `/admin` and sign in with the `ADMIN_PASSWORD` value. Sessions last 8 hours.
To change the password, update the environment variable and redeploy; everyone is signed out.

## Chat

Without `LLM_API_KEY` the chat runs in demo mode and answers from `data/institute.json`.
To use an AI model set these (the provider code is all in `lib/llm.ts`):

| Provider | `LLM_PROVIDER` | `LLM_BASE_URL` | `LLM_MODEL` |
|---|---|---|---|
| Claude | `anthropic` | (empty) | `claude-haiku-5-5` |
| Google Gemini | `openai-compatible` | `https://generativelanguage.googleapis.com/v1beta/openai` | a model from your AI Studio |
| Groq | `openai-compatible` | `https://api.groq.com/openai/v1` | a model from your Groq console |

Live setup: Google Gemini free tier, `gemini-3.5-flash-lite`. On the free tier Google may use and
human-review chat text, so phone numbers and email addresses are removed before sending (names are
not). Read the terms at https://aistudio.google.com/docs/terms.

In AI mode, discount questions and common out-of-scope topics (hostel, EMI, certificates, other
courses) are still answered by fixed text, and any reply containing a number
that is not in the institute file is replaced with "the team will confirm".

## Tests

```powershell
npm run lint
```

```powershell
npm run typecheck
```

```powershell
npm test
```

Browser tests need a build, and `ADMIN_PASSWORD` in the shell. They create leads named
`E2E Test ...`; remove them with `node --env-file=.env.local scripts/cleanup-e2e.mjs`
(this also resets rate limit counters). Set `E2E_BASE_URL` to test a live site.

```powershell
npm run build
```

```powershell
npm run test:e2e
```

To send the 20 test questions to a live site and check admin protection:

```powershell
node scripts/check-live.mjs https://admission-enquiry-agent.vercel.app
```

This uses up one minute of your own chat limit.

## Deploy

Live: https://admission-enquiry-agent.vercel.app (Vercel project `admission-enquiry-agent`).
Redeploy with `npx vercel --prod`. Environment variables are set in the Vercel project settings.
