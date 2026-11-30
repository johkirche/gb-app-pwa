<template>
    <div class="flex h-full flex-col bg-background">
        <!-- On a phone held sideways the header and the transport step aside
             while the reader scrolls down into the song and come back on the
             way up (useHideOnScroll). Folded through the grid row rather than
             moved, so the page takes the room they leave. -->
        <div
            class="grid shrink-0 transition-[grid-template-rows] duration-200 ease-out"
            :class="chromeHidden ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'"
            :inert="chromeHidden || undefined"
        >
            <div class="min-h-0 overflow-hidden">
                <SongHeader
                    :song-id="songId"
                    :song-index="song?.index"
                    :song-title="song?.titel"
                    :song="song"
                >
                    <template #menu>
                        <SongMenuPopover
                            v-model:show-controls="showControls"
                            :song-id="songId"
                            :song="song"
                            :shows-reflow="hasMelodyXml && !showsEngraving"
                            :page-scale="pageScale"
                            :xml-settings="xmlSettings"
                            :keep-screen-awake="keepScreenAwake"
                            @update:page-scale="preferencesStore.setPageScale($event)"
                            @update:keep-screen-awake="preferencesStore.setKeepScreenAwake($event)"
                            @update:xml-setting="
                                preferencesStore.setXmlSetting($event.key, $event.value as boolean)
                            "
                        />
                    </template>
                </SongHeader>
            </div>
        </div>

        <!-- Also the swipe surface: a flick across it turns to the song either
             side, except where it begins on notation that scrolls sideways. -->
        <main
            ref="mainRef"
            class="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
        >
            <!-- Loading State -->
            <SongLoadingState v-if="isLoading" />

            <!-- Error / Not Found State -->
            <SongErrorState v-else-if="!song" />

            <!-- Song Content -->
            <!-- One scale for the page: the notation is drawn at it, and the
                 verses — which are set at the notation's own size — follow
                 through --text-scale. min-h-full and the flex column let the
                 credits be pushed to the foot of the page: with the transport
                 hidden a short song would otherwise leave them stranded
                 mid-screen above a large void. -->
            <div
                v-else
                class="song-content page-col flex min-h-full flex-col pb-8 pt-4"
                :style="{ '--text-scale': pageScale }"
            >
                <!-- The melody: the book's own engraving, with the re-set
                     notation behind it as the clock the playback runs on — and
                     in front of it once the reader has enlarged the page past
                     the width the engraving can be shown whole at, which is the
                     point at which only re-breaking the systems can still show
                     it. The melody makes that call itself; there is nothing here
                     to ask. -->
                <SongMelody
                    v-if="hasMelodyImage || hasMelodyXml"
                    ref="melodyRef"
                    class="mb-6"
                    :file-blob="melodyXmlBlob"
                    :svg-markup="melodySvgMarkup"
                    :image-url="melodyImageUrl"
                    :image-loading="imageLoading"
                    :scale="pageScale"
                    :settings="xmlSettings"
                    :is-playing="isPlaying"
                    :tempo="tempo"
                    :repeat="repeatTimes"
                    :muted="isMuted"
                    :transpose="transpose"
                    :seekable="showTransport"
                    @play-started="isPlaying = true"
                    @play-stopped="isPlaying = false"
                    @ended="onPlaybackEnded"
                    @engine-loading="engineLoading = $event"
                    @progress="onPlaybackProgress"
                    @rendered="onNotationRendered"
                    @render-failed="onNotationRenderFailed"
                    @playback-failed="onPlaybackFailed"
                    @update:song-key="songKey = $event"
                    @update:shows-engraving="showsEngraving = $event"
                />

                <!-- Only worth saying where there is no engraving to fall back
                     on. With the Notenbild on screen a missing sheet costs the
                     reader nothing but the transport. -->
                <div
                    v-if="!hasMelodyImage && notationState === 'blob-missing-offline'"
                    class="notation-col mb-6 flex items-center justify-center gap-2 rounded-lg bg-muted p-6 italic text-muted-foreground"
                >
                    <Music class="size-5 shrink-0" aria-hidden="true" />
                    <span>
                        Noten sind offline nicht verfügbar. Stellen Sie eine Internetverbindung her
                        und laden Sie das Lied erneut.
                    </span>
                </div>
                <div
                    v-else-if="!hasMelodyImage && notationState === 'blob-fetch-failed'"
                    class="notation-col mb-6 flex items-center justify-center gap-2 rounded-lg bg-muted p-6 italic text-muted-foreground"
                >
                    <Music class="size-5 shrink-0" aria-hidden="true" />
                    <span>Noten konnten nicht geladen werden.</span>
                </div>

                <!-- No Melody Notice -->
                <div
                    v-else-if="!hasMelodyImage && !hasMelodyXml"
                    class="mb-6 flex items-center justify-center gap-2 rounded-lg bg-muted p-6 italic text-muted-foreground"
                >
                    <Music class="size-5 shrink-0" aria-hidden="true" />
                    <span>Keine Melodie verfügbar</span>
                </div>

                <!-- Which verses this service sings, said once above them —
                     without it the pale verses below are an unexplained defect
                     rather than the order of service. Only shown where a choice
                     was actually made; the whole hymn says nothing. -->
                <p
                    v-if="serviceVerseHint"
                    class="verse-col mb-5 flex items-center justify-center gap-2 text-center"
                >
                    <ClipboardList class="size-3.5 shrink-0 text-flourish" aria-hidden="true" />
                    <span class="label-micro text-flourish">{{ serviceVerseHint }}</span>
                </p>

                <!-- Song Verses: verse 1 is left out while the notation on
                     screen already carries it under its notes — the vector
                     Notenbild always, the MusicXML view whenever "Liedtext
                     unter Noten" is on. A verse 1 this service does not sing is
                     the exception: the engraving prints it regardless, so the
                     list keeps it and shows it pale, which is the only place
                     that can say so. -->
                <SongVerses
                    :strophes="song.strophen"
                    :skip-first="lyricsInNotation && isVerseSung(serviceVerses, 1)"
                    :sung-verses="serviceVerses"
                    :scale="pageScale"
                />

                <!-- Authors Section -->
                <SongAuthors :song="song" />

                <!-- Opt-in (Einstellungen → Darstellung): the passages the text
                     draws on, in the Menge-Bibel. -->
                <SongBibelstellen v-if="showBibelstellen" :song="song" />
            </div>
        </main>

        <!-- Docked under the page, opaque, above the safe area: the audio
             transport while there is one, and beneath it the way to the songs
             either side — the running head of whatever is being read. -->
        <!-- Sideways, one row: the transport folds into a single line and the
             way to the neighbours sits beside it instead of under it. -->
        <footer
            v-if="showTransport || neighbours"
            class="grid shrink-0 bg-background transition-[grid-template-rows] duration-200 ease-out"
            :class="chromeHidden ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'"
            :inert="chromeHidden || undefined"
        >
            <div
                class="flex min-h-0 flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] short:flex-row"
            >
                <div v-if="showTransport" class="min-w-0 border-t border-border short:flex-1">
                    <SongAudioControls
                        v-model:muted="isMuted"
                        v-model:repeat-times="repeatTimes"
                        v-model:tempo="tempo"
                        v-model:transpose="transpose"
                        :is-playing="isPlaying"
                        :is-loading="engineLoading"
                        :has-paused="hasPaused"
                        :verse-count="sungVerseCount"
                        :verse-hint="sungVerseHint"
                        :exact-tempo="exactTempo"
                        :song-key="songKey"
                        :pitch-control="pitchControl"
                        :position="playbackPosition"
                        :duration="playbackDuration"
                        @toggle-play="togglePlay"
                        @stop="stopPlayback"
                        @seek="seekPlayback"
                    />
                </div>
                <SongNavBar
                    v-if="neighbours"
                    :label="neighbours.label"
                    :position="neighbours.position"
                    :total="neighbours.total"
                    :prev="neighbours.prev"
                    :next="neighbours.next"
                    @prev="goToNeighbour(neighbours.prev)"
                    @next="goToNeighbour(neighbours.next)"
                    class="short:w-[18rem] short:shrink-0"
                    :class="showTransport && 'short:border-l'"
                />
            </div>
        </footer>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { ClipboardList, Music } from 'lucide-vue-next';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';

