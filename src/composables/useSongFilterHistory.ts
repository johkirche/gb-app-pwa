import { type Ref, ref, watch } from 'vue';

import type { LocationQuery, LocationQueryRaw, RouteLocationRaw, Router } from 'vue-router';
import { parseQuery, useRoute, useRouter } from 'vue-router';

import type { FilterState } from '@/composables/useSongFiltering';

/** The list's route name — the only place the filters are read from the URL. */
const SONGS_ROUTE = 'Songs';

/** The query keys the filters live under. `autor` and `weise` are also what the song view links to. */
const FILTER_KEYS = ['kategorie', 'autor', 'weise'] as const;
// Filters the list no longer has. A bookmark or a history entry may still carry
// one; it is dropped at the first change instead of riding along unseen.
const RETIRED_KEYS = ['nr'] as const;

/** Marks the history entry the first filter pushed, so taking the last one off can pop it again. */
const FILTER_ENTRY = 'gbFilterEntry';

/** Marks a list entry a song's author or Weise link opened — the list shows a back arrow on it. */
const FROM_SONG = 'gbFromSong';

type FilterFields = Pick<
    FilterState,
    'selectedCategories' | 'selectedAuthors' | 'selectedMelodien'
>;

/**
 * Where the Lieder tab leads: the list as the reader last left it, filters and
 * all. The tab bar links here rather than to the bare path, because the filters
 * now live in the URL — a link to `/tabs/lieder` would be a link to an
 * unfiltered list, and a trip to Playlisten and back would cost the reader their
 * filter, which the kept-alive page never used to.
 */
export const songsListPath = ref('/tabs/lieder');

function list(value: LocationQuery[string] | undefined): string[] {
    const values = Array.isArray(value) ? value : [value];
    return values.filter((v): v is string => !!v);
}

export function filtersFromQuery(query: LocationQuery): FilterFields {
    return {
        selectedCategories: list(query.kategorie),
        selectedAuthors: list(query.autor),
        selectedMelodien: list(query.weise),
    };
}

export function filtersToQuery(f: FilterFields): LocationQueryRaw {
    const query: LocationQueryRaw = {};
    if (f.selectedCategories.length) query.kategorie = [...f.selectedCategories];
    if (f.selectedAuthors.length) query.autor = [...f.selectedAuthors];
    if (f.selectedMelodien.length) query.weise = [...f.selectedMelodien];
    return query;
}

function key(f: FilterFields): string {
    return JSON.stringify(filtersToQuery(f));
}

function isFiltered(f: FilterFields): boolean {
    return Object.keys(filtersToQuery(f)).length > 0;
}

function waitForNavigation(router: Router): Promise<void> {
    return new Promise((resolve) => {
        const timeout = setTimeout(done, 1000);
        const stop = router.afterEach(done);
        function done() {
            clearTimeout(timeout);
            stop();
            resolve();
        }
    });
}

/**
 * Where a song's author or Weise leads: the list, filtered to that one author or
 * Weise — and still to the categories the reader was browsing, if the song came
 * out of them. Someone who opened „Kommet, ihr Hirten" from Advent and
 * Heiligabend and taps its melody's author wants that author's Christmas songs,
 * not the man's whole work; taking the author off again leaves them where they
 * were.
 *
 * Only the categories travel, and only when the song is among them. Author and
 * Weise are what the link itself sets, so whatever was picked there before is
 * replaced. And a song reached from somewhere else — a playlist, the search —
 * has nothing to do with categories that were left on the list days ago: kept,
 * they could hide the very song the reader just came from.
 *
 * `songCategories` are the song's categories as the list names them
 * (useSongCategories): the book's groups or the recorded ones, whichever the
 * filter was set in.
 */
export function songFilterLink(
    songCategories: string[],
    filter: { autor: string } | { weise: string },
) {
    const listed = filtersFromQuery(parseQuery(songsListPath.value.split('?')[1] ?? ''));
    const own = new Set(songCategories);
    const kategorie = listed.selectedCategories.some((name) => own.has(name))
        ? listed.selectedCategories
        : [];

    return {
        path: '/tabs/lieder',
        query: { ...(kategorie.length ? { kategorie } : {}), ...filter },
        state: { [FROM_SONG]: true },
    } satisfies RouteLocationRaw;
}

