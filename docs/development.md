# Karo development guide

[Back to the judge walkthrough](../README.md)

Karo runs as a Next.js PWA and a private Python FastAPI service. Use Node 22, Python 3.11+ and uv. From the repository root run `npm ci` and `uv sync --directory backend --frozen` for a fresh checkout.

## Configuration

Copy each example file only if the corresponding local file does not already exist. Never commit credentials.

- Root `.env` holds Neon configuration, `INTELLIGENCE_URL=http://127.0.0.1:8000` and `INTELLIGENCE_TOKEN`.
- `backend/.env` holds the same `INTELLIGENCE_TOKEN` and `SARVAM_API_KEY` for planning, general chat and voice. Generate a shared token once with `openssl rand -hex 32`. Do not send either secret to the browser.

## Run locally

1. Run `npm run backend` in one terminal. Check `http://127.0.0.1:8000/health` for service liveness.
2. In a second terminal use `npm run dev` for development or `npm run build && npm run preview` for the installable demo at http://localhost:3138. Use HTTPS on a phone. Installation help is under the three-dot menu.
3. Run `npm run test:backend` for offline Python tests, or `npm test` for backend tests plus guest checks against the running preview in Chrome.

Deploy FastAPI separately on a private network. Run `uv sync --frozen --no-dev` from backend and serve `app.main:app` via Uvicorn. Point the Next.js server at the private service URL, use TLS across hosts, and configure the same service token on both. Planning, chat and voice require a signed-in session and a running service.

Try Today → Plan this day → Try an example → Make a plan → Add to schedule. Review a message and edit it before opening your email client. The sliders next to the agenda change dates or push pending tasks one hour later. Use test data when trying the planner.

Planning, general model replies and voice require SARVAM_API_KEY in backend/.env. Restart FastAPI after changing it. Local memory matching can still run without a provider key. Requests include up to 40 pending items from the selected date onward, using only titles, dates, start times and durations. Use test data. Paid calls use a Next.js burst throttle and shared Neon counters before dispatch.

The today feature owns the agenda. lib/assistant/api.ts calls app/api/assistant/route.ts. services/intelligence.ts checks authentication and forwards requests without cookies. FastAPI exposes POST /plan, /transcribe and /speak. Python owns prompt construction, response validation and Sarvam calls. The device resolves schedule collisions before approval. Guests can watch a simulated voice exchange and preview templates. Capture needs connectivity. Speech support varies by browser. Google sign-in uses Neon Auth. The optional Google Workspace tools use a separate [Google MCP connection](google-demo.md). Karo does not send email directly.

## Neon account storage

Configure the Neon database and Auth branch in the root environment file. Add a random 32-byte NEON_AUTH_COOKIE_SECRET once and keep it stable. Use `npm run db:apply` to apply all eight application migrations. The server uses the managed Neon Auth URL and the Neon HTTP driver with Drizzle. Credentials are never needed by the browser.

Use /sign-up or /sign-in from the landing page. New accounts continue to /onboarding for an editable starter. Installed apps launch at /today. Signed-in edits save to Postgres, with revision checks to reject stale updates. Reload to see changes from another device. Cloud access needs connectivity. A failed save is only in memory until retried by making another edit.

For an integration check, start a production build on localhost port 3138 and run `npm run test:neon` with Chrome installed. This creates a synthetic test account and agenda on the configured branch. Use a test branch for routine checks. Email verification, if required on your branch, needs a real inbox.

## Speech and planning

Set SARVAM_API_KEY on the Python service. Signed-in sessions use Sarvam 105B to plan. A provider outage surfaces an error. No alternate provider is used.

The Ask bar and mic on Today open Chat and start streaming up to 28 seconds of audio to Saaras v4 after microphone permission. Phrases appear during pauses. Use the arrow to finish and send or stop to edit. Use the language icon in the message field to translate voice to English. Signed-in history saves submitted text only. For production, proxy WebSocket /live-voice to the same single FastAPI process as /voice-ticket or configure NEXT_PUBLIC_VOICE_SOCKET with its wss URL. Only the socket path needs public exposure. One-use tickets expire in 20 seconds. Scale with shared ticket storage or sticky routing. Bulbul v3 reads the summary and up to eight titles with their start times. Voice translation is opt-in for one recording. Language detection uses the transcript and available speech language metadata. Audio is never written to Neon or cached by the service worker.

Use a signed-in test account to verify live voice. Sarvam calls consume quota.

## Personal memory

Open Personal memory from /memory or /profile after signing in. Save labeled text, HTTP(S) links or PDFs. Each label is unique per account. The Neon migration adds karigar_memory with the authenticated owner's UUID and cascading deletion. The original PDF and its searchable text live in the same row. PDFs must be unlocked, at most 2 MiB and 20 pages. The extractor runs in a separate Python process with a timeout, reads up to 24,000 characters and has no OCR. Only owner-authorized downloads return file bytes.