import { neighboursIn, useNavigationContextStore } from '@/stores/navigationContext';
import { usePreferencesStore } from '@/stores/preferences';
import { useServiceStore } from '@/stores/service';
import { useSongsStore } from '@/stores/songs';

import { useHideOnScroll } from '@/composables/useHideOnScroll';
import { useIsShortLandscape } from '@/composables/useMediaQuery';
import {
    type NowPlaying,
    type NowPlayingState,
    useMediaSession,
} from '@/composables/useMediaSession';
import { useStoredFiles } from '@/composables/useStoredFiles';
import { useSwipeNavigation } from '@/composables/useSwipeNavigation';
import { useWakeLock } from '@/composables/useWakeLock';

import SongAudioControls from '@/components/songview/SongAudioControls.vue';
import SongAuthors from '@/components/songview/SongAuthors.vue';
import SongBibelstellen from '@/components/songview/SongBibelstellen.vue';
import SongErrorState from '@/components/songview/SongErrorState.vue';
import SongHeader from '@/components/songview/SongHeader.vue';
import SongLoadingState from '@/components/songview/SongLoadingState.vue';
import SongMelody from '@/components/songview/SongMelody.vue';
import SongMenuPopover from '@/components/songview/SongMenuPopover.vue';
import SongNavBar from '@/components/songview/SongNavBar.vue';
import SongVerses from '@/components/songview/SongVerses.vue';
import { PITCH_NONE, type SongKey } from '@/components/songview/playbackPitch';
import { REPEAT_ONCE } from '@/components/songview/playbackRepeat';
import { TEMPO_DEFAULT } from '@/components/songview/playbackTempo';

