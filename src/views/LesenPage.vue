<template>
    <div class="flex h-full flex-col bg-background">
        <AppPageHeader title="Lesen" />

        <!-- A phone's way to what is read rather than sung: its bar has no
             room for a place each, so they share this one. A wide screen lists
             them in its sidebar instead and never needs to come here, though
             the page lays out at any width all the same.
             The Glaubensgrundlagen join, between the two, once their text is
             in the app — not before, as a card with nothing behind it. -->
        <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <!-- The same height, so they read as a set: each row as tall as the
                 tallest card, never fixed, so neither cuts off its text at 200%. -->
            <ul class="page-col grid auto-rows-fr grid-cols-1 gap-3 pb-24 pt-4">
                <li v-for="karte in karten" :key="karte.to" class="flex">
                    <RouterLink
                        :to="karte.to"
                        class="flex w-full flex-col rounded-lg border bg-card text-card-foreground shadow-sm transition hover:border-primary/40 active:scale-[0.99]"
                    >
                        <!-- The picture floats, as the portraits do in the
                             Bible's choice, so at Größe 200 % the words take
                             the whole width beneath it. -->
                        <span class="flow-root flex-1 p-5 pb-4">
                            <span class="float-right mb-2 ml-4 flex" aria-hidden="true">
                                <!-- The Gebet's picture is its first letter, set
                                     as an initial in the portraits' ink on their
                                     cream ground. -->
                                <span
                                    v-if="karte.initial"
                                    class="flex size-[4.5rem] items-center justify-center rounded-full bg-[#ede5d8] font-display text-[3.25rem] font-medium italic leading-none text-[#253664] shadow-[inset_0_0_0_0.25rem_#ede5d8,inset_0_0_0_0.3125rem_rgb(37_54_100/0.3)]"
                                >
                                    <span class="-mt-1">{{ karte.initial }}</span>
                                </span>
                                <img
                                    v-for="(portrait, i) in karte.portraits"
                                    :key="portrait"
                                    :src="portrait"
                                    alt=""
                                    class="size-[4.5rem] rounded-full bg-[#ede5d8]"
                                    :class="i > 0 && '-ml-6 ring-[0.1875rem] ring-card'"
                                />
                            </span>
                            <span class="label-micro block text-flourish">{{ karte.label }}</span>
                            <!-- At 200% a single word can outgrow the card: it
                                 hyphenates (lang="de"), with break-word where an
                                 engine has no German dictionary. -->
                            <span
                                class="mt-2 block hyphens-auto font-hymnal text-2xl font-normal leading-tight [overflow-wrap:break-word]"
                            >
                                {{ karte.title }}
                            </span>
                            <span
                                class="mt-1.5 block text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground"
                            >
                                {{ karte.meta }}
                            </span>
                        </span>
                        <!-- Said in words, not left to the card's border: a
                             reader who does not know that a box can be
                             tapped is told what tapping it does. -->
                        <span
                            class="flex items-center justify-between gap-3 border-t px-5 py-3.5 text-base font-medium text-primary"
                        >
                            <span class="min-w-0">{{ karte.action }}</span>
                            <ChevronRight class="size-[1.25rem] shrink-0" aria-hidden="true" />
                        </span>
                    </RouterLink>
                </li>
            </ul>
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';

import { ChevronRight } from 'lucide-vue-next';
import { storeToRefs } from 'pinia';

import lutherPortrait from '@/assets/bibel/portrait-luther.svg';
import mengePortrait from '@/assets/bibel/portrait-menge.svg';

import { usePreferencesStore } from '@/stores/preferences';

import AppPageHeader from '@/components/shell/AppPageHeader.vue';

import { BIBEL_TRANSLATIONS, type ChapterRef, chapterLabel, getLastRead } from '@/utils/bibel';
import { GEBET } from '@/utils/gebete';

const { showBibel, bibelTranslation } = storeToRefs(usePreferencesStore());

// The prayer's opening, for the card to be recognised by: its first two
// lines, without the comma that leads on to the third.
const vaterunser = GEBET[0]!;
const anfang = vaterunser.zeilen
    .slice(0, 2)
    .map((zeile) => zeile.text)
    .join(' ')
    .replace(/[,;:]$/, '');

// Where the reader left the Bible, said under it: read again each time the
// page comes back, since the reading happened elsewhere.
const lastRead = ref<ChapterRef | null>(null);
async function refreshLastRead() {
    try {
        lastRead.value = await getLastRead();
    } catch (err) {
        console.error('Error reading the last Bible position:', err);
    }
}
refreshLastRead();
onActivated(refreshLastRead);

const bibelMeta = computed(() => {
    if (!showBibel.value) return 'Luther 1912 oder Menge 1939';
    const translation = BIBEL_TRANSLATIONS[bibelTranslation.value];
    return lastRead.value
        ? `${translation.short} · zuletzt ${chapterLabel(lastRead.value)}`
        : translation.label;
});

// The translator's portrait once one is picked; both, side by side, while the
// choice between them is still to come.
const PORTRAITS = { luther1912: lutherPortrait, menge: mengePortrait } as const;
const bibelPortraits = computed(() =>
    showBibel.value ? [PORTRAITS[bibelTranslation.value]] : [lutherPortrait, mengePortrait],
);

type Karte = {
    to: string;
    label: string;
    title: string;
    meta: string;
    action: string;
    initial?: string;
    portraits?: string[];
};

const karten = computed<Karte[]>(() => [
    {
        to: '/tabs/gebet',
        label: 'Gebet',
        title: anfang,
        meta: GEBET.map((teil) => teil.title).join(' · '),
        action: 'Gebet öffnen',
        initial: anfang.charAt(0),
    },
    {
        to: '/tabs/bibel',
        label: 'Bibel',
        // The same whatever the state, as the Gebet's is: the card shows the
        // Bible, not a step still to take. That a translation is still to be
        // picked is said quietly underneath — the page asks for it anyway.
        title: 'Die Heilige Schrift',
        meta: bibelMeta.value,
        action: 'Bibel öffnen',
        portraits: bibelPortraits.value,
    },
]);
</script>
