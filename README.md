# Karo

Tell **Genie** what you need to do, review the proposed schedule, then work through it in **Today**. In this demo, a job applicant schedules portfolio work, practices for an interview and reviews a follow-up email.

[![Watch the Karo walkthrough on an iPhone mockup](docs/demo/karo-preview.jpg)](docs/demo/karo-walkthrough.mp4)

[Watch the walkthrough (MP4)](docs/demo/karo-walkthrough.mp4). The video uses Karo’s screens with synthetic speech and simulated service responses.

## Install Karo on your phone

[Open Karo](https://karo-genie.vercel.app/) on your phone.

- **iPhone** — In Safari, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, then tap **Add**.
- **Android** — In Chrome, tap **⋮ → Add to Home screen → Install**.

Open **Karo** from your home screen. Stay online and allow microphone access if you want to try voice input.

## Get started

Choose **Get started** to create your own account or **Sign in** if you already have one. If prompted, choose **Skip setup**. Open **Genie**, speak or type a request, review the proposed plan and tap **Approve plan**. Find your tasks in **Today**.

## Google tools (MCP)

You can use Karo without connecting Google Workspace. During testing, only approved Google accounts can authorize live tool calls to Gmail, Calendar and Sheets. The walkthrough shows a simulated Gmail search.

## Run locally

Use Node.js 22.23+, Python 3.11+, uv and a Neon branch with Neon Auth enabled. Run commands from the repository root.

```sh
npm ci
uv sync --directory backend --frozen
cp -n .env.example .env
cp -n backend/.env.example backend/.env
```

| File | Configuration |
| --- | --- |
| `.env` | Set `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` and `INTELLIGENCE_TOKEN`. Keep `INTELLIGENCE_URL=http://127.0.0.1:8000` for local use. |
| `backend/.env` | Set the same `INTELLIGENCE_TOKEN`. Add `SARVAM_API_KEY` for model-backed planning, general chat and voice. |
| Optional Google tools | Follow [Google MCP setup](docs/google-demo.md) and set `NEXT_PUBLIC_GOOGLE_MCP_CLIENT_ID` in the root environment. |

Generate the cookie secret and shared service token separately with `openssl rand -hex 32`. Use a development database and run `npm run db:apply` once to create the app tables. Start both processes in separate terminals.

| Terminal | Command | Check |
| --- | --- | --- |
| Backend | `npm run backend` | [Service health](http://127.0.0.1:8000/health) |
| Frontend | `npm run dev` | [Open Karo](http://localhost:3000) |

On a phone, use a trusted HTTPS deployment. The localhost links above work on the computer running Karo.

[Development and testing](docs/development.md)
