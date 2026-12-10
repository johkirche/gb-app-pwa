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
                 tracked line of detail under that. @container: the icon goes on
                 top once Größe leaves too little room beside it. -->
            <ul class="page-col @container flex flex-col gap-3 pb-24 pt-4">
                <li v-for="karte in karten" :key="karte.to">
                    <RouterLink
                        :to="karte.to"
                        class="block w-full rounded-lg border bg-card text-card-foreground shadow-sm transition hover:border-primary/40 active:scale-[0.99]"
                    >
                        <span
                            class="flex items-center gap-5 p-5 @max-[17rem]:flex-col @max-[17rem]:items-start @max-[17rem]:gap-3"
                        >
                            <component
                                :is="karte.icon"
                                class="size-9 shrink-0 text-flourish"
                                aria-hidden="true"
                            />
                            <!-- At 200% a single word can outgrow the card; it
                                 hyphenates (lang="de"), with break-word where an
                                 engine has no German dictionary. -->
                            <span class="block min-w-0 flex-1 @max-[17rem]:self-stretch">
                                <span class="label-micro block text-flourish">
                                    {{ karte.label }}
                                </span>
                                <span
                                    class="mt-1.5 block hyphens-auto font-hymnal text-2xl font-normal leading-tight [overflow-wrap:break-word]"
                                >
                                    {{ karte.title }}
                                </span>
                                <span
                                    class="mt-1.5 block text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground"
                                >
                                    {{ karte.meta }}
                                </span>
                            </span>
                            <ChevronRight
                                class="size-5 shrink-0 text-muted-foreground @max-[17rem]:hidden"
                                aria-hidden="true"
                            />
                        </span>
                    </RouterLink>
                </li>
            </ul>
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';

import { BookOpen, ChevronRight, HandHeart } from 'lucide-vue-next';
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

const karten = computed(() => [
    {
        to: '/tabs/gebet',
        label: 'Gebet',
        icon: HandHeart,
        title: anfang,
        meta: GEBET.map((teil) => teil.title).join(' · '),
    },
    {
        to: '/tabs/bibel',
        label: 'Bibel',
        icon: BookOpen,
        // Until a translation is picked, the Bible asks for one when opened.
        title: showBibel.value
            ? BIBEL_TRANSLATIONS[bibelTranslation.value].label
            : 'Übersetzung wählen',
        meta: !showBibel.value
            ? 'Luther 1912 oder Menge 1939'
            : lastRead.value
              ? `Zuletzt ${chapterLabel(lastRead.value)}`
              : 'Altes und Neues Testament',
    },
]);
</script>
