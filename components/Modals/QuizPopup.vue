<template>
  <div class="modal">
    <div class="modal_wrapper">
      <transition name="modal-fade">
        <div class="q-modal">
          <transition name="fade">
            <p
              v-if="errorMsg"
              class="q-inline-error q-inline-error--top"
              role="alert"
            >
              {{ errorMsg }}
            </p>
          </transition>

          <div class="q-modal__header">
            <span class="q-modal__title">Fresh Start Application</span>
            <button
              class="q-modal__close"
              type="button"
              aria-label="Close"
              @click="modalStore.closeModal()"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
                <path
                  d="M5 5l14 14M19 5L5 19"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                />
              </svg>
            </button>
          </div>

          <template v-if="phase === 'questions'">
            <div class="q-progress-header">
              <span class="q-progress-label"
                >Question {{ stepIdx + 1 }} of {{ TOTAL_STEPS }}</span
              >
              <span class="q-progress-pct">{{ Math.round(progressPct) }}%</span>
            </div>
            <div
              class="q-progress-segments"
              :style="{ gridTemplateColumns: `repeat(${TOTAL_STEPS}, 1fr)` }"
            >
              <div
                v-for="i in TOTAL_STEPS"
                :key="i"
                class="q-segment"
                :class="{ 'q-segment--filled': i <= stepIdx + 1 }"
              />
            </div>
          </template>

          <div class="q-modal__body">
            <transition :name="transitionName" mode="out-in">
              <!-- ───────────── INTRO ───────────── -->
              <div
                v-if="phase === 'intro'"
                key="intro"
                class="q-slide q-slide--intro"
              >
                <div class="q-intro">
                  <h1 class="q-intro__title">{{ INTRO.title }}</h1>
                  <p class="q-intro__body">{{ INTRO.body }}</p>
                  <p class="q-intro__pull">{{ INTRO.pull }}</p>
                  <button
                    class="q-btn-dark"
                    type="button"
                    @click="startApplication()"
                  >
                    {{ INTRO.button }} →
                  </button>
                </div>
                <p class="q-disclaimer">{{ DISCLAIMER }}</p>
              </div>

              <!-- ───────────── QUESTIONS ───────────── -->
              <div
                v-else-if="phase === 'questions'"
                :key="currentKey"
                class="q-slide"
              >
                <div class="loader-wrapper" v-if="busy"><Loader /></div>

                <div class="q-step">
                  <h2 class="q-title">{{ cur.title }}</h2>
                  <p v-if="cur.sub" class="q-hint">{{ cur.sub }}</p>

                  <!-- multiple choice -->
                  <div
                    v-if="cur.type === 'choice'"
                    class="q-options"
                    role="radiogroup"
                  >
                    <button
                      v-for="opt in cur.options"
                      :key="opt.value"
                      type="button"
                      class="q-opt"
                      :class="{ active: a[currentKey] === opt.value }"
                      role="radio"
                      :aria-checked="a[currentKey] === opt.value"
                      @click="pick(currentKey, opt.value)"
                    >
                      <span class="q-opt__label">{{ opt.label }}</span>
                      <span
                        class="q-opt__radio"
                        :class="{ checked: a[currentKey] === opt.value }"
                      />
                    </button>
                  </div>

                  <!-- contact (Q2) -->
                  <div v-else-if="cur.type === 'contact'" class="q-details">
                    <div class="q-field">
                      <label for="f-first">First name</label>
                      <input
                        id="f-first"
                        v-model="contact.firstName"
                        type="text"
                        placeholder="What should we call you?"
                        autocomplete="given-name"
                      />
                    </div>
                    <div class="q-field">
                      <label for="f-email">Email</label>
                      <input
                        id="f-email"
                        v-model="contact.email"
                        type="email"
                        placeholder="you@email.com"
                        autocomplete="email"
                        inputmode="email"
                      />
                      <p class="q-field__help">{{ EMAIL_CONSENT }}</p>
                    </div>
                    <div class="q-field">
                      <label for="f-phone">Phone</label>
                      <input
                        id="f-phone"
                        v-model="contact.phone"
                        type="tel"
                        placeholder="Your mobile number"
                        autocomplete="tel"
                        inputmode="tel"
                      />
                    </div>
                    <label class="q-check">
                      <input type="checkbox" v-model="consent.sms" />
                      <span>{{ TCPA_TEXT }}</span>
                    </label>
                  </div>

                  <!-- typed answer -->
                  <div v-else-if="cur.type === 'text'" class="q-field">
                    <label
                      :for="`f-${currentKey}`"
                      :class="{ 'q-field__label--strong': cur.strongLabel }"
                      >{{ cur.fieldLabel }}</label
                    >
                    <textarea
                      :id="`f-${currentKey}`"
                      v-model="a[currentKey]"
                      class="q-textarea"
                      :maxlength="TEXT_MAX"
                      :placeholder="cur.placeholder"
                      rows="6"
                    />
                    <p class="q-field__help">{{ cur.helper }}</p>
                  </div>
                </div>

                <div class="q-navigation">
                  <button
                    class="q-nav-back"
                    type="button"
                    :disabled="busy"
                    @click="back()"
                  >
                    ← Back
                  </button>
                  <button
                    class="q-nav-next"
                    type="button"
                    :class="{ 'q-nav-next--active': canNext }"
                    :disabled="!canNext || busy"
                    @click="onNext()"
                  >
                    {{ cur.cta }} →
                  </button>
                </div>
              </div>

              <!-- ───────────── LOADING RESULTS ───────────── -->
              <div
                v-else-if="phase === 'loading'"
                key="loading"
                class="q-slide q-slide--loading"
                role="status"
                aria-live="polite"
              >
                <!-- <Loader /> -->
                 <div class="ios-spinner" aria-hidden="true">
                  <div class="ios-spinner__blade" v-for="n in 12" :key="n"></div>
                </div>
                <h2 class="q-loading__title">Loading your results…</h2>
                <p class="q-loading__sub">Reviewing your answers</p>
              </div>

              <!-- ───────────── ENDINGS ───────────── -->
              <div
                v-else-if="phase === 'ending'"
                :key="`end-${ending}`"
                class="q-slide"
              >
                <!-- <div class="q-end">
                  <template v-if="ending === 'qualified'">
                    <div class="q-done-icon">
                      <svg viewBox="0 0 27 19" fill="none">
                        <path
                          d="M1 9.33333L9.33333 17.6667L26 1"
                          stroke="#F9F9F9"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </div>
                    <h2 class="q-end__title">Your application is in.</h2>

                    <div class="q-call-card">
                      <span class="q-call-card__icon">
                        <svg viewBox="0 0 24 24" fill="none">
                          <path
                            d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"
                            stroke="currentColor"
                            stroke-width="1.6"
                            stroke-linejoin="round"
                          />
                        </svg>
                      </span>
                      <span class="q-call-card__text">
                        <span class="q-call-card__label">Vito will call from</span>
                        <strong>{{ VITO_PHONE_DISPLAY }}</strong>
                      </span>
                    </div>

                    <button
                      class="q-btn-primary"
                      type="button"
                      @click="saveVitoContact()"
                    >
                      Save Vito’s contact
                    </button>

                    <div class="q-end__body">
                      <p>
                        Thanks for filling this out honestly. Based on your
                        answers, you’re a fit for what we do, and the next step
                        is a short call with Vito, our relocation specialist.
                        He’s reviewing your application now and will call you
                        <strong>{{ callWhen }}</strong
                        >, from {{ VITO_PHONE_DISPLAY }}, so keep your phone
                        close.
                      </p>
                      <p>
                        On that call he’ll walk you through your personalized
                        breakdown, your income, your remote setup, what your
                        monthly life actually costs in Mexico, and if it makes
                        sense, he’ll get your decision call on the calendar.
                      </p>
                      <p>
                        The program is $3,000 for a 90-day engagement, and the
                        decision call is where that gets decided. Come ready to
                        make the call, not just take one.
                      </p>
                    </div>
                  </template>

                  <template v-else-if="ending === 'long-runway'">
                    <div class="q-done-icon">
                      <svg viewBox="0 0 27 19" fill="none">
                        <path
                          d="M1 9.33333L9.33333 17.6667L26 1"
                          stroke="#F9F9F9"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </div>
                    <h2 class="q-end__title">Your application is in.</h2>
                    <div class="q-end__body">
                      <p>
                        You’re qualified, your timeline just says later, so
                        we’ll stay in touch and Vito will reach out when you’re
                        closer.
                      </p>
                      <p>Your personalized breakdown is on its way to your inbox.</p>
                    </div>
                    <p class="q-end__close-note">You can close this window.</p>
                  </template>

                  <template v-else>
                    <h2 class="q-end__title">Your application is in.</h2>
                    <div class="q-end__body">
                      <p>
                        Thanks for filling this out honestly. Based on your
                        answers, you’re not a fit for the Fresh Start program
                        right now, and I’d rather tell you that straight than
                        waste your time on a call that goes nowhere.
                      </p>
                      <p>
                        The program is built for people who already earn
                        remotely and are ready to move within the next few
                        months. That’s not a value judgment, it’s just who the
                        90-day engagement is designed around.
                      </p>
                      <p>
                        Two things before you go. First, your personalized
                        breakdown is still yours. It’s on its way to your inbox,
                        built from your answers, not a template.
                      </p>
                      <p>
                        Second, most people who aren’t ready today are ready in
                        six months. The gap is usually one thing: the remote
                        income, the savings, or the timing. If that’s you, stay
                        on the list, and when your situation shifts, you can
                        reapply in two minutes.
                      </p>
                    </div>
                    <button
                      class="q-btn-dark"
                      type="button"
                      :disabled="requestingBreakdown || breakdownSent"
                      @click="requestBreakdown()"
                    >
                      {{
                        breakdownSent
                          ? "Breakdown sent. Check your inbox"
                          : requestingBreakdown
                            ? "Sending…"
                            : "Send My Breakdown"
                      }}
                    </button>
                  </template>

                  <p class="q-disclaimer q-disclaimer--end">{{ DISCLAIMER }}</p>
                </div> -->

                <div class="q-end">
                  <!-- A. Qualified -->
                  <template v-if="ending === 'qualified'">
                    <div class="q-done-icon">
                      <svg viewBox="0 0 27 19" fill="none">
                        <path
                          d="M1 9.33333L9.33333 17.6667L26 1"
                          stroke="#F9F9F9"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </div>
                    <h2 class="q-end__title">Your application is in.</h2>

                    <div class="q-call-card">
                      <span class="q-call-card__icon">
                        <svg viewBox="0 0 24 24" fill="none">
                          <path
                            d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"
                            stroke="currentColor"
                            stroke-width="1.6"
                            stroke-linejoin="round"
                          />
                        </svg>
                      </span>
                      <span class="q-call-card__text">
                        <span class="q-call-card__label">Vito will call from</span>
                        <strong>{{ VITO_PHONE_DISPLAY }}</strong>
                      </span>
                    </div>

                    <button
                      class="q-btn-primary"
                      type="button"
                      @click="saveVitoContact()"
                    >
                      Save Vito’s contact
                    </button>

                    <div class="q-end__body">
                      <p>
                        Thanks for filling this out honestly. Based on your
                        answers, you’re a fit for what we do, and the next step
                        is a short call with Vito, our relocation specialist.
                        He’s reviewing your application now and will call you
                        <strong style="font-weight: 700">{{ callWhen }}</strong
                        >, from {{ VITO_PHONE_DISPLAY }}, so keep your phone
                        close.
                      </p>
                      <p>
                        On that call he’ll walk you through your personalized
                        breakdown, your income, your remote setup, what your
                        monthly life actually costs in Mexico, and if it makes
                        sense, he’ll get your decision call on the calendar.
                      </p>
                      <p>
                        The program is $3,000 for a 90-day engagement, and the
                        decision call is where that gets decided. Come ready to
                        make the call, not just take one.
                      </p>
                    </div>

                    <p class="q-end__note">
                      our breakdown hits your inbox within about 30 minutes.
                      When it arrives, if it’s not in your Primary tab, check
                      Promotions and drag it over so nothing from us gets lost.
                    </p>
                  </template>

                  <!-- B. Long runway -->
                  <template v-else-if="ending === 'long-runway'">
                    <div class="q-done-icon">
                      <svg viewBox="0 0 27 19" fill="none">
                        <path
                          d="M1 9.33333L9.33333 17.6667L26 1"
                          stroke="#F9F9F9"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </div>
                    <h2 class="q-end__title">Your application is in.</h2>
                    <div class="q-end__body">
                      <p>
                        You’re qualified, your timeline just says later, so
                        we’ll stay in touch and Vito will reach out when you’re
                        closer.
                      </p>
                    </div>
                    <p class="q-end__note">
                      Your breakdown is in your inbox now. If you don’t see it,
                      check Promotions and drag it to Primary so the rest of the
                      series reaches you.
                    </p>
                    <p class="q-end__close-note">You can close this window.</p>
                  </template>

                  <!-- C. Not a fit -->
                  <template v-else>
                    <h2 class="q-end__title">Your application is in.</h2>
                    <div class="q-end__body">
                      <p>
                        Thanks for filling this out honestly. Based on your
                        answers, you’re not a fit for the Fresh Start program
                        right now.
                      </p>
                      <p>
                        The program is built for people who already earn
                        remotely and are ready to move within the next few
                        months.
                      </p>
                      <p>
                        Your personalized breakdown is still yours. We have
                        built it from your personal answers, just tell us where
                        to send it.
                      </p>
                      <p>
                        Most people who aren’t ready today are ready in six
                        months. The gap is usually one thing: the remote income,
                        the savings, or the timing.
                      </p>
                      <p>
                        If that’s you, stay on the list, and when your situation
                        shifts, you can reapply again.
                      </p>
                    </div>
                    <button
                      class="q-btn-dark"
                      type="button"
                      :disabled="requestingBreakdown || breakdownSent"
                      @click="requestBreakdown()"
                    >
                      {{
                        breakdownSent
                          ? "Breakdown sent. Check your inbox"
                          : requestingBreakdown
                            ? "Sending…"
                            : "Send My Breakdown"
                      }}
                    </button>
                    <p class="q-end__note">
                      Your breakdown will be sent to your inbox. If you don’t
                      see it, check Promotions and drag it to Primary so the
                      rest of the series reaches you.
                    </p>
                  </template>

                  <p class="q-disclaimer q-disclaimer--end">{{ DISCLAIMER }}</p>
                </div>
              </div>
            </transition>
          </div>
        </div>
      </transition>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch } from "vue";
