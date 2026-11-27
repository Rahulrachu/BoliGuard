"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkExpectation, draftClarification, topicLabel } from "../lib/matcher";
import { FIXTURE_EXPLAIN, FIXTURE_EXPECTATIONS, FIXTURE_PAGES } from "../lib/fixtures";
import {
  LOCALE_LABELS,
  STATUS_HINT,
  STATUS_LABEL,
  type CheckResult,
  type Locale,
  type PdfPage,
} from "../lib/types";

type Recog = {
  lang: string; continuous: boolean; interimResults: boolean;
  start: () => void; stop: () => void;
  onresult: ((e: unknown) => void) | null;
  onerror: ((e: unknown) => void) | null;
};
type RecogCtor = new () => Recog;
function getRecogCtor(): RecogCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return ((w["SpeechRecognition"] || w["webkitSpeechRecognition"]) as RecogCtor) || null;
}

const COMMANDS = ["next","repeat","explain","read clause","correct","draft clarification","clear"] as const;

const TRANSLATIONS: Record<Locale, { title: string; subtitle: string; tap: string; speakPrompt: string; langClass: string }> = {
  "hi-IN": {
    title: "बोलीगार्ड",
    subtitle: "मकान मालिक ने जो कहा — डिपॉजिट, नोटिस या मरम्मत — बोलकर बताइए। हम आपके अंग्रेजी एग्रीमेंट में वही वाक्य ढूंढकर पेज नंबर के साथ दिखाएंगे। यह कानूनी राय नहीं है।",
    tap: "बोलने के लिए दबाएँ", speakPrompt: "सुन रहे हैं… बोलिए", langClass: "lang-hi",
  },
  "kn-IN": {
    title: "ಬೋಳಿಗಾರ್ಡ್",
    subtitle: "ಮನೆ ಮಾಲೀಕ ಏನು ಹೇಳಿದರು — ಠೇವಣಿ, ನೋಟಿಸ್ ಅಥವಾ ದುರಸ್ತಿ — ಹೇಳಿ. ನಿಮ್ಮ ಇಂಗ್ಲಿಷ್ ಒಪ್ಪಂದದಲ್ಲಿ ಅದೇ ವಾಕ್ಯವನ್ನು ಪುಟ ಸಂಖ್ಯೆಯೊಂದಿಗೆ ತೋರಿಸುತ್ತೇವೆ. ಇದು ಕಾನೂನು ಸಲಹೆಯಲ್ಲ.",
    tap: "ಮಾತನಾಡಲು ಒತ್ತಿ", speakPrompt: "ಕೇಳುತ್ತಿದ್ದೇನೆ… ಹೇಳಿ", langClass: "lang-kn",
  },
  "en-IN": {
    title: "BoliGuard",
    subtitle: "Speak what your landlord promised — deposit, notice or maintenance — in Hindi, Kannada or English. We find the exact clause in your English agreement, with page number. This is not legal advice.",
    tap: "Tap to speak", speakPrompt: "Listening… speak now", langClass: "",
  },
};

const STATUS_STYLE: Record<string, { badge: string; dot: string; border: string }> = {
  consistent: { badge: "bg-emerald-700 text-white", dot: "bg-emerald-400", border: "border-emerald-200" },
  potentially_different: { badge: "bg-amber-600 text-white", dot: "bg-amber-300", border: "border-amber-200" },
  not_found: { badge: "bg-zinc-700 text-white", dot: "bg-zinc-300", border: "border-zinc-200" },
  cannot_verify: { badge: "bg-rose-700 text-white", dot: "bg-rose-300", border: "border-rose-200" },
};

