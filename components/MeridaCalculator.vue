<!--
  Fresh Start qualified-screen calculator ("Your numbers, roughly.")
  Shown on the confirmation page, inside the "Three things before we talk"
  section. It computes the estimate in the browser instantly, then fires a
  best-effort POST to /api/calculator (server recomputes, writes ActiveCampaign,
  replies on Telegram). The lead is identified by the existing `quiz_session`
  cookie, so no prop is required.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { calculate, COPY, parseMoney, usd, type CalculatorResult } from '../utils/freshStartCalculator';

// The quiz stores the lead's session id in this cookie; Lead.sessionId is unique.
const quizSession = useCookie<string | null>('quiz_session');

const location = ref('');
const monthlyRaw = ref('');
const incomeRaw = ref('');
const result = ref<CalculatorResult | null>(null);

const monthly = computed(() => parseMoney(monthlyRaw.value));
const income = computed(() => parseMoney(incomeRaw.value));
const ready = computed(() => !Number.isNaN(monthly.value) && !Number.isNaN(income.value));

function run() {
  if (!ready.value) return;
  const input = { location: location.value, monthlyCost: monthly.value, annualIncome: income.value };
  result.value = calculate(input); // show instantly; the server call below is fire-and-forget
  $fetch('/api/calculator', {
    method: 'POST',
    body: { sessionId: quizSession.value ?? '', ...input },
  }).catch(() => {});
}
</script>

<template>
  <section class="calc" aria-labelledby="calc-h">
    <h2 id="calc-h" class="calc__title">{{ COPY.title }}</h2>
    <p class="calc__intro">{{ COPY.intro }}</p>

    <div class="calc__fields">
      <div class="calc__field">
        <label for="calc-location">{{ COPY.locationLabel }}</label>
        <input
          id="calc-location"
          v-model="location"
          type="text"
          autocomplete="address-level2"
          :placeholder="COPY.locationPlaceholder"
        />
      </div>

      <div class="calc__field">
        <label for="calc-cost">{{ COPY.costLabel }}</label>
        <input
          id="calc-cost"
          v-model="monthlyRaw"
          type="text"
          inputmode="numeric"
          :placeholder="COPY.costPlaceholder"
        />
      </div>

      <div class="calc__field">
        <label for="calc-income">{{ COPY.incomeLabel }}</label>
        <input
          id="calc-income"
          v-model="incomeRaw"
          type="text"
          inputmode="numeric"
          :placeholder="COPY.incomePlaceholder"
        />
      </div>
    </div>

    <button class="calc__button" type="button" :disabled="!ready" @click="run">
      {{ COPY.button }}
    </button>

    <div v-if="result" aria-live="polite" class="calc__result">
      <dl>
        <div class="calc__line">
          <dt>{{ COPY.lineCostOfLiving }}</dt>
          <dd>{{ COPY.perYear(result.costOfLivingLine) }}</dd>
        </div>
        <div class="calc__line">
          <dt>{{ COPY.lineFederal }}</dt>
          <dd>{{ COPY.perYear(result.federalLine) }}</dd>
        </div>
        <div v-if="result.stateLine !== null" class="calc__line">
          <dt>{{ COPY.lineState }}</dt>
          <dd>{{ COPY.perYear(result.stateLine) }}</dd>
        </div>
        <div v-if="result.cityLine !== null" class="calc__line">
          <dt>{{ COPY.lineCity }}</dt>
          <dd>{{ COPY.perYear(result.cityLine) }}</dd>
        </div>
      </dl>
      <p class="calc__big">
        {{ result.low !== null ? COPY.result(result.low, result.high!) : COPY.noLoss }}
      </p>
      <p class="calc__disclaimer">{{ COPY.disclaimer }}</p>
      <p class="calc__note">{{ COPY.household() }}</p>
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

  &__intro {
    margin: 0;
    font-family: var(--font-aeonik, sans-serif);
    font-size: clamp(0.875rem, 2vw, 1rem);
    color: var(--text-secondary);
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

    input {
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

  &__button {
    align-self: flex-start;
    padding: 12px 20px;
    font-family: var(--font-aeonik, sans-serif);
    font-size: 1rem;
    color: var(--soft-white);
    background-color: var(--dark-green);
    border: 1px solid var(--dark-green);
    border-radius: var(--radius-small);
    cursor: pointer;

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__result {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-top: 8px;
    border-top: 1px solid var(--gray-2);

    dl {
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
  }

  &__line {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    font-family: var(--font-aeonik, sans-serif);
    font-size: clamp(0.875rem, 2vw, 1rem);

    dt {
      color: var(--text-secondary);
    }

    dd {
      margin: 0;
      font-weight: 600;
      color: var(--dark-green);
    }
  }

  &__big {
    margin: 0;
    font-family: var(--font-aeonik, sans-serif);
    font-size: clamp(1.125rem, 3vw, 1.5rem);
    font-weight: 700;
    color: var(--dark-green);
  }

  &__disclaimer {
    margin: 0;
    font-family: var(--font-aeonik, sans-serif);
    font-size: 0.75rem;
    color: var(--text-secondary);
  }

  &__note {
    margin: 0;
    font-family: var(--font-aeonik, sans-serif);
    font-size: 0.875rem;
    color: var(--text-secondary);
  }
}
</style>