Ask Genie runs /api/memory/ask before planning. The server obtains the user from the Neon session, selects that user's entries and passes labels, values and extracted text to private FastAPI /memory/recall. It matches aliases and keywords, returns exact saved values or source excerpts, and never calls Sarvam for retrieval. Use Search only my memory to prevent a missed lookup from becoming a planning request. Audio explicitly submitted for transcription still goes to Saaras. Memory is intended for a small personal collection, not a password vault. Search scans the user's records and is subject to the internal 4 MB request limit.

Run npm run test:backend for retrieval tests. npm run test:memory uses two synthetic accounts on the configured Neon branch and removes its own test memories. The test accounts remain. Use a test branch for routine checks.


## Chat and saved details

Home (/today) has the planner and templates. Chat (/chat) keeps signed-in conversations in Neon. Profile (/profile) contains memory, chat history and the automatic memory switch. Turning off automatic saving leaves chat history and prior memories intact. Delete conversations and memories separately. Original messages can still contain a removed detail.

In Chat, try “Get to know me”, “I live in Pune” or “What’s my GitHub link?”. Automatic memory defaults to on for signed-in users. FastAPI recognizes supported phrases and direct answers to pending questions. Say “skip” to decline. Newly saved details have an Undo save action. Conflicting single details and “Forget my city” require confirmation. Mixed conflicts can be reviewed in Profile. Upload PDFs manually from Personal memory. The Home planner does not auto-save personal facts.

General replies use Sarvam with non-private messages from the four most recent turns and short question snippets from up to ten earlier turns. Recognized memory exchanges are handled locally by FastAPI. Recognition is rule-based and may miss personal information. Avoid sharing secrets.

Run npm run test:chat against the preview and running Python service. This creates a synthetic account on the configured branch, removes its chats and memory and leaves the account and preference in place.

## Intelligence and spending controls

FastAPI routes /chat and /plan through the LangGraph workflow in backend/app/workflow.py. Supported tools handle local memory, history retrieval, chat and planning. Routing uses explicit patterns. For example, “I work from 10 to 7. Remind me to study after work” produces a memory proposal and a separate planner handoff. The user still reviews the schedule. There are no background reminders. Supported Gmail searches run through the Next.js MCP route before the general chat workflow. Calendar and Sheets controls are available in a saved Space. “What did we discuss about Python?” searches up to five matching prior non-private user messages for this account with PostgreSQL full-text search. The summary is an extract of recent questions. No embedding calls are made.

With automatic memory enabled, the app can share short saved text values for work hours, wake up time, goal, preference and an optional first name after three prior turns with Sarvam. Planning also uses timezone and task postponement counts. Turn off automatic memory in Profile to stop both automatic saving and these saved hints. Existing conversation context remains available. Saved PDFs and profile links are excluded from automatic hints. Text you type can still be sent for inference.

Apply migrations/007_usage.sql before deploying. FastAPI needs DATABASE_URL for quotas. In development it can read that value from the root .env. In production supply a PostgreSQL connection with SELECT, INSERT and UPDATE on karigar_quota. The private API trusts X-Actor only behind the server token. Never publish that token or enable the demo bypass on public hosts.

| backend/.env setting | Default | Scope |
| --- | ---: | --- |
| SARVAM_USER_RPM | 5 | Per actor per fixed minute |
| SARVAM_USER_DAILY | 15 | Per actor per UTC day |
| SARVAM_DAILY | 40 | All users per UTC day |
| SARVAM_TOTAL | 150 | All calls since counters were installed |

Restart FastAPI after changes. Set SARVAM_TOTAL=0 to disable dispatch or raise it to extend the cumulative budget. npm run usage shows aggregate reservations. These limits count attempted calls across chat, planning, transcription and speech, including provider failures. Actual credits vary with input, audio and output. Other apps sharing the key are outside this budget. Check Sarvam billing for actual spend. Quota failures block dispatch. Local recall does not consume provider quota. Next.js also throttles authenticated requests at 24 per minute per process.

Run npm run test:backend offline. The optional command cd backend && .venv/bin/python -m tests.check_quota_db uses a temporary Neon table and no Sarvam calls.

For direct Uvicorn launches, set WEBSOCKETS_MAX_LINE_LENGTH=32768 in the process environment before startup, as in npm run backend. Browsers send cookies across ports on the same hostname. A combined Cookie header above the library’s default 8192 bytes can trigger HTTP 431 before ticket validation. Run npm run test:voice-handshake against the local preview to check a synthetic 12 KB cookie header without Sarvam usage.
