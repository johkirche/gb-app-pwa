import { type Ref, computed, ref, watch } from 'vue';

import type { Song } from '@/db';
import { authorFilterName } from '@/utils/authorFormat';
import { searchTerms } from '@/utils/search';
import { type SearchScope, songMatchesTerms } from '@/utils/songSearch';

export interface FilterState {
    searchQuery: string;
    /** Ob die Suche auch durch die Strophen geht — sie tut es, bis jemand sie einengt. */
    searchScope: SearchScope;
    selectedCategories: string[]; // Category names
    selectedAuthors: string[]; // Author full names
    selectedMelodien: string[]; // Melodie-IDs (die Weise, nicht ihr Titel)
}

/** Was jemand an den Liedern geschrieben hat: den Text, die Melodie oder beides. */
export type AuthorRole = 'text' | 'melodie' | 'beide';

export interface FilterOption {
    label: string;
    value: string;
    count?: number;
    /** Nur bei Autoren: woran sie mitgeschrieben haben, über alle ihre Lieder. */
    role?: AuthorRole;
}

/** Eine Weise des Bestands: die Melodie, unter der ihre Lieder zusammenfinden. */
export interface Melodie {
    id: string;
    titel: string;
    /** Die Choralbuchnummer — im Druck die kleinere Zahl unter der Liednummer. */
    nummer: number | null;
    /** Wie viele Lieder auf dieser Weise stehen. */
    count: number;
}

// A factory, not a shared constant: toggleCategory/toggleAuthor mutate the
// arrays in place, so handing out the same array instance would let the live
// state pollute the defaults — and every "zurücksetzen" would restore the
// polluted arrays instead of empty ones.
function createDefaultFilters(): FilterState {
    return {
        searchQuery: '',
        // Der Liedtext gehört zur Suche, nicht zu ihren Einstellungen: wer
        // eine Zeile im Ohr hat, soll sie eintippen können, ohne vorher irgendwo
        // etwas umgelegt zu haben. Eingeengt wird auf Wunsch (Suchoptionen).
        searchScope: 'text',
        selectedCategories: [],
        selectedAuthors: [],
        selectedMelodien: [],
    };
}

/** Die genauen Kategorien eines Liedes, wie sie erfasst sind. */
function recordedCategories(song: Song): string[] {
    return song.kategorien.map((category) => category.name);
}

export interface SongFilteringOptions {
    /**
     * A song's categories as the list shows them — the book's groups or the
     * recorded ones (useSongCategories). The category filter offers and matches
     * those names, so what the reader picks is what the rows say.
     */
    categoriesOf?: (song: Song) => string[];
    /**
     * Where a category stands in the filter; lower first, equal ones by name.
     * The book's groups come in the order of its table of contents.
     */
    categoryOrder?: (name: string) => number;
    /**
     * Drop selected categories the filter no longer offers, once this says the
     * offer is final (see below). Left out, nothing is dropped.
     */
    pruneCategoriesWhen?: () => boolean;
}

/**
 * Composable for song filtering logic.
 */