import type { Song } from '@/db';
import { type VerseSelection, formatVerseSelection, isVerseSung } from '@/services/servicePlans';
import { authorFilterName } from '@/utils/authorFormat';
import { hymnPath, songByNumber } from '@/utils/hymnNumber';
import { sanitizeNotationSvg } from '@/utils/notationSvg';

const route = useRoute();
const router = useRouter();
const songsStore = useSongsStore();
const { songs, isLoading } = storeToRefs(songsStore);

const preferencesStore = usePreferencesStore();
const {
    pageScale,
    xmlSettings,
    keepScreenAwake,
    exactTempo: exactTempoChosen,
    pitchControl: pitchControlChosen,
    showBibelstellen,
} = storeToRefs(preferencesStore);
// A demo plays the tempo in words and nothing finer. The BPM and the Tonhöhe
// are switched on in Einstellungen, which a demo does not have — and a phone
// that once had them on for the real book does not bring them along into it.
const exactTempo = computed(() => exactTempoChosen.value && !songsStore.isDemo);
const pitchControl = computed(() => pitchControlChosen.value && !songsStore.isDemo);

const { getFileUrl, releaseFileUrl } = useStoredFiles();
const melodySvgMarkup = ref<string | null>(null);
const melodyImageUrl = ref<string | null>(null);
const imageLoading = ref(false);
const melodyXmlBlob = ref<Blob | null>(null);

/**
 * Put the Notenbild's blob URL up, and let the one it replaces go.
 *
 * Every song opened mints one, and a reader walks through a great many in a
 * sitting. Un-revoked they each hold their engraving in memory for as long as
 * the tab lives, which is the arithmetic that ends in a reload mid-service.
 *
 * The outgoing URL is only ever released here and on unmount, and it is never
 * the one just assigned — an <img> already showing it would go blank.
 */
