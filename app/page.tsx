"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  checkExpectation,
  draftClarification,
  topicLabel,
} from "../lib/matcher";
import {
  FIXTURE_EXPLAIN,
  FIXTURE_EXPECTATIONS,
  FIXTURE_PAGES,
} from "../lib/fixtures";
import {
  LOCALE_LABELS,
  STATUS_HINT,
  STATUS_LABEL,
  type CheckResult,
  type Locale,
  type PdfPage,
} from "../lib/types";

type Recog = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: unknown) => void) | null;
  onerror: ((e: unknown) => void) | null;
};

type RecogCtor = new () => Recog;

function getRecogCtor(): RecogCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return ((w["SpeechRecognition"] ||
    w["webkitSpeechRecognition"]) as RecogCtor) || null;
}

const COMMANDS = [
  "next",
  "repeat",
  "explain",
  "read clause",
  "correct",
  "draft clarification",
  "clear",
] as const;

const TRANSLATIONS: Record<
  Locale,
  { title: string; subtitle: string; tap: string; speakPrompt: string }
> = {
  "hi-IN": {
    title: "बोलीगार्ड",
    subtitle:
      "मकान मालिक ने जो कहा, बोलकर बताइए — हम एग्रीमेंट का वाक्य ढूंढकर दिखाएंगे। यह कानूनी राय नहीं है।",
    tap: "बोलने के लिए दबाएँ",
    speakPrompt: "अब बोलिए…",
  },
  "kn-IN": {
    title: "ಬೋಳಿಗಾರ್ಡ್",
    subtitle:
      "ಮನೆ ಮಾಲೀಕ ಏನು ಹೇಳಿದರು, ಹೇಳಿ — ಒಪ್ಪಂದದ ವಾಕ್ಯವನ್ನು ಹುಡುಕಿ ತೋರಿಸುತ್ತೇವೆ. ಇದು ಕಾನೂನು ಸಲಹೆಯಲ್ಲ.",
    tap: "ಮಾತನಾಡಲು ಒತ್ತಿ",
    speakPrompt: "ಈಗ ಹೇಳಿ…",
  },
  "en-IN": {
    title: "BoliGuard",
    subtitle:
      "Speak what your landlord promised in Hindi, Kannada or English. We find the matching clause in your English agreement. This is not legal advice.",
    tap: "Tap to speak",
    speakPrompt: "Listening…",
  },
};