import Loader from "../shared/Loader.vue";

// STORES
import { useModalStore } from "../../stores/modal";

// COMPOSABLES
import { useAttribution } from "../../composables/useAttribution.js";

const modalStore = useModalStore();

// kept so the parent can keep passing v-model without warnings
defineProps({ modelValue: { type: Boolean, default: true } });
defineEmits(["update:modelValue"]);

// ─── Config ────────────────────────────────────────────────────────────────
const TOTAL_STEPS = 7;
const TEXT_MAX = 500;
// 9am–9pm (lead's timezone) call-promise swap.
const TIME_BASED_COPY = true;
const TEST_MODE = ref(false);
// the loading screen stays at least this long (requests run in parallel)
const RESULTS_LOADING_MS = 3000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const VITO_PHONE_DISPLAY = "+1 307 346 3032";
const VITO_PHONE_E164 = "+13073463032";

const INTRO = {
  title: "Fresh Start Qualification Assessment",
  body: "We review every application and speak with a limited number of people each week. It takes about two minutes. Answer honestly, vague answers get declined.",
  pull: "Qualified applicants get a personalized relocation breakdown and a call with a specialist who shows them how the Foreign Earned Income Exclusion and cost-of-living arbitrage can legally reduce what they pay.",
  button: "Start My Application",
};

