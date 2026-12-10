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
            <!-- Each a card in the Lied der Woche's manner: what it is, small
                 in the accent; something of it, large in the hymnal face; a
                 tracked line of detail under that. No icon: the type is the
                 picture, as it is on the Lied der Woche.
                 The same height, so they read as a set: each row as tall as the
                 tallest card, and none less than a floor — in rem, so it grows
                 with Größe, and never fixed, so neither cuts off its text. -->
            <ul class="page-col grid auto-rows-[minmax(9rem,1fr)] grid-cols-1 gap-3 pb-24 pt-4">
                <li v-for="karte in karten" :key="karte.to" class="flex">
                    <RouterLink
                        :to="karte.to"
                        class="flex w-full flex-col rounded-lg border bg-card p-5 text-card-foreground shadow-sm transition hover:border-primary/40 active:scale-[0.99]"
                    >
                        <span class="label-micro block text-flourish">{{ karte.label }}</span>
                        <!-- The words sit at the foot, where the eye ends on the
                             card; the label keeps the head. At 200% a single
                             word can outgrow the card: it hyphenates (lang="de"),
                             with break-word where an engine has no German
                             dictionary. -->
                        <span class="mt-auto block min-w-0 pt-4">
                            <span
                                class="block hyphens-auto font-hymnal text-2xl font-normal leading-tight [overflow-wrap:break-word]"
                            >
                                {{ karte.title }}
                            </span>
                            <span
                                class="mt-1.5 block text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground"
                            >
                                {{ karte.meta }}
                            </span>
                        </span>
                    </RouterLink>
                </li>
            </ul>
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';

import { storeToRefs } from 'pinia';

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

const karten = computed(() => [
    {
        to: '/tabs/gebet',
        label: 'Gebet',
        title: anfang,
        meta: GEBET.map((teil) => teil.title).join(' · '),
    },
    {
        to: '/tabs/bibel',
        label: 'Bibel',
        // The same whatever the state, as the Gebet's is: the card shows the
        // Bible, not a step still to take. That a translation is still to be
        // picked is said quietly underneath — the page asks for it anyway.
        title: 'Die Heilige Schrift',
        meta: bibelMeta.value,
    },
]);
</script>
