# YouTube walkthrough — BoliGuard (≤ 3 minutes)

**Account:** rahulsr8742@gmail.com (same as hackathon registration)  
**Video:** Public or Unlisted · ≤ 180 seconds · title, thumbnail, and description below  
**Goal:** Show the product *working* (not slides). The dashboard team re-checks links until Dec 2 — keep this link public.

## 0:00–0:25 — Hook (no slides, app on screen)
- Open the live app (local Docker **or** deployed link).
- Say on camera: *“I’m Rahul, Bengaluru. Renters hear promises in Hindi/Kannada, but the agreement is in English. BoliGuard listens and finds the matching clause.”*
- Show the home screen: language = हिन्दी, “Use 3-example demo instead” button.

## 0:25–1:40 — Core flow (the score)
1. **Demo load** — Click “Use 3-example demo instead”. Narration: *“Demo uses synthetic text — no real agreement, no upload.”*
2. **Deposit (Consistent)** — Speak (or tap Sample 1): *“Landlord told me the security deposit is fifty thousand rupees and will be fully returned if there is no damage.”* Reconformation appears → OK. Card shows **Consistent**, quote *“Rs. 50,000 … within 30 days”*, **Page 1**.
3. **Notice (Potentially different)** — Speak a *wrong* number: *“I have to give 1 month notice…”* Card shows **Potentially different** — *You said 1, clause says 2*. Read the quote aloud: *“written notice of 2 months”* (Page 2).
4. **Maintenance** — Sample 3 or speak it. Card shows **Consistent**, quote *“major repairs including water leakage”* (Page 2).
5. **Voice commands** — Say *“explain”* then *“draft clarification”*. Show the copied note: *“Please confirm in writing…”* — BoliGuard doesn’t send it.

## 1:40–2:25 — Privacy & limits (honest)
- Show “Show agreement text” panel. Say: *“PDF is read only in this browser. Scanned PDFs say Cannot verify. This is not legal advice.”*
- Show README on GitHub (public, Docker Compose, no keys, ~1,100 lines own code). Show `docker compose up --build` in terminal.

## 2:25–3:00 — Close
- *“Next: OCR for scanned PDFs, and an LLM re-rank when a key is set. Today it runs offline.”*
- End screen: GitHub URL + live link + hashtag. Keep both links live until Dec 2.

## Shooting checklist (rahulsr8742@gmail.com)

- [ ] Machine ready: `docker compose up --build` → http://localhost:3000 loads (test on incognito)
- [ ] Mic permission allowed for the browser; fallback text box visible
- [ ] All 3 demo cards appear with quote + page; total runtime ≤ 2:50 (trim pauses with cuts)
- [ ] No real names, addresses, or agreement PDFs on screen — synthetic demo only
- [ ] Audio: close mic / quiet room; TTS + narration both audible
- [ ] Upload to YouTube as **Unlisted or Public**, title: *“BoliGuard — Voice promise-to-clause checker (Scaler × Wispr)”*, description includes GitHub + live link + “Built with Wispr Flow · Demo uses synthetic text · Not legal advice”
- [ ] Verify the link plays incognito within 2 minutes of upload; copy URL into the dashboard form (submit is Rahul’s review — do not submit yet)

## Contacts / handoff (do not submit yet)
- Repo: `Rahulrachu/BoliGuard` (public)
- Live link: to be added after Docker test passes
- Pitch deck PDF: separate file (≤10 MB) — see Main for deck build