const DISCLAIMER =
  "Fresh Start provides educational consulting and is not a tax, legal, or financial advisor. Nothing here is personal tax, legal, or financial advice. Eligibility for the Foreign Earned Income Exclusion depends on your circumstances. Consult a qualified CPA about your situation.";

const EMAIL_CONSENT =
  "We’ll send your breakdown here, plus occasional emails on relocating abroad. Unsubscribe anytime.";
const TCPA_TEXT =
  "I agree to receive calls and texts about my application. Reply STOP to opt out anytime.";

// Step order. "contact" is Q2 and is saved through /api/lead/create,
// every other step is saved through /api/quiz.
const STEP_KEYS = ["q1", "contact", "q3", "q4", "q5", "q6", "q7"];

const QUESTIONS = {
  q1: {
    id: 1,
    type: "choice",
    title: "Which best describes your work situation?",
    cta: "Next",
    options: [
      { value: "remote-employee", label: "I work fully remote for a US employer", remote: true },
      { value: "self-employed", label: "I’m self-employed and can work from anywhere", remote: true },
      { value: "location-tied", label: "My job is tied to a location, but I could go remote with the right setup", remote: false },
      { value: "between-jobs", label: "I'm looking for my next career opportunity", remote: false },
    ],
  },
  contact: {
    id: 2,
    type: "contact",
    title: "Your personalized breakdown is almost ready. Where should we send it?",
    cta: "Continue",
  },
  q3: {
    id: 3,
    type: "choice",
    title: "How would you handle the $3,000 program investment?",
    cta: "Next",
    options: [
      { value: "cash", label: "I’d pay it in cash", ok: true },
      { value: "finance", label: "I’d finance it, something like Affirm", ok: true },
      { value: "cannot-cover", label: "I couldn’t cover it right now", ok: false },
      { value: "depends", label: "Depends what the math shows", ok: true },
    ],
  },
  q4: {
    id: 4,
    type: "choice",
    title: "How fast would you be ready to move?",
    cta: "Next",
    options: [
      { value: "within-30-days", label: "Within 30 days", ready: true },
      { value: "1-3-months", label: "1 to 3 months", ready: true },
      { value: "3-6-months", label: "3 to 6 months", ready: true },
      { value: "when-numbers-work", label: "I’d move as soon as the numbers work", ready: false },
      { value: "exploring", label: "I’m mostly exploring options right now", ready: false },
    ],
  },
  // q5: {
  //   id: 5,
  //   type: "choice",
  //   title: "Who else is part of this decision?",
  //   cta: "Next",
  //   options: [
  //     { value: "just-me", label: "It’s just me" },
  //     { value: "partner-in", label: "Me and my partner, we’re both in" },
  //     { value: "family", label: "Me and my family" },
  //     { value: "needs-buy-in", label: "I’d need to get someone else on board" },
  //   ],
  // },
   q5: {
    id: 5,
    type: "text",
    title: "Who else is part of this decision?",
    sub: "So the plan is built for your actual household, not just for you.",
    fieldLabel: "Your situation",
    placeholder:
      "For example: it’s just me, or my partner and I are deciding together, or my family’s involved and here’s where they stand.",
    helper: "A sentence or two is plenty. This stays between us and shapes who the plan covers.",
    cta: "Continue",
  },
  q6: {
    id: 6,
    type: "text",
    title: "Almost done.",
    sub: "So the breakdown reflects your actual situation, not an average person’s.",
    fieldLabel: "Your work and income",
    placeholder:
      "For example: what you do, whether it’s remote, roughly what you make monthly",
    helper: "A sentence or two is plenty. This stays between us and shapes your plan.",
    cta: "Continue",
  },
  q7: {
    id: 7,
    type: "text",
    title: "One last question.",
    fieldLabel: "Explain why you believe you would be a good fit for this program.",
    strongLabel: true,
    placeholder: "",
    helper: "A sentence or two is plenty. We read every answer.",
    cta: "See My Results",
  },
};

