# RERA Saathi — Application Design Document

> **Check before you pay.**
> Mobile-first property verification assistant for Indian home buyers, NRIs, and families in Uttar Pradesh (starting with UP RERA & UP Bhulekh).

---

## 1. Overview & Target Users

RERA Saathi helps first-time buyers, NRIs, and families across Uttar Pradesh (including Noida, Greater Noida, Ghaziabad, Lucknow, and Tier 2/3 cities) verify residential projects, understand builder-buyer agreements, and inspect non-RERA plots before paying booking money.

- **Languages (10 Indian Languages + English)**: Instant top-bar `EN | हिं` toggle plus a 10-language Google Globe selector (`src/config/languages.ts`) supporting **English, Hindi (हिन्दी), Marathi (मराठी), Gujarati (ગુજરાતી), Tamil (தமிழ்), Telugu (తెలుగు), Kannada (ಕನ್ನಡ), Malayalam (മലയാളം), Bengali (বাংলা), and Punjabi (ਪੰਜਾਬੀ)** — tailored for Indian families and NRIs worldwide. Regional UI bundles are generated via `POST /api/translate/ui` (`server/services/translationService.ts`), cached on disk & `localStorage`, paired with on-demand Google Fonts `Noto Sans <Script>` loading (`src/utils/fontLoader.ts`), and respected natively by Gemini across voice, chat, project reports, agreement analysis, and plot checks.
- **Visual System (Stitch Calm Architectural Paper + Golden-Hour Skyline)**: Warm off-white canvas (`#F4F3EE`), pure white cards (`#FFFFFF`, `24px` corners, soft ambient shadows, no hard borders), soft panel (`#EAE7DC`), Sage (`#9AA68E` / `#E9F5DA`), Deep Olive (`#3E4A3D`), Blush (`#EFD3CE`), primary ink (`#2B2F2A`), secondary ink (`#5E5F5B` / `#7A7D76`), and muted semantic status hues (`Safe #5E7A5A`, `Check #C9A15B`, `Risky #B5655F`). Typography pairs **Manrope** (headings & tabular scores) with **Plus Jakarta Sans** and script-specific **Noto Sans** web fonts.
- **Signature Visual Elements**: Full-bleed golden-hour Indian residential skyline header (`SkylineHeader.tsx`, `/public/hero-skyline.jpg`) with seamless gradient fade into `#F4F3EE` and `-mt-10` overlapping cards across every screen; text-only `"Saathi."` brand lockup (`SaathiLogo.tsx`) with `"RERA · ALL-INDIA"` eyebrow; round Sage tick-mark **Trust Seal** (`TrustSeal.tsx`); `3px` status-strip **Paper Cards** (`PaperCard.tsx`); global **SiteFooter** (`SiteFooter.tsx`); and Sage/Blush **Voice Skyline Visualizer** (`VoiceSkylineVisualizer.tsx`).
- **Responsive Breakpoints**:
  - **Phone (`<768px`)**: Centered `480px` mobile column, `24px` margins, `44px+` touch targets, transparent-over-skyline `TopBar`, floating frosted 5-tab bottom bar (`BottomNavBar.tsx`: Home, Check, raised Deep Olive Scan, Documents, Profile).
  - **Tablet (`768–1199px`)**: Centered `720px` layout, larger 2×2 Home cards, floating frosted bottom bar retained.
  - **PC (`>=1200px`)**: Full-width skyline hero/banner with unified **Desktop Top Navigation Bar** (`TopBar.tsx`: `Saathi.` left, `Home / Check / Documents / Profile` center, `EN | हिं` + 10-language Globe + Deep Olive `Read my Agreement` pill CTA right), centered `1200px` content grid, 1×4 Home feature row, 2-column Check a Project / Trust Report / Talk to Saathi / Read my Agreement / Check a Plot / Documents / Profile layouts, and global **SiteFooter**.
