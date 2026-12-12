import { afterEach, describe, expect, it } from 'vitest';

import type { Song } from '@/db';
import {
    type BuchKategorie,
    formatCategoryNames,
    isBuchKategorienData,
    setBuchKategorien,
    songBuchKategorien,
    songCategoryNames,
} from '@/utils/buchKategorien';

// Ein Ausschnitt aus dem Inhaltsverzeichnis, wie es in Directus steht
const BUCH: BuchKategorie[] = [
    { id: '6', name: 'Advent', sortierung: 5, kategorien: ['6'] },
    { id: '20', name: 'Heiligabend', sortierung: 6, kategorien: ['3'] },
    { id: '10', name: 'Passion', sortierung: 10, kategorien: ['40', '41', '42'] },
];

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

afterEach(() => setBuchKategorien(null));

describe('Kategorien wie im Buch', () => {
    it('nennt eine Kategorie mit Buchgruppe beim Namen der Gruppe', () => {
        setBuchKategorien(BUCH);
        const song = lied(['3', 'Heiligabend / Weihnachten'], ['6', 'Advent']);

        expect(songCategoryNames(song, 'buch')).toEqual(['Heiligabend', 'Advent']);
        expect(songCategoryNames(song, 'genau')).toEqual(['Heiligabend / Weihnachten', 'Advent']);
    });

    it('lässt Kategorien ohne Buchgruppe weg, wie das Inhaltsverzeichnis', () => {
        setBuchKategorien(BUCH);
        expect(songCategoryNames(lied(['50', 'Trost'], ['6', 'Advent']), 'buch')).toEqual([
            'Advent',
        ]);
        expect(songCategoryNames(lied(['50', 'Trost']), 'buch')).toEqual([]);
        expect(songCategoryNames(lied(['50', 'Trost']), 'genau')).toEqual(['Trost']);
    });

    it('macht aus zwei Kategorien derselben Gruppe eine', () => {
        setBuchKategorien(BUCH);
        const song = lied(['40', 'Passion'], ['41', 'Karfreitag'], ['42', 'Palmsonntag']);
        expect(songCategoryNames(song, 'buch')).toEqual(['Passion']);
    });

    it('ist ohne Zuordnung auf dem Gerät dasselbe wie ausführlich', () => {
        const song = lied(['3', 'Heiligabend / Weihnachten']);
        expect(songCategoryNames(song, 'buch')).toEqual(['Heiligabend / Weihnachten']);
    });

    it('gibt der Suche die Buchgruppen, gleich wie eingestellt', () => {
        setBuchKategorien(BUCH);
        expect(songBuchKategorien(lied(['41', 'Karfreitag'], ['50', 'Trost']))).toEqual([
            'Passion',
        ]);
    });

    it('lässt die Zeile nach jedem Schrägstrich brechen', () => {
        expect(formatCategoryNames(['Schutz/Geleit', 'Trost'])).toBe('Schutz/​Geleit, Trost');
    });

    it('nimmt nur an, was die Form hat', () => {
        expect(isBuchKategorienData(BUCH)).toBe(true);
        expect(isBuchKategorienData([{ id: 1, name: 'x', sortierung: 1, kategorien: [] }])).toBe(
            false,
        );
        expect(isBuchKategorienData({})).toBe(false);
    });
});
