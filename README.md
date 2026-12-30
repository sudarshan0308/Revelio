# Revelio

> *Mischief managed — the truth about your resume, revealed.*

**Revelio** compares your resume and a target job description against a real GitHub repository, surfaces the claims that are backed by code (and the ones that are not), then drills you in an adaptive, repo-grounded mock interview before handing you a scorecard and a 7-day roadmap.

[![Status](https://img.shields.io/badge/status-active-brightgreen)](https://github.com/sudarshan0308/Revelio)
[![Node](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](./README.md#license)

**Live Demo:** [Live Demo on Vercel](<ADD_VERCEL_URL_HERE>)

> The demo runs with **zero API keys**. Every feature is served by the deterministic fallback engine, so you can try the complete flow without configuring anything.

---

## Why Revelio?

**The problem.** Resume screening is asymmetric. Recruiters and interviewers guess whether the bullets on a resume match the code in a repository, and candidates guess whether their resume actually reflects what they can defend in an interview. The result: surprised candidates, wasted interview rounds, and shallow, generic preparation.

**The solution.** Revelio closes the loop in one workspace:

1. It reads your resume, the job description, and the actual files of a GitHub repository.
2. It traces each claimed skill back to concrete files and lines (or flags it as unverified).
3. It runs a mock interview that asks about *your* code, then scores you and produces a concrete 7-day study plan.

Everything is evidence-first: claims are only "matched" when a real file citation backs them.

---

## How It Works

```
┌──────────────────┐        ┌────────────────────────────┐        ┌──────────────────────────┐
│   Browser (UI)   │  HTTP  │      Express API           │  HTTP  │      GitHub REST API     │
│  React + Vite    │ ─────► │  Zod-validated routes      │ ─────► │  /repos/:owner/:repo     │
│  localhost:5173  │ ◄───── │  localhost:4000            │ ◄───── │  (public, no token)      │
└──────────────────┘        └────────────┬───────────────┘        └──────────────────────────┘
                                         │
                       ┌─────────────────┼──────────────────┐
                       ▼                 ▼                  ▼
              ┌────────────────┐ ┌───────────────┐ ┌──────────────────────┐
              │  redact.ts     │ │  llm.ts       │ │  store.ts            │
              │  secrets are   │ │  LLM call if  │ │  in-memory Map by    │
              │  masked BEFORE │ │  a key is set │ │  default, optional   │
              │  any LLM sees  │ │  else         │ │  PostgreSQL via      │
              │  the text      │ │  fallback     │ │  DATABASE_URL        │
              └────────────────┘ └───────────────┘ └──────────────────────┘
```

**Request flow**

1. `POST /api/analyze` receives `{ resume, github_url, jd }`.
2. `github.ts` parses the repo URL and fetches the file tree from the public GitHub REST API. When GitHub is unreachable or rate-limited, it falls back to a bundled sample repo so the flow never breaks.
3. `redact.ts` scans repo files, resume, and JD and replaces AWS keys, GitHub tokens, JWTs, connection strings, private-key blocks, and generic `api_key = ...` assignments with `[REDACTED_*]` markers. Only sanitized text ever leaves the process.
4. `llm.ts` compares resume/JD claims against the cleaned repo files. If `OPENROUTER_API_KEY` or `OPENAI_API_KEY` is present, it calls the model and validates the strict-JSON response. If the key is missing **or the call throws**, the deterministic fallback runs.
5. The session (resume, JD, mismatch report, messages, weak areas, scorecard) is persisted by `store.ts`.
6. `POST /api/interview/message` appends the user's answer, generates the next question (citing repo files), and marks shallow answers as weak areas.
7. `POST /api/interview/evaluate` produces the Zod-validated scorecard and 7-day roadmap.

### The Deterministic Fallback Engine

The fallback is a first-class code path, not a stub. It lets Revelio work fully offline and makes the LLM an optimization rather than a hard dependency.

- **Claim extraction** — matches resume and JD text against a curated vocabulary of ~60 technologies (`typescript`, `postgresql`, `docker`, `kafka`, `langchain`, ...).
- **Evidence search** — scans every repo file line by line for each claim and emits up to two `{ file_path, start_line, end_line, snippet }` citations. Claims with no evidence are placed in `missing_or_weak_claims` with a `suggested_fix`.
- **Interview turns** — build questions from the mismatch report and weak areas, cite file paths, and mark short or evasive answers (`yes`, `no`, `maybe`, `< 40` chars) as weak areas.
- **Evaluation** — derives `overall_score`, `technical_depth`, `code_to_resume_match`, `system_design`, and `communication` from match ratio, answer depth, and weak-area count, then emits a Day 1–7 roadmap.
- **Traces** — every fallback response reports `model: "deterministic-fallback"`, estimated tokens, measured latency, and `estimated_cost_usd: 0`.

---

## Key Features

- **Resume upload** — paste text or upload `.txt`, `.md`, or `.pdf`. PDFs are parsed server-side with `pdf-parse`; the client sends base64 JSON so no multipart dependency is needed.
- **Code-to-resume mismatch detection** — Zod-validated `matched_claims` / `missing_or_weak_claims` / `secret_warnings`, each matched claim carrying file-path and line citations.
- **Pre-LLM secret redaction** — AWS keys, GitHub tokens, JWTs, private-key blocks, DB connection strings, and generic API keys are masked before any model call, and surfaced to the UI as warnings.
- **Adaptive mock interview with session persistence** — multi-turn chat that remembers context and weak areas per session; resume a session later via `GET /api/sessions/:id`.
- **Scorecard & 7-day roadmap** — overall score plus four category scores, strengths, weak areas, and Day 1–7 actionable tasks tagged `coding`, `system_design`, `resume`, `interview_prep`, or `projects`.
- **Cost & guardrail trace observability** — the trace bar shows prompt/completion tokens, latency, estimated cost, and the active model for every analyze, interview, and evaluate call.
- **Zero-config local run** — no API keys, no database, no Docker required.

---

## Tech Stack & Project Structure

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite 5, Tailwind CSS 3, Lucide React |
| Backend | Node.js, TypeScript, Express 4, Zod, CORS, dotenv, pdf-parse |
| Persistence | In-memory `Map` (default) · optional PostgreSQL via `pg` |
| LLM (optional) | OpenRouter or OpenAI-compatible endpoint |

```
Revelio/
├── .env.example                 # environment template (copy to server/.env)
├── .gitignore
├── README.md
├── client/                      # React + Vite frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts           # port 5173, proxies /api -> localhost:4000
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── src/
│       ├── main.tsx
│       ├── App.tsx              # split-screen shell + tabs
│       ├── api.ts               # typed fetch helpers
│       ├── types.ts             # shared response types
│       ├── index.css
│       └── components/
│           ├── SetupPanel.tsx        # resume / repo / JD inputs + upload
│           ├── InterviewChat.tsx     # multi-turn mock interview
│           ├── MismatchCitations.tsx # matched vs missing claims + citations
│           ├── ScorecardRoadmap.tsx  # scores + Day 1-7 plan
│           ├── CostTraceBar.tsx      # tokens, latency, cost, model
│           └── ui.tsx                # shared primitives
└── server/                      # Express + TypeScript API
    ├── package.json
    ├── tsconfig.json
    ├── .env.example
    └── src/
        ├── index.ts             # server bootstrap
        ├── routes.ts            # route wiring + upload + errors
        ├── analyze.ts           # POST /api/analyze
        ├── interview.ts         # POST /api/interview/message
        ├── evaluate.ts          # POST /api/interview/evaluate
        ├── github.ts            # GitHub REST fetcher + offline sample repo
        ├── redact.ts            # secret redaction
        ├── pdf.ts               # PDF text extraction
        ├── llm.ts               # LLM client + deterministic fallback engine
        ├── store.ts             # in-memory + optional PostgreSQL store
        ├── config.ts            # env loading and feature flags
        └── types.ts             # Zod schemas + shared types
```

---

## Getting Started

**Requirements:** Node.js 18+ and npm.

```bash
# 1. Clone
git clone https://github.com/sudarshan0308/Revelio.git
cd Revelio

# 2. Install dependencies
cd server && npm install
cd ../client && npm install
cd ..

# 3. (Optional) Configure environment — the app runs without this
cp server/.env.example server/.env
# then set OPENROUTER_API_KEY or OPENAI_API_KEY for real LLM calls,
# and/or DATABASE_URL to persist sessions in PostgreSQL
```

**Run both services in two terminals:**

```bash
# Terminal 1 — API on http://localhost:4000
cd server && npm run dev

# Terminal 2 — UI on http://localhost:5173 (proxies /api to :4000)
cd client && npm run dev
```

Open **http://localhost:5173**.

**Environment variables**

| Variable | Default | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | _(unset)_ | Enables LLM calls via OpenRouter |
| `OPENAI_API_KEY` | _(unset)_ | Enables LLM calls via an OpenAI-compatible endpoint |
| `LLM_MODEL` | `openrouter/auto` | Model name passed to the provider |
| `LLM_BASE_URL` | `https://openrouter.ai/api/v1` | Provider base URL |
| `PORT` | `4000` | API server port |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed browser origin |
| `DATABASE_URL` | _(unset)_ | PostgreSQL connection string; omit for in-memory store |

**Type-check & build**

```bash
cd server && npm run typecheck && npm run build   # tsc --noEmit
cd client && npm run typecheck && npm run build   # tsc --noEmit && vite build
```

---

## API Reference

| Method | Path | Body | Description |
|---|---|---|---|
| `GET` | `/api/health` | — | Service health and whether an LLM key is configured |
| `POST` | `/api/upload/resume` | `{ filename, content_base64 }` | Extract plain text from a `.txt`, `.md`, or `.pdf` resume |
| `POST` | `/api/analyze` | `{ resume, jd, github_url? }` | Fetch repo, redact secrets, return mismatch report + citations + trace |
| `POST` | `/api/interview/message` | `{ session_id, message }` | One mock-interview turn; returns reply, citations, turn, trace |
| `POST` | `/api/interview/evaluate` | `{ session_id }` | Generate the Zod-validated scorecard + 7-day roadmap |
| `GET` | `/api/sessions/:id` | — | Load a saved session (messages, mismatch report, scorecard, traces) |

---

## How to Use

1. **Load the workspace** — paste or upload your resume, paste the job description, and enter the GitHub repository URL you want to be verified against.
2. **Run the analysis** — Revelio fetches the repo, shows matched claims with file citations, flags missing or weak claims with suggested fixes, and warns about any redacted secrets.
3. **Practice the interview** — answer the adaptive questions. Questions reference real files from your repo; short or evasive answers are tracked as weak areas.
4. **Get your scorecard** — finish the interview to receive category scores, strengths, weak areas, and a 7-day roadmap.
5. **Watch the trace bar** — tokens, latency, estimated cost, and the active model are shown for every call.

---

## Vercel Deployment Notes

- **No API keys required.** Deploy and the deterministic fallback engine serves every endpoint; nothing breaks and cost stays at zero. Add `OPENROUTER_API_KEY` or `OPENAI_API_KEY` only if you want live model calls.
- Set the project root to `client/` for the static frontend (`npm run build`, output `dist`), and deploy `server/` as a separate Node service or serverless function, then point the frontend at it.
- Configure environment variables in the Vercel dashboard: `CORS_ORIGIN` must match your deployed frontend origin, and `LLM_BASE_URL` / `LLM_MODEL` if you use a non-default provider.
- **Persistence:** the default in-memory store is per-instance and does not survive cold starts. For durable sessions and scorecards, attach a PostgreSQL database and set `DATABASE_URL` — the `sessions` table is created automatically on first write.

---

## License

MIT © [Sudarshana Murthy Vishnubhotla](https://github.com/sudarshan0308)