function fmtTime(s: number) {
  const m = Math.floor(s / 60); const sec = s % 60;
  return `${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
}

export default function Home() {
  const [locale, setLocale] = useState<Locale>("hi-IN");
  const [expectations, setExpectations] = useState<string[]>([]);
  const [results, setResults] = useState<CheckResult[]>([]);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [usingFixture, setUsingFixture] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [statusLine, setStatusLine] = useState("Ready. Load an agreement or use the demo to begin.");
  const [manualText, setManualText] = useState("");
  const [clarification, setClarification] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [fileName, setFileName] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [copied, setCopied] = useState(false);
  const recogRef = useRef<Recog | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const t = TRANSLATIONS[locale];
  const activePages = usingFixture ? FIXTURE_PAGES : pages;
  const isReady = activePages.length > 0;
  const checkedCount = results.length;

  // session timer starts on first load of agreement
  useEffect(() => {
    if (isReady && !timerRef.current) {
      timerRef.current = setInterval(() => setElapsed((v) => v + 1), 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isReady]);

  // ?demo=1 auto-loads fixture + first sample (for screenshots / YouTube)
  const demoRan = useRef(false);
  useEffect(() => {
    if (demoRan.current) return;
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("demo")) {
      demoRan.current = true;
      setUsingFixture(true);
      setPages(FIXTURE_PAGES);
      setFileName("Demo agreement (synthetic, 3 pages)");
      const exp = FIXTURE_EXPECTATIONS[0];
      setExpectations([exp]);
      const res = checkExpectation(exp, FIXTURE_PAGES, 0);
      setResults([res]);
      setStatusLine(`Checked: ${STATUS_LABEL[res.status]} — ${topicLabel(res.category)}`);
    }
  }, []);

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = locale; u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch { /* optional */ }
  }, [locale]);

  const runCheck = useCallback((exp: string) => {
    const res = checkExpectation(exp, activePages, results.length);
    setResults((prev) => [...prev, res]);
    setStatusLine(`Checked: ${STATUS_LABEL[res.status]} — ${topicLabel(res.category)}`);
    speak(`${STATUS_LABEL[res.status]}. ${res.explanation}`);
    return res;
  }, [activePages, results.length, speak]);

  const handleTranscript = useCallback((raw: string) => {
    const text = raw.trim(); if (!text) return;
    const lower = text.toLowerCase();
    if (lower.includes("clear")) {
      setExpectations([]); setResults([]); setClarification(""); setPending(null);
      setStatusLine("Cleared."); speak("Cleared."); return;
    }
    if (lower.includes("repeat")) {
      const last = results[results.length - 1];
      if (last) { speak(`Last check: ${STATUS_LABEL[last.status]}. ${last.explanation}`); setStatusLine("Repeated last result."); }
      else setStatusLine("Nothing to repeat yet.");
      return;
    }
    if (lower.includes("read clause")) {
      const last = results[results.length - 1];
      if (last?.quote) { speak(`Page ${last.page}. ${last.quote}`); setStatusLine(`Reading clause on page ${last.page}.`); }
      else { setStatusLine("No clause to read for the last check."); speak("No clause found for the last check."); }
      return;
    }
    if (lower.includes("explain")) {
      const last = results[results.length - 1];
      const expl = (last ? FIXTURE_EXPLAIN[last.category] : undefined) ?? "We compared your words with the agreement text. Numbers and negation matter most. Read the quote yourself before deciding.";
      speak(expl); setStatusLine("Explanation spoken."); return;
    }
    if (lower.includes("draft clarification")) {
      const last = results[results.length - 1];
      if (last) { setClarification(draftClarification(last)); speak("Clarification draft ready below."); setStatusLine("Clarification draft ready."); }
      else setStatusLine("Check something first, then draft clarification.");
      return;
    }
    if (lower.includes("correct")) { setStatusLine("Tap to speak again — say the correct expectation."); speak("Say the correct expectation."); return; }
    if (lower === "next") { setStatusLine("Say the next expectation."); speak("Say the next expectation."); return; }

    // Reconfirm inline (no window.confirm) when amounts / negation present
    const needsConfirm = /\d/.test(text) || /not|no |never|नहीं|मत|ಇಲ್ಲ|ಅಲ್ಲ/.test(lower) || /fifty|two months|fifty thousand/.test(lower);
    if (needsConfirm) { setPending(text); setStatusLine("Please confirm the amount / negation below before we check."); return; }

    setExpectations((prev) => [...prev, text]);
    setTranscript(text);
    runCheck(text);
  }, [results, runCheck, speak]);

  const startListening = useCallback(() => {
    const Ctor = getRecogCtor();
    if (!Ctor) { setStatusLine("Voice input is not supported in this browser. Type below instead."); return; }
    if (listening) { try { recogRef.current?.stop(); } catch {} setListening(false); return; }
    const r = new Ctor();
    r.lang = locale; r.continuous = false; r.interimResults = true;
    let handled = false;
    r.onresult = (e: unknown) => {
      const ev = e as { results: ArrayLike<{ 0: { transcript: string } }> };
      const parts: string[] = [];
      for (let i = 0; i < ev.results.length; i++) parts.push(ev.results[i][0].transcript);
      const final = parts.join(" ").trim();
      setTranscript(final); setStatusLine(t.speakPrompt);
      if (final.length > 8 && !handled) { handled = true; r.stop(); setListening(false); handleTranscript(final); }
    };
    r.onerror = () => { setListening(false); setStatusLine("Mic error. Try again or type below."); };
    recogRef.current = r; setListening(true); setTranscript(""); setStatusLine(t.speakPrompt);
    try { r.start(); } catch { setListening(false); setStatusLine("Could not start mic. Check permission, or type below."); }
  }, [locale, listening, t, handleTranscript]);

  useEffect(() => () => { try { recogRef.current?.stop(); } catch {} }, []);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name); setUsingFixture(false);
    setStatusLine("Reading PDF… (stays on this device, not uploaded)");
    try {
      const buf = await file.arrayBuffer();
      const pdfjs = await import("pdfjs-dist");
      (pdfjs as unknown as { GlobalWorkerOptions: { workerSrc: string } }).GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const doc = await pdfjs.getDocument({ data: buf }).promise;
      const out: PdfPage[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        const text = tc.items.map((it) => ("str" in it ? String(it.str) : "")).join(" ");
        out.push({ page: i, text });
      }
      setPages(out);
      const readable = out.filter((p) => p.text.trim().length > 40).length;
      setStatusLine(`PDF loaded: ${out.length} page(s), ${readable} readable. Now speak an expectation.`);
    } catch {
      setStatusLine("Could not read this PDF (scanned image PDFs need OCR). Try the 3-example demo, or type expectations manually.");
    }
  }

  function loadFixture() {
    setUsingFixture(true); setPages(FIXTURE_PAGES); setFileName("Demo agreement (synthetic, 3 pages)");
    setStatusLine("Demo loaded: 3 sample expectations. Tap a sample, or speak. Session timer started.");
  }
  function addManual() {
    const v = manualText.trim(); if (!v) return;
    setManualText("");
    const needsConfirm = /\d/.test(v) || /not|no |never|नहीं|मत|ಇಲ್ಲ|ಅಲ್ಲ/.test(v.toLowerCase());
    if (needsConfirm) { setPending(v); return; }
    setExpectations((p) => [...p, v]); runCheck(v);
  }
  function confirmPending() {
    if (!pending) return;
    setExpectations((p) => [...p, pending]); runCheck(pending); setPending(null);
  }
  function loadSample(n: number) {
    const exp = FIXTURE_EXPECTATIONS[n]; if (!exp) return;
    setExpectations((p) => [...p, exp]); runCheck(exp);
  }
  function repeatResult(r: CheckResult) { speak(`Page ${r.page ?? "?"}. ${r.quote ?? "No quote."}`); }

  // Clause search (extra feature)
  const searchHits = useMemo(() => {
    const q = search.trim().toLowerCase(); if (q.length < 3) return [] as { page: number; text: string }[];
    const hits: { page: number; text: string }[] = [];
    for (const p of activePages) {
      const idx = p.text.toLowerCase().indexOf(q);
      if (idx >= 0) hits.push({ page: p.page, text: p.text.slice(Math.max(0, idx - 90), idx + q.length + 90) });
    }
    return hits.slice(0, 6);
  }, [search, activePages]);

  function downloadText(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }
  function exportSummary() {
    const lines = [
      `BoliGuard session summary — ${new Date().toLocaleString()}`,
      `Agreement: ${fileName || "none"} · Pages: ${activePages.length} · Time: ${fmtTime(elapsed)}`,
      `Checked: ${results.length}`,
      "",
      ...results.map((r, i) => `${i+1}. [${STATUS_LABEL[r.status]}] ${topicLabel(r.category)} (page ${r.page ?? "?"})\n   You said: ${r.expectation}\n   Clause: ${r.quote ?? "—"}\n   Note: ${r.explanation}`),
      "", clarification ? `Clarification draft:\n${clarification}` : "No clarification draft.",
      "", "This is not legal advice. Synthetic demo text only.",
    ];
    downloadText("boliguard-session.txt", lines.join("\n"));
    setStatusLine("Session summary downloaded.");
  }
  function copyClarification() {
    void navigator.clipboard?.writeText(clarification);
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  }

  const topicCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of results) m[r.status] = (m[r.status] ?? 0) + 1;
    return m;
  }, [results]);

  return (
    <main className="min-h-screen">
      {/* Top bar */}
      <header className="border-b border-[#e7e0d1] bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0f766e] text-white text-sm font-bold">बो</span>
            <span className="font-semibold tracking-tight">BoliGuard</span>
            <span className="hidden sm:inline text-xs text-zinc-500">Voice promise-to-clause checker</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="hidden md:inline rounded-full border border-[#e7e0d1] bg-[#faf7f0] px-2.5 py-1 text-zinc-600">Scaler × Wispr Flow · Round 2</span>
            <span className="rounded-full bg-zinc-900 text-white px-2.5 py-1 font-medium tabular-nums" title="Session time">{fmtTime(elapsed)}</span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10">
        {/* Hero */}
        <section className="rise">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0f766e]">For first-time renters in Bengaluru</p>
              <h1 className={`mt-2 text-4xl sm:text-5xl font-bold tracking-tight leading-[1.05] ${t.langClass}`}>{t.title}</h1>
              <p className={`mt-3 text-base sm:text-lg leading-relaxed text-zinc-600 ${t.langClass}`}>{t.subtitle}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-emerald-50 ring-1 ring-emerald-200 px-3 py-1.5 text-emerald-900">PDF stays on this device</span>
                <span className="rounded-full bg-zinc-100 ring-1 ring-zinc-200 px-3 py-1.5 text-zinc-700">Not legal advice · never “safe to sign”</span>
                <span className="rounded-full bg-amber-50 ring-1 ring-amber-200 px-3 py-1.5 text-amber-900">Demo uses synthetic text</span>
              </div>
            </div>
            {/* Language segmented control */}
            <div className="rounded-2xl border border-[#e7e0d1] bg-white p-1.5 flex gap-1 shadow-sm">
              {(Object.keys(LOCALE_LABELS) as Locale[]).map((l) => (
                <button key={l} onClick={() => setLocale(l)}
                  className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${locale === l ? "bg-[#0f766e] text-white shadow" : "text-zinc-600 hover:bg-zinc-50"}`}>
                  {l === "hi-IN" ? "हिन्दी" : l === "kn-IN" ? "ಕನ್ನಡ" : "English"}
                </button>
              ))}
            </div>
          </div>

          {/* Steps */}
          <ol className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] sm:text-xs font-semibold text-zinc-500">
            {["1 · Agreement","2 · Speak","3 · Read quote + page"].map((s, i) => (
              <li key={s} className={`rounded-xl border px-2 py-2.5 ${i === 0 && isReady ? "border-emerald-300 bg-emerald-50 text-emerald-900" : i === 1 && listening ? "border-amber-300 bg-amber-50 text-amber-900" : "border-[#e7e0d1] bg-white"}`}>{s}</li>
            ))}
          </ol>
        </section>

        <div className="mt-6 grid gap-5 lg:grid-cols-[380px_1fr] items-start">
          {/* Left: agreement + voice (sticky on desktop) */}
          <div className="space-y-5 lg:sticky lg:top-20">
            <section className="rounded-2xl border border-[#e7e0d1] bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold">Agreement</h2>
              <label className="mt-3 block cursor-pointer rounded-xl bg-zinc-900 px-4 py-3.5 text-center text-sm font-semibold text-white hover:bg-zinc-700 transition">
                Upload English agreement PDF
                <input type="file" accept="application/pdf" className="hidden" onChange={(e) => void handleFile(e.target.files?.[0])} />
              </label>
              <button onClick={loadFixture} className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3.5 text-sm font-semibold hover:bg-zinc-50 transition">
                Use 3-example demo instead
              </button>
              {fileName && <p className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600 break-words">Loaded: {fileName} · {activePages.length} pages</p>}
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">Read only in browser memory. Nothing is uploaded or saved.</p>

              {/* Clause search */}
              <div className="mt-4 border-t border-zinc-100 pt-4">
                <label className="text-xs font-bold uppercase tracking-wide text-zinc-500">Search clauses</label>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder='Try "deposit" or "2 months"'
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0f766e]/30" />
                {search.trim().length >= 3 && (
                  <div className="mt-2 space-y-2">
                    {searchHits.length === 0 && <p className="text-xs text-zinc-500">No match in readable text.</p>}
                    {searchHits.map((h, i) => (
                      <div key={i} className="rounded-lg bg-amber-50 ring-1 ring-amber-100 p-3 text-xs leading-relaxed">
                        <span className="font-bold text-amber-800">Page {h.page}</span> — …{h.text}…
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl bg-[#0f766e] text-white p-5 shadow-sm">
              <h2 className="text-sm font-bold">Speak what was promised</h2>
              <div className="mt-4 flex justify-center">
                <div className="relative">
                  {listening && <span className="mic-pulse absolute inset-0 rounded-full bg-white/40" />}
                  <button onClick={startListening} aria-label={listening ? "Stop listening" : t.tap}
                    className={`relative h-20 w-20 rounded-full text-3xl shadow-lg transition ${listening ? "bg-red-600 hover:bg-red-500" : "bg-white text-[#0f766e] hover:scale-105"}`}>
                    {listening ? (
                      <span className="text-xl font-bold">■</span>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="currentColor" className="mx-auto h-8 w-8" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2z"/></svg>
                    )}
                  </button>
                </div>
              </div>
              <p className="mt-4 text-center text-sm font-semibold min-h-6">{listening ? t.speakPrompt : t.tap}</p>
              <p className="mt-1 min-h-10 text-center text-sm text-white/85 leading-relaxed break-words">{transcript || statusLine}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {COMMANDS.map((c) => <span key={c} className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium">“{c}”</span>)}
              </div>
              <div className="mt-4 flex gap-2">
                <input value={manualText} onChange={(e) => setManualText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addManual()}
                  placeholder="No mic? Type the promise here" className="flex-1 min-w-0 rounded-lg bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none" />
                <button onClick={addManual} className="shrink-0 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700">Check</button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-white/70">Works in Hindi, Kannada or English. Amounts &amp; “not” are confirmed here before checking — no popups.</p>
            </section>

            {/* Inline reconfirm */}
            {pending && (
              <section className="rise rounded-2xl border-2 border-amber-400 bg-amber-50 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-amber-900">Confirm before checking</h3>
                <p className="mt-2 text-sm leading-relaxed text-amber-900">You said: <span className="font-semibold">“{pending}”</span></p>
                <p className="mt-1 text-xs text-amber-800">We detected a number or negation. Check it exactly as spoken?</p>
                <div className="mt-3 flex gap-2">
                  <button onClick={confirmPending} className="flex-1 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-500">Yes, check this</button>
                  <button onClick={() => { setPending(null); setStatusLine("Not checked — please speak again."); speak("Please speak again."); }} className="flex-1 rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-sm font-semibold text-amber-900">Say again</button>
                </div>
              </section>
            )}

            {usingFixture && (
              <section className="rounded-2xl border border-[#e7e0d1] bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold">Demo samples</h3>
                <p className="text-xs text-zinc-500 mt-1">Tap to check without a mic — full text shown, no mocking.</p>
                <div className="mt-3 space-y-2">
                  {FIXTURE_EXPECTATIONS.map((e, i) => (
                    <button key={e} onClick={() => loadSample(i)} className="w-full text-left rounded-xl bg-zinc-50 ring-1 ring-zinc-200 p-3 text-xs leading-relaxed hover:ring-[#0f766e] transition">
                      <span className="font-bold text-[#0f766e]">Sample {i+1}</span> — {e}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right: results */}
          <div className="space-y-5 min-w-0">
            {!isReady && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm leading-relaxed text-blue-900">
                <strong>Start here:</strong> load an agreement or tap <em>Use 3-example demo instead</em>, then speak your first expectation. Demo flow: upload → speak deposit → see <em>Consistent</em> with quote + page.
              </div>
            )}

            {/* Session summary bar */}
            {(checkedCount > 0 || isReady) && (
              <section className="rounded-2xl border border-[#e7e0d1] bg-white p-4 shadow-sm flex flex-wrap items-center gap-3">
                <div className="text-sm"><span className="font-bold">{checkedCount}</span> <span className="text-zinc-500">checked</span></div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {Object.entries(topicCounts).map(([k, v]) => <span key={k} className="rounded-full bg-zinc-100 px-2 py-1 font-medium">{STATUS_LABEL[k as keyof typeof STATUS_LABEL]} × {v}</span>)}
                </div>
                <div className="ml-auto flex gap-2">
                  <button onClick={exportSummary} className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700">Export session (.txt)</button>
                  {checkedCount > 0 && <button onClick={() => { setResults([]); setExpectations([]); }} className="text-xs font-medium text-zinc-500 underline px-1">clear all</button>}
                </div>
              </section>
            )}

            {expectations.length > 0 && (
              <section className="rounded-2xl border border-[#e7e0d1] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold">You said ({expectations.length})</h2>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-700">
                  {expectations.map((e, i) => <li key={`${e}-${i}`}>{e}</li>)}
                </ol>
              </section>
            )}

            <div className="space-y-4">
              {results.map((r) => {
                const st = STATUS_STYLE[r.status];
                return (
                  <article key={r.id} className={`rise rounded-2xl border ${st.border} bg-white p-5 shadow-sm`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${st.badge}`}><span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />{STATUS_LABEL[r.status]}</span>
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700">{topicLabel(r.category)}</span>
                      {r.page && <span className="text-xs text-zinc-500">Page {r.page}</span>}
                      {r.needsReconfirm && <span className="rounded-full bg-red-100 px-2 py-1 text-[11px] font-bold text-red-900">Check numbers again</span>}
                    </div>
                    <p className="mt-3 rounded-xl bg-zinc-50 p-3.5 text-sm leading-relaxed"><span className="font-bold">You said: </span>{r.expectation}</p>
                    {r.quote ? (
                      <blockquote className="mt-3 border-l-4 border-[#0f766e] bg-emerald-50/60 p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[#0f766e]">Agreement says · page {r.page}</p>
                        <p className="mt-1 text-sm leading-relaxed">“{r.quote}”</p>
                        {(r.spokenNumbers.length > 0 || r.clauseNumbers.length > 0) && (
                          <p className="mt-2 text-xs text-zinc-600">Numbers — you: {r.spokenNumbers.join(", ") || "—"} · clause: {r.clauseNumbers.join(", ") || "—"}{r.negationSpoken || r.negationClause ? ` · Negation — you: ${r.negationSpoken ? "yes" : "no"} · clause: ${r.negationClause ? "yes" : "no"}` : ""}</p>
                        )}
                      </blockquote>
                    ) : <p className="mt-3 text-sm italic text-zinc-500">No matching quote found.</p>}
                    <p className="mt-3 text-sm leading-relaxed text-zinc-700">{r.explanation}</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500">{STATUS_HINT[r.status]} Not legal advice — never a “safe to sign” judgment.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button onClick={() => repeatResult(r)} className="rounded-full border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-zinc-50">▶ Read clause</button>
                      <button onClick={() => speak(FIXTURE_EXPLAIN[r.category] ?? "We compared your words with the text. Read the quote yourself.")} className="rounded-full border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-zinc-50">Explain</button>
                      <button onClick={() => setClarification(draftClarification(r))} className="rounded-full border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-zinc-50">Draft clarification</button>
                    </div>
                  </article>
                );
              })}
            </div>

            {clarification && (
              <section className="rounded-2xl border border-[#e7e0d1] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold">Clarification draft</h2>
                <p className="mt-1 text-xs text-zinc-500">Copy this to ask the landlord in writing. BoliGuard does not send it.</p>
                <textarea value={clarification} onChange={(e) => setClarification(e.target.value)} rows={5} className="mt-3 w-full rounded-xl border border-zinc-300 p-3.5 text-sm leading-relaxed" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={copyClarification} className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white">{copied ? "Copied ✓" : "Copy draft"}</button>
                  <button onClick={() => downloadText("boliguard-clarification.txt", clarification)} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold hover:bg-zinc-50">Download .txt</button>
                </div>
              </section>
            )}

            {activePages.length > 0 && (
              <section className="rounded-2xl border border-[#e7e0d1] bg-white p-5 shadow-sm">
                <button onClick={() => setShowRaw((v) => !v)} className="text-sm font-bold underline">{showRaw ? "Hide" : "Show"} agreement text ({activePages.length} pages)</button>
                {showRaw && (
                  <div className="mt-3 max-h-72 space-y-3 overflow-auto text-xs leading-relaxed text-zinc-600">
                    {activePages.map((p) => (
                      <div key={p.page} className="rounded-xl bg-zinc-50 p-3.5"><p className="font-bold text-zinc-900">Page {p.page}</p><p className="whitespace-pre-wrap mt-1">{p.text}</p></div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <footer className="rounded-2xl border border-[#e7e0d1] bg-white p-5 text-xs leading-relaxed text-zinc-500">
              <p><strong className="text-zinc-800">BoliGuard</strong> compares spoken recollection (Hindi / Kannada / English) with an uploaded English agreement on deposit, notice and maintenance only, showing exact quote + page. No legal advice, no “safe to sign” judgment. Demo is synthetic; your PDF never leaves this browser tab.</p>
              <p className="mt-2">Built by voice with Wispr Flow for Scaler × Wispr Flow Round 2 · Public Docker repo · Karnataka. Scanned PDFs → <em>Cannot verify</em> (OCR is next).</p>
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
