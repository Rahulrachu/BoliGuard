# BoliGuard — Voice promise-to-clause checker for renters

BoliGuard is a **voice-first** helper for first-time renters in Bengaluru (students, migrant workers).  
Speak — in **Hindi, Kannada or English** — what your landlord promised about **deposit, notice period, or maintenance**.  
BoliGuard finds the matching clause in your uploaded **English rental agreement PDF**, and shows the **exact quote with page number** alongside one of four statuses:

- **Consistent** — your words match the clause
- **Potentially different** — numbers or “not” differ; re-read the quote
- **Not found** — no clause about this topic in the readable text
- **Cannot verify** — PDF text could not be read (e.g. scanned image)

> ⚠️ This is **not legal advice**. BoliGuard never says an agreement is “safe to sign” or fair. It only compares text. Your PDF is read **only in the browser** (browser memory) and never uploaded.

Built by voice with **Wispr Flow** for **Scaler × Wispr Flow Hackathon — Round 2**. Demo uses 3 synthetic expectations so the full flow works with no keys.

---

## Quick start (Docker — one command)

```bash
docker compose up --build
```

- Open **http://localhost:3000**
- No `.env` needed. No secret keys required.
- If you use the older Compose v1 binary: `docker-compose up --build`

### Local dev (no Docker)

```bash
pnpm install
pnpm dev
# open http://localhost:3000
```

> Node ≥ 20 recommended. Package manager: pnpm 9 (via Corepack). `npm install` also works on a healthy machine — use pnpm to match the lockfile.

## How to use (2-minute demo)

1. **Agreement** — Click **“Use 3-example demo instead”** (or upload an English PDF; it stays on your device).
2. **Speak** — Tap the mic and say, e.g.: *“Landlord told me the security deposit is fifty thousand rupees and will be fully returned if there is no damage.”*  
   The app reconfirms amounts / “not” before checking.
3. **Read the card** — See **Consistent / Potentially different / Not found / Cannot verify**, the **quote + page**, and a plain explanation.
4. **Commands by voice** — try: *“repeat”*, *“read clause”*, *“explain”*, *“draft clarification”*, *“correct”*, *“next”*, *“clear”*.
5. **Clarification draft** — Click “draft clarification” to copy/download a polite note asking the landlord to confirm in writing. BoliGuard does not send it. Use **Export session (.txt)** for a full summary (all checks + timer) and **Search clauses** to find any phrase in the agreement by page.

### Voice commands

| Say | What happens |
|---|---|
| `next` | Prompt for the next expectation |
| `repeat` | Speak last result again |
| `explain` | Plain-language explanation of last topic |
| `read clause` | Read last quote + page aloud |
| `correct` | Ask to speak the corrected expectation |
| `draft clarification` | Create a “please confirm in writing” draft |
| `clear` | Clear all expectations & results |

## Stack & structure

- **Next.js 14 (App Router) + TypeScript + Tailwind**
- **PDF.js (`pdfjs-dist`)** — in-browser PDF text extraction, per-page
- **Web Speech API** — `SpeechRecognition` + `SpeechSynthesis`; locales `hi-IN`, `kn-IN`, `en-IN`
- **Rule-based matcher** (`lib/matcher.ts`) — no LLM key; compares numbers (₹, lakh, k, months/days) and negation, scores clauses by keyword overlap. Explicitly reconfirms amounts/negations.
- **Browser-memory only** — no server storage, no localStorage of PDF text.

```
app/page.tsx      — voice-first UI (679 lines)
lib/matcher.ts    — clause search + status logic (329 lines)
lib/fixtures.ts   — 3 synthetic demo expectations + agreement text
lib/types.ts      — shared types & labels
Dockerfile / docker-compose.yml
docs/VOICE_PROMPTS.md        — Wispr build log
docs/YOUTUBE_WALKTHROUGH.md  — ≤3-min demo script + checklist
```

Total own code: **~1,100 lines** (excl. scaffold). Production build must finish without secret keys.

## Environment variables

No keys required. Optional later:

```bash
# .env.example
# NEXT_PUBLIC_GEMINI_API_KEY=   # unused in rule mode; future LLM re-rank
# PORT=3000
```

If unset, the UI shows “key not set” behaviour by staying in rule/demo mode — it never blocks.

## Limitations (honest)

- Scanned/image PDFs without text cannot be checked → **Cannot verify** (OCR is future work).
- Matching is keyword + number based; if a clause uses very different wording it may be **Not found** even when related.
- Speech accuracy depends on browser (Chrome recommended). Mic needs HTTPS or `localhost`.
- Demo agreement is **synthetic** — do not use for real legal decisions.

## Privacy

Your PDF and voice transcripts stay in the tab’s memory. Clear the tab or tap **“clear”** to discard. No telemetry or upload.

## Wispr Flow build log

See [`docs/VOICE_PROMPTS.md`](docs/VOICE_PROMPTS.md) for how requirements were dictated to the coding agent, and [`docs/YOUTUBE_WALKTHROUGH.md`](docs/YOUTUBE_WALKTHROUGH.md) for the ≤3-minute YouTube script for account **rahulsr8742@gmail.com**.

## License

Prototype for the hackathon. Synthetic demo text only.

---

*Scaler × Wispr Flow — India Runs on Voice · Round 2 · Theme: Civic services · State: Karnataka · Deadline: Nov 30, 11:59 PM IST · Keep public/working until Dec 2.*