/**
 * Puts the list's filters on the browser history, so Back takes them off.
 *
 * One entry for the filtered list, not one per filter: the first filter pushes
 * an entry, every change after it replaces that entry, and taking the last one
 * off pops it again. A reader who picked three categories and a range wants
 * Back to return them to the book, not to walk them through their own clicks.
 *
 * The search stays out of it. It changes with every keystroke, and Back
 * un-typing a word letter by letter is not what anyone means by it.
 */
export function useSongFilterHistory(filters: Ref<FilterState>) {
    const route = useRoute();
    const router = useRouter();

    // Our own navigation in flight. The route watcher keeps its hands off
    // meanwhile — it would otherwise write the URL we are leaving back into
    // the filters a quick second tap has already moved on from.
    let syncing = false;
    let dirty = false;
    // Off the list since the last time we looked: a filter arriving from there
    // is a fresh intent (a tap on an author in the song view), not a step back.
    let arrivedFromElsewhere = true;

    // Whether this entry was opened from a song. Read off the history entry,
    // not remembered: Back to it, or a reload, has to answer the same way, and
    // the filter's own replaces carry the mark along (see step).
    const cameFromSong = ref(false);

    watch(
        () => route.fullPath,
        () => {
            if (route.name !== SONGS_ROUTE) {
                arrivedFromElsewhere = true;
                return;
            }
            cameFromSong.value = !!router.options.history.state?.[FROM_SONG];
            songsListPath.value = route.fullPath;
            const fresh = arrivedFromElsewhere;
            arrivedFromElsewhere = false;
            if (syncing) return;

            const incoming = filtersFromQuery(route.query);
            if (key(incoming) === key(filters.value)) return;

            // "Show me Luther's songs" means exactly those, not the ones that
            // also happen to match whatever was still typed in the search.
            if (fresh && isFiltered(incoming)) filters.value.searchQuery = '';
            Object.assign(filters.value, incoming);
        },
        { immediate: true },
    );

    watch(() => key(filters.value), sync);

    async function sync() {
        if (syncing) {
            dirty = true;
            return;
        }
        syncing = true;
        try {
            do {
                dirty = false;
                await step();
            } while (dirty);
        } finally {
            syncing = false;
            cameFromSong.value = !!router.options.history.state?.[FROM_SONG];
        }
    }

    async function step() {
        if (route.name !== SONGS_ROUTE) return;

        const current = filtersFromQuery(route.query);
        if (key(current) === key(filters.value)) return;

        const rest = Object.fromEntries(
            Object.entries(route.query).filter(
                ([k]) =>
                    !(FILTER_KEYS as readonly string[]).includes(k) &&
                    !(RETIRED_KEYS as readonly string[]).includes(k),
            ),
        );
        const target = { path: route.path, query: { ...rest, ...filtersToQuery(filters.value) } };
        const entry = router.options.history.state ?? {};
        const onFilterEntry = !!entry[FILTER_ENTRY];

        if (!isFiltered(current)) {
            // A list reached from a song keeps its way back in the entries it
            // pushes: taking the last filter off and adding one is still the
            // same visit.
            await router.push({
                ...target,
                state: { [FILTER_ENTRY]: true, ...(entry[FROM_SONG] ? { [FROM_SONG]: true } : {}) },
            });
        } else if (!isFiltered(filters.value) && onFilterEntry) {
            // The entry below is the unfiltered list this one was pushed from.
            const landed = waitForNavigation(router);
            router.back();
            await landed;
        } else {
            // Both marks stay with the entry they were set on. The browser's
            // history would keep them anyway; not every history does.
            await router.replace({
                ...target,
                state: {
                    ...(onFilterEntry ? { [FILTER_ENTRY]: true } : {}),
                    ...(entry[FROM_SONG] ? { [FROM_SONG]: true } : {}),
                },
            });
        }
    }

    return { cameFromSong };
}