- **Accessibility**: Honors `prefers-reduced-motion` (simple fades instead of springs) and `prefers-reduced-transparency` (solid surfaces without blur).

---

## 2. Features & User Flows

### Home Screen (`src/components/HomeScreen.tsx`) & Client-Side Navigation Views (`DocumentsScreen.tsx`, `ProfileScreen.tsx`)
- Displays the **RERA Saathi** golden-hour skyline hero (`422px` phone / `600px` PC), Manrope Light display heading, tagline **"Check before you pay."**, Desktop quick search pill wired straight into Check a Project, and Last Checked Trust Seal card.
- Presents four calm white feature tiles (2×2 on phone/tablet, 1×4 overlapping the hero on PC): **Talk to Saathi**, **Check a Project**, **Read my Agreement**, and **Check a Plot**, plus real Recent Checks, a Blush agreement callout card, and Desktop **"How Saathi Checks"** (`01/02/03`) & **"Before You Pay"** editorial guides.
- **Documents (`src/components/DocumentsScreen.tsx`)**: Client-side category filter (`All` / `Agreements` / `Plots` / `Reports` — segmented tabs on mobile, vertical Categories card on desktop) over real local `recentChecks` stored in `localStorage`.
- **Profile (`src/components/ProfileScreen.tsx`)**: Local device check summary & real 3-stat counter, 10-language selector grid, official portals & guidance sheet trigger, and Blush disclaimer card.

### 1. Talk to Saathi — Live Voice & Grounded Text (`src/components/TalkToSaathiScreen.tsx`)
- **Voice Mode**: Uses the **Gemini Live API** (`gemini-4-live` via server-side `v1beta` client in `server/services/liveVoiceBridge.ts` bridged over WebSocket `/ws/live`) for real-time two-way voice conversation in Hindi, Hinglish, English, or any of the 10 supported Indian languages.
  - Browser hook `src/hooks/useLiveVoiceSession.ts` captures 16 kHz PCM microphone audio (`src/utils/audioPcm.ts`) and schedules 24 kHz PCM voice responses gaplessly with immediate barge-in interruption handling.
  - Streams live `inputTranscription` and `outputTranscription` captions onto the screen.
  - Requests microphone permission **only when tapped**; handles `"denied"` gracefully with a warm message and uninterrupted typed input.
- **Typed Mode**: A frosted-glass bottom bar lets users type questions anytime (routed to the active Live session or to `POST /api/saathi/chat` powered by `gemini-4-hydrogen` with Google Search grounding and source links).

