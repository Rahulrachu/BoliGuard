// BoliGuard rule-based matcher — no LLM key required.
// Intentionally simple and explainable: find the closest clause, compare
// numbers (₹ amounts, months, days) and negation, then report a status.
// It never judges legality or "safe to sign". It only shows text.

import type {
  Category,
  CheckResult,
  CheckStatus,
  ClauseHit,
  PdfPage,
} from "./types";

const DEPOSIT_WORDS = [
  "deposit",
  "security deposit",
  "security amount",
  "advance",
  "rent advance",
  "बयाना",
  "जमा",
  "डिपॉजिट",
  "जमा राशि",
  "ಷಿಕ್ಷಣ",
  "ಠೇವಣಿ",
  "ಅಡ್ವಾನ್ಸ್",
  "ಜಮಾ",
  "ಗೃಹಾಂಬೆಗರ್",
  "ಮನೆ ಬಾಡಿಗೆ",
];

const NOTICE_WORDS = [
  "notice",
  "notice period",
  "termination",
  "vacate",
  "leave",
  "नोटिस",
  "खाली",
  "नोटिस अवधि",
  "ಮುಕ್ತಾಯ",
  "ಖಾಲಿ",
  "ನೋಟಿಸ್",
];

const MAINTENANCE_WORDS = [
  "maintenance",
  "repair",
  "upkeep",
  "society charges",
  "water",
  "electricity",
  "landlord pays",
  "tenant pays",
  "रखरखाव",
  "मरम्मत",
  "किराएदार",
  "मकान मालिक",
  "ನಿರ್ವಹಣೆ",
  "ದುರಸ್ತಿ",
  "ಬಾಡಿಗೆದಾರ",
  "ಮನೆ ಮಾಲೀಕ",
];

const NEGATION_WORDS = [
  "no ",
  "not ",
  "never",
  "doesn't",
  "don't",
  "isn't",
  "aren't",
  "मत",
  "नहीं",
  "ना",
  "ಇಲ್ಲ",
  "ಅಲ್ಲ",
  "ಬೇಡ",
];

function normalize(s: string): string {
  return s.toLowerCase().replace(/[.,;:!?()"]/g, " ").replace(/\s+/g, " ").trim();
}

export function detectCategory(text: string): Category {
  const t = normalize(text);
  const countHit = (words: string[]) =>
    words.filter((w) => t.includes(w.toLowerCase())).length;

  const d = countHit(DEPOSIT_WORDS);
  const n = countHit(NOTICE_WORDS);
  const m = countHit(MAINTENANCE_WORDS);
  const best = Math.max(d, n, m);
  if (best === 0) return "other";
  if (d === best) return "deposit";
  if (n === best) return "notice";
  return "maintenance";
}

export function extractNumbers(text: string): number[] {
  const t = text.toLowerCase();
  const found: number[] = [];

  // lakh: e.g. "2 lakh", "₹50,000", "Rs 50000", "50k"
  const amountRe =
    /(?:₹|rs\.?|inr)?\s*(\d[\d,]*\.?\d*)\s*(lakh|lakhs|k\b|thousand)?/g;
  let m: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((m = amountRe.exec(t)) !== null) {
    const raw = m[1].replace(/,/g, "");
    const num = parseFloat(raw);
    if (Number.isNaN(num)) continue;
    const unit = (m[2] || "").toLowerCase();
    if (unit.startsWith("lakh")) found.push(num * 100000);
    else if (unit.startsWith("k") || unit.startsWith("thousand"))
      found.push(num * 1000);
    else if (num >= 100) found.push(num);
    else if (num > 0) found.push(num);
  }

  // months/days phrasing often matters for notice: "2 months", "3 months notice"
  const durRe = /(\d+)\s*(month|months|day|days|week|weeks)/g;
  // eslint-disable-next-line no-cond-assign
  while ((m = durRe.exec(t)) !== null) {
    const n = parseInt(m[1], 10);
    if (!Number.isNaN(n)) found.push(n);
  }

  // word numbers used in speech: "fifty thousand", "two months"
  const wordMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    ten: 10,
    fifteen: 15,
    twenty: 20,
    thirty: 30,
    fifty: 50,
  };
  const words = t.split(/\s+/);
  for (const w of words) {
    if (w in wordMap) found.push(wordMap[w]);
  }
  // "fifty thousand" -> 50000 (drop spurious 50 from word map)
  if (t.includes("fifty thousand")) { found.push(50000); const i=found.indexOf(50); if(i>=0) found.splice(i,1); }
  if (t.includes("thirty thousand")) { found.push(30000); const i=found.indexOf(30); if(i>=0) found.splice(i,1); }
  if (t.includes("twenty thousand")) { found.push(20000); const i=found.indexOf(20); if(i>=0) found.splice(i,1); }

  return Array.from(new Set(found)).filter((n) => n > 0);
}

export function detectNegation(text: string): boolean {
  const t = ` ${normalize(text)} `;
  return NEGATION_WORDS.some((w) => t.includes(` ${w}`) || t.includes(w));
}

export function scoreClause(clause: string, expectation: string): number {
  const c = normalize(clause);
  const e = normalize(expectation);
  const eWords = e.split(" ").filter((w) => w.length > 2);
  let score = 0;
  for (const w of eWords) {
    if (c.includes(w)) score += 2;
  }
  // category boost
  const cat = detectCategory(expectation);
  if (cat === "deposit" && DEPOSIT_WORDS.some((w) => c.includes(w.toLowerCase())))
    score += 6;
  if (cat === "notice" && NOTICE_WORDS.some((w) => c.includes(w.toLowerCase())))
    score += 6;
  if (
    cat === "maintenance" &&
    MAINTENANCE_WORDS.some((w) => c.includes(w.toLowerCase()))
  )
    score += 6;
  // number overlap boost
  const eNums = extractNumbers(expectation);
  const cNums = extractNumbers(clause);
  for (const n of eNums) {
    if (cNums.includes(n)) score += 12;
  }
  return score;
}

export function findBestClause(
  pages: PdfPage[],
  expectation: string,
): ClauseHit | null {
  let best: ClauseHit | null = null;
  for (const p of pages) {
    // split into sentences / lines, keep each as candidate clause
    const candidates = p.text
      .replace(/\bRs\./g, "Rs")
      .replace(/\bNo\./g, "No")
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 12);
    for (const cand of candidates) {
      const score = scoreClause(cand, expectation);
      if (!best || score > best.score) {
        best = { page: p.page, text: cand, score };
      }
    }
  }
  return best;
}

