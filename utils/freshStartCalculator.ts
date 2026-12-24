/**
 * Fresh Start — qualified-screen calculator ("Your numbers, roughly.")
 *
 * One self-contained module: constants, state tax data, location parsing,
 * the calculation, the Telegram reply text and the on-screen copy.
 * No dependencies. Works in the browser and on the server (Nuxt server route).
 *
 * Every figure that changes yearly lives in CONFIG or STATE_TAX_2026.
 * Update those, re-run the tests, done.
 */

// ---------------------------------------------------------------------------
// 1. Constants
// ---------------------------------------------------------------------------

export const CONFIG = {
  /** Mérida, one adult, rent included, USD per month (livingcostindex.com, 2026). */
  meridaMonthlyCost: 1704,

  /** Foreign Earned Income Exclusion for tax year 2027 (IRS). */
  feie: 137_300,

  /** Federal standard deduction, single, tax year 2027 (IRS, Nov 5 2026). */
  federalStandardDeduction: 16_600,

  /**
   * Federal brackets, single, tax year 2027 (IRS, Nov 5 2026).
   * Each entry: [upper bound of the bracket, rate]. Last bound is Infinity.
   */
  federalBrackets: [
    [12_800, 0.10],
    [52_025, 0.12],
    [109_125, 0.22],
    [208_325, 0.24],
    [264_550, 0.32],
    [661_375, 0.35],
    [Infinity, 0.37],
  ] as Bracket[],

  /**
   * Range shown to the lead: taxes + cost of living × (1 − spread) to
   * taxes + cost of living × (1 + spread). Taxes are not spread.
   */
  rangeSpread: 0.15,

  /** Rounding for the three lines and for the range ends. */
  roundLinesTo: 100,
  roundRangeTo: 1000,

  /** Reference-only household figures shown as text (not used in the math). */
  household: {
    perExtraAdultMonthly: 700,
    perChildMonthly: 475,
    privateSchoolPerChildMonthly: [400, 600] as [number, number],
  },
} as const;

/** [upper bound, rate] — rate applies to income between the previous bound and this one. */
export type Bracket = [number, number];

// ---------------------------------------------------------------------------
// 2. State income tax data — single filer, 2026
//    Source: Tax Foundation, "State Individual Income Tax Rates and Brackets,
//    as of January 1, 2026". Ignores phase-outs, recapture, local taxes
//    (except NYC, below) and most credits: the screen says "roughly".
// ---------------------------------------------------------------------------

export interface StateTax {
  name: string;
  /** Thresholds where each rate starts: [start of bracket, rate]. Empty = no wage income tax. */
  starts: [number, number][];
  /** Standard deduction subtracted from income before brackets. */
  standardDeduction: number;
  /** Personal exemption subtracted from income before brackets. */
  exemption: number;
  /** Personal exemption given as a credit, subtracted from the tax. */
  exemptionCredit: number;
}

const s = (
  name: string,
  starts: [number, number][],
  standardDeduction = 0,
  exemption = 0,
  exemptionCredit = 0,
): StateTax => ({ name, starts, standardDeduction, exemption, exemptionCredit });

const NONE: [number, number][] = [];

