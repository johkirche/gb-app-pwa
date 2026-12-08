import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { usePreferencesStore } from '@/stores/preferences';

import { useSongCategories } from '@/composables/useSongCategories';

import type { Song } from '@/db';
import { setBuchKategorien } from '@/utils/buchKategorien';
import { searchTerms } from '@/utils/search';

function lied(...kategorien: [string, string][]): Song {
    return {
        id: 'l1',
        index: 1,
        titel: 'Ein Lied',
        strophen: [],
        textAutoren: [],
        melodieAutoren: [],
        noten: [],
        notentextMxml: null,
        kategorien: kategorien.map(([index, name]) => ({ index, name })),
    };
}

beforeEach(() => {
    setActivePinia(createPinia());
    setBuchKategorien([{ id: '6', name: 'Advent', sortierung: 5, kategorien: ['6'] }]);
});
afterEach(() => setBuchKategorien(null));

describe('die Kategorienzeile nach dem Buch', () => {
    it('zeigt ohne Suche nur die Gruppen des Buchs', () => {
        const { formatCategories } = useSongCategories();
        expect(formatCategories(lied(['50', 'Trost'], ['6', 'Advent']))).toBe('Advent');
        expect(formatCategories(lied(['50', 'Trost']))).toBe('');
    });

    it('nennt bei einer Suche die genaue Kategorie, die getroffen hat', () => {
        const { formatCategories } = useSongCategories();
        const song = lied(['50', 'Trost'], ['51', 'Loblied'], ['6', 'Advent']);
        expect(formatCategories(song, searchTerms('trost'))).toBe('Advent, Trost');
    });

    it('nennt eine getroffene Kategorie nicht, wenn ihre Gruppe schon dasteht', () => {
        setBuchKategorien([{ id: '20', name: 'Heiligabend', sortierung: 6, kategorien: ['3'] }]);
        const { formatCategories } = useSongCategories();
        const song = lied(['3', 'Heiligabend / Weihnachten']);
        expect(formatCategories(song, searchTerms('heiligabend'))).toBe('Heiligabend');
    });

    it('ordnet die Gruppen wie das Inhaltsverzeichnis, ausführlich nach dem Alphabet', async () => {
        setBuchKategorien([
            { id: '6', name: 'Advent', sortierung: 5, kategorien: ['6'] },
            { id: '9', name: 'Jahreswechsel', sortierung: 8, kategorien: ['9'] },
        ]);
        const { categoryOrder } = useSongCategories();
        expect(categoryOrder('Advent')).toBeLessThan(categoryOrder('Jahreswechsel'));

        await usePreferencesStore().setKategorien('genau');
        expect(categoryOrder('Advent')).toBe(categoryOrder('Jahreswechsel'));
    });
});