export function decideStatus(args: {
  hit: ClauseHit | null;
  expectation: string;
  clauseText: string | null;
  pagesEmpty: boolean;
}): { status: CheckStatus; explanation: string; needsReconfirm: boolean } {
  const { hit, expectation, clauseText, pagesEmpty } = args;

  if (pagesEmpty) {
    return {
      status: "cannot_verify",
      explanation:
        "The agreement text could not be read. This is not a judgment about your agreement — try a clearer scanned PDF, or use the 3-example demo.",
      needsReconfirm: false,
    };
  }

  if (!hit || hit.score < 4) {
    return {
      status: "not_found",
      explanation:
        "No clause about this topic was found in the pages we could read. It may use different words, or it may not be in this agreement.",
      needsReconfirm: false,
    };
  }

  const spokenNums = extractNumbers(expectation);
  const clauseNums = extractNumbers(clauseText || "");
  const spokenNeg = detectNegation(expectation);
  const clauseNeg = detectNegation(clauseText || "");

  const numbersDiffer =
    spokenNums.length > 0 &&
    clauseNums.length > 0 &&
    !spokenNums.some((n) => clauseNums.includes(n));

  const negationDiffers = spokenNeg !== clauseNeg && (spokenNeg || clauseNeg);

  if (numbersDiffer || negationDiffers) {
    const parts: string[] = [];
    if (numbersDiffer)
      parts.push(
        `You said ${spokenNums.join(", ")} but the clause says ${clauseNums.join(", ")}.`,
      );
    if (negationDiffers)
      parts.push(
        spokenNeg
          ? "You said it is NOT done / does not apply, but the clause does not say that."
          : "The clause says it is NOT done / does not apply, but you said it is.",
      );
    return {
      status: "potentially_different",
      explanation: parts.join(" "),
      needsReconfirm: true,
    };
  }

  return {
    status: "consistent",
    explanation:
      "The numbers and negation in your words match this clause. This does not mean the clause is good or bad — only that it matches what you said.",
    needsReconfirm: false,
  };
}

export function checkExpectation(
  expectation: string,
  pages: PdfPage[],
  idx: number,
): CheckResult {
  const category = detectCategory(expectation);
  const hit = findBestClause(pages, expectation);
  const hasText = pages.some((p) => p.text.trim().length > 40);
  const pageText = hit ? (pages.find((pg) => pg.page === hit.page)?.text ?? hit.text) : "";
  const { status, explanation, needsReconfirm } = decideStatus({
    hit,
    expectation,
    clauseText: pageText || hit?.text || null,
    pagesEmpty: !hasText,
  });

  return {
    id: `r-${idx}-${Date.now()}`,
    expectation,
    category,
    status,
    quote: hit?.text ?? null,
    page: hit?.page ?? null,
    explanation,
    spokenNumbers: extractNumbers(expectation),
    clauseNumbers: hit ? extractNumbers(hit.text) : [],
    negationSpoken: detectNegation(expectation),
    negationClause: hit ? detectNegation(pageText) : false,
    needsReconfirm,
  };
}

export function draftClarification(result: CheckResult): string {
  const topic =
    result.category === "deposit"
      ? "security deposit"
      : result.category === "notice"
        ? "notice period"
        : result.category === "maintenance"
          ? "maintenance / repairs"
          : "this point";
  return `Hello, I am writing to clarify one point about my rental agreement. You had told me: "${result.expectation}". The agreement clause I found (page ${
    result.page ?? "?"
  }) says: "${result.quote ?? "[no matching clause found]"}" Could you please confirm in writing which is correct? Thank you.`;
}

export function topicLabel(cat: Category): string {
  switch (cat) {
    case "deposit":
      return "Deposit";
    case "notice":
      return "Notice period";
    case "maintenance":
      return "Maintenance";
    default:
      return "General";
  }
}