export const STATE_TAX_2026: Record<string, StateTax> = {
  AL: s('Alabama', [[0, 0.02], [500, 0.04], [3000, 0.05]], 3000, 1500),
  AK: s('Alaska', NONE),
  AZ: s('Arizona', [[0, 0.025]], 8350),
  AR: s('Arkansas', [[0, 0.02], [4600, 0.039]], 2470, 0, 29),
  CA: s('California', [[0, 0.01], [11079, 0.02], [26264, 0.04], [41452, 0.06], [57542, 0.08], [72724, 0.093], [371479, 0.103], [445771, 0.113], [742953, 0.123], [1_000_000, 0.133]], 5540, 0, 153),
  CO: s('Colorado', [[0, 0.044]], 16100),
  CT: s('Connecticut', [[0, 0.02], [10000, 0.045], [50000, 0.055], [100000, 0.06], [200000, 0.065], [250000, 0.069], [500000, 0.0699]], 0, 15000),
  DE: s('Delaware', [[2000, 0.022], [5000, 0.039], [10000, 0.048], [20000, 0.052], [25000, 0.0555], [60000, 0.066]], 3250, 0, 110),
  DC: s('District of Columbia', [[0, 0.04], [10000, 0.06], [40000, 0.065], [60000, 0.085], [250000, 0.0925], [500000, 0.0975], [1_000_000, 0.1075]], 16100),
  FL: s('Florida', NONE),
  GA: s('Georgia', [[0, 0.0519]], 12000),
  HI: s('Hawaii', [[0, 0.014], [9600, 0.032], [14400, 0.055], [19200, 0.064], [24000, 0.068], [36000, 0.072], [48000, 0.076], [125000, 0.079], [175000, 0.0825], [225000, 0.09], [275000, 0.10], [325000, 0.11]], 4400, 1144),
  ID: s('Idaho', [[4811, 0.053]], 16100),
  IL: s('Illinois', [[0, 0.0495]], 0, 2925),
  IN: s('Indiana', [[0, 0.0295]], 0, 1000),
  IA: s('Iowa', [[0, 0.038]], 16100, 0, 40),
  KS: s('Kansas', [[0, 0.052], [23000, 0.0558]], 3605, 9160),
  KY: s('Kentucky', [[0, 0.035]], 3360),
  LA: s('Louisiana', [[0, 0.03]], 12875),
  ME: s('Maine', [[0, 0.058], [27399, 0.0675], [64849, 0.0715]], 8350, 5300),
  MD: s('Maryland', [[0, 0.02], [1000, 0.03], [2000, 0.04], [3000, 0.0475], [100000, 0.05], [125000, 0.0525], [150000, 0.055], [250000, 0.0575], [500000, 0.0625], [1_000_000, 0.065]], 3350, 3200),
  MA: s('Massachusetts', [[0, 0.05], [1_083_150, 0.09]], 0, 4400),
  MI: s('Michigan', [[0, 0.0425]], 0, 5900),
  MN: s('Minnesota', [[0, 0.0535], [33310, 0.068], [109430, 0.0785], [203150, 0.0985]], 15300),
  MS: s('Mississippi', [[10000, 0.04]], 2300, 6000),
  MO: s('Missouri', [[1348, 0.02], [2696, 0.025], [4044, 0.03], [5392, 0.035], [6740, 0.04], [8088, 0.045], [9436, 0.047]], 16100),
  MT: s('Montana', [[0, 0.047], [47500, 0.0565]], 16100),
  NE: s('Nebraska', [[0, 0.0246], [4130, 0.0351], [24760, 0.0455]], 8850, 0, 176),
  NV: s('Nevada', NONE),
  NH: s('New Hampshire', NONE),
  NJ: s('New Jersey', [[0, 0.014], [20000, 0.0175], [35000, 0.035], [40000, 0.0553], [75000, 0.0637], [500000, 0.0897], [1_000_000, 0.1075]], 0, 1000),
  NM: s('New Mexico', [[0, 0.015], [5500, 0.032], [16500, 0.043], [33500, 0.047], [66500, 0.049], [210000, 0.059]], 16100),
  NY: s('New York', [[0, 0.039], [8500, 0.044], [11700, 0.0515], [13900, 0.054], [80650, 0.059], [215400, 0.0685], [1_077_550, 0.0965], [5_000_000, 0.103], [25_000_000, 0.109]], 8000),
  NC: s('North Carolina', [[0, 0.0399]], 12750),
  ND: s('North Dakota', [[48475, 0.0195], [244825, 0.025]], 16100),
  OH: s('Ohio', [[26050, 0.0275]]),
  OK: s('Oklahoma', [[3750, 0.025], [4900, 0.035], [7200, 0.045]], 6350, 1000),
  OR: s('Oregon', [[0, 0.0475], [4550, 0.0675], [11400, 0.0875], [125000, 0.099]], 2910, 0, 256),
  PA: s('Pennsylvania', [[0, 0.0307]]),
  RI: s('Rhode Island', [[0, 0.0375], [82050, 0.0475], [186450, 0.0599]], 11200, 5250),
  SC: s('South Carolina', [[3640, 0.03], [18230, 0.06]], 8350),
  SD: s('South Dakota', NONE),
  TN: s('Tennessee', NONE),
  TX: s('Texas', NONE),
  UT: s('Utah', [[0, 0.045]], 0, 0, 966),
  VT: s('Vermont', [[0, 0.0335], [49400, 0.066], [119700, 0.076], [249700, 0.0875]], 7650, 5300),
  VA: s('Virginia', [[0, 0.02], [3000, 0.03], [5000, 0.05], [17000, 0.0575]], 8750, 930),
  WA: s('Washington', NONE), // taxes capital gains only, not wages
  WV: s('West Virginia', [[0, 0.0222], [10000, 0.0296], [25000, 0.0333], [40000, 0.0444], [60000, 0.0482]], 0, 2000),
  WI: s('Wisconsin', [[0, 0.035], [15110, 0.044], [51950, 0.053], [332720, 0.0765]], 13960, 700),
  WY: s('Wyoming', NONE),
};