// stable keys, the server maps answers by key (not by question number)
const QUESTION_KEYS = {
  q1: "work_situation",
  q3: "investment",
  q4: "timeline",
  q5: "decision_maker",
  q6: "work_income",
  q7: "fit_statement",
};

// text stored next to each answer in /api/quiz
const QUESTION_TEXT = {
  q1: QUESTIONS.q1.title,
  q3: QUESTIONS.q3.title,
  q4: QUESTIONS.q4.title,
  q5: QUESTIONS.q5.title,
  q6: "Your work and income (what you do, whether it’s remote, roughly what you make monthly)",
  q7: QUESTIONS.q7.fieldLabel,
};

// ─── State ─────────────────────────────────────────────────────────────────
const { attribution } = useAttribution();

const quizSession = useCookie("quiz_session", {
  default: () => null,
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
});

const phase = ref("intro"); // intro | questions | loading | ending
const stepIdx = ref(0);
const transitionName = ref("slide-up");

const a = ref({ q1: "", q3: "", q4: "", q5: "", q6: "", q7: "" });
const contact = ref({ firstName: "", phone: "", email: "" });
const consent = ref({ sms: false });

const busy = ref(false);
const errorMsg = ref("");
const leadCreated = ref(false);
const earlyAnswersSent = ref(false);
const lastContactSig = ref("");
const eventSent = ref(false);
const requestingBreakdown = ref(false);
const breakdownSent = ref(false);
const callWhen = ref("");

// ─── Computed ──────────────────────────────────────────────────────────────
const currentKey = computed(() => STEP_KEYS[stepIdx.value]);
const cur = computed(() => QUESTIONS[currentKey.value]);
const progressPct = computed(() => (stepIdx.value / TOTAL_STEPS) * 100);

const canNext = computed(() => {
  const key = currentKey.value;
  if (cur.value.type === "contact") return true; // validated on click
  if (cur.value.type === "choice") return a.value[key] !== "";
  return a.value[key].trim() !== "";
});

function optionOf(key) {
  return QUESTIONS[key].options.find((o) => o.value === a.value[key]);
}

// Routing. DQ wins over "later timeline".
const lane = computed(() => {
  if (!optionOf("q1")?.remote) return "dq-remote";
  if (!optionOf("q3")?.ok) return "dq-money";
  if (!optionOf("q4")?.ready) return "app-long-runway";
  return "app-qualified";
});

const ending = computed(() => {
  if (lane.value === "app-qualified") return "qualified";
  if (lane.value === "app-long-runway") return "long-runway";
  return "dq";
});

const activeCampaignData = computed(() => {
  const attr = attribution.value || {};
  return {
    q1: a.value.q1,
    q3: a.value.q3,
    q4: a.value.q4,
    q5: a.value.q5.trim(),
    workSituation: a.value.q6.trim(),
    fitStatement: a.value.q7.trim(),
    financingFlag: a.value.q3 === "finance",

    utmSource: attr.utm_source,
    utmMedium: attr.utm_medium,
    utmCampaign: attr.utm_campaign,
    utmContent: attr.utm_content,

    fbclid: attr.fbclid,
    fbc: attr.fbc,
    fbp: attr.fbp,

    referrer: attr.referrer,
    landingPage: attr.landing_page,
  };
});

watch([stepIdx, phase], () => {
  errorMsg.value = "";
});

// ─── Lifecycle ─────────────────────────────────────────────────────────────
onMounted(() => {
  document.body.style.overflow = "hidden";
});
onBeforeUnmount(() => {
  document.body.style.overflow = "unset";
});

// ─── Navigation ────────────────────────────────────────────────────────────
function startApplication() {
  if (phase.value !== "intro") return;

  transitionName.value = "slide-up";
  stepIdx.value = 0;

  sendQuizStartEvent();

  phase.value = "questions";
}

