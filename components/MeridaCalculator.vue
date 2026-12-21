<!--
  Fresh Start — Q3 calculator ("Run your numbers.")
  Per the corrected application spec, this is quiz step 3, seen by everyone.
  Three inputs: current US state (dropdown), annual income, and current monthly
  cost of living. It renders two lines the moment state + income are valid:
    Line 1 — the personalised tax line (federal FEIE saving + state tax now,
             with the no-wage-tax and sticky-state variants).
    Line 2 — the standard Mérida monthly cost-of-living range.
  A best-effort POST to /api/calculator mirrors the same figures to
  ActiveCampaign and replies on Telegram. The lead is identified by the existing
  `quiz_session` cookie, so no prop is required.

  NOTE: final placement is Q3 inside the quiz (QuizPopup.vue); this component is
  currently still mounted on the confirmation screen pending that quiz work.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  calculateQ3,
  COPY_Q3,
  STATE_OPTIONS,
  parseMoney,
  type Q3Result,
} from '../utils/freshStartCalculator';

// The quiz stores the lead's session id in this cookie; Lead.sessionId is unique.
const quizSession = useCookie<string | null>('quiz_session');

const state = ref('');
const incomeRaw = ref('');
const monthlyRaw = ref('');
let posted = ''; // guards against re-POSTing the same numbers

const income = computed(() => parseMoney(incomeRaw.value));
const monthly = computed(() => parseMoney(monthlyRaw.value));
// The cost-of-living line is standard, so the result only needs a state and an
// income. Monthly cost is captured when given, but doesn't gate the display.
const ready = computed(() => state.value !== '' && !Number.isNaN(income.value));
const result = computed<Q3Result | null>(() =>
  ready.value
    ? calculateQ3({
        state: state.value,
        annualIncome: income.value,
        monthlyCost: Number.isNaN(monthly.value) ? 0 : monthly.value,
      })
    : null,
);

// Mirror the figures to the server once per distinct (state, income, cost).
// Fire-and-forget: the lead already sees the numbers, so a sync failure is silent.
function sync() {
  if (!ready.value) return;
  const monthlyValue = Number.isNaN(monthly.value) ? 0 : monthly.value;
  const key = `${state.value}|${income.value}|${monthlyValue}`;
  if (key === posted) return;
  posted = key;
  $fetch('/api/calculator', {
    method: 'POST',
    body: {
      sessionId: quizSession.value ?? '',
      state: state.value,
      annualIncome: income.value,
      monthlyCost: monthlyValue,
    },
  }).catch(() => {});
}
</script>

<template>
  <section class="calc" aria-labelledby="calc-h">
    <h2 id="calc-h" class="calc__title">{{ COPY_Q3.question }}</h2>

    <div class="calc__fields">
      <div class="calc__field">
        <label for="calc-state">{{ COPY_Q3.stateLabel }}</label>
        <select id="calc-state" v-model="state" @change="sync">
          <option value="" disabled>{{ COPY_Q3.statePlaceholder }}</option>
          <option v-for="opt in STATE_OPTIONS" :key="opt.code" :value="opt.code">
            {{ opt.name }}
          </option>
        </select>
      </div>

      <div class="calc__field">
        <label for="calc-income">{{ COPY_Q3.incomeLabel }}</label>
        <input
          id="calc-income"
          v-model="incomeRaw"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          :placeholder="COPY_Q3.incomePlaceholder"
          @blur="sync"
        />
      </div>

      <div class="calc__field">
        <label for="calc-cost">{{ COPY_Q3.costLabel }}</label>
        <input
          id="calc-cost"
          v-model="monthlyRaw"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          :placeholder="COPY_Q3.costPlaceholder"
          @blur="sync"
        />
      </div>
    </div>

    <div v-if="result" aria-live="polite" class="calc__result">
      <p class="calc__line">
        {{ COPY_Q3.taxLine(result) }}
      </p>
      <p class="calc__line">
        {{ COPY_Q3.costLine(result.meridaMonthlyLow, result.meridaMonthlyHigh) }}
      </p>
      <p class="calc__disclaimer">{{ COPY_Q3.disclaimer }}</p>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.calc {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: clamp(16px, 2vw, 24px);
  background-color: var(--soft-white);
  border: 1px solid var(--gray-2);
  border-radius: var(--radius-medium);

  &__title {
    margin: 0;
    font-family: var(--font-aeonik, sans-serif);
    font-size: clamp(1.25rem, 3vw, 1.75rem);
    color: var(--dark-green);
  }

  &__fields {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 6px;

    label {
      font-family: var(--font-aeonik, sans-serif);
      font-size: 0.875rem;
      color: var(--dark-green);
    }

    input,
    select {
      width: 100%;
      padding: 12px 14px;
      font-family: var(--font-aeonik, sans-serif);
      font-size: 1rem;
      color: var(--dark-green);
      background-color: var(--white);
      border: 1px solid var(--gray-2);
      border-radius: var(--radius-small);

      &::placeholder {
        color: var(--text-secondary);
      }

      &:focus {
        outline: none;
        border-color: var(--dark-green);
      }
    }
  }

  &__result {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-top: 8px;
    border-top: 1px solid var(--gray-2);
  }

  &__line {
    margin: 0;
    font-family: var(--font-aeonik, sans-serif);
    font-size: clamp(1.05rem, 2.5vw, 1.35rem);
    font-weight: 700;
    color: var(--dark-green);
  }

  &__disclaimer {
    margin: 0;
    font-family: var(--font-aeonik, sans-serif);
    font-size: 0.75rem;
    color: var(--text-secondary);
  }
}
</style>