function setMelodyImageUrl(next: string | null) {
    const previous = melodyImageUrl.value;
    melodyImageUrl.value = next;
    if (previous && previous !== next) releaseFileUrl(previous);
}

// Leaving the page is the last chance: this route is not kept alive, so after
// this nothing holds the URL and nothing can revoke it.
onBeforeUnmount(() => setMelodyImageUrl(null));

// Notation lifecycle: distinguishes a missing blob (offline vs. fetch error)
// from a failed render — each shows its own notice.
const notationState = ref<
    'loading' | 'ready' | 'blob-missing-offline' | 'blob-fetch-failed' | 'render-failed'
>('loading');

// Refs
const melodyRef = ref<InstanceType<typeof SongMelody> | null>(null);
const mainRef = ref<HTMLElement | null>(null);

// Whether the melody has outgrown the page, and which engraving that has left
// on screen. Both are the melody view's to report — only it knows how wide the
// drawing came out.
const showsEngraving = ref(true);

// Current song
const song = ref<Song | null>(null);

// The id everything on this page keys on. Read off the resolved song, not the
// URL: the page is reached under /songs/:id and under /lied/:nummer alike, and
// only the record knows its own id under both.
const songId = computed(() => song.value?.id ?? '');

// Both routes render this view. Anything else means the page is on its way out
// and the params have already gone — nothing to load then.
const isSongRoute = computed(() => route.name === 'Song' || route.name === 'SongByNumber');

// Playback state
const isPlaying = ref(false);
const hasPaused = ref(false);
// How often the melody is played through: one pass per verse is what the
// Wiederholen panel proposes, and one pass is a song that does not repeat.
// See playbackRepeat.
const repeatTimes = ref(REPEAT_ONCE);
// Silent playback: the notation still follows the song note by note, which is
// what a reader wants when they only need to find their place on the page.
const isMuted = ref(false);
const tempo = ref(TEMPO_DEFAULT);
// How many half-tones the playback sounds from the printed key, and the key it
// is printed in — the renderer reads the latter off the sheet. Unlike the
// tempo, which is the leader's pace and carries from hymn to hymn, this is
// reset by every song: a third below suits the hymn it was chosen for, and the
// next one would simply be in an unasked-for key. See playbackPitch.
const transpose = ref(PITCH_NONE);
const songKey = ref<SongKey | null>(null);
// The first play tap fetches the soundfont, which takes seconds — the
// transport says so rather than looking unresponsive.
const engineLoading = ref(false);
// Seconds played and the song's length at the current tempo, both reported by
// the renderer: only it knows where in the sheet the music stands.
const playbackPosition = ref(0);
const playbackDuration = ref(0);
// Whether this hymn is the one the platform is showing. Set by the first play
// tap and kept past the final note, so the lock screen still offers a play
// button for the next verse; cleared by Stop and by moving to another song.
const playbackEngaged = ref(false);

// Display options
const showControls = ref(true);

// Not in a demo until its link says so. It is first opened in a hall where the
// song is being sung, and a phone that starts playing over the congregation is
// a disturbance, however much fun it would be to try; once the event is over,
// the Worker lets the songs play (DEMO_PLAYBACK_FROM in worker/demo.ts).
const showTransport = computed(
    () =>
        (!songsStore.isDemo || songsStore.demoPlayback) &&
        !!song.value &&
        showControls.value &&
        hasMelodyXml.value &&
        notationState.value === 'ready',
);

// Check if song has a Notenbild: the vector engraving, or — for songs cached
// before notentext_svg was synced — one of the legacy raster files.
const hasMelodyImage = computed(() => {
    if (song.value?.notentextSvg) return true;
    return !!song.value?.noten?.some((note) => hasRasterExtension(note.filename_download));
});

// Check if song has MusicXML notation (.mxl or .musicxml)
const hasMelodyXml = computed(() => !!song.value?.notentextMxml);

