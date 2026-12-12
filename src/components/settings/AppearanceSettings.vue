<template>
    <SettingsList>
        <div class="px-2 py-3">
            <!-- Seven taps on the icon bring up the hidden Akzent switch: the
                 phone's way in, where there are no arrow keys for the code. -->
            <div class="flex items-center gap-4">
                <Contrast
                    class="size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                    @click="onSchemeIconTap"
                />
                <p class="text-[0.9375rem]">Farbschema</p>
            </div>
            <ToggleGroup
                type="single"
                class="mt-3 flex w-full"
                aria-label="Farbschema"
                :model-value="theme"
                @update:model-value="onThemeModeChange"
            >
                <ToggleGroupItem value="system" class="flex-1">System</ToggleGroupItem>
                <ToggleGroupItem value="light" class="flex-1">Hell</ToggleGroupItem>
                <ToggleGroupItem value="dark" class="flex-1">Dunkel</ToggleGroupItem>
            </ToggleGroup>
        </div>

        <!-- The flourish color. Built but not offered yet: silver is the
             default while the choice settles, so the switch shows only in
             development or once the Konami code (or seven taps on the
             Farbschema icon) has brought it up on this device. -->
        <div v-if="showAkzent" class="px-2 py-3">
            <div class="flex items-center gap-4">
                <Palette class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p class="text-[0.9375rem]">Akzent</p>
            </div>
            <ToggleGroup
                type="single"
                class="mt-3 flex w-full"
                aria-label="Akzent"
                :model-value="akzent"
                @update:model-value="onAkzentChange"
            >
                <ToggleGroupItem value="silber" class="flex-1 gap-2">
                    <span
                        class="size-3 rounded-full bg-flourish"
                        aria-hidden="true"
                        data-akzent="silber"
                    />
                    Silber
                </ToggleGroupItem>
                <ToggleGroupItem value="gold" class="flex-1 gap-2">
                    <span
                        class="size-3 rounded-full bg-flourish"
                        aria-hidden="true"
                        data-akzent="gold"
                    />
                    Gold
                </ToggleGroupItem>
            </ToggleGroup>
        </div>

        <!-- One size for the app: notation, verses, and every list and setting
             around them. Notation and verses are set at the same size in the
             book, so two controls could only pull them apart — and a reader who
             enlarges the songs and then cannot read the Liederliste that leads
             to them has been given half a setting. The song page takes the
             factor whole; the shell around it follows into a band it stays
             tappable in (see --app-scale). The sample under the slider is that
             page in miniature — a percentage on its own says nothing about how
             big the type gets. -->
        <div class="px-2 py-3">
            <div class="flex items-center justify-between gap-4">
                <div class="flex items-center gap-4">
                    <Type class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <p class="text-[0.9375rem]">Größe</p>
                </div>
                <span class="number-display text-lg leading-none">
                    {{ Math.round(pageScale * 100) }}%
                </span>
            </div>
            <div class="mt-4 flex items-center gap-3">
                <span class="shrink-0 text-xs text-muted-foreground">50%</span>
                <Slider
                    v-model="pageScaleSlider"
                    :min="0.5"
                    :max="2"
                    :step="0.1"
                    aria-label="Größe"
                    class="flex-1"
                />
                <span class="shrink-0 text-xs text-muted-foreground">200%</span>
            </div>

            <!-- The sample sits under the slider, not over it: it grows with
                 the setting, and a preview that pushes its own control off the
                 screen is no use to the hand dragging it. -->
            <div class="mt-4 rounded-md border border-border bg-muted/40 px-3 py-3">
                <SongScalePreview :scale="pageScale" />
            </div>
        </div>

        <!-- Vor and Zurück under a song. Three answers rather than a switch,
             because the middle one is the real default: inside a playlist or
             the Gottesdienst the next song is a question worth a bar, from the
             Liederliste it is a habit some readers want and others do not. -->
        <div class="px-2 py-3">
            <div class="flex items-center gap-4">
                <ArrowLeftRight class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0">
                    <p class="text-[0.9375rem]">Blättern zwischen Liedern</p>
                    <p class="text-sm text-muted-foreground">
                        {{ songPagingHint }}
                    </p>
                </div>
            </div>
            <ToggleGroup
                type="single"
                class="mt-3 flex w-full"
                aria-label="Blättern zwischen Liedern"
                :model-value="songPaging"
                @update:model-value="onSongPagingChange"
            >
                <ToggleGroupItem value="lists" class="flex-1">Playlisten</ToggleGroupItem>
                <ToggleGroupItem value="always" class="flex-1">Überall</ToggleGroupItem>
                <ToggleGroupItem value="never" class="flex-1">Aus</ToggleGroupItem>
            </ToggleGroup>

            <!-- The foot of a song page as the setting leaves it — the same
                 sample-under-the-control that the size slider has. -->
            <div class="mt-4 rounded-md border border-border bg-muted/40 px-3 py-3">
                <SongPagingPreview :mode="songPaging" />
            </div>
        </div>

        <!-- Wie die Liederliste Kategorien nennt und filtert. Hier und nicht
             im Filter: zwei Arten von Kategorien nebeneinander wären dort für
             alle Rauschen, die nur ein Lied suchen. Ohne Buchzuordnung auf dem
             Gerät (ein Demo, ein Sync von vor ihr) ändert der Schalter nichts,
             also fehlt er dann. -->
        <div v-if="buchKategorienAvailable" class="px-2 py-3">
            <div class="flex items-center gap-4">
                <Tags class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0">
                    <p class="text-[0.9375rem]">Kategorien</p>
                    <p class="text-sm text-muted-foreground">{{ kategorienHint }}</p>
                </div>
            </div>
            <ToggleGroup
                type="single"
                class="mt-3 flex w-full"
                aria-label="Kategorien"
                :model-value="kategorien"
                @update:model-value="onKategorienChange"
            >
                <ToggleGroupItem value="buch" class="flex-1">Wie im Buch</ToggleGroupItem>
                <ToggleGroupItem value="genau" class="flex-1">Ausführlich</ToggleGroupItem>
            </ToggleGroup>
        </div>

        <!-- Left out entirely where the platform has no Screen Wake Lock API:
             a switch that provably does nothing is worse than no switch. -->
        <div v-if="wakeLockSupported" class="flex items-center justify-between gap-4 px-2 py-3">
            <div class="flex min-w-0 items-center gap-4">
                <Lightbulb class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0">
                    <Label for="settings-keep-awake" class="text-[0.9375rem] font-normal">
                        Bildschirm anlassen
                    </Label>
                    <p class="text-sm text-muted-foreground">
                        Liedseite und Bibeltext bleiben hell, bis 15 Minuten lang nichts passiert
                    </p>
                </div>
            </div>
            <Switch
                id="settings-keep-awake"
                :model-value="keepScreenAwake"
                @update:model-value="preferencesStore.setKeepScreenAwake($event)"
            />
        </div>
    </SettingsList>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { ArrowLeftRight, Contrast, Lightbulb, Palette, Tags, Type } from 'lucide-vue-next';
