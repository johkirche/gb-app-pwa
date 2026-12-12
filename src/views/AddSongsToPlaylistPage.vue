<template>
    <div class="flex h-full flex-col bg-background">
        <AppPageHeader title="Lieder hinzufügen">
            <template #leading>
                <BackButton :default-href="`/playlists/${playlistId}`" />
            </template>
            <template #trailing>
                <Button
                    variant="ghost"
                    class="text-primary"
                    :disabled="selectedSongs.size === 0"
                    aria-label="Lieder hinzufügen"
                    @click="addSelectedSongs"
                >
                    <Check aria-hidden="true" />
                    <span v-if="selectedSongs.size > 0">({{ selectedSongs.size }})</span>
                </Button>
            </template>
        </AppPageHeader>

        <!-- Search Bar (sticky: sits outside the scroll container) -->
        <div class="shrink-0 border-b border-border bg-background px-4 py-2">
            <div class="relative mx-auto w-full max-w-xl">
                <Search
                    class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                />
                <Input v-model="searchInput" placeholder="Lieder suchen..." class="pl-9 pr-10" />
                <button
                    v-if="searchInput"
                    type="button"
                    class="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Eingabe löschen"
                    @click="clearSearch"
                >
                    <X class="size-4" aria-hidden="true" />
                </button>
            </div>
        </div>

        <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div class="page-col pb-6">
                <!-- Loading State -->
                <div v-if="isLoading" class="flex min-h-[50vh] items-center justify-center">
                    <Spinner size="lg" />
                </div>

                <!-- Empty Results -->
                <div
                    v-else-if="filteredSongs.length === 0"
                    class="flex min-h-[50vh] flex-col items-center justify-center px-6 py-12 text-center"
                >
                    <Search
                        class="size-14 text-muted-foreground"
                        stroke-width="1.25"
                        aria-hidden="true"
                    />
                    <h2 class="mt-4 font-display text-2xl font-semibold">Keine Ergebnisse</h2>
                    <p v-if="searchQuery" class="mt-2 text-sm text-muted-foreground">
                        Keine Lieder für "{{ searchQuery }}" gefunden.
                    </p>
                    <p v-else class="mt-2 text-sm text-muted-foreground">Keine Lieder verfügbar.</p>
                </div>

                <!-- Songs List with Checkboxes -->
                <ul v-else class="divide-y divide-border">
                    <li v-for="song in filteredSongs" :key="song.id">
                        <!-- The label wraps the checkbox, so the whole row text is the
                             checkbox's accessible name and a tap anywhere toggles exactly
                             once (the checkbox is the only event source). -->
                        <label
                            class="flex w-full cursor-pointer items-start gap-3 rounded-sm px-2 py-3 transition-colors hover:bg-muted"
                        >
                            <Checkbox
                                class="mt-0.5 size-5"
                                :model-value="selectedSongs.has(song.id)"
                                @update:model-value="toggleSong(song.id)"
                            />
                            <span class="min-w-0 flex-1">
                                <span class="block break-words text-[0.9375rem] leading-snug">
                                    <!-- Der Abstand zum Titel steckt im Text selbst: zwischen
                                         zwei Elementen wirft der Template-Compiler den
                                         Zwischenraum im Markup weg. -->
                                    <span v-if="song.index" class="font-semibold text-primary">
                                        <SearchHighlight
                                            :text="song.index + '. '"
                                            :terms="searchTerms"
                                        />
                                    </span>
                                    <SearchHighlight :text="song.titel" :terms="searchTerms" />
                                </span>
                                <span
                                    v-if="formatCategories(song, searchTerms)"
                                    class="mt-0.5 block text-sm text-muted-foreground"
                                >
                                    <SearchHighlight
                                        :text="formatCategories(song, searchTerms)"
                                        :terms="searchTerms"
                                    />
                                </span>
                                <!-- Die Zeile, in der das Suchwort steht —
                                     dasselbe Versprechen wie in der Liederliste:
                                     ein Treffer sagt, woher er kommt. -->
                                <span
                                    v-if="verseHit(song)"
                                    class="mt-0.5 block break-words text-[0.8125rem] italic leading-snug text-muted-foreground"
                                >
                                    <span class="not-italic">{{ verseHit(song)!.nummer }}.</span>
                                    <SearchHighlight
                                        :text="verseHit(song)!.text"
                                        :terms="searchTerms"
                                    />
                                </span>
                                <span
                                    v-if="isInPlaylist(song.id)"
                                    class="mt-0.5 flex items-center gap-1 text-[0.8125rem] text-green-600 dark:text-green-500"
                                >
                                    <CircleCheck class="size-4" aria-hidden="true" />
                                    Bereits in Playlist
                                </span>
                            </span>
                        </label>
                    </li>
                </ul>
            </div>
        </main>

        <!-- Selection Summary Footer (docked; in flow, so the list is never covered) -->
        <div
            v-if="selectedSongs.size > 0"
            class="shrink-0 border-t border-border bg-background px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2"
        >
            <div class="mx-auto w-full max-w-xl">
                <Button class="w-full" size="lg" @click="addSelectedSongs">
                    <Plus aria-hidden="true" />
                    {{ selectedSongs.size }}
                    {{ selectedSongs.size === 1 ? 'Lied' : 'Lieder' }} hinzufügen
                </Button>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';

