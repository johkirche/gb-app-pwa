import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { Block } from './bibel';
import { layoutChapter, verseText, versesOf } from './bibelLayout';
import { GEBET } from './gebete';

function shippedChapter(translation: string, slug: string, chapter: number) {
    const path = resolve(__dirname, '../../public/bibeltext', translation, `${slug}.json`);
    const book = JSON.parse(readFileSync(path, 'utf8')) as { chapters: Block[][] };
    return layoutChapter(book.chapters[chapter - 1]!);
}

function teil(key: string) {
    const found = GEBET.find((t) => t.key === key);
    if (!found) throw new Error(`No part ${key}`);
    return found;
}

describe('the Gebet', () => {
    it('is the Vaterunser, then the first Psalm', () => {
        expect(GEBET.map((t) => t.title)).toEqual(['Vaterunser', 'Psalm 1']);
    });

    // The wording the congregation prays, closing included — not the
    // ecumenical text a well-meaning edit might nudge it towards.
    it('keeps the Vaterunser in the congregation’s wording', () => {
        const zeilen = teil('vaterunser').zeilen.map((zeile) => zeile.text);
        expect(zeilen).toHaveLength(15);
        expect(zeilen[0]).toBe('Vater unser,');
        expect(zeilen).toContain('wie im Himmel also auch auf Erden.');
        expect(zeilen.slice(-2)).toEqual(['In Christo Jesu.', 'Amen!']);
    });

    // Typed out so it is there without the Bible, but it is the Bible's text:
    // the two must not drift apart.
    it('sets Psalm 1 word for word as the shipped Luther 1912', () => {
        const psalm = teil('psalm-1');
        const laid = shippedChapter('luther1912', 'psalm', 1);

        expect(psalm.zeilen.map((zeile) => zeile.vers)).toEqual(versesOf(laid));
        for (const zeile of psalm.zeilen) {
            expect(zeile.text).toBe(verseText(laid, zeile.vers!));
        }
        expect(psalm.quelle).toBe('Luther 1912');
    });
});