// Whether the OSMD view is currently singing the words under its notes — both
// halves of that answer (does the sheet carry lyrics, is "Liedtext unter
// Noten" on) are the renderer's to give, so it reports it with every render.
const notationLyricsDrawn = ref(false);

// Whether the notation currently on screen already sings verse 1 under its
// notes. True for the vector Notenbild, whose Finale export bakes the first
// verse into the engraving, and for the re-set notation whenever it draws
// lyrics. The raster fallback is left out: those scans are only reached for
// songs cached before notentext_svg was synced, and what they contain is not
// known per file.
const lyricsInNotation = computed(() => {
    if (showsEngraving.value) return !!melodySvgMarkup.value;
    return notationState.value === 'ready' && notationLyricsDrawn.value;
});

// --- Which verses this service sings ---------------------------------------
//
// Read from the plan rather than from how the page was reached: a hymn marked
// for today is marked whether it is opened from the Gottesdienst tab, from the
// list or out of a search, and the verses the congregation skips are the same
// ones either way.
const serviceStore = useServiceStore();

const serviceVerses = computed<VerseSelection>(() => serviceStore.versesFor(songId.value));

// What the Wiederholen panel opens on: one pass per verse that is actually
// sung. A service that takes three of seven verses is asking for three passes,
// not seven — the Strophenwahl has already said so, and the transport should
// not make the reader say it again.
const sungVerseCount = computed(
    () => serviceVerses.value?.length ?? song.value?.strophen?.length ?? 0,
);

const sungVerseHint = computed(() =>
    serviceVerses.value ? 'Für die gewählten Strophen' : 'Für alle Strophen',
);

const serviceVerseHint = computed(() =>
    serviceVerses.value
        ? `Ablauf · ${formatVerseSelection(serviceVerses.value, song.value?.strophen.length)}`
        : '',
);

// The choice only exists where both engravings do and the page has been
// enlarged past what it can show. Fall back under the fit width and it goes
// away again, whatever was chosen — the setting governs nothing else.

// Load the MusicXML sheet. Falls back to an on-demand network fetch (stored
// back into Dexie) when the blob is missing locally.
async function loadMelodyXml() {
    if (!song.value?.notentextMxml) {
        melodyXmlBlob.value = null;
        return;
    }
    notationState.value = 'loading';
    try {
        const blob = await songsStore.getOrFetchFileBlob(
            song.value.notentextMxml.id,
            song.value.notentextMxml.filename_download,
        );
        melodyXmlBlob.value = blob;
        if (!blob) {
            notationState.value = navigator.onLine ? 'blob-fetch-failed' : 'blob-missing-offline';
        }
    } catch (err) {
        console.error('Error loading MusicXML blob:', err);
        melodyXmlBlob.value = null;
        notationState.value = navigator.onLine ? 'blob-fetch-failed' : 'blob-missing-offline';
    }
}

// Outcome of the actual OSMD render — only a real render may flip this.
function onNotationRendered(info: { lyricsDrawn: boolean }) {
    notationState.value = 'ready';
    notationLyricsDrawn.value = info.lyricsDrawn;
}

// The engine could not be built, or refused to start. Said as a toast rather
// than in the page: the notation is fine and still readable, and only the
// sound is missing — a notice in the column would push the hymn down the
// screen to report something the reader can carry on without.
function onPlaybackFailed() {
    toast.error('Wiedergabe nicht verfügbar', {
        description: 'Die Melodie konnte nicht abgespielt werden. Bitte erneut versuchen.',
    });
}

function onNotationRenderFailed() {
    notationState.value = 'render-failed';
    notationLyricsDrawn.value = false;
}

function hasRasterExtension(filename: string): boolean {
    const name = filename.toLowerCase();
    return name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg');
}

