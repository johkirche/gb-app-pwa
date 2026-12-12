import { db } from '@/db';
import { directusClient } from '@/services/directus';
import {
    BUCH_KATEGORIEN_META_KEY,
    type BuchKategorie,
    isBuchKategorienData,
    reloadBuchKategorien,
} from '@/utils/buchKategorien';

/**
 * Die Kategorien des Buchs (utils/buchKategorien), mit den Liedern geholt.
 *
 * Zwanzig Zeilen und ihre Zuordnung, ein paar Kilobyte: sie kommen bei jedem
 * Sync ganz, statt verglichen zu werden. Eine leere Antwort heißt, dass das Buch
 * keine Einteilung hat, und räumt die alte ab; eine Abfrage, die scheitert
 * (offline, keine Leserechte), lässt das Gerät, wie es ist.
 */
const QUERY = `
    query BuchKategorien { kategorieInhaltsverzeichnis( limit: -1 ) { id name sortierung kategorien { kategorie_id { id } } } }
`;

interface Response {
    kategorieInhaltsverzeichnis: {
        id: string | number;
        name: string | null;
        sortierung: number | null;
        kategorien: { kategorie_id: { id: string | number } | null }[] | null;
    }[];
}

export async function syncBuchKategorien(): Promise<void> {
    const response = await directusClient.query<Response>(QUERY);

    const groups: BuchKategorie[] = response.kategorieInhaltsverzeichnis
        .filter((row) => row.name?.trim())
        .map((row) => ({
            id: String(row.id),
            name: row.name!.trim(),
            sortierung: row.sortierung ?? Number.MAX_SAFE_INTEGER,
            kategorien: (row.kategorien ?? [])
                .map((link) => link.kategorie_id?.id)
                .filter((id): id is string | number => id != null)
                .map(String),
        }))
        .sort((a, b) => a.sortierung - b.sortierung);

    if (!isBuchKategorienData(groups)) {
        throw new Error('kategorieInhaltsverzeichnis is not in the expected shape');
    }

    if (groups.length) {
        await db.meta.put({ key: BUCH_KATEGORIEN_META_KEY, value: JSON.stringify(groups) });
    } else {
        await db.meta.delete(BUCH_KATEGORIEN_META_KEY);
    }
    await reloadBuchKategorien();
}
