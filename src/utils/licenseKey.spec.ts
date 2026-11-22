import { describe, expect, it } from 'vitest';

import { joinLicenseKey, normalizeLicenseWord, splitLicenseKey } from './licenseKey';

/**
 * The server looks a key up exactly as it is sent, and a wrong one costs one of
 * five tries. So whatever the words on the bookmark cannot contain, a reader's
 * typing must not send either.
 */

describe('a word of the key', () => {
    it('is lower case', () => {
        expect(normalizeLicenseWord('Exodus')).toBe('exodus');
    });

    it('has its umlauts written out, as the word lists do', () => {
        expect(normalizeLicenseWord('Matthäus')).toBe('matthaeus');
        expect(normalizeLicenseWord('großzügigkeit')).toBe('grosszuegigkeit');
        expect(normalizeLicenseWord('versöhnung')).toBe('versoehnung');
    });

    it('takes an umlaut whichever way the keyboard composed it', () => {
        // An a, then the diaeresis on its own: how some keyboards send an ä.
        const decomposed = `mattha${String.fromCodePoint(0x308)}us`;
        expect(normalizeLicenseWord(decomposed)).toBe('matthaeus');
    });

    it('keeps the digit a book carries', () => {
        expect(normalizeLicenseWord('1Samuel')).toBe('1samuel');
    });

    it('drops what no key contains', () => {
        expect(normalizeLicenseWord(' exodus. ')).toBe('exodus');
    });
});

describe('the key', () => {
    it('is the three words with a hyphen between', () => {
        expect(joinLicenseKey(['Exodus', 'philipusderevangelist', 'Treue'])).toBe(
            'exodus-philipusderevangelist-treue',
        );
    });

    it('is nothing while a word is missing', () => {
        expect(joinLicenseKey(['exodus', '', 'treue'])).toBe('');
        expect(joinLicenseKey(['exodus', '.', 'treue'])).toBe('');
        expect(joinLicenseKey(['exodus', 'mose'])).toBe('');
    });

    it('splits back into three words, however much of it there is', () => {
        expect(splitLicenseKey('genesis-adam-mut')).toEqual(['genesis', 'adam', 'mut']);
        expect(splitLicenseKey('')).toEqual(['', '', '']);
    });
});