/** New York City resident income tax, single, on NY State taxable income. */
export const NYC_TAX_STARTS: [number, number][] = [
  [0, 0.03078],
  [12000, 0.03762],
  [25000, 0.03819],
  [50000, 0.03876],
];

// ---------------------------------------------------------------------------
// 3. Location parsing — one free-text field, e.g. "Austin, TX"
// ---------------------------------------------------------------------------

const NAME_TO_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_TAX_2026).map(([code, st]) => [st.name.toLowerCase(), code]),
);
NAME_TO_CODE['washington dc'] = 'DC';
NAME_TO_CODE['washington d.c.'] = 'DC';

const NYC_WORDS = ['new york city', 'nyc', 'manhattan', 'brooklyn', 'queens', 'bronx', 'staten island'];

/** Large cities typed without a state. Keeps the state line working for "Chicago" or "Denver". */
const CITY_TO_CODE: Record<string, string> = {
  'los angeles': 'CA', 'san francisco': 'CA', 'san diego': 'CA', 'san jose': 'CA', 'sacramento': 'CA', 'oakland': 'CA',
  'chicago': 'IL', 'houston': 'TX', 'dallas': 'TX', 'austin': 'TX', 'san antonio': 'TX', 'fort worth': 'TX', 'el paso': 'TX',
  'phoenix': 'AZ', 'tucson': 'AZ', 'scottsdale': 'AZ', 'philadelphia': 'PA', 'pittsburgh': 'PA',
  'jacksonville': 'FL', 'miami': 'FL', 'tampa': 'FL', 'orlando': 'FL', 'columbus': 'OH', 'cleveland': 'OH', 'cincinnati': 'OH',
  'charlotte': 'NC', 'raleigh': 'NC', 'indianapolis': 'IN', 'seattle': 'WA', 'spokane': 'WA', 'denver': 'CO', 'boulder': 'CO',
  'boston': 'MA', 'nashville': 'TN', 'memphis': 'TN', 'detroit': 'MI', 'portland': 'OR', 'las vegas': 'NV', 'reno': 'NV',
  'baltimore': 'MD', 'milwaukee': 'WI', 'albuquerque': 'NM', 'atlanta': 'GA', 'kansas city': 'MO', 'st. louis': 'MO', 'st louis': 'MO',
  'omaha': 'NE', 'minneapolis': 'MN', 'new orleans': 'LA', 'salt lake city': 'UT', 'honolulu': 'HI', 'anchorage': 'AK',
  'louisville': 'KY', 'oklahoma city': 'OK', 'tulsa': 'OK', 'richmond': 'VA', 'virginia beach': 'VA', 'newark': 'NJ',
  'jersey city': 'NJ', 'buffalo': 'NY', 'rochester': 'NY', 'albany': 'NY', 'hartford': 'CT', 'providence': 'RI',
  'birmingham': 'AL', 'boise': 'ID', 'des moines': 'IA', 'little rock': 'AR', 'charleston': 'SC', 'columbia': 'SC',
  'burlington': 'VT', 'madison': 'WI', 'wichita': 'KS', 'fargo': 'ND', 'sioux falls': 'SD', 'billings': 'MT', 'cheyenne': 'WY',
  'washington dc': 'DC', 'washington d.c.': 'DC',
};

