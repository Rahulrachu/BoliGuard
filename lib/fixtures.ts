import type { PdfPage } from "./types";

// Synthetic demo agreement text — 3 expectations, clearly labelled as demo.
// Used when the user has no PDF handy so the full voice flow can be tested.
export const FIXTURE_EXPECTATIONS: string[] = [
  "Landlord told me the security deposit is fifty thousand rupees and will be fully returned if there is no damage.",
  "He said I have to give 2 months notice before leaving, and rent stops after that notice period.",
  "He said the landlord will pay for major repairs like water leakage, but I will pay for small daily maintenance.",
];

export const FIXTURE_PAGES: PdfPage[] = [
  {
    page: 1,
    text: "Rental Agreement (Demo — synthetic, for testing only). This is sample text for BoliGuard demo. See clause 4.2 Security Deposit: The Tenant shall pay a refundable security deposit of Rs. 50,000 at the time of handover. The deposit is refundable subject to no damage beyond normal wear and tear within 30 days of vacating.",
  },
  {
    page: 2,
    text: "Clause 7.1 Notice Period: Either party may terminate this agreement by giving a written notice of 2 months to the other party. Rent remains payable during the notice period. Clause 8.3 Maintenance: The Landlord shall bear the cost of major repairs including water leakage and plumbing failure. The Tenant shall bear routine daily maintenance up to Rs. 1,000 per month.",
  },
  {
    page: 3,
    text: "Clause 9.0 General: This demo agreement contains only sample clauses for a voice-checking test. It is not a real legal document. BoliGuard never says whether an agreement is safe or fair. It only compares your spoken words with the text and shows the quote.",
  },
];

export const FIXTURE_EXPLAIN: Record<string, string> = {
  deposit:
    "Deposit means the money you pay extra when you move in, besides rent. Here it is Rs. 50,000 and it should come back if there is no damage.",
  notice:
    "Notice period means how early you must tell the landlord before leaving. Here it is 2 months, and rent is paid during those 2 months.",
  maintenance:
    "Maintenance here is split: big repairs like water leakage are the landlord's cost, small daily upkeep up to Rs. 1,000 is the tenant's cost.",
  other: "This does not match the 3 demo topics (deposit, notice, maintenance). Try one of those.",
};
