# RERA Saathi

**Check before you pay.** A voice and text assistant that helps Indian home buyers check a project, a plot or a builder's agreement before they hand over money.

**Live app:** https://rera-saathi.web.app<br>
**Demo video:** https://youtu.be/ZLGXL_w5_XE

![RERA Saathi home screen](docs/home.jpg)

## The problem

Buyers are often asked for a token amount before they know whether the project is registered, what the long agreement says, or whether the plot has a known problem. The facts are public but spread across many sites.

## What it does

| Feature | What you get |
|---|---|
| **Check a project** | RERA status, stage, delays and complaints, with source links and a trust score |
| **Read an agreement** | Upload a photo or PDF. Get a simple summary, key terms, risky clauses and questions to ask |
| **Check a plot** | A risk report for land and independent houses, with a map and a document checklist |
| **Talk to Saathi** | A live voice conversation in Hindi, Hinglish or English, or a typed chat |

## How the trust score works

Gemini collects facts and their sources. It does not decide the score. Plain TypeScript code in [`trustScoreEngine.ts`](src/utils/trustScoreEngine.ts) calculates it, so the same facts always give the same score.

| Factor | Weight |
|---|---|
| Legal status | 25 |
| Completion | 25 |
| Complaints | 20 |
| Builder record | 15 |
| Compliance | 15 |

The score never goes above 98. If too few facts come from official sources, the app shows "Not enough verified data" instead of a number.

## Built with

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Leaflet
- **Backend:** Node.js, Express, WebSocket
- **AI:** Gemini with Google Search grounding, Gemini vision and Gemini Live, through Vertex AI or a Gemini API key
- **Hosting:** Google Cloud Run, with Firebase Hosting for the short link

```mermaid
flowchart LR
  A[React app] -->|REST| B[Express server]
  A <-->|Live voice over WebSocket| B
  B --> C[Gemini: search, vision, live voice]
  C -->|Facts and sources| B
  B --> D[Trust score in TypeScript]
  D --> A
```

## Run it locally

You need Node.js 22.18 or newer and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/AbhishekRastogi62/Rera-Saathi.git
cd Rera-Saathi
npm install
cp .env.example .env
```

Add your key to `.env` as `GEMINI_API_KEY`, then start the app:

```bash
npm run dev
```

Open http://localhost:3000.

To use Vertex AI instead of a key, set `GEMINI_USE_VERTEX="true"` and `GOOGLE_CLOUD_PROJECT` in `.env`.

### Check the code

```bash
npm run lint
npm run build
npx tsx --test "server/**/*.test.ts" "src/**/*.test.ts"
```

## Project structure

```text
server.ts          Express and WebSocket entry point
server/routes      API routes
server/services    Gemini calls, caching, voice bridge, usage limits
src/components     Screens and UI
src/config         App settings, languages, RERA authorities
src/utils          Trust score, report parsing, PDF export
```

## Safety and privacy

- The API key stays on the server and is never sent to the browser.
- Hourly and daily usage limits protect the public app.
- Uploaded file contents are not written to the logs.

## Limits

- This is not legal advice. Always confirm on the official RERA portal before paying.
- AI can miss or misread facts, so open the source links.
- Usage limits are kept in memory and reset when the server restarts.

## Author

**Abhishek Rastogi** · [@AbhishekRastogi62](https://github.com/AbhishekRastogi62)
