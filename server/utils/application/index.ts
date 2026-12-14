// Single source of truth for the 7-step application on the server.
// The lane is ALWAYS computed here from saved answers, never taken from the client.

export const LANES = [
  "app-qualified",
  "app-long-runway",
  "dq-remote",
  "dq-money",
] as const;
export type Lane = (typeof LANES)[number];

// questionId -> questionKey (Q2 is the contact step and goes through /api/lead/create)
export const QUESTION_KEYS: Record<number, string> = {
  1: "work_situation",
  3: "investment",
  4: "timeline",
  5: "decision_maker",
  6: "work_income",
  7: "fit_statement",
};

// allowed values (+ readable labels for Telegram / admin) of the choice questions
export const OPTION_LABELS: Record<string, Record<string, string>> = {
  work_situation: {
    "remote-employee": "I work fully remote for a US employer",
    "self-employed": "I’m self-employed and can work from anywhere",
    "location-tied":
      "My job is tied to a location, but I could go remote with the right setup",
    "between-jobs": "I’m looking for my next career opportunity",
  },
  investment: {
    cash: "I’d pay it in cash",
    finance: "I’d finance it, something like Affirm",
    "cannot-cover": "I couldn’t cover it right now",
    depends: "Depends what the math shows",
  },
  timeline: {
    "within-30-days": "Within 30 days",
    "1-3-months": "1 to 3 months",
    "3-6-months": "3 to 6 months",
    "when-numbers-work": "I’d move as soon as the numbers work",
    exploring: "I’m mostly exploring options right now",
  },
};

const REMOTE_OK = new Set(["remote-employee", "self-employed"]);
const TIMELINE_READY = new Set(["within-30-days", "1-3-months", "3-6-months"]);

// keeps the legacy Lead.q4FinancialReadiness column alive for the admin
export const FINANCIAL_CODE: Record<string, "A" | "B" | "C" | "D"> = {
  cash: "A",
  depends: "B",
  finance: "C",
  "cannot-cover": "D",
};

// export function computeLane(a: {
//   q1?: string | null;
//   q3?: string | null;
//   q4?: string | null;
// }): Lane | null {
//   if (!a.q1 || !a.q3 || !a.q4) return null;
//   if (!REMOTE_OK.has(a.q1)) return "dq-remote"; // also wins when money fails too
//   if (a.q3 === "cannot-cover") return "dq-money";
//   if (!TIMELINE_READY.has(a.q4)) return "app-long-runway";
//   return "app-qualified";
// }

export function computeLane(a: {
  q1?: string | null;
  q3?: string | null;
  q4?: string | null;
}): Lane | null {
  if (!a.q1) return null;
  if (!REMOTE_OK.has(a.q1)) return "dq-remote"; // остальные ответы не нужны
  if (!a.q3) return null;
  if (a.q3 === "cannot-cover") return "dq-money";
  if (!a.q4) return null;
  if (!TIMELINE_READY.has(a.q4)) return "app-long-runway";
  return "app-qualified";
}

// ─── Attribution (moved here from /api/quiz) ───────────────────────────────
export function resolveTrafficSource(
  utmSource?: string,
  fbclid?: string | null,
): "PAID" | "EMAIL_LIST" | "ORGANIC" | "OTHER" {
  const src = (utmSource || "").toLowerCase();
  if (fbclid || src === "meta" || src === "facebook" || src === "instagram")
    return "PAID";
  if (src.includes("email")) return "EMAIL_LIST";
  if (src === "google" || src === "organic") return "ORGANIC";
  return "OTHER";
}

export function buildAttributionData(attribution: Record<string, any> = {}) {
  return {
    utmSource: attribution.utm_source || "direct",
    utmMedium: attribution.utm_medium || "direct",
    utmCampaign: attribution.utm_campaign || "direct",
    utmContent: attribution.utm_content || "direct",
    utmTerm: attribution.utm_term || null,
    fbclid: attribution.fbclid || null,
    fbc: attribution.fbc || null,
    fbp: attribution.fbp || null,
    referrer: attribution.referrer || "direct",
    landingPage: attribution.landing_page || "/",
    trafficSource: resolveTrafficSource(
      attribution.utm_source,
      attribution.fbclid,
    ),
    firstVisitAt: attribution.ts_first_visit
      ? new Date(attribution.ts_first_visit)
      : new Date(),
  };
}