export interface ParsedLocation {
  /** Two-letter code, or null when no state could be found (state line is then hidden). */
  state: string | null;
  /** True when the lead lives in New York City (adds the city tax line). */
  nyc: boolean;
}

export function parseLocation(raw: string): ParsedLocation {
  const text = (raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!text) return { state: null, nyc: false };

  if (NYC_WORDS.some((w) => text.includes(w)) || /^new york,\s*(ny|new york)$/.test(text)) {
    return { state: 'NY', nyc: true };
  }

  // Last part after a comma, or the whole text: "austin, tx" → "tx"; "austin texas" → try word endings.
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  const candidates = [parts[parts.length - 1], text];
  for (const c of candidates) {
    const code = c.replace(/\./g, '').toUpperCase();
    if (code.length === 2 && STATE_TAX_2026[code]) return { state: code, nyc: false };
    if (NAME_TO_CODE[c]) return { state: NAME_TO_CODE[c], nyc: false };
  }
  // "Austin Texas" without a comma: check whether the text ends with a state name or code.
  for (const [name, code] of Object.entries(NAME_TO_CODE)) {
    if (text.endsWith(' ' + name)) return { state: code, nyc: false };
  }
  const lastWord = text.split(' ').pop()!.replace(/\./g, '').toUpperCase();
  if (lastWord.length === 2 && STATE_TAX_2026[lastWord]) return { state: lastWord, nyc: false };

  const city = parts[0];
  if (CITY_TO_CODE[city]) return { state: CITY_TO_CODE[city], nyc: false };
  return { state: null, nyc: false };
}

// ---------------------------------------------------------------------------
// 4. Tax functions
// ---------------------------------------------------------------------------