### 2. Check a Project & 3. Deterministic Trust Report — All-India Auto-Routing (`src/components/CheckProjectScreen.tsx`, `src/components/TrustScoreBreakdownCard.tsx`, `src/utils/trustScoreEngine.ts`)
- Works for **any project in India** with **no manual state selection** by the user.
- Users type or dictate (optional mic button) a project name (e.g. "DLF The Camellias, Gurugram", "ATS Destinaire", "Lodha Palava"), builder name, or RERA registration number.
- Calls `POST /api/project/check` -> `server/services/projectCheckService.ts` using `gemini-4-hydrogen` with **Grounding with Google Search** (`{ type: "google_search" }`):
  1. **7-Day Project Cache (`server/services/projectCacheService.ts`)**: Caches completed project reports in memory and `.cache/project-trust-cache.json` for 7 days keyed by normalized query, canonical project+city/state, and RERA number so repeat checks return identical scores and breakdowns immediately.
  2. **Direct RERA Number Recognition (`src/utils/reraAuthorityResolver.ts`)**: Recognizes state prefixes directly (`UPRERAPRJ...`, `P5...` for MahaRERA, `RC/REP/HARERA/GGM/...` for HRERA Gurugram, `HRERA-PKL-...` for HRERA Panchkula, `DLRERA...`, `PRM/KA/RERA/...`, `PR/GJ/...`, `RAJ/P/...`, `BRERAP...`, etc.) and checks that authority immediately.
  3. **Stage 1 — City & State Discovery + Multi-City Disambiguation**: Finds the project's Indian city and state and returns tappable disambiguation cards (`ProjectDisambiguationList.tsx`) when a name matches projects in multiple cities.
  4. **Stage 2 — Strict Fact-Only Extraction (Gemini Never Scores)**: Gemini searches official sources first (state RERA portal, developer's official site, court and NCLT records) and returns strict factual JSON (`project_name`, `developer`, `state`, `rera_number`, `rera_status`, `stage`, `oc_received`, `oc_date`, `promised_possession`, `delay_months`, `complaints_total`, `complaints_pending`, `developer_insolvency`, `compliance_filings_ok`, and `sources: [{ fact, url, is_official }]`), using `null` whenever a fact is unverified.
  5. **Deterministic TypeScript Scoring Engine (`src/utils/trustScoreEngine.ts`)**: Computes the exact numeric Trust Score with zero AI subjectivity:
     - **Legal status (25)**: `active` or `not_required_pre_rera` = `25`, `expired` = `8`, `revoked` = `0`.
     - **Completion (25)**: `ready_with_oc` = `25`; `under_construction`: on time (`<=0` mo) = `18`, `<6` mo delay = `12`, `6–24` mo delay = `6`, `>24` mo delay = `0`.
     - **Complaints (20)**: `0` = `20`, all resolved = `16`, `1–5` pending = `10`, `>5` pending = `0`.
     - **Builder record (15)**: no insolvency = `15`, insolvency = `0`.
     - **Compliance (15)**: `ok` or `ready_with_oc` = `15`, not ok = `5`.
     - Null factors are omitted and remaining points rescaled to 100, capped at **98**.
     - **Confidence**: `High` (`>=4` official-source factors), `Medium` (`2–3`), `Low` (`0–1`). On **Low** confidence, the numeric score is suppressed (`"—"` + `"Not enough verified data"`) and missing facts are listed explicitly.
     - **Labels**: `>=85` = **Safe**, `60–84` = **Check**, `<60` = **Risky**.
- Renders a one-page **Project Trust Report**:
  - Top location/authority header: **"Found in: [City], [State] · Checked on: [RERA authority name]"** with the official portal linked directly.
  - Prominent **Trust Seal** (`TrustSeal.tsx` / `ScoreBadge.tsx`) displaying the exact score `/100` (or `"—"` on Low confidence), semantic pill (`Safe` / `Check` / `Risky`), and confidence tier.
  - **"Why this score"** card (`TrustScoreBreakdownCard.tsx`) listing all 5 factors, earned/max points, factual summary, and clickable source links badged **"Official"** or **"Third-party"**.
  - RERA registration status & number, promised possession date vs today, builder track record, complaints/news, red flags, and **"Questions to ask the builder"**.
  - **Download as PDF** button (`src/utils/pdfExporter.ts` via `jspdf`) including the numeric score, confidence tier, and full 5-factor breakdown.
  - Mandatory disclaimer on every project report: *"For guidance only. Verify on your state's official RERA portal before paying any money."*

### 4. Read my Agreement (`src/components/ReadAgreementScreen.tsx`)
- Users upload a photo (`JPG`, `PNG`, `WebP`) or `PDF` (up to 12 MB) of a builder-buyer agreement, allotment letter, or brochure, or take a photo on tap.
- Calls `POST /api/agreement/analyze` -> `server/services/agreementVisionService.ts` using **Gemini Vision** (`gemini-4-hydrogen` multimodal `image` or `document` content blocks).
- Explains the document in the user's chosen language and lists **Risky Clauses** (delay penalties, hidden charges, cancellation/forfeiture terms) with severity badges and practical advice on what to ask or negotiate.

### 5. Check a Plot (`src/components/CheckPlotScreen.tsx`, `src/components/PlotLeafletMap.tsx`, `src/utils/nominatimGeocoder.ts`)
- Designed for standalone land and independent houses where RERA does not apply.
- Features a real interactive **Leaflet + OpenStreetMap** map (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`, attribution `© OpenStreetMap contributors`, muted architectural paper tile filter, default India view `[22.5, 79.0]` at zoom 5, Deep Olive `#3E4A3D` pin, 60m Sage `#9AA68E` radius circle, and coordinates displayed beneath the map card).
- Supports optional site photo capture/upload, **"Use my location"** browser GPS button (zoom 17 on capture, friendly denied-permission fallback), and typed address / colony / village / khasra input (geocoded on submit via Nominatim `countrycodes=in` at zoom 16).
- Calls `POST /api/plot/check` -> `server/services/plotCheckService.ts` using `gemini-4-hydrogen` with **Grounding with Google Search** (plus optional site photo vision).
- Outputs a **Green / Amber / Red** Plot Risk Report covering unauthorised colony status, master plan land use, demolition/sealing news, clickable sources, **Download as PDF**, an interactive **Documents to Verify Checklist** (Khatauni & Khasra on UP Bhulekh, approved building map, mutation record / NEC, Section 80 land-use conversion), and the mandatory plot disclaimer: *"For guidance only. This does not verify ownership. Check records with the local authority before paying."*

---

## 3. Centralized Configuration & Logging Architecture

- **Centralized Config (`src/config/appConfig.ts`, `src/config/languages.ts`, `src/config/reraAuthorities.ts`)**: Stores all Gemini model IDs (`gemini-4-hydrogen`, `gemini-4-live`), Trust Score weights/thresholds/cap/7-day TTL, 10-language metadata & speech locales, Live API voice & PCM sample rates (`16000` / `24000`), Motion spring curves, upload limits, API routes, all-India state RERA authority mappings & registration number patterns, official portal URLs, and verbatim legal disclaimers.
- **Structured INFO Logging (`src/utils/logger.ts`)**:
  - `logFunctionCall(fnName, params)` logs function invocations at INFO level.
  - `logGenAICall(payload)` logs all `@google/genai` calls with model name, prompt, system instruction, configuration, and outputs.
  - `stripInlineData(value)` automatically strips inline binary/base64 media data (photos, PDFs, PCM audio chunks, data URIs) before logging.

---

## 4. Architecture & Cloud Run Readiness

- **Backend (`server.ts`)**: Express + Node `http.Server` + `ws` WebSocketServer (`/ws/live`) serving `/api/*`, Vite middleware in development, and static `dist/` in production.
- **Secrets**: Reads `GEMINI_API_KEY` exclusively from `process.env.GEMINI_API_KEY` on the server; never exposes API keys to client bundles.
- **Cloud Run**: Binds `0.0.0.0` on `process.env.PORT || 3000`, trusts reverse proxy headers, and exposes `/api/health`.

---

## 5. Verification & Unit Tests

- `src/utils/trustScoreEngine.test.ts`: Tests all 5 deterministic Trust Score weights, null factor omission & rescaling, 98 score cap, High/Medium/Low confidence suppression, Safe/Check/Risky label cutoffs, and independent third-party vs official source classification.
- `src/utils/reraAuthorityResolver.test.ts`: Tests direct RERA registration prefix recognition across Indian states, Haryana Gurugram vs Panchkula bench routing, unlisted state/UT dynamic fallback, and official portal source injection.
- `src/utils/reportParser.test.ts`: Tests JSON extraction from fenced model outputs, `url_citation` & `google_search_result` deduplication, multi-city disambiguation parsing, Red `"No RERA registration found"` enforcement, limited-portal-data notices, risk score normalization, and bilingual UP Bhulekh checklists.
- `src/utils/audioPcm.test.ts`: Tests 16-bit little-endian PCM encoding/decoding, sample-rate downsampling, and `stripInlineData` redaction on inline PDF/audio payloads.