// Load the Notenbild: the vector engraving (notentext_svg) is the source, and
// its markup is inlined so it can follow the theme. A song stored before that
// field was synced — or an SVG that will not parse — falls back to the legacy
// raster file, which can only be shown through <img>.
async function loadMelodyImage() {
    const current = song.value;
    melodySvgMarkup.value = null;
    setMelodyImageUrl(null);
    // Nothing to wait for where the song has no engraving at all — and saying
    // otherwise would put a spinner in front of the notation that IS there.
    if (!current || !hasMelodyImage.value) return;

    imageLoading.value = true;
    try {
        if (current.notentextSvg) {
            const blob = await songsStore.getOrFetchFileBlob(
                current.notentextSvg.id,
                current.notentextSvg.filename_download,
            );
            if (blob) {
                melodySvgMarkup.value = sanitizeNotationSvg(await blob.text());
            }
        }

        if (!melodySvgMarkup.value) {
            const imageFile = current.noten.find((note) =>
                hasRasterExtension(note.filename_download),
            );
            if (imageFile) {
                setMelodyImageUrl(await getFileUrl(imageFile.id, imageFile.filename_download));
            }
        }
    } catch (err) {
        console.error('Error loading Notenbild:', err);
    } finally {
        imageLoading.value = false;
    }
}

// The song the address names: by record id under /songs/:id, by hymn number
// under /lied/:nummer. Null where the library holds no such song — which on a
// cold start may only mean it has not been read from IndexedDB yet; the watch
// on `songs` below tries again once it has.
function resolveRouteSong(): Song | null {
    const id = route.params.id;
    if (typeof id === 'string' && id) {
        return songs.value.find((s) => s.id === id) ?? null;
    }
    return songByNumber(songs.value, route.params.nummer as string | undefined);
}

function loadSong() {
    if (!isSongRoute.value) return;

    song.value = resolveRouteSong();
    // Reset notation outcome before loading the next song's assets
    notationState.value = 'loading';
    notationLyricsDrawn.value = false;
    songKey.value = null;
    transpose.value = PITCH_NONE;
    // The melody view drops the engine built for the previous sheet, so the
    // transport has to come back to rest with it — otherwise it would go on
    // showing "Pause" over a song that is not playing.
    resetPlayback();
    // Both assets, every time: the engraving is what is shown and the sheet
    // is what the playback is clocked by, so neither is optional any more.
    melodyXmlBlob.value = null;
    loadMelodyImage();
    loadMelodyXml();
    // Paging to the next hymn starts it at the top, the way turning a page
    // does — the scroll position belonged to the song that was left.
    mainRef.value?.scrollTo({ top: 0 });
    showChrome();
}

// Sideways, the header and the transport take a third of the screen; they
// step aside while the reader scrolls on into the song. Never while it plays:
// the page then moves by itself, and the pause button has to stay in reach.
const isShortLandscape = useIsShortLandscape();
const { hidden: chromeHidden, show: showChrome } = useHideOnScroll(
    mainRef,
    () => isShortLandscape.value && !isPlaying.value,
);

// Load song on mount and when route changes
onMounted(() => {
    loadSong();
});

watch(
    () => [route.params.id, route.params.nummer],
    () => {
        loadSong();
    },
);

// Turned off in the settings, the control leaves the transport — and would
// take the way back to the printed key with it. So it puts the hymn back as it
// goes: a reader who switched it off is not asking to go on hearing it moved.
watch(pitchControl, (on) => {
    if (!on) transpose.value = PITCH_NONE;
});

// Also reload when songs are loaded
watch(
    () => songs.value,
    () => {
        if (!song.value) {
            loadSong();
        }
    },
);

// Everything the transport shows, back at rest. Called wherever the renderer
// that owns the audio is dropped: another hymn, another notation view.
function resetPlayback() {
    isPlaying.value = false;
    hasPaused.value = false;
    playbackEngaged.value = false;
    playbackPosition.value = 0;
    playbackDuration.value = 0;
}