function sendQuizStartEvent() {
  if (TEST_MODE.value) return;

  window.fbq?.("trackCustom", "QuizStart");
}

function pick(field, value) {
  a.value[field] = value;
}

function advance() {
  transitionName.value = "slide-up";
  if (stepIdx.value < TOTAL_STEPS - 1) stepIdx.value++;
}

function back() {
  transitionName.value = "slide-down";
  if (stepIdx.value > 0) {
    stepIdx.value--;
  } else {
    phase.value = "intro";
  }
}

function isDisqualified(key) {
  const opt = optionOf(key);
  return opt?.remote === false || opt?.ok === false;
}

async function onNext() {
  if (busy.value || !canNext.value) return;
  const key = currentKey.value;

  if (key === "contact") return submitContact();
  if (key === "q7") return finishApplication();

  busy.value = true;
  try {
    await saveAnswer(key);
  } catch (err) {
    console.error(`Failed to save ${key}:`, err);
    errorMsg.value = "Something went wrong. Please try again.";
    return;
  } finally {
    busy.value = false;
  }

  // Q1 options 3/4 and Q3 "couldn't cover it" end the application here
  const opt = key === "q1" || key === "q3" ? optionOf(key) : null;
  if (opt && (opt.remote === false || opt.ok === false)) return disqualify();
  advance();
}

// ─── Saving ────────────────────────────────────────────────────────────────
// Q1 is held locally until the contact exists (Q2 submit), then flushed.
// From Q3 on every answer is written on its own submit.
async function saveAnswer(key) {
  if (TEST_MODE.value) return;
  if (key === "q1" && !leadCreated.value) return;
  await updateQuiz(key);
}

function answerFor(key) {
  const v = a.value[key];
  return typeof v === "string" ? v.trim() : v;
}

async function updateQuiz(key) {
  if (!quizSession.value) quizSession.value = crypto.randomUUID();

  const result = await $fetch("/api/quiz", {
    method: "POST",
    body: {
      sessionId: quizSession.value,
      questionId: QUESTIONS[key].id,
      questionKey: QUESTION_KEYS[key],
      question: QUESTION_TEXT[key],
      answer: answerFor(key),
      attribution: attribution.value,
    },
  });

  if (!result?.success) {
    throw new Error(result?.error || "Failed to save answer");
  }
  if (result.sessionId) quizSession.value = result.sessionId;
  return result;
}

async function createLead(extra = {}) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  const leadResult = await $fetch("/api/lead/create", {
    method: "POST",
    body: {
      firstName: contact.value.firstName.trim(),
      lastName: "",
      phoneNumber: contact.value.phone.trim(),
      userEmail: contact.value.email.trim(),
      timezone,
      sessionId: quizSession.value,
      // Q7 (fit statement) goes into the CRM note field
      quizComment: a.value.q7.trim(),
      consentEmail: true,
      consentSms: consent.value.sms,
      consentSmsText: TCPA_TEXT,
      attribution: attribution.value,
      ac: activeCampaignData.value,
      workSituation: a.value.q6.trim(),
      ...extra,
    },
  });

  if (leadResult?.sessionId) quizSession.value = leadResult.sessionId;

  leadCreated.value = true;
  return leadResult;
}

async function submitContact() {
  errorMsg.value = "";
  const firstName = contact.value.firstName.trim();
  const email = contact.value.email.trim();
  const phone = contact.value.phone.trim();

  if (!firstName || !email || !phone) {
    errorMsg.value = "Please fill in all fields to continue.";
    return;
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    errorMsg.value = "Please enter a valid email address.";
    return;
  }
  if (phone.replace(/\D/g, "").length < 7) {
    errorMsg.value = "Please enter a valid phone number.";
    return;
  }
  if (!consent.value.sms) {
    errorMsg.value = "Please agree to receive calls and texts to continue.";
    return;
  }

  busy.value = true;
  try {
    if (!TEST_MODE.value) {
      if (!quizSession.value) quizSession.value = crypto.randomUUID();

      const sig = JSON.stringify([firstName, email, phone, a.value.q1]);
      if (sig !== lastContactSig.value) {
        await createLead();
        lastContactSig.value = sig;
      }

      // the contact exists now, so flush Q1
      if (!earlyAnswersSent.value) {
        try {
          await updateQuiz("q1");
          earlyAnswersSent.value = true;
        } catch (err) {
          console.error("Failed to save q1:", err);
        }
      }
    }
  } catch (err) {
    console.error("Contact creation failed:", err);
    errorMsg.value = "Something went wrong. Please try again.";
    return;
  } finally {
    busy.value = false;
  }
  if (isDisqualified("q1")) return disqualify();
  advance();
}

// function buildCallPromise() {
//   if (!TIME_BASED_COPY) {
//     return "within a few minutes, or first thing in the morning if it’s late";
//   }
//   const hour = new Date().getHours(); // browser time = lead's local time
//   return hour >= 9 && hour < 21
//     ? "within the next few minutes"
//     : "first thing tomorrow morning";
// }

function buildCallPromise() {
  if (!TIME_BASED_COPY) {
    return "within a few minutes, or first thing in the morning if it’s late";
  }

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      hour12: false,
    }).format(new Date())
  );

  return hour >= 9 && hour < 21
    ? "within the next few minutes"
    : "first thing tomorrow morning";
}

