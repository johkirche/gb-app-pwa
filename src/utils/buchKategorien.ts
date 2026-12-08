import { shallowRef } from 'vue';

import { type Category, type KategorienModus, type Song, db } from '@/db';

export type { KategorienModus };

/**
 * Die Kategorien des gedruckten Buchs.
 *
 * Das Buch ordnet gröber als die Datenbank: sein Inhaltsverzeichnis fasst
 * Konfirmation und Verpflichtung zu „Konfirmation und Aufnahme in die Kirche"
 * zusammen, Passion, Palmsonntag und Karfreitag zu „Passion". Diese Zuordnung
 * liegt in Directus (`kategorieInhaltsverzeichnis`, gepflegt von gb-scripts
 * `22-assign-inhaltsverzeichnis-kategorie.py`) und kommt mit dem Sync aufs
 * Gerät, damit die Liste so einteilen kann, wie das Buch es tut.
 *
 * Nur etwa die Hälfte der Kategorien hat eine Gruppe im Buch: der Jahreskreis,
 * die Amtshandlungen, Kinder, Jugend, Andere Sprachen. Trost, Loblied oder
 * Vertrauen stehen in keinem Inhaltsverzeichnis, und nach dem Buch tragen ihre
 * Lieder — gut ein Drittel — eben keine Kategorie, wie im Buch auch. Gefunden
 * werden sie trotzdem: die Suche kennt die genauen Kategorien immer
 * (utils/songSearch). So bleibt der Filter so knapp wie das Inhaltsverzeichnis,
 * und verloren geht nichts.
 */

/** Eine Gruppe des Inhaltsverzeichnisses, mit den ids der Kategorien darunter. */
export interface BuchKategorie {
    id: string;
    name: string;
    sortierung: number;
    kategorien: string[];
}

/** Wo die Zuordnung auf dem Gerät liegt (db.meta) — Bestandsdaten, keine des Lesers. */
export const BUCH_KATEGORIEN_META_KEY = 'kategorien.buch';

/** Kategorie-id → ihre Gruppe im Buch. Null, solange keine Zuordnung auf dem Gerät ist. */
const byCategory = shallowRef<Map<string, BuchKategorie> | null>(null);
/** Name einer Gruppe → die Gruppe, für die Reihenfolge des Inhaltsverzeichnisses. */
const byName = shallowRef<Map<string, BuchKategorie> | null>(null);
/**
 * Zählt jede übernommene Zuordnung. Wer sich etwas merkt, das aus ihr folgt —
 * die Suche ihre gefalteten Felder —, merkt sich den Stand dazu und weiß so,
 * wann das Gemerkte veraltet ist. Reaktiv, damit ein computed, das den Stand
 * liest, mit einer neuen Zuordnung neu rechnet.
 */
const generation = shallowRef(0);

/** Ob die Form eine ist, die die App lesen kann — die Daten kommen von außen. */
export function isBuchKategorienData(value: unknown): value is BuchKategorie[] {
    return (
        Array.isArray(value) &&
        value.every(
            (row) =>
                !!row &&
                typeof row === 'object' &&
                typeof row.id === 'string' &&
                typeof row.name === 'string' &&
                typeof row.sortierung === 'number' &&
                Array.isArray(row.kategorien) &&
                row.kategorien.every((id: unknown) => typeof id === 'string'),
        )
    );
}

/** Die Zuordnung übernehmen, wie sie gespeichert ist (oder fallen lassen). */
export function setBuchKategorien(groups: BuchKategorie[] | null): void {
    generation.value++;
    if (!groups?.length) {
        byCategory.value = null;
        byName.value = null;
        return;
    }
    const map = new Map<string, BuchKategorie>();
    for (const group of groups) {
        for (const id of group.kategorien) map.set(id, group);
    }
    byCategory.value = map;
    byName.value = new Map(groups.map((group) => [group.name, group]));
}

/** Der Stand der Zuordnung (siehe `generation`). */
export function buchKategorienGeneration(): number {
    return generation.value;
}

/** Die Gruppe im Buch, unter der eine Kategorie steht, falls sie eine hat. */
export function buchKategorieOf(category: Category): BuchKategorie | undefined {
    return byCategory.value?.get(category.index);
}

/**
 * Wo eine Gruppe im Inhaltsverzeichnis steht — Advent vor Heiligabend vor
 * Jahreswechsel, wie im Buch, nicht nach dem Alphabet. Undefined für einen
 * Namen, der keine Gruppe ist.
 */
export function buchKategorieSortierung(name: string): number | undefined {
    return byName.value?.get(name)?.sortierung;
}

/** Ob die Buchkategorien auf dem Gerät sind — ohne sie gibt es nur die genauen. */
export function hasBuchKategorien(): boolean {
    return byCategory.value !== null;
}

let pending: Promise<void> | null = null;

/** Die gespeicherte Zuordnung lesen, einmal; wieder nach `reloadBuchKategorien`. */
export function loadBuchKategorien(): Promise<void> {
    pending ??= db.meta
        .get(BUCH_KATEGORIEN_META_KEY)
        .then((entry) => {
            const parsed: unknown = entry ? JSON.parse(entry.value) : null;
            setBuchKategorien(isBuchKategorienData(parsed) ? parsed : null);
        })
        .catch((error: unknown) => {
            // Der nächste darf es wieder versuchen, statt den Fehler geerbt zu bekommen.
            pending = null;
            throw error;
        });
    return pending;
}

export function reloadBuchKategorien(): Promise<void> {
    pending = null;
    return loadBuchKategorien();
}

/**
 * Die Kategorien eines Liedes, wie die Liste sie zeigt und filtert.
 *
 * Nach dem Buch tritt jede Kategorie, die eine Gruppe im Inhaltsverzeichnis
 * hat, unter deren Namen auf; die übrigen fallen weg. Zwei Kategorien
 * derselben Gruppe — Passion und Karfreitag — werden eine. Die Reihenfolge
 * bleibt die des Liedes.
 *
 * Ohne Zuordnung auf dem Gerät (ein Demo, ein Sync von vor ihr) ist „nach dem
 * Buch" dasselbe wie „genau".
 */
export function songCategoryNames(song: Song, modus: KategorienModus): string[] {
    const names: string[] = [];
    for (const category of song.kategorien) {
        const name = categoryName(category, modus);
        if (name && !names.includes(name)) names.push(name);
    }
    return names;
}

function categoryName(category: Category, modus: KategorienModus): string {
    const groups = modus === 'buch' ? byCategory.value : null;
    if (groups) return groups.get(category.index)?.name ?? '';
    return (category.name ?? '').trim();
}

/** Die Buchgruppen eines Liedes, gleich welcher Modus — für die Suche. */
export function songBuchKategorien(song: Song): string[] {
    const names: string[] = [];
    for (const category of song.kategorien) {
        const name = byCategory.value?.get(category.index)?.name;
        if (name && !names.includes(name)) names.push(name);
    }
    return names;
}

/**
 * Für die Zeile unter dem Titel. „Schutz/Geleit/Kraft/Hilfe" ist für den
 * Zeilenumbruch ein einziges Wort, und in gesperrten Versalien breiter als ein
 * Telefon bei großer Schrift — also darf es nach jedem Schrägstrich brechen
 * (ein Leerzeichen ohne Breite, unsichtbar).
 */
export function formatCategoryNames(names: string[]): string {
    return names.map((name) => name.replaceAll('/', '/​')).join(', ');
}
