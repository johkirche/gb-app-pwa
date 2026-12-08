import { ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { type SongRanks, useSongSorting } from '@/composables/useSongSorting';

import type { Song } from '@/db';

describe('every section says what it is', () => {
    function song(index: number, titel: string): Song {
        return {
            id: `s${index}`,
            index,
            titel,
            strophen: [],
            textAutoren: [],
            melodieAutoren: [],
            noten: [],
            notentextMxml: null,
            kategorien: [],
        };
    }

    function sectionsFor(songs: Song[]) {
        return useSongSorting(ref(songs));
    }

    it('names a number block by the hymns it actually holds', () => {
        // Blocks of 15 keyed on their first number — but the hymnal stops
        // where it stops, and the numbering has gaps.
        const { sortedSections } = sectionsFor([
            song(1, 'Eins'),
            song(4, 'Vier'),
            song(15, 'Fünfzehn'),
            song(29, 'Neunundzwanzig'),
            song(30, 'Dreißig'),
        ]);

        expect(sortedSections.value.map((s) => [s.label, s.spokenLabel])).toEqual([
            ['1', 'Lieder 1 bis 4'],
            ['15', 'Lieder 15 bis 29'],
            ['30', 'Lied 30'],
        ]);
    });

    it('hands the rail the same sentence the heading uses', () => {
        // One spoken form per section: the button and the <h2> cannot drift.
        const { sortedSections, indexItems } = sectionsFor([song(1, 'Eins'), song(20, 'Zwanzig')]);

        expect(indexItems.value.map((i) => i.ariaLabel)).toEqual(
            sortedSections.value.map((s) => s.spokenLabel),
        );
    });
});

describe('Treffer nach Übereinstimmung', () => {
    function song(index: number, titel: string): Song {
        return {
            id: `s${index}`,
            index,
            titel,
            strophen: [],
            textAutoren: [],
            melodieAutoren: [],
            noten: [],
            notentextMxml: null,
            kategorien: [],
        };
    }

    const LIEDER = [song(1, 'Eins'), song(2, 'Zwei'), song(3, 'Drei')];

    function sortingFor(ranks: SongRanks) {
        return useSongSorting(ref(LIEDER), ref(ranks));
    }

    it('stellt die Liste als einen Abschnitt hin, am besten passend zuerst', () => {
        const { sortedSections } = sortingFor(
            new Map([
                ['s1', 4],
                ['s2', 30],
                ['s3', 12],
            ]),
        );

        expect(sortedSections.value).toHaveLength(1);
        expect(sortedSections.value[0].key).toBe('treffer');
        expect(sortedSections.value[0].songs.map((s) => s.index)).toEqual([2, 3, 1]);
    });

    it('lässt bei Gleichstand die Nummer entscheiden', () => {
        const gleich: SongRanks = new Map([
            ['s1', 4],
            ['s2', 4],
            ['s3', 4],
        ]);

        expect(sortingFor(gleich).sortedSections.value[0].songs.map((s) => s.index)).toEqual([
            1, 2, 3,
        ]);
    });

    it('nimmt das Register zurück, solange gewertet wird', () => {
        const { showIndexScroll } = sortingFor(new Map([['s1', 4]]));
        expect(showIndexScroll.value).toBe(false);
    });

    it('stellt über nichts keinen Abschnitt hin', () => {
        // Sonst sähe die leere Suche wie ein Ergebnis aus, und die Seite käme
        // nie zu „Keine Ergebnisse".
        const sorting = useSongSorting(ref([] as Song[]), ref(new Map() as SongRanks));
        expect(sorting.sortedSections.value).toEqual([]);
    });

    it('lässt ohne Wertung alles, wie es war', () => {
        const { sortedSections, showIndexScroll } = sortingFor(null);
        expect(sortedSections.value.map((s) => s.songs.map((song) => song.index))).toEqual([
            [1, 2, 3],
        ]);
        expect(showIndexScroll.value).toBe(true);
    });
});
