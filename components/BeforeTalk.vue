
<template>
  <section class="before-talk">
    <div class="before-talk__container">
      <h2 class="before-talk__title">
        Three things before we talk
      </h2>

      <div class="before-talk__grid">
        <!-- Item 1 -->
        <article class="card">
          <span class="card__number">1</span>

          <p class="card__text">
            Vito mentioned this on the call. When the invite email arrives,
            Gmail shows a banner at the top that says 'This event isn't in
            your calendar yet.' Tap 'Add to calendar' and the call lands on
            your calendar, plus every future invite from us adds automatically.
            If you already did it, you're set.
          </p>

          <div class="card__image">
            <NuxtImg
              src="/img/confirmation-page.png"
              alt="Calendar invite example"
              width="400"
              height="300"
            />
          </div>
        </article>

        <!-- Item 2 -->
        <article class="card">
          <span class="card__number">2</span>

          <p class="card__text">
            If you haven't saved Vito's contact yet, one tap below and his
            calls show up as a name instead of a stranger's number.
            If you already did it after your application, you're set.
          </p>

          <div class="card__buttons">
            <a
              class="calendar-btn"
              href="/vito.vcf"
              target="_blank"
              rel="noopener noreferrer"
            >
              Save Vito's Contact
            </a>
          </div>
        </article>

        <!-- Item 3 -->
        <article class="card card--full card--hesitations">
          <span class="card__number">3</span>

          <div class="card__content">
            <h3 class="card__title">
              Write down your three real hesitations.
            </h3>

            <p class="card__text">
              Not the logistics you could Google. The real ones, the ones
              you'd rather not say out loud. Put the hardest one first.
              We go through them in order, and Vito will tell you straight
              which are real problems and which are noise.
            </p>
          </div>
        </article>
      </div>

      <div class="before-talk__calc">
        <MeridaCalculator />
      </div>
    </div>
  </section>
</template>


<script setup>

</script>

<style lang="scss" scoped>
@use '../styles/mixins.scss' as mixins;

.before-talk {
  background-color: var(--light-grey);
  @include mixins.component-spacing;

  &__container {
    max-width: 1440px;
    margin-inline: auto;
    padding-inline: clamp(16px, 8.5vw, 100px);
  }

  &__title {
    @include mixins.fz-h1(var(--font-aeonik, sans-serif), 3rem, var(--dark-green));
    margin: 0 0 clamp(24px, 4vw, 48px);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;

    @media screen and (max-width: 768px) {
      grid-template-columns: 1fr;
    }
  }

  &__calc {
    margin-top: 16px;
  }
}

.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: clamp(16px, 2vw, 24px);
  background-color: var(--soft-white);
  border: 1px solid var(--gray-2);
  border-radius: var(--radius-medium);

  &__content {
    flex: 1;
    min-width: 0;
  }

  &--hesitations {
    flex-direction: row;
    align-items: flex-start;
    gap: 16px;
  }

  &__number {
    @include mixins.fz-h6(var(--font-aeonik, sans-serif), 16px, var(--dark-green));
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    background-color: var(--white);
    border: 1px solid var(--gray-2);
    border-radius: 10px;
    flex-shrink: 0;
  }

  &__title {
    @include mixins.fz-h5(
      var(--font-aeonik, sans-serif),
      clamp(1rem, 3vw, 1.25rem),
      var(--dark-green)
    );
    margin: 0 0 16px;
  }

  &__text {
    @include mixins.fz-body(var(--font-aeonik, sans-serif), clamp(0.875rem, 2vw, 1rem), var(--text-secondary));
    margin: 0;
  }

  &__buttons {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 8px;
  }

  &__image {
    width: 100%;
    // max-width: 400px;
    aspect-ratio: 4/3;
    overflow: hidden;
    border-radius: var(--radius-small);
    align-self: center;

    img {
      width: 100%;
      object-fit: contain;
    }
  }
}

.calendar-btn {
  @include mixins.button-outline(
    var(--soft-white),
    var(--font-aeonik, sans-serif),
    16px
  );

  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 12px 16px;
  border-radius: var(--radius-small);
  text-decoration: none;
  color: var(--dark-green);
  text-align: center;
}
</style>