// Q7: last typed gate. Shows the loading screen, saves the answer, tags the lane,
// fires the pixel (qualified lane only, once), then shows the ending.
async function finishApplication() {
  if (busy.value) return;
  busy.value = true;
  errorMsg.value = "";

  transitionName.value = "slide-up";
  phase.value = "loading";

  try {
    await Promise.all([
      (async () => {
        if (TEST_MODE.value) return;
        await updateQuiz("q7");
        await createLead({ quizCompleted: true, lane: lane.value });
      })(),
      sleep(RESULTS_LOADING_MS),
    ]);
  } catch (err) {
    console.error("Failed to finish application:", err);
    // back to Q7 with the typed text intact
    transitionName.value = "slide-down";
    phase.value = "questions";
    busy.value = false;
    await nextTick(); // the phase watcher clears errors, so set it afterwards
    errorMsg.value = "Something went wrong. Please try again.";
    return;
  }

  busy.value = false;
  callWhen.value = buildCallPromise();

  if (ending.value === "qualified" && !eventSent.value && !TEST_MODE.value) {
    eventSent.value = true;
    const codes = { cash: "A", depends: "B", finance: "C" };
    sendQualifiedEvent({
      q4FinancialReadiness: codes[a.value.q3] || a.value.q3,
      financingFlag: a.value.q3 === "finance",
    });
  }

  transitionName.value = "slide-up";
  phase.value = "ending";
}

// Custom event from browser and server; the shared eventId lets Meta dedupe
function sendQualifiedEvent(customData) {
  const eventName = "quiz_qualified";
  const eventId = crypto.randomUUID();

  window.fbq?.("trackCustom", eventName, customData, { eventID: eventId });

  $fetch("/api/meta/capi", {
    method: "POST",
    body: {
      eventName,
      eventId,
      customData,
      eventSourceUrl: window.location.href,
      email: contact.value.email.trim(),
      phone: contact.value.phone,
      firstName: contact.value.firstName,
      fbp: useCookie("_fbp").value,
      fbc: useCookie("_fbc").value,
    },
  }).catch(console.error);
}

// Early DQ: no tracking calls on this path
async function disqualify() {
  if (!TEST_MODE.value && leadCreated.value) {
    busy.value = true;
    try {
      await createLead({ quizCompleted: true, lane: lane.value });
    } catch (err) {
      // the answer itself is already saved, so still show the ending
      console.error("Failed to tag disqualified lead:", err);
    } finally {
      busy.value = false;
    }
  }
  transitionName.value = "slide-up";
  phase.value = "ending";
}

// DQ ending button
async function requestBreakdown() {
  if (requestingBreakdown.value || breakdownSent.value) return;
  errorMsg.value = "";
  requestingBreakdown.value = true;
  try {
    if (!TEST_MODE.value) await createLead({ breakdownRequested: true, lane: lane.value });
    breakdownSent.value = true;
  } catch (err) {
    console.error("Breakdown request failed:", err);
    errorMsg.value = "Something went wrong. Please try again.";
  } finally {
    requestingBreakdown.value = false;
  }
}

// "Save Vito's contact" -> downloads a .vcf
function saveVitoContact() {
  const vcf = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "FN:Vito (Fresh Start)",
    "N:;Vito (Fresh Start);;;",
    "ORG:Fresh Start",
    `TEL;TYPE=CELL,VOICE:${VITO_PHONE_E164}`,
    "END:VCARD",
  ].join("\r\n");

  const url = URL.createObjectURL(new Blob([vcf], { type: "text/vcard" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "vito-fresh-start.vcf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

<style scoped lang="scss">
@use "/styles/mixins.scss" as mixins;

// Always-visible scrollbar that sits in the modal padding, away from the content.
// The scroll container is pulled into the padding with a negative margin and
// gives the same amount back as padding, so the content width does not change.
@mixin scroll-area {
  overflow-y: auto;
  overflow-x: hidden;
  margin-right: calc(var(--scroll-offset) * -1);
  padding-right: var(--scroll-offset);

  /* WebKit/Blink: a styled scrollbar is always shown, even on macOS */
  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-track {
    background: var(--light-grey);
    border-radius: 10px;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--gray-3);
    border-radius: 10px;
  }
  &::-webkit-scrollbar-thumb:hover {
    background: var(--gray-4);
  }

  /* Firefox */
  @supports not selector(::-webkit-scrollbar) {
    scrollbar-width: thin;
    scrollbar-color: var(--gray-3) var(--light-grey);
  }
}

.modal {
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(10px);
}

.modal_wrapper {
  pointer-events: all;
}

.q-modal {
  background: #ffffff;
  border-radius: var(--radius-medium);
  width: clamp(300px, 90vw, 700px);
  max-width: 700px;
  height: auto;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.18);
  position: relative;
  overflow: hidden;

  @media (max-width: 480px) {
    min-height: 90vh;
    max-height: 96vh;
    border-radius: var(--radius-small);
    width: clamp(280px, 95vw, 700px);
  }
}

.q-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 30px 30px 0;
  flex-shrink: 0;

  @media screen and (max-width: 768px) {
    padding: 25px 25px 0;
  }
  @media screen and (max-width: 480px) {
    padding: 20px 20px 0;
  }
}

.q-modal__title {
  @include mixins.fz-h5;
  color: var(--dark-green);
  font-size: 16px;
}

.q-modal__close {
  width: 28px;
  height: 28px;
  border: none;
  background: none;
  border-radius: 50%;
  color: var(--dark-green);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all ease 0.3s;
  flex-shrink: 0;

  &:hover {
    background: var(--dark-green);
    color: var(--soft-white);
  }
}

.q-progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 30px 15px;
  flex-shrink: 0;

  @media screen and (max-width: 768px) {
    padding: 20px 25px 15px;
  }
  @media screen and (max-width: 480px) {
    padding: 20px 20px 15px;
  }
}

.q-progress-label,
.q-progress-pct {
  @include mixins.caption-font($color: var(--dark-green));
  font-weight: 500;
}

.q-progress-segments {
  display: grid;
  gap: 6px;
  padding: 0 30px;
  flex-shrink: 0;

  @media screen and (max-width: 768px) {
    padding: 0 25px;
  }
  @media screen and (max-width: 480px) {
    padding: 0 20px;
  }
}

.q-segment {
  height: 8px;
  border-radius: 100px;
  background: var(--light-grey);
  transition: background 0.35s ease;

  &--filled {
    background: var(--dark-green);
  }
}

