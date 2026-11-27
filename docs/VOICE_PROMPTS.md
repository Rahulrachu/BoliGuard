# Wispr Flow build log — BoliGuard (Scaler × Wispr Round 2)

This repo was built by **dictating** requirements to a coding agent with **Wispr Flow** (voice → text, wherever the cursor is). Typing was only for keys/commands and small fixes. This log records the prompts that worked, so a reviewer can see the voice-first process.

## Setup

- Tool: Wispr Flow desktop, signed in with **rahulsr8742@gmail.com** (same as hackathon registration)
- Editor/terminal: VS Code / terminal + agent; any AI coding tool is allowed by the rules
- Language: Hindi / Kannada / English mixed — Flow auto-detects and switches mid-sentence

## Key dictations (what was said, condensed)

1. *“Build a voice-first promise-to-clause checker for Bengaluru renters. Speak in Hindi or Kannada, compare with English agreement, show quote and page.”*
2. *“Three topics only: deposit, notice, maintenance. Four statuses: consistent, potentially different, not found, cannot verify. Never say safe to sign.”*
3. *“Use Next.js TypeScript and PDF.js, browser memory only, no upload. Add a three-expectation demo with synthetic text so it works with no keys.”*
4. *“Voice commands: next, repeat, explain, read clause, correct, draft clarification, clear. Reconfirm amounts and negations before checking.”*
5. *“Docker Compose must start with one command, no secret keys, own code over three hundred lines. Write README and a three-minute YouTube script.”*

## What worked / what broke

- Dictating long prompts worked well for the README and component split.
- Mic + Chrome SpeechRecognition needed explicit permission; a typed fallback was added so the demo never blocks on mic.
- Scanned PDFs (image-only) return “cannot verify” by design — no OCR in v1; fallback is the synthetic demo.
- Amounts need reconfirm: the agent added a confirm dialog for any number / “not” so mis-heard “fifty thousand” is not silently checked.

## Proof

Reviewer can run `docker compose up --build`, open the demo, and hear all three statuses. No Wispr stats screenshot is claimed here — record the demo screen with the app running for the YouTube video (see `docs/YOUTUBE_WALKTHROUGH.md`).