// Start / pause / toggle. Split apart because the platform's own controls
// address them separately: a lock-screen "play" must never come out as a
// pause because the two got out of step.
function startPlayback() {
    if (isPlaying.value) return;
    isPlaying.value = true;
    hasPaused.value = true;
    playbackEngaged.value = true;
}

function pausePlayback() {
    isPlaying.value = false;
}

function togglePlay() {
    if (isPlaying.value) pausePlayback();
    else startPlayback();
}

// Stop playback completely
function stopPlayback() {
    isPlaying.value = false;
    hasPaused.value = false;
    playbackEngaged.value = false;
    // Call the stop method on the active renderer
    melodyRef.value?.stop();
}

function seekPlayback(fraction: number) {
    melodyRef.value?.seek(fraction);
}

function seekToSeconds(seconds: number) {
    if (playbackDuration.value <= 0) return;
    const clamped = Math.max(0, Math.min(playbackDuration.value, seconds));
    seekPlayback(clamped / playbackDuration.value);
}

function onPlaybackProgress(value: { position: number; duration: number }) {
    playbackPosition.value = value.position;
    playbackDuration.value = value.duration;
}

// The song is over — which is the last pass of a repeat, not the end of every
// one: the renderer counts them and only says so once it has come to rest.
function onPlaybackEnded() {
    hasPaused.value = false;
}

// --- The songs either side ------------------------------------------------
//
// Vor and Zurück walk the order the reader was browsing: the list as it was
// sorted and filtered, the playlist, the service. The screen that was left
// says which (see the navigationContext store). A song reached any other way
// — a shared link, a cold start — is walked as the book: by number.
//
// Offered by default only inside a playlist or the Gottesdienst, where the
// order was put together to be sung through. Everywhere else the bar is
// opt-in (Einstellungen › Anzeige), and where it is not shown the swipe and
// the arrow keys stay quiet too — a page that turns without a bar to say so
// would be a page that turns by accident.
const navigationContext = useNavigationContextStore();
const { songPaging } = storeToRefs(preferencesStore);

const songById = computed(() => new Map(songs.value.map((s) => [s.id, s])));

// The whole book by hymn number, unnumbered songs at the end.
const bookOrder = computed(() =>
    [...songs.value]
        .sort((a, b) => (a.index > 0 ? a.index : Infinity) - (b.index > 0 ? b.index : Infinity))
        .map((s) => s.id),
);

// The context's order, minus any id the library cannot show — a playlist can
// hold a song this device has not downloaded, and a neighbour that cannot be
// opened would leave the reader stuck against it.
const contextOrder = computed(
    () => navigationContext.context?.songIds.filter((id) => songById.value.has(id)) ?? null,
);

const neighbours = computed(() => {
    const current = song.value;
    if (!current || songPaging.value === 'never') return null;

    const context = navigationContext.context;
    const inContext = contextOrder.value ? neighboursIn(contextOrder.value, current.id) : null;
    const walkingContext = !!inContext?.position;

    if (songPaging.value === 'lists') {
        const sungThrough = context?.kind === 'playlist' || context?.kind === 'service';
        if (!walkingContext || !sungThrough) return null;
    }

    const walk = walkingContext ? inContext! : neighboursIn(bookOrder.value, current.id);
    // Only worth a bar where there is somewhere to go.
    if (walk.total <= 1) return null;

    return {
        label: walkingContext ? context!.label : 'Gesangbuch',
        position: walk.position,
        total: walk.total,
        prev: walk.prevId ? (songById.value.get(walk.prevId) ?? null) : null,
        next: walk.nextId ? (songById.value.get(walk.nextId) ?? null) : null,
    };
});

// Replace, not push: however far the reader pages, Zurück still leaves to the
// list they came from rather than back through every song they passed. The
// address is the hymn's number, so that what the bar shows can be copied.
function goToNeighbour(target: Song | null) {
    if (!target) return;
    void router.replace(hymnPath(target));
}

useSwipeNavigation(mainRef, {
    onSwipeLeft: () => goToNeighbour(neighbours.value?.next ?? null),
    onSwipeRight: () => goToNeighbour(neighbours.value?.prev ?? null),
});

