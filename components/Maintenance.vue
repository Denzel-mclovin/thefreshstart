<template>
  <main class="maintenance" :style="{ zIndex }">
    <div class="maintenance__card">
      <p class="maintenance__brand">Fresh Start</p>

      <!-- same double circle as the quiz success icon -->
      <div class="maintenance__icon" aria-hidden="true">
        <span>
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
      </div>

      <h1 class="maintenance__title">We’ll be back shortly</h1>

      <p class="maintenance__text">
        Our site is down for scheduled maintenance. We’re making a few
        improvements, so please check back soon.
      </p>

      <!-- echoes the quiz progress bar -->
      <div class="maintenance__progress" aria-hidden="true">
        <span v-for="i in 7" :key="i" :style="{ '--i': i }" />
      </div>

      <p v-if="backAt" class="maintenance__eta">
        Expected back: <strong>{{ backAt }}</strong>
      </p>

      <button class="maintenance__button" type="button" @click="reload">
        Refresh page
      </button>

      <p v-if="email" class="maintenance__contact">
        Need help now? <a :href="`mailto:${email}`">{{ email }}</a>
      </p>

      <button class="ghost_button" @click="openApplication">
        Open Application
      </button>
    </div>
  </main>
</template>

<script setup>
// STORES --------------------------
import { useModalStore } from "../stores/modal";


// DEFINE STORE --------------------------
const modalStore = useModalStore();



const zIndex = ref(9999);

function openApplication() {
  modalStore.showModal("QuizPopup");
}

modalStore.$onAction(({ name, after }) => {
  if (name === "showModal") after(() => (zIndex.value = -1));
  if (name === "closeModal") after(() => (zIndex.value = 9999));
});

defineProps({
  backAt: { type: String, default: "" },
  email: { type: String, default: "" },
});

useSeoMeta({
  title: "Down for maintenance | Fresh Start",
  description: "Our site is temporarily down for maintenance.",
});

// Tell search engines the outage is temporary (SSR only)
if (import.meta.server) {
  const event = useRequestEvent();
  if (event) setResponseStatus(event, 503);
}

function reload() {
  window.location.reload();
}
</script>

<style scoped lang="scss">
@use "/styles/mixins.scss" as mixins;

.maintenance {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  overflow-y: auto;
  padding: 20px;
  box-sizing: border-box;
  background: var(--surface-green);
}

.maintenance__card {
  margin: auto;
  width: min(100%, 600px);
  padding: 40px 48px 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  text-align: center;
  background: var(--white);
  border-radius: var(--radius-medium);
  box-shadow: var(--shadow-card);
  box-sizing: border-box;
  position: relative;

  @media (max-width: 480px) {
    padding: 28px 20px 32px;
  }
}

.maintenance__brand {
  @include mixins.fz-h5($color: var(--dark-green));
  margin: 0 0 12px;
}

.maintenance__icon {
  width: 104px;
  height: 104px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--surface-green);

  span {
    width: 76px;
    height: 76px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--dark-green);
    color: var(--emerald-green);
  }

  svg {
    width: 34px;
    height: 34px;
  }
}

.maintenance__title {
  @include mixins.fz-h1($color: var(--dark-green));
  margin: 8px 0 0;
  text-wrap: balance;
}

.maintenance__text {
  @include mixins.fz-body-large($color: var(--text-secondary));
  max-width: 42ch;
  margin: 0;
}

.maintenance__progress {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  margin: 8px 0;

  span {
    height: 8px;
    border-radius: var(--radius-full);
    background: var(--emerald-green);
    animation: wave 2.1s ease-in-out infinite;
    animation-delay: calc(var(--i) * 0.15s);
    opacity: 0.18;
  }
}

.maintenance__eta {
  @include mixins.fz-body($color: var(--dark-green));
  margin: 0;
}

.maintenance__button, .ghost_button {
  @include mixins.button-primary;
  width: 100%;
  padding: 18px 22px;
  font-weight: 700;

  &:focus-visible {
    outline: 2px solid var(--emerald-green);
    outline-offset: 3px;
  }
}

.ghost_button {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 80%;
    z-index: -1;

}

.maintenance__contact {
  @include mixins.caption-font($color: var(--text-secondary));
  margin: 0;

  a {
    color: var(--dark-green);
    text-underline-offset: 3px;
  }
}

@keyframes wave {
  0%,
  70%,
  100% {
    opacity: 0.18;
  }
  35% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .maintenance__progress span {
    animation: none;
    opacity: 0.6;
  }
}
</style>