/** Tax on a taxable amount with [upper bound, rate] brackets. */
export function taxFromUpperBounds(taxable: number, brackets: readonly Bracket[]): number {
  let tax = 0;
  let lower = 0;
  const x = Math.max(0, taxable);
  for (const [upper, rate] of brackets) {
    if (x > lower) tax += (Math.min(x, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

/** Tax on a taxable amount with [start of bracket, rate] entries (state format). */
export function taxFromStarts(taxable: number, starts: readonly [number, number][]): number {
  const x = Math.max(0, taxable);
  let tax = 0;
  for (let i = 0; i < starts.length; i++) {
    const [start, rate] = starts[i];
    const end = i + 1 < starts.length ? starts[i + 1][0] : Infinity;
    if (x > start) tax += (Math.min(x, end) - start) * rate;
  }
  return tax;
}

export function federalTaxIfStaying(income: number): number {
  return taxFromUpperBounds(income - CONFIG.federalStandardDeduction, CONFIG.federalBrackets);
}

/**
 * Federal tax while abroad with the FEIE, W-2 income.
 * Stacking rule (Form 2555 / Foreign Earned Income Tax Worksheet):
 * tax = tax(taxable + excluded) − tax(excluded), so income above the exclusion
 * is taxed at the rates it would face if nothing were excluded.
 */
export function federalTaxAbroad(income: number): number {
  const excluded = Math.min(Math.max(0, income), CONFIG.feie);
  const taxable = Math.max(0, income - excluded - CONFIG.federalStandardDeduction);
  if (taxable === 0) return 0;
  return (
    taxFromUpperBounds(taxable + excluded, CONFIG.federalBrackets) -
    taxFromUpperBounds(excluded, CONFIG.federalBrackets)
  );
}

export function stateTax(income: number, code: string): number {
  const st = STATE_TAX_2026[code];
  if (!st || st.starts.length === 0) return 0;
  const taxable = income - st.standardDeduction - st.exemption;
  return Math.max(0, taxFromStarts(taxable, st.starts) - st.exemptionCredit);
}

export function nycTax(income: number): number {
  const taxable = income - STATE_TAX_2026.NY.standardDeduction;
  return taxFromStarts(taxable, NYC_TAX_STARTS);
}

// ---------------------------------------------------------------------------
// 5. The calculation
// ---------------------------------------------------------------------------

export interface CalculatorInput {
  /** Free text, e.g. "Austin, TX". */
  location: string;
  /** Current monthly cost of living, USD. */
  monthlyCost: number;
  /** Annual income before tax, USD. */
  annualIncome: number;
}

export interface CalculatorResult {
  state: string | null;
  nyc: boolean;
  /** Rounded to CONFIG.roundLinesTo. */
  costOfLivingLine: number;
  federalLine: number;
  /** null when no state was found: hide the line. */
  stateLine: number | null;
  /** null unless the lead lives in NYC: hide the line. */
  cityLine: number | null;
  /** Unrounded total, for logging. */
  total: number;
  /** Range ends, rounded to CONFIG.roundRangeTo. null when total ≤ 0. */
  low: number | null;
  high: number | null;
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** Parses "95,000", "$4,500", "4500.50" → number. Returns NaN when empty or invalid. */
export function parseMoney(raw: string | number): number {
  if (typeof raw === 'number') return raw;
  const cleaned = String(raw ?? '').replace(/[$,\s]/g, '');
  if (cleaned === '' || !/^\d+(\.\d+)?$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

export function calculate(input: CalculatorInput): CalculatorResult {
  const income = Math.max(0, input.annualIncome);
  const monthly = Math.max(0, input.monthlyCost);
  const { state, nyc } = parseLocation(input.location);

  const costOfLiving = Math.max(0, (monthly - CONFIG.meridaMonthlyCost) * 12);
  const federal = federalTaxIfStaying(income) - federalTaxAbroad(income);
  const stateAmount = state ? stateTax(income, state) : null;
  const cityAmount = nyc ? nycTax(income) : null;

  // Taxes are fixed by the inputs; only the cost-of-living piece varies with
  // where in Mérida and how someone lives, so the ± spread applies to it alone.
  const taxes = federal + (stateAmount ?? 0) + (cityAmount ?? 0);
  const total = costOfLiving + taxes;
  const positive = total > 0;
  const lowRaw = taxes + costOfLiving * (1 - CONFIG.rangeSpread);
  const highRaw = taxes + costOfLiving * (1 + CONFIG.rangeSpread);

  return {
    state,
    nyc,
    costOfLivingLine: roundTo(costOfLiving, CONFIG.roundLinesTo),
    federalLine: roundTo(federal, CONFIG.roundLinesTo),
    stateLine: stateAmount === null ? null : roundTo(stateAmount, CONFIG.roundLinesTo),
    cityLine: cityAmount === null ? null : roundTo(cityAmount, CONFIG.roundLinesTo),
    total,
    low: positive ? roundTo(lowRaw, CONFIG.roundRangeTo) : null,
    high: positive ? roundTo(highRaw, CONFIG.roundRangeTo) : null,
  };
}

// ---------------------------------------------------------------------------
// 6. Display text
// ---------------------------------------------------------------------------

export const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

/** Every string on the screen, exactly as approved. */
export const COPY = {
  title: 'Your numbers, roughly.',
  intro:
    'What staying where you are costs you each year, from the numbers you enter. An educational estimate for a W-2 job and one adult in Mérida.',
  locationLabel: 'City and state you live in now',
  locationPlaceholder: 'e.g. Austin, TX',
  costLabel: 'Your monthly cost of living now',
  costPlaceholder: 'rent, food, insurance, everything, one number',
  incomeLabel: 'Your annual income before tax',
  incomePlaceholder: 'e.g. 95,000',
  button: 'See My Annual Picture',
  lineCostOfLiving: 'Extra cost of living',
  lineFederal: 'Extra federal income tax',
  lineState: 'Extra state income tax',
  lineCity: 'Extra city income tax',
  perYear: (n: number) => `${usd(n)} a year`,
  result: (low: number, high: number) =>
    low === high
      ? `On these numbers, staying put is costing you roughly ${usd(low)} a year.`
      : `On these numbers, staying put is costing you roughly ${usd(low)} to ${usd(high)} a year.`,
  noLoss:
    'On these numbers, the move changes how your money is spent more than how much you keep. Vito will go through it with you on your call.',
  disclaimer: 'Estimate only, not tax, legal or financial advice.',
  household: () => {
    const h = CONFIG.household;
    return `Moving with others? In Mérida, plan on roughly ${usd(h.perExtraAdultMonthly)} more a month per adult and ${usd(h.perChildMonthly)} per child, plus ${usd(h.privateSchoolPerChildMonthly[0])} to ${usd(h.privateSchoolPerChildMonthly[1])} a month per child for private school.`;
  },
} as const;

/** Telegram reply text, sent as a reply to the lead's qualified alert. */
export function formatTelegram(firstName: string, input: CalculatorInput, r: CalculatorResult): string {
  const lines = [
    `📊 Calculator: ${firstName}`,
    `Lives in: ${input.location || '(not given)'}`,
    `Cost of living now: ${usd(input.monthlyCost)}/mo`,
    `Income: ${usd(input.annualIncome)}/yr`,
    `Extra cost of living: ${usd(r.costOfLivingLine)}/yr`,
    `Extra federal tax: ${usd(r.federalLine)}/yr`,
  ];
  if (r.stateLine !== null) lines.push(`Extra state tax: ${usd(r.stateLine)}/yr`);
  else lines.push('Extra state tax: (state not recognized)');
  if (r.cityLine !== null) lines.push(`Extra city tax: ${usd(r.cityLine)}/yr`);
  lines.push(
    r.low !== null && r.high !== null
      ? r.low === r.high
        ? `Staying costs roughly: ${usd(r.low)}/yr`
        : `Staying costs roughly: ${usd(r.low)}–${usd(r.high)}/yr`
      : 'Staying costs: no loss on these numbers',
  );
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// 7. Q3 — the quiz-step calculator ("Run your numbers.")
//
//    The application spec (Dec 20 2026, corrected) makes the calculator Q3,
//    seen by everyone, with THREE inputs: current US state (dropdown), annual
//    income, and current monthly cost of living. It renders two lines:
//
//      Line 1 (tax, personalised): the federal income tax the FEIE move would
//        stop, plus — for income-tax states — the state tax they pay now.
//        No-wage-tax states get "the federal line is the whole story"; the five
//        "sticky" states (CA, VA, NM, SC, NY) add a CPA-before-the-move caveat.
//      Line 2 (cost of living, standard): a standard Mérida monthly budget,
//        shown as a range — NOT scaled by their input and NOT a city they pick.
//        The monthly-cost entry is still captured for Vito / downstream, but the
//        displayed number is the standard Mexico budget (keeps the promise safe
//        and the differentiated number the tax line).
//
//    The tax math reuses the engine above (federal FEIE stacking + state tax).
// ---------------------------------------------------------------------------

/** The five states that need a CPA's eyes before the move (spec). */
const STICKY_STATES = new Set(['CA', 'VA', 'NM', 'SC', 'NY']);

/** 'none' = no wage income tax; 'sticky' = CA/VA/NM/SC/NY; 'income' = ordinary income-tax state. */
export type StateTaxKind = 'none' | 'income' | 'sticky';

export interface Q3Input {
  /** Two-letter state code from the dropdown, e.g. "TX". */
  state: string;
  /** Annual income before tax, USD. */
  annualIncome: number;
  /** Current monthly cost of living, USD (captured as data; not shown in Line 2). */
  monthlyCost: number;
}

export interface Q3Result {
  /** Normalised two-letter code, or '' when blank/unknown. */
  state: string;
  /** Display name, or null when the code is not a known state. */
  stateName: string | null;
  kind: StateTaxKind;
  /** $X — annual federal tax the FEIE move would stop, rounded. */
  federalSaved: number;
  /** $Y — annual state income tax paid now, rounded. null for no-wage-tax states. */
  stateTaxNow: number | null;
  /** $Z range — standard Mérida monthly budget, rounded. */
  meridaMonthlyLow: number;
  meridaMonthlyHigh: number;
}

/** All states for the Q3 dropdown, name-sorted: { code, name }. Includes DC. */
export const STATE_OPTIONS: ReadonlyArray<{ code: string; name: string }> = Object.entries(
  STATE_TAX_2026,
)
  .map(([code, st]) => ({ code, name: st.name }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** Standard Mérida monthly budget as a ±spread range, rounded to the nearest $50. */
export function meridaMonthlyRange(): { low: number; high: number } {
  return {
    low: roundTo(CONFIG.meridaMonthlyCost * (1 - CONFIG.rangeSpread), 50),
    high: roundTo(CONFIG.meridaMonthlyCost * (1 + CONFIG.rangeSpread), 50),
  };
}

export function calculateQ3(input: Q3Input): Q3Result {
  const code = (input.state || '').trim().toUpperCase();
  const st = STATE_TAX_2026[code];
  const income = Math.max(0, input.annualIncome);

  // No-wage-tax is derived from the data (empty brackets), so it stays correct
  // if the tax tables change. An unknown code falls here too and hides $Y.
  const noWageTax = !st || st.starts.length === 0;
  const kind: StateTaxKind = noWageTax ? 'none' : STICKY_STATES.has(code) ? 'sticky' : 'income';

  const federalSaved = Math.max(
    0,
    roundTo(federalTaxIfStaying(income) - federalTaxAbroad(income), CONFIG.roundLinesTo),
  );
  const stateTaxNow = noWageTax ? null : roundTo(stateTax(income, code), CONFIG.roundLinesTo);
  const merida = meridaMonthlyRange();

  return {
    state: code,
    stateName: st ? st.name : null,
    kind,
    federalSaved,
    stateTaxNow,
    meridaMonthlyLow: merida.low,
    meridaMonthlyHigh: merida.high,
  };
}

/** Every string on the Q3 screen, from the corrected application spec. */
export const COPY_Q3 = {
  question: 'Run your numbers. What does staying put actually cost you?',
  stateLabel: 'Your current US state',
  statePlaceholder: 'Select your state',
  incomeLabel: 'Your annual income',
  incomePlaceholder: 'roughly, e.g. 65,000',
  costLabel: 'Your current monthly cost of living',
  costPlaceholder: 'rent, food, all of it, e.g. 3,200',
  button: 'Next →',

  /** Line 1 — the personalised tax line, with its state variants. */
  taxLine: (r: Pick<Q3Result, 'federalSaved' | 'stateTaxNow' | 'kind'>): string => {
    const federal = `If you qualify, you'd stop paying roughly ${usd(r.federalSaved)} a year in federal income tax`;
    if (r.kind === 'none') {
      return `${federal}. Your state doesn't tax wages, so the federal line is the whole story.`;
    }
    let line = `${federal}, and about ${usd(r.stateTaxNow ?? 0)} a year your state takes now.`;
    if (r.kind === 'sticky') line += " Your state needs a CPA's eyes before the move.";
    return line;
  },

  /** Line 2 — the standard Mérida cost-of-living line, a range. */
  costLine: (low: number, high: number): string =>
    `The same monthly life runs roughly ${usd(low)}–${usd(high)} in a city like Mérida.`,

  disclaimer: 'Estimate only, not tax, legal or financial advice.',
} as const;

/** Telegram reply text for the Q3 calculator, sent as a reply to the lead's alert. */
export function formatTelegramQ3(firstName: string, input: Q3Input, r: Q3Result): string {
  const lines = [
    `📊 Calculator: ${firstName}`,
    `State: ${r.stateName ?? (input.state || '(not given)')}`,
    `Income: ${usd(input.annualIncome)}/yr`,
    `Cost of living now: ${usd(input.monthlyCost)}/mo`,
    `Federal tax saved (FEIE): ${usd(r.federalSaved)}/yr`,
  ];
  lines.push(
    r.stateTaxNow !== null
      ? `State tax now: ${usd(r.stateTaxNow)}/yr`
      : 'State tax now: none (no-wage-tax state)',
  );
  if (r.kind === 'sticky') lines.push('⚠️ Sticky state — CPA before move');
  return lines.join('\n');
}
