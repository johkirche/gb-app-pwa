/**
 * The Gebet: the Vaterunser and the first Psalm, prayed together as one.
 * Under „Lesen“ on a phone, in the sidebar on a wide screen.
 *
 * It ships with the app as fixed text rather than coming out of the Bible:
 * the Bible is set up when a reader first opens it, reads in the translation
 * that reader picked, and fetches its books on demand. The prayer has to be
 * there for every reader, offline, in the one wording the congregation prays.
 */

/** A line of the prayer, or a verse of the psalm with its number. */
export interface GebetZeile {
    text: string;
    /** The verse number, where the part is a passage of Scripture. */
    vers?: number;
}

export interface GebetTeil {
    key: string;
    title: string;
    /** Where the text comes from, said under it — for a passage of Scripture. */
    quelle?: string;
    /**
     * Lines are set as lines (the Vaterunser is prayed in them); verses run on
     * as a paragraph each, with their number in front.
     */
    form: 'zeilen' | 'verse';
    zeilen: GebetZeile[];
}

export const GEBET: readonly GebetTeil[] = [
    {
        key: 'vaterunser',
        title: 'Vaterunser',
        form: 'zeilen',
        // In the congregation's wording, closing included. Not to be smoothed
        // towards the ecumenical text.
        zeilen: [
            'Vater unser,',
            'der du bist im Himmel,',
            'geheiligt werde dein Name.',
            'Dein Reich komme.',
            'Dein Wille geschehe',
            'wie im Himmel also auch auf Erden.',
            'Unser täglich Brot gib uns heute.',
            'Und vergib uns unsere Schuld,',
            'wie wir vergeben unsern Schuldigern.',
            'Führe uns nicht in Versuchung,',
            'sondern erlöse uns von allem Bösen.',
            'Denn dein ist das Reich,',
            'die Kraft und die Herrlichkeit.',
            'In Christo Jesu.',
            'Amen!',
        ].map((text) => ({ text })),
    },
    {
        key: 'psalm-1',
        title: 'Psalm 1',
        quelle: 'Luther 1912',
        form: 'verse',
        // Luther 1912 whatever translation the reader's Bible is set to, word
        // for word as public/bibeltext/luther1912/psalm.json has it — the
        // unit spec holds the two together.
        zeilen: [
            'Wohl dem, der nicht wandelt im Rat der Gottlosen noch tritt auf den Weg der Sünder noch sitzt, da die Spötter sitzen,',
            'sondern hat Lust zum Gesetz des HErrn und redet von seinem Gesetz Tag und Nacht!',
            'Der ist wie ein Baum, gepflanzt an den Wasserbächen, der seine Frucht bringt zu seiner Zeit, und seine Blätter verwelken nicht; und was er macht, das gerät wohl.',
            'Aber so sind die Gottlosen nicht, sondern wie Spreu, die der Wind verstreut.',
            'Darum bleiben die Gottlosen nicht im Gericht noch die Sünder in der Gemeinde der Gerechten.',
            'Denn der HErr kennt den Weg der Gerechten; aber der Gottlosen Weg vergeht.',
        ].map((text, index) => ({ text, vers: index + 1 })),
    },
];
