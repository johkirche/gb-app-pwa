import { usePreferencesStore } from '@/stores/preferences';

import type { Song } from '@/db';
import { formatCategoryNames, songCategoryNames } from '@/utils/buchKategorien';
import { foldForSearch, termMatches } from '@/utils/search';

/**
 * Die Kategorien eines Liedes, wie der Leser sie eingestellt hat — nach dem
 * Buch oder ausführlich (Einstellungen › Darstellung). Jede Liste, die unter
 * einem Titel Kategorien zeigt, fragt hier: sonst stünde in der Liederliste
 * „Passion" und in der Playlist daneben „Karfreitag" für dasselbe Lied.
 *
 * Reaktiv, wo es gelesen wird: Einstellung und Zuordnung sind beide Refs.
 */
export function useSongCategories() {
    const preferences = usePreferencesStore();

    function categoryNames(song: Song): string[] {
        return songCategoryNames(song, preferences.kategorien);
    }

    /**
     * Für die Zeile unter dem Titel. Mit Suchwörtern kommen die genauen
     * Kategorien dazu, die eines davon tragen: nach dem Buch hat ein Trostlied
     * keine Kategorie, die Suche nach „Trost" findet es trotzdem (songSearch) —
     * und die Zeile soll dann sagen, warum es dasteht.
     */
    function formatCategories(song: Song, terms: string[] = []): string {
        const names = categoryNames(song);
        if (terms.length) {
            for (const category of song.kategorien) {
                const name = category.name?.trim();
                if (!name || names.includes(name)) continue;
                const folded = foldForSearch(name);
                if (terms.some((term) => termMatches(folded, term).length)) names.push(name);
            }
        }
        return formatCategoryNames(names);
    }

    return { categoryNames, formatCategories };
}
