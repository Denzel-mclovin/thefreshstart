// Run with Vitest:  npm test
import { describe, expect, it } from 'vitest';
import {
  calculate,
  calculateQ3,
  COPY,
  COPY_Q3,
  federalTaxAbroad,
  federalTaxIfStaying,
  formatTelegram,
  formatTelegramQ3,
  meridaMonthlyRange,
  parseLocation,
  parseMoney,
} from '../utils/freshStartCalculator';

describe('reference examples (must match the build plan)', () => {
  it('Austin, TX · $4,500/mo · $95,000', () => {
    const r = calculate({ location: 'Austin, TX', monthlyCost: 4500, annualIncome: 95000 });
    expect(r.state).toBe('TX');
    expect(r.costOfLivingLine).toBe(33600);
    expect(r.federalLine).toBe(11800);
    expect(r.stateLine).toBe(0);
    expect(r.cityLine).toBeNull();
    expect([r.low, r.high]).toEqual([40000, 50000]);
    expect(COPY.result(r.low!, r.high!)).toBe(
      'On these numbers, staying put is costing you roughly $40,000 to $50,000 a year.',
    );
  });

  it('Brooklyn, NY · $5,000/mo · $95,000 (state + NYC city tax)', () => {
    const r = calculate({ location: 'Brooklyn, NY', monthlyCost: 5000, annualIncome: 95000 });
    expect(r.state).toBe('NY');
    expect(r.nyc).toBe(true);
    expect(r.costOfLivingLine).toBe(39600);
    expect(r.federalLine).toBe(11800);
    expect(r.stateLine).toBe(4600);
    expect(r.cityLine).toBe(3200);
    expect([r.low, r.high]).toEqual([53000, 65000]);
  });

  it('Buffalo, NY · $5,000/mo · $95,000 (state tax, no city tax)', () => {
    const r = calculate({ location: 'Buffalo, NY', monthlyCost: 5000, annualIncome: 95000 });
    expect(r.nyc).toBe(false);
    expect(r.stateLine).toBe(4600);
    expect(r.cityLine).toBeNull();
    expect([r.low, r.high]).toEqual([50000, 62000]);
  });
});

describe('federal tax and the exclusion', () => {
  it('income under the exclusion leaves no federal tax abroad', () => {
    expect(federalTaxAbroad(95000)).toBe(0);
    expect(federalTaxAbroad(137300)).toBe(0);
  });

  it('income above the exclusion uses the stacking rule', () => {
    // $200,000: taxable abroad = 200,000 − 137,300 − 16,600 = 46,100,
    // taxed from the $137,300 point upward, at 24%.
    expect(federalTaxAbroad(200000)).toBeCloseTo(46100 * 0.24, 2);
  });

  it('staying tax uses the 2027 single brackets and $16,600 deduction', () => {
    expect(federalTaxIfStaying(16600)).toBe(0);
    expect(federalTaxIfStaying(95000)).toBeCloseTo(11789.5, 2);
  });
});

describe('edge cases', () => {
  it('cost below Mérida: no cost line, taxes still count, no spread', () => {
    const r = calculate({ location: 'Dallas, TX', monthlyCost: 1200, annualIncome: 95000 });
    expect(r.costOfLivingLine).toBe(0);
    expect(r.low).toBe(r.high);
    expect(COPY.result(r.low!, r.high!)).toBe(
      'On these numbers, staying put is costing you roughly $12,000 a year.',
    );
  });

  it('nothing lost: low and high are null, show COPY.noLoss', () => {
    const r = calculate({ location: 'Miami, FL', monthlyCost: 1500, annualIncome: 10000 });
    expect(r.low).toBeNull();
    expect(r.high).toBeNull();
  });

  it('unknown state hides the state line, other lines still work', () => {
    const r = calculate({ location: 'Springfield', monthlyCost: 4000, annualIncome: 80000 });
    expect(r.state).toBeNull();
    expect(r.stateLine).toBeNull();
    expect(r.low).not.toBeNull();
  });
});

describe('location parsing', () => {
  it.each([
    ['Austin, TX', 'TX', false],
    ['austin texas', 'TX', false],
    ['Denver', 'CO', false],
    ['Portland, Oregon', 'OR', false],
    ['New York, NY', 'NY', true],
    ['NYC', 'NY', true],
    ['Queens', 'NY', true],
    ['Albany, NY', 'NY', false],
    ['Washington, DC', 'DC', false],
    ['', null, false],
  ])('%s → %s (nyc %s)', (text, state, nyc) => {
    expect(parseLocation(text as string)).toEqual({ state, nyc });
  });
});