.q-modal__body {
  --scroll-offset: 18px; // how far the scrollbar moves into the right padding
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 28px 30px 30px;
  position: relative;
  overflow: hidden;

  @media screen and (max-width: 768px) {
    --scroll-offset: 14px;
    padding: 25px;
  }
  @media (max-width: 480px) {
    --scroll-offset: 10px;
    padding: 22px 20px 20px;
  }
}

.q-slide {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  position: relative;
  min-height: 0;
}

.loader-wrapper {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(3px);
  border-radius: var(--radius-small);
  z-index: 10;
}

/* ── Intro ─────────────────────────────────────────────── */
.q-slide--intro {
  justify-content: space-between;
  @include scroll-area;
}

.q-intro {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-top: 16px;
}

.q-intro__title {
  @include mixins.fz-h3($color: var(--dark-green));
  font-size: clamp(30px, 6vw, 33px);
  line-height: 1.1;
  font-weight: 700;
  margin: 0;
}

.q-intro__body {
  @include mixins.fz-body($color: var(--gray-6));
  font-size: 18px;
  line-height: 1.55;
  margin: 0;

  @media (max-width: 480px) {
    font-size: 16px;
  }
}

.q-intro__pull {
  @include mixins.fz-body($color: var(--dark-green));
  font-size: 17px;
  line-height: 1.55;
  margin: 0;
  padding: 22px 24px;
  background: var(--surface-green);
  border-radius: 20px;

  @media (max-width: 480px) {
    font-size: 15px;
    padding: 18px 20px;
  }
}

.q-disclaimer {
  @include mixins.caption-font;
  font-size: 13px;
  line-height: 1.6;
  color: var(--gray-6);
  margin: 24px 0 0;
  padding-top: 18px;
  border-top: 1px solid var(--gray-2);
  flex-shrink: 0;

  &--end {
    margin-top: auto;
  }
}

/* ── Loading results ───────────────────────────────────── */
.q-slide--loading {
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
  min-height: 320px;
}

.q-loading__title {
  @include mixins.fz-h3($color: var(--dark-green));
  font-weight: 500;
  margin: 12px 0 0;
}

