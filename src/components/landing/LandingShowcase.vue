<template>
    <!-- What the book can do, a tab at a time: the right page of the desk's
         spread, and on the phone the first thing under „Mehr erfahren". A sketch on a panel, and under it what the sketch is of. The
         sketches are the app's own parts (the onboarding tour's and the Bible
         settings'), drawn in its colours and in rem, so they are right in dark
         mode and at every Größe, and show no hymn but one in the public domain.

         It turns by itself, a tab every few seconds, the active tab's rule
         filling as it goes. It holds while the pointer or the focus is on it,
         so nothing is pulled away from under someone reading it, and while it
         is off screen, so the phone's reader scrolling down to it finds it at
         its first tab rather than wherever it had got to; and it stops for
         good once the reader picks a tab or sizes the verse: from then on what
         they chose stays. Under reduced motion it never turns. The clock is the
         rule's own animation (its end turns the page), so pausing the one
         pauses the other and there is no timer to keep in step.

         Lesen is not a sketch but the thing itself: a verse, and the A−/A+
         that sizes it, above the verse so the button just pressed stays under
         the pointer while the verse grows. -->
    <TabsRoot
        ref="root"
        v-model="active"
        class="flex min-w-0 flex-col"
        @update:model-value="stopped = true"
        @pointerenter="pointerIn = true"
        @pointerleave="pointerIn = false"
        @focusin="focusIn = true"
        @focusout="focusIn = false"
    >
        <div
            class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border"
        >
            <span class="label-micro pb-2.5 text-flourish">Was es kann</span>
            <TabsList aria-label="Was es kann" class="-mb-px flex flex-wrap gap-x-5 gap-y-1">
                <TabsTrigger
                    v-for="item in SHOWCASE"
                    :key="item.key"
                    :value="item.key"
                    class="relative rounded-sm border-b-2 border-transparent pb-1.5 text-[0.9375rem] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[state=active]:font-medium data-[state=active]:text-foreground"
                    :class="
                        item.key !== active
                            ? undefined
                            : stopped
                              ? 'border-primary'
                              : 'border-primary/20'
                    "
                >
                    {{ item.tab }}
                    <!-- The clock: fills the active tab's rule, and turns the
                         page when it is full. Keyed, so each tab starts empty. -->
                    <span
                        v-if="item.key === active && !stopped"
                        :key="active"
                        class="showcase-fill absolute inset-x-0 -bottom-0.5 h-0.5 bg-primary"
                        :class="{ 'showcase-held': held }"
                        aria-hidden="true"
                        @animationend="turn"
                    />
                </TabsTrigger>
            </TabsList>
        </div>

        <!-- On a phone the panels turn under a thumb as well: a swipe to the
             left is the next tab, to the right the one before. It counts as
             the reader's choice, so the turning by itself stops. -->
        <div ref="panels">
            <TabsContent
                v-for="item in SHOWCASE"
                :key="item.key"
                :value="item.key"
                class="mt-5 flex flex-col focus-visible:outline-none"
            >
                <div
                    v-if="item.key === 'lesen'"
                    class="flex min-h-[16.5rem] flex-col rounded-2xl bg-muted px-5 py-6 sm:px-7"
                >
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="font-hymnal text-xl">Lobe den Herren</h3>
                        <SizeStepper v-model="sizeIndex" />
                    </div>
                    <!-- Each line hangs, so one that wraps reads as the same line
                     going on; a word wider than the panel, at the largest size
                     on a phone, breaks where it must. Not hyphenated: WebKit
                     measures a hyphenated first line without its negative
                     indent and runs it past the panel by just that much. -->
                    <p
                        lang="de"
                        class="relative mt-4 pl-[1.5em] font-hymnal leading-normal [overflow-wrap:anywhere]"
                        :style="{ fontSize: `${SIZES[sizeIndex] * 1.125}rem` }"
                    >
                        <span class="absolute left-0 top-0 tabular-nums text-flourish">1</span>
                        <span
                            v-for="line in VERSE"
                            :key="line"
                            class="block pl-[1em] -indent-[1em]"
                        >
                            {{ line }}
                        </span>
                    </p>
                    <p class="mt-auto pt-4 text-xs text-muted-foreground">
                        Text: Joachim Neander, 1680
                    </p>
                </div>

                <div
                    v-else-if="item.key === 'bibel'"
                    class="flex min-h-[16.5rem] items-center justify-center rounded-2xl bg-muted px-6 py-6"
                    aria-hidden="true"
                >
                    <BibelFeaturePreview
                        feature="notizen"
                        sample-only
                        class="!mt-0 w-full max-w-[24rem] !bg-background !px-5 !py-4"
                    />
                </div>

                <TourIllustration v-else :kind="item.key" />

                <h3 class="mt-6 font-display text-2xl font-semibold">{{ item.title }}</h3>
                <p class="mt-1.5 max-w-[32rem] leading-relaxed text-muted-foreground">
                    {{ item.text }}
                </p>
            </TabsContent>
        </div>
    </TabsRoot>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';

import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';

import { useSwipeNavigation } from '@/composables/useSwipeNavigation';

import TourIllustration from '@/components/onboarding/TourIllustration.vue';
import BibelFeaturePreview from '@/components/settings/BibelFeaturePreview.vue';

import SizeStepper from './SizeStepper.vue';
import { SHOWCASE, SIZES, type ShowcaseKey, VERSE } from './landingCopy';

const active = ref<ShowcaseKey>('lesen');
const sizeIndex = ref(1);

/** The reader has taken over: a tab picked, or the verse sized. */
const stopped = ref(false);
const pointerIn = ref(false);
const focusIn = ref(false);
const onScreen = ref(false);
const held = computed(() => pointerIn.value || focusIn.value || !onScreen.value);

const root = useTemplateRef<{ $el: Element }>('root');
let observer: IntersectionObserver | null = null;
onMounted(() => {
    const el = root.value?.$el;
    if (!el || typeof IntersectionObserver === 'undefined') {
        onScreen.value = true;
        return;
    }
    // Half of it in view: enough to read the slide that is turning.
    observer = new IntersectionObserver(([entry]) => (onScreen.value = entry.isIntersecting), {
        threshold: 0.5,
    });
    observer.observe(el);
});
onBeforeUnmount(() => observer?.disconnect());

watch(sizeIndex, () => (stopped.value = true));

/** The tab `by` places on from the active one, round the end. */
function step(by: number) {
    const at = SHOWCASE.findIndex((item) => item.key === active.value);
    active.value = SHOWCASE[(at + by + SHOWCASE.length) % SHOWCASE.length].key;
}

function turn() {
    step(1);
}

const panels = useTemplateRef<HTMLElement>('panels');
useSwipeNavigation(panels, {
    onSwipeLeft: () => {
        stopped.value = true;
        step(1);
    },
    onSwipeRight: () => {
        stopped.value = true;
        step(-1);
    },
});
</script>

<style scoped>
/* Seven seconds a tab: long enough to read a slide's two lines. */
.showcase-fill {
    transform-origin: left;
    animation: showcase-fill 7s linear forwards;
}

.showcase-held {
    animation-play-state: paused;
}

@keyframes showcase-fill {
    from {
        transform: scaleX(0);
    }
    to {
        transform: scaleX(1);
    }
}

/* No animation, no end to it, no turning: the rule simply stands full. */
@media (prefers-reduced-motion: reduce) {
    .showcase-fill {
        animation: none;
    }
}
</style>
