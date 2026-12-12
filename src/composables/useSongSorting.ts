import { type Ref, computed } from 'vue';

import type { Song } from '@/db';

/*
 * Die Liste kennt eine Ordnung: die Nummer. Das Buch ist nach dem Alphabet
 * nummeriert, nach seiner eigenen Regel und nicht nach der eines Computers —
 * eine zweite, alphabetische Sortierung stellte „Ach Herr" vor „Ach, bleib",
 * wo das Buch es umgekehrt hält, und lehrte nichts, was die Nummern nicht schon
 * sagen. Die Sortierung nach Kategorie ging mit ihr: dafür ist der Filter da.
 */

const NUMBER_SCROLL_GROUP_SIZE = 15; // Number of songs per index group

export interface SongSection {
    key: string;
    /** What the rail draws: the first number of the block. */
    label: string;
    /**
     * What a screen reader says instead, for the rail's button and the
     * section's heading alike. "300" is legible in a column of its peers and
     * meaningless read out alone — so every section states the sentence its
     * glyph stands for.
     *
     * Not named `ariaLabel`: it reaches SongSectionHeader as a prop, and Vue
     * would have to guess whether `:aria-label` meant the prop or the DOM
     * attribute of the same name.
     */
    spokenLabel: string;
    songs: Song[];
}

export interface IndexItem {
    key: string;
    /** What the rail draws: one or two glyphs, read in a column of its peers. */
    label: string;
    /** What a screen reader says instead — the label alone means nothing to it. */
    ariaLabel?: string;
}

/**
 * Wie gut jedes Lied zur Eingabe passt, nach Lied-id (siehe `songSearchRank`).
 *
 * Liegt eine solche Wertung an, ordnet sie die Liste, und die Einteilung nach
 * Nummern tritt zurück: ein Register über acht Treffer ordnet nichts. Ohne
 * Wertung (null) bleibt alles, wie es war.
 */
export type SongRanks = Map<string, number> | null;

/**
 * Die Lieder in Blöcken zu je 15 Nummern, so wie die Indexleiste sie anspringt.
 * Liegt eine Wertung an (eine Suche aus mehreren Wörtern), tritt die Einteilung
 * zurück: wer eine Zeile eintippt, sucht ein bestimmtes Lied und keinen Platz im
 * Buch.
 */
export function useSongSorting(songs: Ref<Song[]>, ranks?: Ref<SongRanks>) {
    const isRanked = computed(() => !!ranks?.value);

    // Die Indexleiste nur über dem Buch in seiner Ordnung, nicht über Treffern
    const showIndexScroll = computed(() => !isRanked.value);

    const sortedSections = computed((): SongSection[] => {
        const songList = songs.value;
        const ranking = ranks?.value;
        // Kein Abschnitt über nichts: die Liste erkennt die leere Suche daran,
        // dass keiner dasteht, und zeigt daraufhin „Keine Ergebnisse" samt dem
        // Angebot, im Liedtext weiterzusuchen. Ein leerer Abschnitt sähe für sie
        // aus wie ein Ergebnis und hätte die Seite stumm gelassen.
        if (ranking) return songList.length ? [rankedSection(songList, ranking)] : [];
        return groupByIndex(songList);
    });

    // Flat list of all songs in sorted order
    const sortedSongs = computed((): Song[] => {
        return sortedSections.value.flatMap((section) => section.songs);
    });

    // Index items for the scroll indicator
    const indexItems = computed((): IndexItem[] => {
        return sortedSections.value.map((section) => ({
            key: section.key,
            label: section.label,
            ariaLabel: section.spokenLabel,
        }));
    });

    return {
        showIndexScroll,
        sortedSections,
        sortedSongs,
        indexItems,
    };
}

/**
 * Die Treffer, nach Übereinstimmung geordnet — ein Abschnitt, keine Einteilung.
 *
 * Bei gleicher Wertung entscheidet die Nummer, damit „nach Übereinstimmung"
 * nicht heißt „in willkürlicher Reihenfolge": eine Suche, die überall gleich
 * lang trifft, steht dann genau so da wie das Buch.
 */
function rankedSection(songs: Song[], ranks: Map<string, number>): SongSection {
    return {
        key: 'treffer',
        label: 'Treffer',
        spokenLabel: 'Treffer, nach Übereinstimmung geordnet',
        songs: [...songs].sort(
            (a, b) => (ranks.get(b.id) ?? 0) - (ranks.get(a.id) ?? 0) || a.index - b.index,
        ),
    };
}

/**
 * Group songs by index number into blocks of NUMBER_SCROLL_GROUP_SIZE.
 *
 * The group key/label is the index of the FIRST song in the block, so the
 * scroller label matches the songs it points at: e.g. with a size of 15,
 * "300" → songs 300-314. (The very first block, 1 .. size-1, is labelled "1".)
 */
function groupByIndex(songs: Song[]): SongSection[] {
    const sorted = [...songs].sort((a, b) => a.index - b.index);
    const groups = new Map<number, Song[]>();

    for (const song of sorted) {
        // Block start aligned to the group size: 0, 15, 30, ... The 0 block
        // starts at song 1, so label it "1" rather than "0".
        const blockStart =
            Math.floor(song.index / NUMBER_SCROLL_GROUP_SIZE) * NUMBER_SCROLL_GROUP_SIZE;
        const key = blockStart === 0 ? 1 : blockStart;

        if (!groups.has(key)) {
            groups.set(key, []);
        }
        groups.get(key)!.push(song);
    }

    // Convert to sections with proper labels
    return Array.from(groups.entries())
        .sort(([a], [b]) => a - b)
        .map(([key, groupSongs]) => {
            // The real ends of the block, not the nominal ones: numbering has
            // gaps, and the last block stops wherever the hymnal does.
            const first = groupSongs[0].index;
            const last = groupSongs[groupSongs.length - 1].index;
            return {
                key: String(key),
                label: String(key), // "1", "15", "30", etc.
                spokenLabel: first === last ? `Lied ${first}` : `Lieder ${first} bis ${last}`,
                songs: groupSongs,
            };
        });
}
