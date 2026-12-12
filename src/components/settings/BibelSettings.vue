<template>
    <SettingsList>
        <!-- Off by default: the references were assigned by a language model
             and checked by script, not chosen by an editor — the description
             says so, so nobody takes them for the book's own. Independent of
             the Bible: the passages under a song need no Bible to read in. -->
        <div class="flex items-center justify-between gap-4 px-2 py-3">
            <div class="flex min-w-0 items-center gap-4">
                <BookMarked class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0">
                    <Label for="settings-bibelstellen" class="text-[0.9375rem] font-normal">
                        Bibelstellen unter Liedern
                    </Label>
                    <p class="text-sm text-muted-foreground">
                        Die Stellen, auf die ein Lied anspielt. Automatisch zugeordnet, nicht
                        redaktionell geprüft
                    </p>
                    <!-- The passages come with the sync, where the hymnal offers
                         them at all: said so, rather than a switch that seems
                         to do nothing. -->
                    <p v-if="!bibelstellen" class="mt-1 text-sm text-muted-foreground">
                        Für dieses Gesangbuch sind noch keine Bibelstellen hinterlegt.
                    </p>
                </div>
            </div>
            <Switch
                id="settings-bibelstellen"
                :model-value="preferencesStore.showBibelstellen"
                @update:model-value="preferencesStore.setShowBibelstellen($event)"
            />
        </div>

        <template v-if="preferencesStore.showBibel">
            <!-- One translation or the other: the whole reader follows, and so
                 do the search and the offline download. -->
            <div class="px-2 py-3">
                <div class="flex items-center gap-4">
                    <Languages class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <p class="text-[0.9375rem]">Übersetzung</p>
                </div>
                <ToggleGroup
                    type="single"
                    class="mt-3 flex w-full"
                    aria-label="Übersetzung"
                    :model-value="preferencesStore.bibelTranslation"
                    @update:model-value="onTranslation"
                >
                    <ToggleGroupItem value="menge" class="flex-1">Menge (1939)</ToggleGroupItem>
                    <ToggleGroupItem value="luther1912" class="flex-1">
                        Luther (1912)
                    </ToggleGroupItem>
                </ToggleGroup>
                <p class="mt-2 text-sm text-muted-foreground">
                    {{ translationNote }}
                </p>
            </div>

            <!-- The Bible's own size. Until it is moved it follows Größe
                 (Lieder) under Darstellung, so the percentage shown is that one. -->
            <div class="px-2 py-3">
                <div class="flex items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <Type class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <p class="text-[0.9375rem]">Textgröße</p>
                    </div>
                    <span class="number-display text-lg leading-none">
                        {{ Math.round(preferencesStore.bibelScale * 100) }}%
                    </span>
                </div>
                <div class="mt-4 flex items-center gap-3">
                    <span class="shrink-0 text-xs text-muted-foreground">50%</span>
                    <Slider
                        v-model="bibelScaleSlider"
                        :min="0.5"
                        :max="2"
                        :step="0.1"
                        aria-label="Textgröße (Bibel)"
                        class="flex-1"
                    />
                    <span class="shrink-0 text-xs text-muted-foreground">200%</span>
                </div>
            </div>

            <!-- The features, each with a sample and how to reach it, on a page
                 of their own: listed here they buried the few settings above. -->
            <button
                type="button"
                class="flex w-full items-center gap-4 rounded-sm px-2 py-3 text-left transition-colors hover:bg-muted active:bg-muted"
                @click="openFeatures"
            >
                <SlidersHorizontal
                    class="size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                />
                <div class="min-w-0 flex-1">
                    <p class="text-[0.9375rem]">Funktionen</p>
                    <p class="text-sm text-muted-foreground">
                        Lesezeichen, Markierungen, Vorlesen … ·
                        {{ bibelFeatureSummary(preferencesStore.bibelFeatures) }}
                    </p>
                </div>
                <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>

            <p class="label-micro px-2 pb-1 pt-4 text-flourish">Offline</p>
            <BibelOfflineStatus />
        </template>
        <!-- Not set up yet: the same choice the onboarding and the Bibel page
             offer, and picking one sets it up. There is no switch to turn the
             Bible off; a reader who never opens it is not bothered by it. -->
        <div v-else class="px-2 py-3">
            <div class="mb-3 flex items-center gap-4">
                <Languages class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p class="text-[0.9375rem]">Übersetzung</p>
            </div>
            <TourBibelChoice :offer-none="false" />
        </div>
    </SettingsList>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { BookMarked, ChevronRight, Languages, SlidersHorizontal, Type } from 'lucide-vue-next';
import type { AcceptableValue } from 'reka-ui';
import { useRoute, useRouter } from 'vue-router';

import { usePreferencesStore } from '@/stores/preferences';

import BibelOfflineStatus from '@/components/bibel/BibelOfflineStatus.vue';
import TourBibelChoice from '@/components/onboarding/TourBibelChoice.vue';
import SettingsList from '@/components/settings/SettingsList.vue';
import { bibelFeatureSummary } from '@/components/settings/bibelFeatures';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import { BIBEL_TRANSLATIONS } from '@/utils/bibel';
import { bibelstellen, loadBibelstellen } from '@/utils/bibelstellen';

const preferencesStore = usePreferencesStore();
const route = useRoute();
const router = useRouter();

// One level deeper, as a step the back gesture undoes (see SettingsPage).
function openFeatures() {
    router.push({ query: { ...route.query, unter: 'funktionen' } });
}

loadBibelstellen().catch((err: unknown) => console.error('Error loading Bibelstellen:', err));

const translationNote = computed(() => BIBEL_TRANSLATIONS[preferencesStore.bibelTranslation].note);

function onTranslation(value: AcceptableValue | AcceptableValue[]) {
    if (value === 'menge' || value === 'luther1912') {
        preferencesStore.setBibelTranslation(value);
    }
}

// Reka's Slider works on number[] (multi-thumb capable) — bridge to the scalar store value.
const bibelScaleSlider = computed<number[] | undefined>({
    get: () => [preferencesStore.bibelScale],
    set: (value) => {
        const scale = value?.[0];
        if (typeof scale === 'number') {
            preferencesStore.setBibelScale(scale);
        }
    },
});
</script>
