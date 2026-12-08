<template>
    <div class="flex h-full flex-col bg-background">
        <AppPageHeader title="Lesen" />

        <!-- A phone's way to what is read rather than sung: its bar has no
             room for a place each, so they share this one. A wide screen lists
             them in its sidebar instead and never needs to come here, though
             the page lays out at any width all the same.
             The Glaubensgrundlagen join, between the two, once their text is
             in the app — not before, as a row with nothing behind it. -->
        <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div class="page-col pb-24 pt-3">
                <ul class="divide-y divide-border">
                    <li v-for="eintrag in eintraege" :key="eintrag.to">
                        <RouterLink
                            :to="eintrag.to"
                            class="flex items-center gap-4 rounded-sm px-2 py-4 transition-colors hover:bg-muted active:bg-muted"
                        >
                            <component
                                :is="eintrag.icon"
                                class="size-6 shrink-0 text-flourish"
                                aria-hidden="true"
                            />
                            <!-- min-w-0: the line under the name may be cut
                                 where the row ends, and a flex item will not
                                 shrink below a truncated line without it. -->
                            <span class="min-w-0 flex-1">
                                <span class="block text-[1.0625rem] font-medium leading-tight">
                                    {{ eintrag.label }}
                                </span>
                                <span class="mt-0.5 block truncate text-sm text-muted-foreground">
                                    {{ eintrag.detail }}
                                </span>
                            </span>
                            <ChevronRight
                                class="size-5 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                            />
                        </RouterLink>
                    </li>
                </ul>
            </div>
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { BookOpen, ChevronRight, HandHeart } from 'lucide-vue-next';
import { storeToRefs } from 'pinia';

import { usePreferencesStore } from '@/stores/preferences';

import AppPageHeader from '@/components/shell/AppPageHeader.vue';

import { BIBEL_TRANSLATIONS } from '@/utils/bibel';
import { GEBET } from '@/utils/gebete';

const { showBibel, bibelTranslation } = storeToRefs(usePreferencesStore());

const eintraege = computed(() => [
    {
        to: '/tabs/gebet',
        label: 'Gebet',
        icon: HandHeart,
        detail: GEBET.map((teil) => teil.title).join(' · '),
    },
    {
        to: '/tabs/bibel',
        label: 'Bibel',
        icon: BookOpen,
        // Until a translation is picked, the Bible asks for one when opened.
        detail: showBibel.value
            ? BIBEL_TRANSLATIONS[bibelTranslation.value].label
            : 'Übersetzung wählen',
    },
]);
</script>