.q-loading__sub {
  @include mixins.fz-body($color: var(--gray-5));
  margin: 0;
}
.ios-spinner {
  position: relative;
  width: 44px;
  height: 44px;
  flex-shrink: 0;

  &__blade {
    position: absolute;
    top: 0;
    left: 50%;
    width: 3px;
    height: 100%;
    margin-left: -1.5px;

    &::before {
      content: "";
      display: block;
      width: 100%;
      height: 28%;
      border-radius: 3px;
      background: var(--dark-green);
    }

    @for $i from 1 through 12 {
      &:nth-child(#{$i}) {
        transform: rotate(#{($i - 1) * 30}deg);

        &::before {
          animation: ios-spinner-fade 1s linear infinite;
          animation-delay: calc(#{$i - 1} * (1s / 12));
        }
      }
    }
  }
}

@keyframes ios-spinner-fade {
  0% { opacity: 1; }
  100% { opacity: 0.15; }
}

/* ── Questions ─────────────────────────────────────────── */
.q-step {
  flex: 1 1 auto;
  min-height: 0;
  padding-top: 2px;
  padding-bottom: 16px;
  padding-left: 2px;
  @include scroll-area;
}

.q-title {
  @include mixins.fz-h3($color: var(--dark-green));
  font-weight: 500;
  margin: 0 0 10px;
}

.q-hint {
  @include mixins.fz-body($color: var(--gray-6));
  margin: 0 0 24px;
}

.q-title + .q-options,
.q-title + .q-details,
.q-title + .q-field {
  margin-top: 22px;
}

.q-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.q-opt {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 24px 26px;
  background: #ffffff;
  border: 1.5px solid var(--gray-2);
  border-radius: var(--radius-small);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.18s ease,
    background 0.18s ease;

  @media (max-width: 480px) {
    padding: 18px;
  }

  &:hover {
    background: rgba(0, 51, 35, 0.03);
  }

  &.active {
    background: rgba(0, 51, 35, 0.05);
  }
}

.q-opt__label {
  @include mixins.fz-body;
  font-size: 15px;
  font-weight: 500;
  color: var(--dark-green);
  flex: 1;
}

.q-opt__radio {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid var(--gray-3);
  flex-shrink: 0;
  display: grid;
  place-content: center;
  background: #ffffff;
  transition: border-color 0.18s;

  &.checked {
    border-color: var(--dark-green);

    &::after {
      content: "";
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--dark-green);
    }
  }
}

.q-details {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.q-field {
  display: flex;
  flex-direction: column;
  gap: 8px;

  label {
    @include mixins.fz-body($color: var(--dark-green));
    font-size: 14px;
    font-weight: 600;
  }

  input[type="text"],
  input[type="email"],
  input[type="tel"] {
    @include mixins.fz-body;
    font-size: 15px;
    background: #ffffff;
    border: 1.5px solid var(--gray-2);
    border-radius: var(--radius-small);
    color: var(--dark-green);
    padding: 16px 18px;
    outline: none;
    transition: border-color 0.18s;
    width: 100%;
    box-sizing: border-box;

    &:focus {
      border-color: var(--dark-green);
    }
    &::placeholder {
      color: var(--gray-4);
    }
  }
}

.q-field__label--strong {
  font-size: 16px !important;
}

.q-field__help {
  @include mixins.caption-font;
  font-size: 13px;
  line-height: 1.5;
  color: var(--gray-5);
  margin: 0;
}

.q-textarea {
  @include mixins.fz-body;
  font-size: 15px;
  width: 100%;
  min-height: 190px;
  background: #ffffff;
  border: 1.5px solid var(--gray-2);
  border-radius: var(--radius-small);
  color: var(--dark-green);
  padding: 16px 18px;
  resize: vertical;
  outline: none;
  transition: border-color 0.18s;
  box-sizing: border-box;

  &:focus {
    border-color: var(--dark-green);
  }
  &::placeholder {
    color: var(--gray-4);
  }
}

.q-check {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  cursor: pointer;
  font-size: 14px;
  line-height: 1.5;
  color: var(--gray-5);

  input {
    appearance: none;
    -webkit-appearance: none;
    width: 24px;
    height: 24px;
    flex-shrink: 0;
    margin: 0;
    background: #ffffff;
    border: 1.5px solid var(--gray-3);
    border-radius: 7px;
    cursor: pointer;
    display: grid;
    place-content: center;
    transition:
      background 0.18s,
      border-color 0.18s;

    &::after {
      content: "";
      width: 11px;
      height: 6px;
      border-left: 2px solid #ffffff;
      border-bottom: 2px solid #ffffff;
      transform: rotate(-45deg) translate(1px, -1px);
      opacity: 0;
    }

    &:checked {
      background: var(--dark-green);
      border-color: var(--dark-green);

      &::after {
        opacity: 1;
      }
    }

    &:focus-visible {
      outline: 2px solid var(--dark-green);
      outline-offset: 2px;
    }
  }
}

.q-navigation {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0 0;
}

.q-nav-back {
  background: none;
  border: 1.5px solid var(--gray-2);
  border-radius: 14px;
  @include mixins.fz-body($color: var(--dark-green));
  padding: 14px 24px;
  cursor: pointer;
  transition: background 0.18s;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;

  &:hover {
    background: var(--light-grey);
  }
}

.q-nav-next {
  background: var(--gray-3);
  border: none;
  border-radius: 14px;
  padding: 14px 28px;
  @include mixins.fz-body($color: #ffffff);
  font-weight: 600;
  cursor: not-allowed;
  transition:
    background 0.2s ease,
    transform 0.15s ease;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;

  &--active:not(:disabled) {
    background: var(--dark-green);
    cursor: pointer;

    &:hover {
      background: var(--primary-btn-hover, #004c34);
      transform: translateY(-1px);
    }
  }

  &:disabled {
    cursor: not-allowed;
  }
}

/* ── Buttons shared by intro / endings ─────────────────── */
.q-btn-dark {
  background: var(--dark-green);
  color: #ffffff;
  border: none;
  border-radius: var(--radius-small);
  font-size: 17px;
  font-weight: 700;
  padding: 20px 24px;
  width: 100%;
  cursor: pointer;
  transition:
    background 0.2s ease,
    transform 0.15s ease;

  &:hover:not(:disabled) {
    background: var(--primary-btn-hover, #004c34);
    transform: translateY(-1px);
  }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.q-btn-primary {
  @include mixins.button-secondary;
  border-radius: var(--radius-small);
  color: var(--dark-green);
  font-size: 16px;
  font-weight: 700;
  padding: 18px 22px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

/* ── Endings ───────────────────────────────────────────── */
.q-end {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 18px;
  padding-top: 4px;
  padding-bottom: 4px;
  padding-left: 2px;
  @include scroll-area;
}

.q-done-icon {
  width: 100px;
  height: 100px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  background: var(--surface-green);
  border-radius: 50%;
  margin: 0 auto;

  svg {
    width: 75%;
    height: 75%;
    background: var(--dark-green);
    padding: 20px;
    border-radius: 50%;
    box-sizing: border-box;
  }
}

.q-end__title {
  @include mixins.fz-h3($color: var(--dark-green));
  font-weight: 500;
  text-align: center;
  margin: 0;
}

.q-end__body {
  display: flex;
  flex-direction: column;
  gap: 16px;

  p {
    @include mixins.fz-body($color: var(--dark-green));
    line-height: 1.65;
    margin: 0;
  }
  strong {
    font-weight: 700;
  }
}

.q-end__note {
  @include mixins.fz-body($color: var(--soft-grey));
  font-size: 15px;
  line-height: 1.6;
  margin: 0;
  padding: 16px 18px;
  background: var(--light-grey);
  border-radius: var(--radius-small);
  flex-shrink: 0;

  @media (max-width: 480px) {
    font-size: 14px;
  }
}

.q-end__close-note {
  @include mixins.fz-body($color: var(--gray-6));
  font-size: 15px;
  text-align: center;
  margin: 4px 0 0;
}

.q-call-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 16px 20px;
  border: 1.5px solid var(--gray-2);
  border-radius: var(--radius-small);
  flex-shrink: 0;
}

.q-call-card__icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--surface-green);
  color: var(--dark-green);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  svg {
    width: 22px;
    height: 22px;
  }
}

.q-call-card__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: var(--dark-green);

  strong {
    font-size: 20px;
    font-weight: 700;
  }
}

.q-call-card__label {
  @include mixins.caption-font;
  font-size: 14px;
  color: var(--gray-5);
}

/* ── Errors / transitions ──────────────────────────────── */
.q-inline-error {
  font-size: 13px;
  margin: 0;
  padding: 9px 12px;
  border-radius: 8px;

  &--top {
    position: absolute;
    top: 12px;
    left: 20px;
    right: 20px;
    z-index: 30;
    color: #b42318;
    font-weight: 500;
    background: #fdeceb;
    border: 1px solid rgba(217, 53, 53, 0.45);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
  }
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.25s ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

.slide-up-enter-active,
.slide-up-leave-active,
.slide-down-enter-active,
.slide-down-leave-active {
  transition: all 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-up-enter-from {
  opacity: 0;
  transform: translateY(18px);
}
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(-18px);
}
.slide-down-enter-from {
  opacity: 0;
  transform: translateY(-18px);
}
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(18px);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .slide-up-enter-active,
  .slide-up-leave-active,
  .slide-down-enter-active,
  .slide-down-leave-active {
    transition: opacity 0.15s;
  }
  .slide-up-enter-from,
  .slide-up-leave-to,
  .slide-down-enter-from,
  .slide-down-leave-to {
    transform: none;
  }
}
</style>