export function useSongFiltering(
    songs: Ref<Song[]>,
    {
        categoriesOf = recordedCategories,
        categoryOrder = () => 0,
        pruneCategoriesWhen,
    }: SongFilteringOptions = {},
) {
    // Filter state
    const filters = ref<FilterState>(createDefaultFilters());

    // Die Suchwörter der Eingabe, einmal zerlegt: sie filtern die Liste und
    // markieren anschließend die Treffer darin.
    const activeSearchTerms = computed(() => searchTerms(filters.value.searchQuery));

    // Search is active when the query holds at least one searchable word
    const isSearchActive = computed(() => activeSearchTerms.value.length > 0);

    // Check if any filter is active
    const hasActiveFilters = computed(() => {
        const f = filters.value;
        return (
            f.selectedCategories.length > 0 ||
            f.selectedAuthors.length > 0 ||
            f.selectedMelodien.length > 0
        );
    });

    // Count of active filters (for badge)
    const activeFilterCount = computed(() => {
        const f = filters.value;
        let count = 0;
        if (f.selectedCategories.length > 0) count++;
        if (f.selectedAuthors.length > 0) count++;
        if (f.selectedMelodien.length > 0) count++;
        return count;
    });

    // Available categories from songs (for filter options)
    const availableCategories = computed((): FilterOption[] => {
        const categoryCount = new Map<string, number>();

        for (const song of songs.value) {
            for (const name of categoriesOf(song)) {
                categoryCount.set(name, (categoryCount.get(name) || 0) + 1);
            }
        }

        return Array.from(categoryCount.entries())
            .sort(([a], [b]) => categoryOrder(a) - categoryOrder(b) || a.localeCompare(b, 'de'))
            .map(([name, count]) => ({
                label: name,
                value: name,
                count,
            }));
    });

    // A category filter on a name the list does not offer matches nothing and
    // quietly empties it. That happens when the names change under it — the
    // setting switched, the book's grouping arriving with a sync — and when a
    // link carries a name from before. What still exists under the current
    // naming stays: Advent is Advent in both.
    //
    // Only once `pruneCategoriesWhen` says the offer can be trusted: before the
    // songs and the settings are in, it is empty or made under the default
    // setting, and every filter would look stale.
    if (pruneCategoriesWhen) {
        watch(
            () =>
                songs.value.length > 0 && pruneCategoriesWhen()
                    ? [availableCategories.value, [...filters.value.selectedCategories]]
                    : null,
            (ready) => {
                if (!ready) return;
                const offered = new Set(availableCategories.value.map((option) => option.value));
                const kept = filters.value.selectedCategories.filter((name) => offered.has(name));
                if (kept.length < filters.value.selectedCategories.length) {
                    filters.value.selectedCategories = kept;
                }
            },
            { immediate: true },
        );
    }

    // Available authors from songs (for filter options). Texter und Komponisten
    // stehen in einer Liste, weil viele beides sind — Luther schrieb Text und
    // Weise —, aber jeder trägt seine Rolle mit, damit die Liste sie zeigen kann.
    const availableAuthors = computed((): FilterOption[] => {
        const byName = new Map<string, { count: number; text: boolean; melodie: boolean }>();

        for (const song of songs.value) {
            // Je Lied einmal gezählt, auch wer Text und Melodie geschrieben hat:
            // die Zahl sagt, wie viele Lieder der Filter zeigt.
            const roles = new Map<string, { text: boolean; melodie: boolean }>();
            for (const author of song.textAutoren) {
                const name = authorFilterName(author);
                if (name)
                    roles.set(name, { text: true, melodie: roles.get(name)?.melodie ?? false });
            }
            for (const author of song.melodieAutoren) {
                const name = authorFilterName(author);
                if (name) roles.set(name, { text: roles.get(name)?.text ?? false, melodie: true });
            }

            for (const [name, role] of roles) {
                const known = byName.get(name) ?? { count: 0, text: false, melodie: false };
                known.count++;
                known.text ||= role.text;
                known.melodie ||= role.melodie;
                byName.set(name, known);
            }
        }

        return Array.from(byName.entries())
            .sort(([a], [b]) => a.localeCompare(b, 'de'))
            .map(([name, { count, text, melodie }]) => ({
                label: name,
                value: name,
                count,
                role: text && melodie ? 'beide' : melodie ? 'melodie' : 'text',
            }));
    });

    // Die Weisen des Bestands, nach Choralbuchnummer geordnet.
    //
    // Zusammengefasst wird über die Melodie-id, nicht über den Titel: dieselbe
    // Weise trägt bei jedem ihrer Lieder denselben Melodietitel, aber zwei
    // verschiedene Weisen dürfen gleich heißen.
    const melodien = computed((): Melodie[] => {
        const byId = new Map<string, Melodie>();

        for (const song of songs.value) {
            if (!song.melodieId) continue;
            const known = byId.get(song.melodieId);
            if (known) {
                known.count++;
                continue;
            }
            byId.set(song.melodieId, {
                id: song.melodieId,
                // Ohne eigenen Melodietitel bleibt der Liedtitel — bei einer nur
                // einmal verwendeten Weise ist das ohnehin derselbe Text.
                titel: song.melodieTitel?.trim() || song.titel,
                nummer: song.choralbuchNummer ?? null,
                count: 1,
            });
        }

        return Array.from(byId.values()).sort((a, b) => {
            // Ohne Nummer ans Ende — dort bleibt nur der Titel zum Sortieren.
            if (a.nummer == null || b.nummer == null) {
                if (a.nummer != null) return -1;
                if (b.nummer != null) return 1;
                return a.titel.localeCompare(b.titel, 'de');
            }
            return a.nummer - b.nummer;
        });
    });

    // Available Weisen from songs (for filter options). Die Choralbuchnummer
    // steht vorne, damit die Suche im Filter auch auf die reine Nummer anspringt.
    const availableMelodien = computed((): FilterOption[] =>
        melodien.value.map((m) => ({
            label: m.nummer == null ? m.titel : `${m.nummer} · ${m.titel}`,
            value: m.id,
            count: m.count,
        })),
    );

    // Die gefilterten Weisen, ausgeschrieben — `filters.selectedMelodien` hält
    // nur ids, die Chips in der Toolbar brauchen aber Nummer und Titel.
    const activeMelodien = computed((): Melodie[] =>
        melodien.value.filter((m) => filters.value.selectedMelodien.includes(m.id)),
    );

    // Apply all filters to songs
    const filteredSongs = computed((): Song[] => {
        let result = songs.value;
        const f = filters.value;

        // Search filter: jedes Wort der Eingabe muss irgendwo am Lied sitzen,
        // aber nicht alle im selben Feld — „luther 45" meint Lied 45 von Luther.
        const terms = activeSearchTerms.value;
        if (terms.length) {
            result = result.filter((song) => songMatchesTerms(song, terms, f.searchScope));
        }

        // Category filter
        if (f.selectedCategories.length > 0) {
            result = result.filter((song) =>
                categoriesOf(song).some((name) => f.selectedCategories.includes(name)),
            );
        }

        // Author filter
        if (f.selectedAuthors.length > 0) {
            result = result.filter((song) => {
                const allAuthors = [...song.textAutoren, ...song.melodieAutoren];
                return allAuthors.some((a) => f.selectedAuthors.includes(authorFilterName(a)));
            });
        }

        // Weise filter
        if (f.selectedMelodien.length > 0) {
            result = result.filter(
                (song) => !!song.melodieId && f.selectedMelodien.includes(song.melodieId),
            );
        }

        return result;
    });

    // Wie viele Lieder die Suche fände, wenn sie auch durch die Strophen ginge.
    //
    // Nur dann gerechnet, wenn die Titelsuche leer ausgegangen ist: ebendort
    // steht das Angebot, im Liedtext weiterzusuchen, und nur dort ist der
    // zweite Durchlauf über den Bestand die Antwort wert. Sonst 0 — nicht
    // „unbekannt", denn gefragt wird danach nur an dieser einen Stelle.
    const verseOnlyMatches = computed((): number => {
        const terms = activeSearchTerms.value;
        if (!terms.length || filters.value.searchScope === 'text') return 0;
        if (filteredSongs.value.length > 0) return 0;

        return songs.value.reduce(
            (count, song) => count + (songMatchesTerms(song, terms, 'text') ? 1 : 0),
            0,
        );
    });

    // Actions
    function setSearchQuery(query: string) {
        filters.value.searchQuery = query;
    }

    function setSearchScope(scope: SearchScope) {
        filters.value.searchScope = scope;
    }

    function clearSearch() {
        filters.value.searchQuery = '';
    }

    function toggleCategory(categoryName: string) {
        const idx = filters.value.selectedCategories.indexOf(categoryName);
        if (idx >= 0) {
            filters.value.selectedCategories.splice(idx, 1);
        } else {
            filters.value.selectedCategories.push(categoryName);
        }
    }

    function toggleAuthor(authorName: string) {
        const idx = filters.value.selectedAuthors.indexOf(authorName);
        if (idx >= 0) {
            filters.value.selectedAuthors.splice(idx, 1);
        } else {
            filters.value.selectedAuthors.push(authorName);
        }
    }

    // Replaces the whole author selection. This is what a deep link uses (a tap
    // on an author in the song view): it shows that one author, rather than
    // adding them to whatever was selected before.
    function setAuthors(authorNames: string[]) {
        filters.value.selectedAuthors = [...authorNames];
    }

    function toggleMelodie(melodieId: string) {
        const idx = filters.value.selectedMelodien.indexOf(melodieId);
        if (idx >= 0) {
            filters.value.selectedMelodien.splice(idx, 1);
        } else {
            filters.value.selectedMelodien.push(melodieId);
        }
    }

    // Ersetzt die ganze Weisen-Auswahl — das Gegenstück zu setAuthors, für den
    // Deep Link aus der Lied-Ansicht („welche Lieder haben dieselbe Weise?").
    function setMelodien(melodieIds: string[]) {
        filters.value.selectedMelodien = [...melodieIds];
    }

    function clearAllFilters() {
        filters.value = createDefaultFilters();
    }

    function clearFiltersKeepSearch() {
        const { searchQuery, searchScope } = filters.value;
        filters.value = { ...createDefaultFilters(), searchQuery, searchScope };
    }

    return {
        // State
        filters,
        filteredSongs,

        // Computed
        activeSearchTerms,
        isSearchActive,
        verseOnlyMatches,
        hasActiveFilters,
        activeFilterCount,
        availableCategories,
        availableAuthors,
        availableMelodien,
        activeMelodien,

        // Actions
        setSearchQuery,
        setSearchScope,
        clearSearch,
        toggleCategory,
        toggleAuthor,
        setAuthors,
        toggleMelodie,
        setMelodien,
        clearAllFilters,
        clearFiltersKeepSearch,
    };
}