import { Check, CircleCheck, Plus, Search, X } from 'lucide-vue-next';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';

import { usePlaylistsStore } from '@/stores/playlists';
import { useSongsStore } from '@/stores/songs';

import { useSongCategories } from '@/composables/useSongCategories';

import AppPageHeader from '@/components/shell/AppPageHeader.vue';
import BackButton from '@/components/shell/BackButton.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import SearchHighlight from '@/components/utils/SearchHighlight.vue';

import type { Song } from '@/db';
import { searchTerms as toSearchTerms } from '@/utils/search';
import { type VerseLine, songMatchesTerms, songVerseSnippet } from '@/utils/songSearch';

const route = useRoute();
const router = useRouter();
const playlistsStore = usePlaylistsStore();
const songsStore = useSongsStore();
// The book's categories or the recorded ones, as the reader set it
const { formatCategories } = useSongCategories();

const { songs: allSongs, isLoading } = storeToRefs(songsStore);

// State — the raw input is debounced (300 ms, as the Ionic searchbar did)
// into searchQuery, which drives filtering and the empty-state copy.
const searchInput = ref('');
const searchQuery = ref('');
const selectedSongs = ref<Set<string>>(new Set());

let searchDebounce: ReturnType<typeof setTimeout> | undefined;
watch(searchInput, (value) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
        searchQuery.value = value;
    }, 300);
});

onUnmounted(() => {
    clearTimeout(searchDebounce);
});

function clearSearch() {
    clearTimeout(searchDebounce);
    searchInput.value = '';
    searchQuery.value = '';
}

// Get playlist ID from route
const playlistId = computed(() => route.params.id as string);

// Get current playlist
const playlist = computed(() => playlistsStore.getPlaylistById(playlistId.value));

// Gesucht wird wie in der Liederliste: die Wörter der Eingabe UND-verknüpft,
// über Titel, Liednummer, Kategorien, Autoren und die Strophen, unempfindlich
// gegen Groß-/Kleinschreibung, Umlaute und Satzzeichen. Die Einengung auf den
// Titel gibt es hier nicht — dies ist ein Bildschirm, den man wieder verlässt,
// und keiner, auf dem man sich einrichtet.
const searchTerms = computed(() => toSearchTerms(searchQuery.value));

const filteredSongs = computed(() => {
    const songs = [...allSongs.value].sort((a, b) => a.index - b.index);
    const terms = searchTerms.value;
    if (!terms.length) return songs;
    return songs.filter((song) => songMatchesTerms(song, terms, 'text'));
});

// Die getroffene Strophenzeile je Lied, einmal je Liste gerechnet — wie in der
// Liederliste, und aus demselben Grund: die Vorlage fragt jede Zeile zweimal.
const verseHits = computed((): Map<string, VerseLine> => {
    const hits = new Map<string, VerseLine>();
    const terms = searchTerms.value;
    if (!terms.length) return hits;

    for (const song of filteredSongs.value) {
        const hit = songVerseSnippet(song, terms);
        if (hit) hits.set(song.id, hit);
    }

    return hits;
});

function verseHit(song: Song): VerseLine | null {
    return verseHits.value.get(song.id) ?? null;
}

// Check if song is already in playlist
function isInPlaylist(songId: string): boolean {
    return playlist.value?.songIds.includes(songId) ?? false;
}

// Toggle song selection
function toggleSong(songId: string) {
    const newSelected = new Set(selectedSongs.value);
    if (newSelected.has(songId)) {
        newSelected.delete(songId);
    } else {
        newSelected.add(songId);
    }
    selectedSongs.value = newSelected;
}

// Add selected songs to playlist
async function addSelectedSongs() {
    if (selectedSongs.value.size === 0 || !playlist.value) return;

    try {
        await playlistsStore.addSongsToPlaylist(playlistId.value, Array.from(selectedSongs.value));
        router.back();
    } catch (error) {
        console.error('Failed to add songs:', error);
    }
}
</script>
