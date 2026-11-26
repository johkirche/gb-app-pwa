<template>
    <!-- The left page of the way in at a desk: every stage between the start
         page and the book, named, with the one the reader is on marked and
         the ones behind them ticked. On the phone the onboarding counts its
         steps in dots; here there is room to say what each of them is, so a
         reader can see how far it is and what comes. -->
    <div class="flex flex-col">
        <!-- Quieter than the page's own title on the right, which is what
             the reader is here to do. -->
        <h2 class="font-display text-2xl font-semibold">Der Weg ins Gesangbuch</h2>

        <ol class="mt-8 flex flex-col">
            <li
                v-for="(stage, i) in stages"
                :key="stage"
                class="relative flex gap-5 pb-8 last:pb-0"
                :aria-current="stage === current ? 'step' : undefined"
            >
                <!-- The thread from one stage to the next, behind the marks. -->
                <span
                    v-if="i < stages.length - 1"
                    class="absolute bottom-0 left-[1.0625rem] top-[2.375rem] w-px bg-border"
                    aria-hidden="true"
                />
                <span
                    class="flex size-[2.125rem] shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums"
                    :class="
                        i < at
                            ? 'bg-accent text-accent-foreground'
                            : i === at
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-input text-muted-foreground'
                    "
                    aria-hidden="true"
                >
                    <Check v-if="i < at" class="size-4" />
                    <template v-else>{{ i + 1 }}</template>
                </span>
                <div class="min-w-0 pt-1">
                    <p
                        class="text-lg leading-snug"
                        :class="i === at ? 'font-semibold' : 'text-muted-foreground'"
                    >
                        {{ STAGES[stage].title }}
                        <span v-if="i < at" class="sr-only">(erledigt)</span>
                        <span
                            v-if="stage === current && part"
                            class="ml-1.5 text-sm font-normal tabular-nums text-muted-foreground"
                        >
                            {{ part.at }} von {{ part.of }}
                        </span>
                    </p>
                    <p
                        v-if="i >= at"
                        class="mt-1 max-w-[26rem] text-[0.9375rem] leading-relaxed text-muted-foreground"
                    >
                        {{ STAGES[stage].text }}
                    </p>
                </div>
            </li>
        </ol>

        <p
            v-if="note"
            class="mt-10 max-w-[26rem] border-l-2 border-flourish pl-4 text-sm leading-relaxed text-muted-foreground"
        >
            {{ note }}
        </p>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { Check } from 'lucide-vue-next';

import { STAGES, type WayInStage } from './wayIn';

const props = defineProps<{
    /** The stages this reader goes through, in order. */
    stages: readonly WayInStage[];
    /** The one they are on. */
    current: WayInStage;
    /** How far into a stage of several steps (the tour), counted from 1. */
    part?: { at: number; of: number } | null;
    /** A word under the list. */
    note?: string;
}>();

const at = computed(() => props.stages.indexOf(props.current));
</script>