import type { AcceptableValue } from 'reka-ui';
import { toast } from 'vue-sonner';

import { usePreferencesStore } from '@/stores/preferences';

import { isAkzent, useAkzent } from '@/composables/useAkzent';
import { useKonamiCode } from '@/composables/useKonamiCode';
import { useTheme } from '@/composables/useTheme';
import { isWakeLockSupported } from '@/composables/useWakeLock';

import SettingsList from '@/components/settings/SettingsList.vue';
import SongPagingPreview from '@/components/songview/SongPagingPreview.vue';
import SongScalePreview from '@/components/songview/SongScalePreview.vue';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import type { KategorienModus, SongPagingMode } from '@/db';
import { hasBuchKategorien } from '@/utils/buchKategorien';

const preferencesStore = usePreferencesStore();
// useTheme owns persistence ('settings.theme') and applies the `dark` class, so
// the segment reads straight from it instead of keeping a second copy in sync.
const { theme, setTheme } = useTheme();
const { akzent, akzentShown, setAkzent, toggleAkzentShown } = useAkzent();

const showAkzent = computed(() => import.meta.env.DEV || akzentShown.value);

function revealAkzent() {
    const shown = toggleAkzentShown();
    toast.info(shown ? 'Akzent freigeschaltet' : 'Akzent wieder ausgeblendet');
}

useKonamiCode(revealAkzent);

// Taps count only while they come in a run: a pause longer than this starts over.
const TAPS_TO_REVEAL = 7;
const TAP_PAUSE_MS = 1500;
let taps = 0;
let lastTap = 0;

function onSchemeIconTap() {
    const now = Date.now();
    taps = now - lastTap > TAP_PAUSE_MS ? 1 : taps + 1;
    lastTap = now;
    if (taps === TAPS_TO_REVEAL) {
        taps = 0;
        revealAkzent();
    }
}

const wakeLockSupported = isWakeLockSupported();

const pageScale = computed(() => preferencesStore.pageScale);
const keepScreenAwake = computed(() => preferencesStore.keepScreenAwake);
// Reka's Slider works on number[] (multi-thumb capable) — bridge to the scalar store value.
const pageScaleSlider = computed<number[] | undefined>({
    get: () => [preferencesStore.pageScale],
    set: (value) => {
        const scale = value?.[0];
        if (typeof scale === 'number') {
            preferencesStore.setPageScale(scale);
        }
    },
});

const SONG_PAGING_HINTS: Record<SongPagingMode, string> = {
    lists: 'Vor und Zurück nur aus einer Playlist oder dem Ablauf heraus',
    always: 'Vor und Zurück auch aus der Liederliste und nach Nummer',
    never: 'Kein Vor und Zurück unter dem Lied',
};

const songPaging = computed(() => preferencesStore.songPaging);
const songPagingHint = computed(() => SONG_PAGING_HINTS[songPaging.value]);

function onSongPagingChange(value: AcceptableValue | AcceptableValue[]) {
    if (value === 'lists' || value === 'always' || value === 'never') {
        preferencesStore.setSongPaging(value);
    }
}

const KATEGORIEN_HINTS: Record<KategorienModus, string> = {
    buch: 'Nur die Gruppen aus dem Inhaltsverzeichnis des Gesangbuchs. Themen wie Trost oder Loblied findet die Suche',
    genau: 'Alle Kategorien einzeln, auch Themen wie Trost, Loblied und Vertrauen',
};

const buchKategorienAvailable = computed(() => hasBuchKategorien());
const kategorien = computed(() => preferencesStore.kategorien);
const kategorienHint = computed(() => KATEGORIEN_HINTS[kategorien.value]);

function onKategorienChange(value: AcceptableValue | AcceptableValue[]) {
    if (value === 'buch' || value === 'genau') preferencesStore.setKategorien(value);
}

function onAkzentChange(value: AcceptableValue | AcceptableValue[]) {
    if (isAkzent(value)) setAkzent(value);
}

function onThemeModeChange(value: AcceptableValue | AcceptableValue[]) {
    if (value === 'system' || value === 'light' || value === 'dark') {
        setTheme(value);
    }
}
</script>
