<template>
    <!-- The start page at a desk: the book opened flat. DeskFrame's head and
         foot, two pages either side of a gutter, and what the book can do
         along the bottom. The phone's page is one column with the button under
         the thumb; here the window is wide and a mouse goes anywhere, so
         nothing waits below the fold. The right page is LandingShowcase. -->
    <DeskFrame>
        <template #action>
            <Button variant="outline" @click="emit('use')">{{ ctaLabel }}</Button>
        </template>

        <DeskSpread aria-label="Gesangbuch">
            <!-- The left page: the title, the psalm and the way in. The title
                 gives way to the page it stands on, not to the window: at the
                 desktop line a page is half of 64rem, and the one word at
                 6.5rem is wider than that (4.9 words to the width, as on the
                 phone, for Firefox's wider setting). -->
            <template #left>
                <h1
                    class="font-display text-[length:min(6.5rem,calc(100cqi/4.9))] font-semibold leading-none tracking-tight"
                >
                    Gesangbuch
                </h1>

                <figure class="mt-10 border-l-2 border-flourish pl-6">
                    <blockquote class="font-display text-[2rem] font-medium leading-[1.3]">
                        Jauchzet dem Herrn, alle Welt;
                        <br />
                        singet, rühmet und lobet!
                    </blockquote>
                    <figcaption class="label-micro mt-3 text-xs text-flourish">Psalm 98</figcaption>
                </figure>

                <p class="mt-10 max-w-[30rem] text-lg leading-relaxed text-muted-foreground">
                    Die Lieder der Johannischen Kirche, mit Noten zum Mitlesen und Anhören. Im
                    Browser, auf dem Telefon und auch ohne Netz.
                </p>

                <div class="mt-8 flex flex-col items-start gap-3">
                    <Button size="lg" class="h-14 px-10 text-base" @click="emit('use')">
                        {{ ctaLabel }}
                    </Button>
                    <p v-if="ctaNote" class="text-sm leading-relaxed text-muted-foreground">
                        {{ ctaNote }}
                    </p>
                </div>
            </template>

            <!-- The right page: what the book can do, a tab at a time. -->
            <template #right>
                <LandingShowcase />
            </template>
        </DeskSpread>

        <!-- Where the reader's Größe leaves too little of the window, the four
             close to two a row. -->
        <section class="border-t border-border" aria-labelledby="landing-points">
            <h2 id="landing-points" class="sr-only">Außerdem</h2>
            <ul
                :class="[
                    DESK_COLUMN,
                    'grid grid-cols-2 gap-x-8 gap-y-6 py-8 @min-[56rem]:grid-cols-4',
                ]"
            >
                <li
                    v-for="feature in POINTS"
                    :key="feature.title"
                    class="flex min-w-0 flex-col gap-1.5 border-l border-border pl-5"
                >
                    <span class="label-micro font-semibold text-flourish">
                        {{ feature.title }}
                    </span>
                    <span lang="de" class="break-words text-[0.9375rem] leading-relaxed">
                        {{ feature.text }}
                    </span>
                </li>
            </ul>
        </section>

        <template #note>{{ ACTIVATION_NOTE }}</template>
    </DeskFrame>
</template>

<script setup lang="ts">
import DeskFrame from '@/components/einstieg/DeskFrame.vue';
import DeskSpread from '@/components/einstieg/DeskSpread.vue';
import { DESK_COLUMN } from '@/components/einstieg/desk';
import { Button } from '@/components/ui/button';

import LandingShowcase from './LandingShowcase.vue';
import { ACTIVATION_NOTE, POINTS } from './landingCopy';

defineProps<{ ctaLabel: string; ctaNote: string | null }>();
const emit = defineEmits<{ use: [] }>();
</script>