describe('money parsing', () => {
  it('accepts $ and commas, rejects text', () => {
    expect(parseMoney('$95,000')).toBe(95000);
    expect(parseMoney('4500')).toBe(4500);
    expect(Number.isNaN(parseMoney('lots'))).toBe(true);
    expect(Number.isNaN(parseMoney(''))).toBe(true);
  });
});

describe('Telegram reply', () => {
  it('matches the agreed format', () => {
    const input = { location: 'Austin, TX', monthlyCost: 4500, annualIncome: 95000 };
    expect(formatTelegram('Sarah', input, calculate(input))).toBe(
      [
        '📊 Calculator: Sarah',
        'Lives in: Austin, TX',
        'Cost of living now: $4,500/mo',
        'Income: $95,000/yr',
        'Extra cost of living: $33,600/yr',
        'Extra federal tax: $11,800/yr',
        'Extra state tax: $0/yr',
        'Staying costs roughly: $40,000–$50,000/yr',
      ].join('\n'),
    );
  });
});

describe('Q3 — three-input tax + cost-of-living calculator', () => {
  it('standard Mérida monthly range is $1,450–$1,950 (±15% of $1,704, to $50)', () => {
    expect(meridaMonthlyRange()).toEqual({ low: 1450, high: 1950 });
  });

  it('no-wage-tax state (TX): federal saving, no state line', () => {
    const r = calculateQ3({ state: 'TX', annualIncome: 65000, monthlyCost: 3200 });
    expect(r.stateName).toBe('Texas');
    expect(r.kind).toBe('none');
    expect(r.federalSaved).toBe(5600); // fed(65k) = 5,552 → $5,600; abroad = 0
    expect(r.stateTaxNow).toBeNull();
    expect([r.meridaMonthlyLow, r.meridaMonthlyHigh]).toEqual([1450, 1950]);
  });

  it('ordinary income-tax state (CO): federal saving + state tax now', () => {
    const r = calculateQ3({ state: 'CO', annualIncome: 65000, monthlyCost: 3200 });
    expect(r.kind).toBe('income');
    expect(r.federalSaved).toBe(5600);
    expect(r.stateTaxNow).toBe(2200); // (65,000 − 16,100) × 4.4% = 2,151.6 → $2,200
  });

  it('sticky state (CA): flagged sticky, with a positive state tax', () => {
    const r = calculateQ3({ state: 'CA', annualIncome: 120000, monthlyCost: 4000 });
    expect(r.kind).toBe('sticky');
    expect(r.stateTaxNow).toBeGreaterThan(0);
  });

  it('state code is normalised (lower-case accepted)', () => {
    const r = calculateQ3({ state: 'tx', annualIncome: 65000, monthlyCost: 0 });
    expect(r.state).toBe('TX');
    expect(r.kind).toBe('none');
  });

  it('COPY_Q3.taxLine — no-wage-tax variant', () => {
    expect(COPY_Q3.taxLine({ federalSaved: 5600, stateTaxNow: null, kind: 'none' })).toBe(
      "If you qualify, you'd stop paying roughly $5,600 a year in federal income tax. " +
        "Your state doesn't tax wages, so the federal line is the whole story.",
    );
  });

  it('COPY_Q3.taxLine — income-tax variant', () => {
    expect(COPY_Q3.taxLine({ federalSaved: 5600, stateTaxNow: 2200, kind: 'income' })).toBe(
      "If you qualify, you'd stop paying roughly $5,600 a year in federal income tax, " +
        "and about $2,200 a year your state takes now.",
    );
  });

  it('COPY_Q3.taxLine — sticky variant adds the CPA caveat', () => {
    const line = COPY_Q3.taxLine({ federalSaved: 17300, stateTaxNow: 6900, kind: 'sticky' });
    expect(line).toContain('and about $6,900 a year your state takes now.');
    expect(line).toContain("Your state needs a CPA's eyes before the move.");
  });

  it('COPY_Q3.costLine renders the standard Mérida range', () => {
    expect(COPY_Q3.costLine(1450, 1950)).toBe(
      'The same monthly life runs roughly $1,450–$1,950 in a city like Mérida.',
    );
  });

  it('formatTelegramQ3 summarises the figures for Vito', () => {
    const input = { state: 'TX', annualIncome: 65000, monthlyCost: 3200 };
    expect(formatTelegramQ3('Sarah', input, calculateQ3(input))).toBe(
      [
        '📊 Calculator: Sarah',
        'State: Texas',
        'Income: $65,000/yr',
        'Cost of living now: $3,200/mo',
        'Federal tax saved (FEIE): $5,600/yr',
        'State tax now: none (no-wage-tax state)',
      ].join('\n'),
    );
  });
});
