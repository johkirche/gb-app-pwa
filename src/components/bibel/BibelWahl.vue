<template>
    <!-- The Bible before it is set up: the onboarding's own choice, met
         again where the Bible is. Picking one is the whole of setting it
         up — the page turns into the Bible the moment it is made. Nothing
         to decline here: whoever wants no Bible simply does not come. -->
    <section class="page-col pb-24 pt-6" aria-labelledby="bibel-wahl">
        <div class="px-2">
            <h2 id="bibel-wahl" class="font-display text-2xl font-semibold leading-tight">
                Welche Bibel möchten Sie lesen?
            </h2>
            <p class="mt-2 text-[0.9375rem] text-muted-foreground">
                Die Übersetzung können Sie später in den Einstellungen wechseln.
            </p>
        </div>
        <TourBibelChoice :offer-none="false" class="mt-5" />
    </section>
</template>

<script setup lang="ts">
import TourBibelChoice from '@/components/onboarding/TourBibelChoice.vue';
</script>