export default function Home() {
  const [locale, setLocale] = useState<Locale>("hi-IN");
  const [expectations, setExpectations] = useState<string[]>([]);
  const [results, setResults] = useState<CheckResult[]>([]);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [usingFixture, setUsingFixture] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [statusLine, setStatusLine] = useState("Ready.");
  const [manualText, setManualText] = useState("");
  const [clarification, setClarification] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [fileName, setFileName] = useState("");
  const recogRef = useRef<Recog | null>(null);

  const t = TRANSLATIONS[locale];

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window))
        return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = locale;
        u.rate = 0.95;
        window.speechSynthesis.speak(u);
      } catch {
        /* audio is optional */
      }
    },
    [locale],
  );

  const runCheck = useCallback(
    (exp: string) => {
      const activePages = usingFixture ? FIXTURE_PAGES : pages;
      const res = checkExpectation(exp, activePages, results.length);
      setResults((prev) => [...prev, res]);
      setStatusLine(
        `Checked: ${STATUS_LABEL[res.status]} — ${topicLabel(res.category)}`,
      );
      speak(`${STATUS_LABEL[res.status]}. ${res.explanation}`);
      return res;
    },
    [pages, usingFixture, results.length, speak],
  );

  const handleTranscript = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      const lower = text.toLowerCase();

      if (lower.includes("clear")) {
        setExpectations([]);
        setResults([]);
        setClarification("");
        setStatusLine("Cleared.");
        speak("Cleared.");
        return;
      }
      if (lower.includes("repeat")) {
        const last = results[results.length - 1];
        if (last) {
          speak(
            `Last check: ${STATUS_LABEL[last.status]}. ${last.explanation}`,
          );
          setStatusLine("Repeated last result.");
        } else {
          setStatusLine("Nothing to repeat yet.");
        }
        return;
      }
      if (lower.includes("read clause")) {
        const last = results[results.length - 1];
        if (last?.quote) {
          speak(`Page ${last.page}. ${last.quote}`);
          setStatusLine(`Reading clause on page ${last.page}.`);
        } else {
          setStatusLine("No clause to read for the last check.");
          speak("No clause found for the last check.");
        }
        return;
      }
      if (lower.includes("explain")) {
        const last = results[results.length - 1];
        const topic = last?.category ?? "other";
        const expl =
          (last ? FIXTURE_EXPLAIN[topic] : undefined) ??
          "We compared your words with the agreement text. Numbers and negation matter most. Read the quote yourself before deciding.";
        speak(expl);
        setStatusLine("Explanation spoken.");
        return;
      }
      if (lower.includes("draft clarification")) {
        const last = results[results.length - 1];
        if (last) {
          const draft = draftClarification(last);
          setClarification(draft);
          speak("Clarification draft ready below.");
          setStatusLine("Clarification draft ready.");
        } else {
          setStatusLine("Check something first, then draft clarification.");
        }
        return;
      }
      if (lower.includes("correct")) {
        setStatusLine("Tap to speak again — say the correct expectation.");
        speak("Say the correct expectation.");
        return;
      }
      if (lower === "next") {
        setStatusLine("Say the next expectation.");
        speak("Say the next expectation.");
        return;
      }

      // Otherwise treat as a new expectation. If it contains a number or
      // negation, explicitly reconfirm before checking.
      const needsConfirm =
        /\d/.test(text) ||
        /not|no |never|नहीं|मत|ಇಲ್ಲ|ಅಲ್ಲ/.test(lower);
      if (needsConfirm) {
        const ok = window.confirm(
          `You said: "${text}"\n\nTap OK to check this exact amount / negation, Cancel to say again.`,
        );
        if (!ok) {
          setStatusLine("Not checked — please speak again.");
          speak("Please speak again.");
          return;
        }
      }
      setExpectations((prev) => [...prev, text]);
      setTranscript(text);
      runCheck(text);
    },
    [results, runCheck, speak],
  );

  const startListening = useCallback(() => {
    const Ctor = getRecogCtor();
    if (!Ctor) {
      setStatusLine(
        "Voice input is not supported in this browser. Type below instead.",
      );
      return;
    }
    if (listening) {
      try {
        recogRef.current?.stop();
      } catch {
        /* noop */
      }
      setListening(false);
      return;
    }
    const r = new Ctor();
    r.lang = locale;
    r.continuous = false;
    r.interimResults = true;
    r.onresult = (e: unknown) => {
      const ev = e as {
        results: ArrayLike<{ 0: { transcript: string } }>;
      };
      const parts: string[] = [];
      for (let i = 0; i < ev.results.length; i++) {
        parts.push(ev.results[i][0].transcript);
      }
      const final = parts.join(" ").trim();
      setTranscript(final);
      setStatusLine(t.speakPrompt);
      // run on final pause — simple heuristic: if transcript looks complete
      // user taps again or we auto-run after short pause via click outside.
      // Here we run immediately for demo flow.
      if (final.length > 8) {
        // debounce by only handling once per recognition session
        r.stop();
        setListening(false);
        handleTranscript(final);
      }
    };
    r.onerror = () => {
      setListening(false);
      setStatusLine("Mic error. Try again or type below.");
    };
    recogRef.current = r;
    setListening(true);
    setTranscript("");
    setStatusLine(t.speakPrompt);
    try {
      r.start();
    } catch {
      setListening(false);
      setStatusLine("Could not start mic. Check permission, or type below.");
    }
  }, [locale, listening, t, handleTranscript]);

  useEffect(() => {
    return () => {
      try {
        recogRef.current?.stop();
      } catch {
        /* noop */
      }
    };
  }, []);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setUsingFixture(false);
    setStatusLine("Reading PDF… (stays on this device, not uploaded)");
    try {
      const buf = await file.arrayBuffer();
      const pdfjs = await import("pdfjs-dist");
      // Worker served from public/ to avoid bundling import.meta in Terser.
      (pdfjs as unknown as { GlobalWorkerOptions: { workerSrc: string } })
        .GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const doc = await pdfjs.getDocument({ data: buf }).promise;
      const out: PdfPage[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        const text = tc.items
          .map((it) => ("str" in it ? String(it.str) : ""))
          .join(" ");
        out.push({ page: i, text });
      }
      setPages(out);
      const readable = out.filter((p) => p.text.trim().length > 40).length;
      setStatusLine(
        `PDF loaded: ${out.length} page(s), ${readable} readable. Now speak an expectation.`,
      );
    } catch (err) {
      setStatusLine(
        "Could not read this PDF (scanned image PDFs need OCR). Try the 3-example demo, or type expectations manually.",
      );
      void err;
    }
  }

  function loadFixture() {
    setUsingFixture(true);
    setPages(FIXTURE_PAGES);
    setFileName("Demo agreement (synthetic, 3 pages)");
    setStatusLine(
      "Demo loaded: 3 sample expectations. Tap to speak, or use the sample buttons.",
    );
  }

  function addManual() {
    const v = manualText.trim();
    if (!v) return;
    setExpectations((p) => [...p, v]);
    setManualText("");
    runCheck(v);
  }

  function loadSample(n: number) {
    const exp = FIXTURE_EXPECTATIONS[n];
    if (!exp) return;
    setExpectations((p) => [...p, exp]);
    runCheck(exp);
  }

  function repeatResult(r: CheckResult) {
    speak(`Page ${r.page ?? "?"}. ${r.quote ?? "No quote."}`);
  }

  const activePages = usingFixture ? FIXTURE_PAGES : pages;
  const isReady = activePages.length > 0;

  return (
    <main className="min-h-screen bg-[#f7f5ef] text-zinc-900">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        {/* Header */}
        <header className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">
                Scaler × Wispr • Round 2 • BoliGuard
              </p>
              <h1 className="mt-1 text-3xl font-bold sm:text-4xl">
                {t.title}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-base">
                {t.subtitle}
              </p>
            </div>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Voice language</span>
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2"
              >
                {(Object.keys(LOCALE_LABELS) as Locale[]).map((l) => (
                  <option key={l} value={l}>
                    {LOCALE_LABELS[l]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Step 1: agreement */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4">
              <p className="text-sm font-semibold">1. Choose agreement</p>
              <label className="mt-3 block cursor-pointer rounded-lg bg-zinc-900 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-zinc-700">
                Upload English agreement PDF
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => void handleFile(e.target.files?.[0])}
                />
              </label>
              <button
                onClick={loadFixture}
                className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold hover:bg-zinc-100"
              >
                Use 3-example demo instead
              </button>
              {fileName && (
                <p className="mt-2 text-xs text-zinc-500">
                  Loaded: {fileName} · Pages: {activePages.length}
                </p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                Your PDF is read only on this device (browser memory). Nothing
                is uploaded or saved.
              </p>
            </div>

            {/* Step 2: speak */}
            <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
              <p className="text-sm font-semibold">2. Speak what was promised</p>
              <button
                onClick={startListening}
                className={`mt-3 w-full rounded-full py-4 text-lg font-bold text-white shadow ${
                  listening
                    ? "bg-red-600 hover:bg-red-500"
                    : "bg-amber-600 hover:bg-amber-500"
                }`}
              >
                {listening ? "■ Listening — tap to stop" : `🎙 ${t.tap}`}
              </button>
              <p className="mt-2 min-h-6 text-sm text-zinc-700">
                {transcript || statusLine}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Works in Hindi, Kannada or English. Amounts &amp; “not”
                are reconfirmed before checking.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {COMMANDS.map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-white px-2 py-1 text-[11px] font-medium ring-1 ring-zinc-200"
                  >
                    “{c}”
                  </span>
                ))}
              </div>
            </div>
          </div>

          {!isReady && (
            <p className="mt-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900 ring-1 ring-blue-200">
              Load an agreement (or demo) above, then speak your first
              expectation. Demo flow: upload → speak deposit → hear
              “Consistent” with quote + page.
            </p>
          )}

          {/* Manual fallback */}
          <div className="mt-4 flex gap-2">
            <input
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addManual()}
              placeholder="No mic? Type the promise here, e.g. deposit is 50,000"
              className="flex-1 rounded-lg border border-zinc-300 px-3 py-2.5 text-sm"
            />
            <button
              onClick={addManual}
              className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
            >
              Check
            </button>
          </div>

          {usingFixture && (
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="w-full text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Demo samples (tap to check without mic):
              </span>
              {FIXTURE_EXPECTATIONS.map((e, i) => (
                <button
                  key={e}
                  onClick={() => loadSample(i)}
                  className="rounded-full bg-white px-3 py-1.5 text-xs ring-1 ring-zinc-300 hover:ring-zinc-500"
                >
                  Sample {i + 1}
                </button>
              ))}
            </div>
          )}
        </header>

        {/* Expectations */}
        {expectations.length > 0 && (
          <section className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="text-base font-bold">
              You said ({expectations.length})
            </h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-700">
              {expectations.map((e, i) => (
                <li key={`${e}-${i}`}>{e}</li>
              ))}
            </ol>
          </section>
        )}

        {/* Results */}
        {results.length > 0 && (
          <section className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                Checked ({results.length})
              </h2>
              <button
                onClick={() => {
                  setResults([]);
                  setExpectations([]);
                }}
                className="text-xs font-medium text-zinc-500 underline"
              >
                clear all
              </button>
            </div>
            {results.map((r) => (
              <article
                key={r.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      r.status === "consistent"
                        ? "bg-emerald-100 text-emerald-900"
                        : r.status === "potentially_different"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-zinc-100 text-zinc-800"
                    }`}
                  >
                    {STATUS_LABEL[r.status]}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium">
                    {topicLabel(r.category)}
                  </span>
                  {r.needsReconfirm && (
                    <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-bold text-red-900">
                      Check numbers again
                    </span>
                  )}
                </div>

                <p className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm">
                  <span className="font-semibold">You said: </span>
                  {r.expectation}
                </p>

                {r.quote ? (
                  <blockquote className="mt-3 border-l-4 border-amber-500 bg-amber-50 p-3 text-sm">
                    <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
                      Agreement says (page {r.page})
                    </p>
                    <p className="mt-1 leading-relaxed">“{r.quote}”</p>
                  </blockquote>
                ) : (
                  <p className="mt-3 text-sm italic text-zinc-500">
                    No matching quote found.
                  </p>
                )}

                <p className="mt-3 text-sm leading-relaxed text-zinc-700">
                  {r.explanation}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  {STATUS_HINT[r.status]} This is not legal advice and never
                  a “safe to sign” judgment.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => repeatResult(r)}
                    className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50"
                  >
                    read clause
                  </button>
                  <button
                    onClick={() =>
                      speak(
                        FIXTURE_EXPLAIN[r.category] ??
                          "We compared your words with the text. Read the quote yourself.",
                      )
                    }
                    className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50"
                  >
                    explain
                  </button>
                  <button
                    onClick={() => {
                      setClarification(draftClarification(r));
                    }}
                    className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50"
                  >
                    draft clarification
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        {/* Clarification */}
        {clarification && (
          <section className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="text-base font-bold">Clarification draft</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Copy this to ask the landlord in writing. BoliGuard does not
              send it.
            </p>
            <textarea
              value={clarification}
              onChange={(e) => setClarification(e.target.value)}
              rows={5}
              className="mt-3 w-full rounded-lg border border-zinc-300 p-3 text-sm leading-relaxed"
            />
            <button
              onClick={() => {
                void navigator.clipboard?.writeText(clarification);
                setStatusLine("Copied clarification draft.");
              }}
              className="mt-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Copy draft
            </button>
          </section>
        )}

        {/* Raw text (debug) */}
        {activePages.length > 0 && (
          <section className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5">
            <button
              onClick={() => setShowRaw((v) => !v)}
              className="text-sm font-semibold underline"
            >
              {showRaw ? "Hide" : "Show"} agreement text ({activePages.length}{" "}
              pages)
            </button>
            {showRaw && (
              <div className="mt-3 max-h-64 space-y-3 overflow-auto text-xs leading-relaxed text-zinc-600">
                {activePages.map((p) => (
                  <div key={p.page} className="rounded-lg bg-zinc-50 p-3">
                    <p className="font-bold text-zinc-900">
                      Page {p.page}
                    </p>
                    <p className="whitespace-pre-wrap">{p.text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <footer className="mt-8 border-t border-zinc-200 pt-5 text-xs leading-relaxed text-zinc-500">
          <p>
            <strong>BoliGuard</strong> is a voice-first helper for first-time
            renters in Bengaluru. It compares spoken recollection (Hindi /
            Kannada / English) with an uploaded English agreement on deposit,
            notice and maintenance only, showing the exact quote and page.
            It does not provide legal advice and does not say an agreement is
            fair or safe. Demo uses synthetic text; your PDF never leaves
            this browser tab.
          </p>
          <p className="mt-2">
            Built by voice with Wispr Flow for Scaler × Wispr Flow Round 2.
            Repo: public, Docker-first. See README for run steps.
          </p>
        </footer>
      </div>
    </main>
  );
}