// The arrow keys at a desk. Not from inside anything that has its own use for
// them — a text field, the size slider, an open menu.
function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (
        target?.closest(
            'input, textarea, select, [contenteditable="true"], [role="slider"], [role="dialog"], [role="menu"]',
        )
    ) {
        return;
    }
    goToNeighbour(
        (event.key === 'ArrowLeft' ? neighbours.value?.prev : neighbours.value?.next) ?? null,
    );
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

// --- The song page and the device it is held in ---------------------------

// Verse three is exactly when the screen dims and the reader loses their place
// fumbling to unlock. The hold stands while this page is open and on screen;
// leaving it — or turning the setting off — drops it, and everything no-ops
// where the platform has no wake lock at all. The lock itself also stands down
// after a quarter of an hour in which the page went untouched, and comes back
// with the next touch: a page forgotten face-up in the pew is not one being
// read from.
useWakeLock(() => keepScreenAwake.value);

// Playback is a Web Audio scheduler, so nothing about it reaches the OS by
// itself: no hymn on the lock screen, no headset play/pause. This is what
// tells the platform what is playing. A source is only claimed once the reader
// has actually started a hymn — merely opening a song page must not take the
// lock screen away from whatever else is playing.
const nowPlayingArtist = computed(() => {
    const current = song.value;
    if (!current) return '';
    // The melody is what is sounding; its author is the one to name. Songs
    // that carry no melody author fall back to the text's.
    const authors = current.melodieAutoren?.length ? current.melodieAutoren : current.textAutoren;
    return (authors ?? [])
        .map((author) => authorFilterName(author))
        .filter(Boolean)
        .join(', ');
});

const nowPlaying = computed<NowPlaying | null>(() => {
    const current = song.value;
    if (!current) return null;
    return {
        // The number reads first, as it does in the book and in the header.
        title: current.index ? `${current.index}. ${current.titel}` : current.titel,
        artist: nowPlayingArtist.value,
        album: 'Gesangbuch der Johannischen Kirche',
    };
});

const nowPlayingState = computed<NowPlayingState>(() => {
    if (!playbackEngaged.value) return 'none';
    return isPlaying.value ? 'playing' : 'paused';
});

useMediaSession({
    metadata: nowPlaying,
    state: nowPlayingState,
    position: () =>
        playbackDuration.value > 0
            ? { position: playbackPosition.value, duration: playbackDuration.value }
            : null,
    handlers: {
        play: startPlayback,
        pause: pausePlayback,
        stop: stopPlayback,
        seekto: (details) => {
            if (typeof details.seekTime === 'number') seekToSeconds(details.seekTime);
        },
        seekbackward: (details) =>
            seekToSeconds(playbackPosition.value - (details.seekOffset ?? 10)),
        seekforward: (details) =>
            seekToSeconds(playbackPosition.value + (details.seekOffset ?? 10)),
    },
});
</script>

<style scoped>
/* Live size contract consumed by SongVerses (via --verse-font-size /
   --verse-line-height): one factor, set inline from the page's scale.

   The size is not a length but the notation's own: the book sets its verses in
   the same face and the same size as the lyrics under the notes, and that size
   follows the engraving as it scales into the column. cqw is what makes it
   expressible — the notation's width is this container's width capped at
   --notation-max, and --verse-measure carries the rest of the book's
   arithmetic. The scale multiplies it, exactly as it multiplies the drawn
   notation, so the printed proportion holds at every setting. */
.song-content {
    container-type: inline-size;
    --notation-width: min(100cqw, var(--notation-max));
    --verse-font-size: calc(var(--notation-width) / var(--verse-measure) * var(--text-scale, 1));
    /* The book leads its verses at 1.20. On a screen that is airless, but the
       type is now printed size, so it stays far tighter than screen defaults. */
    --verse-line-height: 1.35;
}
</style>
