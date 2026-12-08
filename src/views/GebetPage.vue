<template>
    <div class="flex h-full flex-col bg-background">
        <!-- A phone came here from „Lesen“ and goes back there; a wide
             screen came from its sidebar and has no use for a way back. -->
        <AppPageHeader title="Gebet">
            <template #leading>
                <BackButton v-if="!isDesktop" default-href="/tabs/lesen" />
            </template>
        </AppPageHeader>

        <!-- Read in a pew, at arm's length: the type a size up from the app's
             body, in rem like everything else, so Größe takes it further. -->
        <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <article class="page-col pb-24 pt-6" aria-label="Gebet">
                <!-- One prayer in two parts, each named so the reader knows
                     where the voice goes on. -->
                <section
                    v-for="(teil, index) in GEBET"
                    :key="teil.key"
                    :aria-labelledby="`gebet-${teil.key}`"
                    :class="index > 0 && 'mt-10'"
                >
                    <h2 :id="`gebet-${teil.key}`" class="label-micro mb-3 px-2 text-flourish">
                        {{ teil.title }}
                    </h2>

                    <!-- Lines stay lines: the Vaterunser is prayed in them.
                         One too long for the width wraps flush, held close to
                         itself, with the gap between lines wider than the one
                         inside a line — so a wrapped rest reads as the same
                         line without being pushed in. -->
                    <div
                        v-if="teil.form === 'zeilen'"
                        class="space-y-[0.4em] px-2 text-[1.375rem] leading-snug"
                    >
                        <p v-for="(zeile, z) in teil.zeilen" :key="z">
                            {{ zeile.text }}
                        </p>
                    </div>

                    <!-- The psalm runs on, verse by verse, each with its number. -->
                    <div v-else class="space-y-3 px-2 text-[1.375rem] leading-relaxed">
                        <p v-for="zeile in teil.zeilen" :key="zeile.vers">
                            <sup class="mr-1 text-[0.6em] font-medium text-flourish">
                                {{ zeile.vers }}
                            </sup>
                            {{ zeile.text }}
                        </p>
                    </div>

                    <p v-if="teil.quelle" class="mt-4 px-2 text-sm text-muted-foreground">
                        {{ teil.quelle }}
                    </p>
                </section>
            </article>
        </main>
    </div>
</template>

<script setup lang="ts">
import { useIsDesktop } from '@/composables/useMediaQuery';

import AppPageHeader from '@/components/shell/AppPageHeader.vue';
import BackButton from '@/components/shell/BackButton.vue';

import { GEBET } from '@/utils/gebete';

const isDesktop = useIsDesktop();
</script>
