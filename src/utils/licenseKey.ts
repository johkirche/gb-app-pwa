/**
 * The Lizenzschlüssel from the bookmark: three words, `buch-name-tugend`, as
 * `insert-codes.js` in the register extension makes them — lower case, the
 * umlauts written out (matthaeus, grosszuegigkeit), a digit where the book has
 * one (1samuel). The server looks the key up exactly as it is sent, so this is
 * where what a reader types becomes that.
 */

export const LICENSE_KEY_WORDS = 3;

/**
 * One word as the server stores it. Never in a key: capitals, umlauts and
 * ß (written out instead), anything but letters and digits.
 */
export function normalizeLicenseWord(word: string): string {
    return word
        .normalize('NFC')
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]/g, '');
}

/** The key to send, or `''` while any of its words is missing. */
export function joinLicenseKey(words: readonly string[]): string {
    const normalized = words.slice(0, LICENSE_KEY_WORDS).map(normalizeLicenseWord);
    if (normalized.length < LICENSE_KEY_WORDS || normalized.some((w) => !w)) return '';
    return normalized.join('-');
}

/** A key back into its words, always three of them. */
export function splitLicenseKey(key: string): string[] {
    const words = key ? key.split('-') : [];
    return Array.from({ length: LICENSE_KEY_WORDS }, (_, i) => words[i] ?? '');
}
