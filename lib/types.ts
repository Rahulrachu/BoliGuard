export type Locale = "hi-IN" | "kn-IN" | "en-IN";

export type CheckStatus =
  | "consistent"
  | "potentially_different"
  | "not_found"
  | "cannot_verify";

export type Category = "deposit" | "notice" | "maintenance" | "other";

export interface PdfPage {
  page: number;
  text: string;
}

export interface ClauseHit {
  page: number;
  text: string;
  score: number;
}

export interface CheckResult {
  id: string;
  expectation: string;
  category: Category;
  status: CheckStatus;
  quote: string | null;
  page: number | null;
  explanation: string;
  spokenNumbers: number[];
  clauseNumbers: number[];
  negationSpoken: boolean;
  negationClause: boolean;
  needsReconfirm: boolean;
}

export const LOCALE_LABELS: Record<Locale, string> = {
  "hi-IN": "हिन्दी (Hindi)",
  "kn-IN": "ಕನ್ನಡ (Kannada)",
  "en-IN": "English (India)",
};

export const STATUS_LABEL: Record<CheckStatus, string> = {
  consistent: "Consistent",
  potentially_different: "Potentially different",
  not_found: "Not found in agreement",
  cannot_verify: "Cannot verify",
};

export const STATUS_HINT: Record<CheckStatus, string> = {
  consistent:
    "What you said matches the clause we found. Read the quote yourself before deciding.",
  potentially_different:
    "What you said looks different from the clause. Check the quote and page — the wording may mean something else.",
  not_found:
    "We could not find a clause about this in the agreement text. The topic may be in a part we could not read.",
  cannot_verify:
    "We could not read the agreement text well enough to check. Try a clearer PDF or use the demo data.",
};
