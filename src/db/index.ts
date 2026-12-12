import Dexie, { Table } from 'dexie';

import { convertLegacyUserData } from './legacyUserData';

// Type definitions based on GraphQL schema
export interface Autor {
    vorname: string;
    nachname: string;
    sterbejahr?: number | null;
    geburtsjahr?: number | null;
    geburtsjahrePrefix?: string | null;
    sterbejahrPrefix?: string | null;
    autorPrefix?: string | null;
    autorSuffix?: string | null;
    ursprungsAutorObj?: Autor | null;
}

export interface NotenFile {
    filename_download: string;
    id: string;
    blob?: Blob; // Store the actual file data
}

export interface Category {
    index: string;
    name: string;
}

export interface Strophe {
    text?:
        | {
              text: string;
              strophe: string;
              aenderungsvorschlag?: string | null;
              anmerkung?: string | null;
          }
        | string;
    strophe: string;
    aenderungsvorschlag?: string | null;
    anmerkung?: string | null;
}

export interface Song {
    id: string;
    index: number;
    titel: string;
    strophen: Strophe[];
    textAutoren: Autor[];
    melodieAutoren: Autor[];
    noten: NotenFile[];
    notentextMxml: NotenFile | null;
    // Vector Notenbild (Directus `gesangbuchlied.notentext_svg`) — the source of
    // the Notenbild view. Optional so songs stored before this field was synced
    // stay valid; those fall back to the raster files in `noten`.
    notentextSvg?: NotenFile | null;
    kategorien: Category[];
    // Urheberangaben (Dashboard-kompatibel, Issue #18) — optional, damit vor
    // dem nächsten Sync gespeicherte Lieder weiterhin gültig bleiben.
    copyright?: string | null;
    textCopyright?: string | null;
    melodieCopyright?: string | null;
    textAutorExtraSuffix?: string | null;
    melodieAutorExtraSuffix?: string | null;
    // Die Weise des Liedes (Directus-Collection `melodie`). Rund die Hälfte des
    // Bestands teilt sich eine Weise mit mindestens einem anderen Lied, deshalb
    // sitzt die Nummer an der Melodie und nicht am Lied: `choralbuchNummer` ist
    // im Druck die kleinere Zahl unter der Liednummer und verweist aufs
    // Choralbuch. Vergeben wird sie im Dashboard (Nummerngenerierung),
    // alphabetisch nach Melodietitel über alle angenommenen Lieder.
    //
    // Optional, damit vor dem nächsten Sync gespeicherte Lieder gültig bleiben.
    melodieId?: string | null;
    melodieTitel?: string | null;
    choralbuchNummer?: number | null;
    // Die serverseitigen Zeitstempel der drei Collections, aus denen ein Lied
    // besteht, wie sie beim letzten Sync galten. Der Sync vergleicht sie gegen
    // das Manifest und holt nur, was sich bewegt hat (src/utils/syncDiff.ts).
    //
    // Optional, damit vor dem Delta-Sync gespeicherte Lieder gültig bleiben —
    // die vergleichen sich als ungleich und werden einmalig nachgeladen.
    dateUpdated?: string | null;
    textDateUpdated?: string | null;
    melodieDateUpdated?: string | null;
    // Der Liedtext (Directus-Collection `text`), auf den die Bibelstellen
    // verweisen (src/utils/bibelstellen.ts) — sie hängen am Text, nicht am Lied.
    // Optional, damit vor dem nächsten Sync gespeicherte Lieder gültig bleiben;
    // die finden ihre Stellen bis dahin über den Titel.
    textId?: string | null;
}

// Auth related types
export interface AuthData {
    id: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    /**
     * When the session runs out unless it is renewed (ms since 1970): the end of
     * the offline grace, after which the app asks for a code again. The server
     * gives it with every session; sessions from before it did have none, and
     * keep going until their next renewal brings one.
     */
    refreshExpiresAt?: number;
}

export interface UserData {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    /** The chosen symbol's file id in Directus (config/symbols.ts), or none. */
    avatar?: string | null;
    /**
     * That symbol's SVG, kept with the user so the avatar shows offline and
     * leaves with the account on logout. Only ever drawn through an <img>,
     * never inlined, so nothing in the file can run.
     */
    avatarSvg?: string | null;
    /** The chosen Gemeinde's id in Directus, or none. */
    gemeinde?: string | null;
    /** Its name, kept with the user so the Einstellungen can say it offline. */
    gemeindeName?: string | null;
    /**
     * Whether the account has been through the onboarding, on this device or
     * any other (api/profile.api, readOnboarded). Read at the login; a device
     * without the book then only downloads it.
     */
    onboarded?: boolean;
    role: string;
    activated: boolean;
}

// Sync/app metadata as simple key-value rows (e.g. lastSyncTime, lastServerUpdate)
export interface MetaEntry {
    key: string;
    value: string;
}

// Playlist types
export interface Playlist {
    id: string;
    name: string;
    emoji: string;
    songIds: string[];
    /**
     * Bible passages kept with the songs. Optional: every playlist stored
     * before the Bibel tab existed simply has none.
     */
    passagen?: BibelPassage[];
    createdAt: Date;
    updatedAt: Date;
}

/**
 * A passage as a service plan or a playlist keeps it: where it starts, and
 * where a range ends. No text — the wording is read from the book when shown,
 * so a stored passage stays a few bytes and never goes out of date.
 */
export interface BibelPassage {
    slug: string;
    chapter: number;
    /** Absent for the whole chapter. */
    verse?: number;
    /** The last verse of a range within the chapter. */
    endVerse?: number;
}

// Preferences types

export interface XmlDisplaySettings {
    showMeasureNumbers: boolean;
    showLyrics: boolean;
    /** Colour the sounding note and its syllable while a song plays */
    highlightNotes: boolean;
    /** Show the band and the line that sweep the staff while a song plays */
    showPlayhead: boolean;
}

/** How the Bible's chapter page sets its text. */
export interface BibelDisplaySettings {
    /** Menge's section headings between the paragraphs */
    showHeadings: boolean;
    /** The verse numbers in the text */
    showVerseNumbers: boolean;
    /** Every footnote open in the line, instead of a marker to tap */
    notesInline: boolean;
    /** Each prose verse on a line of its own, instead of running paragraphs */
    versePerLine: boolean;
}

/**
 * When the Gottesdienst tab is offered: 'auto' only while songs are marked for
 * one, 'always' pinned in the tab bar.
 */
export type ServiceTabMode = 'auto' | 'always';

/**
 * When the song page offers Vor and Zurück to the songs either side.
 * 'lists' — only inside a playlist or the Gottesdienst, where the order was
 *           put together to be sung through; the default
 * 'always' — also from the Liederliste, the Favoriten and by number
 * 'never'  — the page ends at the credits, as it used to
 */
export type SongPagingMode = 'lists' | 'always' | 'never';

/**
 * How the Liederliste names a song's categories, and what it filters by.
 * 'buch'  — only the groups of the printed book's table of contents; a song
 *           with none of them has no category here, as in the book, and is
 *           found by search instead. The default (utils/buchKategorien)
 * 'genau' — every category as it is recorded
 */
export type KategorienModus = 'buch' | 'genau';

export interface PreferencesData {
    id: string;
    /**
     * One size for the whole song page (0.5–2.0). The verses are set at the
     * notation's own size, so scaling them apart was never meaningful — this
     * scales the page the two share.
     */
    pageScale?: number;
    /** @deprecated Read once on load to carry an existing setting over to pageScale. */
    notationScale?: number;
    /** @deprecated Read once on load to carry an existing setting over to pageScale. */
    textSize?: 'small' | 'medium' | 'large' | 'xlarge';
    /**
     * @deprecated Which of the two notations to show, and later what to do once
     * the page was outgrown. Neither is a choice any more: below the fit width
     * the engraving is simply better, and past it only the re-set notation can
     * show the song whole. Records written before that still carry these; they
     * are read by nothing and written by nothing.
     */
    melodyDisplayMode?: 'image' | 'xml';
    /** @deprecated See melodyDisplayMode. */
    notationBeyondFit?: 'engraving' | 'reflow';
    xmlSettings?: XmlDisplaySettings;
    /** Optional so records stored before the Gottesdienst tab existed stay valid. */
    serviceTab?: ServiceTabMode;
    /** Optional so records stored before song paging existed stay valid. */
    songPaging?: SongPagingMode;
    /** Optional so records stored before the book's categories existed stay valid. */
    kategorien?: KategorienModus;
    /**
     * Hold a screen wake lock while a song is open and in use, so the page does
     * not dim mid-verse — a quarter of an hour without a touch drops it until
     * the next one. Optional so records stored before it existed stay valid;
     * the store supplies the default.
     */
    keepScreenAwake?: boolean;
    /**
     * Play through a connected MIDI instrument instead of the built-in
     * soundfont. Off by default and deliberately so: since Chrome 124 the first
     * Web MIDI call raises a permission prompt, which nobody should meet
     * unasked.
     */
    midiOutputEnabled?: boolean;
    /** Which MIDI output was chosen. Empty means "the only one connected". */
    midiOutputId?: string;
    /**
     * Steer the playback tempo in beats per minute as well as in words.
     * Off by default: the transport asks in langsam / normal / schnell, which
     * is the question a hymnal reader has an answer to. See playbackTempo.
     */
    exactTempo?: boolean;
    /**
     * Offer the Tonhöhe control in the transport: playing a hymn a few
     * half-tones from where it is printed, for a congregation that cannot
     * reach the key. Off by default — a reader looking up a hymn has no use
     * for it, and the offset itself always starts at the printed key. See
     * playbackPitch.
     */
    pitchControl?: boolean;
    /**
     * Show the Bible passages a song text draws on, below the song. Off by
     * default: the references were assigned by a language model and checked by
     * script, not by an editor, so whoever wants them switches them on.
     */
    showBibelstellen?: boolean;
    /** Offer the Bibel tab, to read through. Off by default. */
    showBibel?: boolean;
    /**
     * The Bible's own reading size (0.5–2.0). Left out until the reader sets
     * it, and until then the chapter page follows pageScale: whoever enlarged
     * the hymns wants the Bible larger too, until they say otherwise.
     */
    bibelScale?: number;
    /** How the chapter page sets the text. The store supplies the defaults. */
    bibelDisplay?: Partial<BibelDisplaySettings>;
    /**
     * Which translation the Bible is read in: one or the other, never both on
     * one page. Left out means Menge, the translation with section headings.
     */
    bibelTranslation?: BibelTranslationId;
    /**
     * The Bible's feature switches the reader set — only those. A switch never
     * touched is not stored and follows the store's defaults, so a default can
     * change for everyone who never chose.
     */
    bibelFeatures?: Partial<BibelFeatures>;
    /**
     * @deprecated A second translation set beside Menge, verse by verse. The
     * view was dropped for a choice of one translation; records written while
     * it existed still carry this, and nothing reads it.
     */
    bibelParallel?: 'luther1912' | null;
}

/** The translations the Bible can be read in (see BIBEL_TRANSLATIONS). */
export type BibelTranslationId = 'menge' | 'luther1912';

/**
 * The Bible's features a reader can do without. Each one switched off takes
 * its controls and sections away; what was stored for it stays, and comes
 * back when it is switched on again.
 */
export interface BibelFeatures {
    /** Chapters marked as read, progress per book, and the reading plans */
    fortschritt: boolean;
    /** Lesezeichen, set on a verse number */
    lesezeichen: boolean;
    /** Highlights and notes on verses */
    notizen: boolean;
    /** The Vers der Woche on the Bibel tab */
    versDerWoche: boolean;
    /** The songs that cite a chapter, below it */
    lieder: boolean;
    /** Reading a chapter aloud */
    vorlesen: boolean;
}

// Favorites: id == song id
export interface Favorite {
    id: string;
    createdAt: Date;
}

/**
 * A Lesezeichen in the Bible: one verse. The id is `slug/chapter/verse`, so a
 * verse can be marked only once.
 */
export interface Lesezeichen {
    id: string;
    slug: string;
    chapter: number;
    verse: number;
    /** The verse's opening words, so the list says what was marked. */
    snippet: string;
    createdAt: Date;
}

/** A chapter the reader has marked as read. The id is `slug/chapter`. */
export interface GelesenesKapitel {
    id: string;
    slug: string;
    chapter: number;
    readAt: Date;
}

export type MarkierungsFarbe = 'gelb' | 'gruen' | 'blau' | 'rosa';

/** A highlighted verse. The id is `slug/chapter/verse`. */
export interface Markierung {
    id: string;
    slug: string;
    chapter: number;
    verse: number;
    color: MarkierungsFarbe;
    createdAt: Date;
}

/** A personal note on a verse. The id is `slug/chapter/verse`. */
export interface Notiz {
    id: string;
    slug: string;
    chapter: number;
    verse: number;
    text: string;
    updatedAt: Date;
}

/** A reading plan the reader has started. The id is the plan's own id. */
export interface Leseplan {
    id: string;
    /** The day the plan began, as YYYY-MM-DD in local time. */
    startedOn: string;
    /** The plan days (1-based) the reader has ticked off. */
    doneDays: number[];
}

// --- Gottesdienst (temporary service selection) ---

/**
 * Where a plan came from, when it was not assembled on this device.
 *
 * The app only ever writes the built-in providers today (see
 * `src/services/servicePlans`), but the shape is deliberately provider-agnostic:
 * a Directus-published order of service is adopted through the same field, so a
 * plan can later be refreshed from — or matched against — its source.
 */
export interface ServicePlanOrigin {
    /** Id of the provider that offered the plan ('playlist', later e.g. 'directus'). */
    providerId: string;
    /** The id that provider knows the offer by. */
    offerId: string;
    /** What the provider called it when it was adopted. */
    label?: string | null;
    fetchedAt: Date;
}

/**
 * One song on the plan. An object rather than a bare id so the
 * Gottesdienst-Modus (#32) can hang per-entry verses, tempo and key off it
 * without another migration.
 */
export interface ServiceEntry {
    songId: string;
    /** Free note for the entry, e.g. "Eingangslied". */
    note?: string | null;
    /**
     * Which verses are sung, as the 1-based numbers the song page prints beside
     * them. Undefined or null means the whole hymn — which is what every entry
     * written before the Strophenwahl existed, and every plan adopted from a
     * provider, says.
     */
    verses?: number[] | null;
}

/** The songs marked for one service. Temporary by design: it expires by itself. */
export interface ServicePlan {
    id: string;
    title: string;
    /** The day the service is held — ISO `yyyy-mm-dd` in local time. */
    date: string;
    entries: ServiceEntry[];
    /** Epoch ms after which the plan is dropped without asking (end of `date`). */
    expiresAt: number;
    /** Unset for a selection made here; set when adopted from a provider. */
    origin?: ServicePlanOrigin | null;
    /** The Lesungen, in the order they are read. Absent on older plans. */
    lesungen?: BibelPassage[];
    /**
     * How songs and readings interleave, as item keys (`serviceItemKey`). Only
     * the interleaving: `entries` and `lesungen` keep their own order in step
     * with it, so everything that reads just the songs still reads them in the
     * service's order. Absent until the plan is first reordered — and whatever
     * it does not name follows it, songs before readings.
     */
    order?: string[];
    createdAt: Date;
    updatedAt: Date;
}

// --- The reader's own data, shaped as the server keeps it -------------------
//
// Lists, their entries and the marks on texts: the rows of the Directus
// collections app_liste, app_liste_eintrag and app_markierung, plus what the
// sync needs to know about each (src/services/userData/sync.ts). The older
// tables above (playlists, favorites, …) are what these were before version 11;
// the stores read and write only these now.

/** What a list is: see app_liste.kind. */
export type ListKind = 'favorites' | 'bookmarks' | 'saved' | 'collection' | 'service';
/** Only the Gottesdienstleitung sets anything but private. */
export type ListStatus = 'private' | 'draft' | 'published';
export type ServiceType = 'main' | 'kids' | 'devotion';
export type EntryKind = 'song' | 'passage' | 'list';
export type MarkColor = 'yellow' | 'green' | 'blue' | 'pink';

/** What the sync keeps on every row it carries to the server. */
export interface Synced {
    /**
     * 1 while the row holds a change the server has not taken yet. A number,
     * not a boolean: IndexedDB cannot index booleans, and the sync looks the
     * changed rows up by this.
     */
    dirty: 0 | 1;
    /** 1 for a row deleted here, kept until the server has deleted it too. */
    deleted: 0 | 1;
    /**
     * 1 once the server has had the row. A row it never had is new; one it had
     * and no longer has was deleted on another device.
     */
    synced: 0 | 1;
    /** Last change, here or — once synced — on the server (ISO). The newer side wins. */
    updatedAt: string;
    createdAt: string;
}

export interface UserList extends Synced {
    id: string;
    kind: ListKind;
    status: ListStatus;
    name: string | null;
    emoji: string | null;
    /** The Gemeinde an Ablauf is held in. */
    gemeinde: string | null;
    serviceType: ServiceType | null;
    /** yyyy-mm-dd, for an Ablauf. */
    date: string | null;
    time: string | null;
    /** A private Ablauf the reader kept; without it, it goes after its day. */
    keep: boolean;
    /** Device only: where an Ablauf was adopted from. */
    origin?: ServicePlanOrigin | null;
}

export interface UserListEntry extends Synced {
    id: string;
    listId: string;
    /** Sort key (fractional index), see services/userData/positions.ts. */
    position: string;
    kind: EntryKind;
    songId: string | null;
    /** A passage: the work and where in it (utils/textRef.ts). */
    work: string | null;
    ref: string | null;
    refEnd: string | null;
    /** A saved list, such as an official Ablauf. */
    linkedListId: string | null;
    /** The verses sung, 1-based; null for the whole hymn. */
    verses: number[] | null;
    note: string | null;
    official: boolean;
    /** Device only: a Lesezeichen's opening words, so the list says what was marked. */
    snippet?: string;
}

/** What hangs on one place in a text. The id is `work/ref` (utils/textRef.ts). */
export interface TextMark extends Synced {
    id: string;
    work: string;
    ref: string;
    color: MarkColor | null;
    note: string | null;
    /** For a chapter: when it was marked read. */
    readAt: string | null;
}

// Dexie database class
export class GesangbuchDatabase extends Dexie {
    songs!: Table<Song, string>;
    files!: Table<{ id: string; blob: Blob; filename: string }, string>;
    auth!: Table<AuthData, string>;
    users!: Table<UserData, string>;
    playlists!: Table<Playlist, string>;
    preferences!: Table<PreferencesData, string>;
    favorites!: Table<Favorite, string>;
    services!: Table<ServicePlan, string>;
    meta!: Table<MetaEntry, string>;
    lesezeichen!: Table<Lesezeichen, string>;
    gelesen!: Table<GelesenesKapitel, string>;
    markierungen!: Table<Markierung, string>;
    notizen!: Table<Notiz, string>;
    leseplaene!: Table<Leseplan, string>;
    lists!: Table<UserList, string>;
    listEntries!: Table<UserListEntry, string>;
    marks!: Table<TextMark, string>;

    constructor() {
        super('GesangbuchDB');

        this.version(1).stores({
            songs: 'id, titel',
            files: 'id, filename',
        });

        // Version 2: Add auth and users tables
        this.version(2).stores({
            songs: 'id, titel',
            files: 'id, filename',
            auth: 'id',
            users: 'id, email, role',
        });

        // Version 3: Add playlists table
        this.version(3).stores({
            songs: 'id, titel',
            files: 'id, filename',
            auth: 'id',
            users: 'id, email, role',
            playlists: 'id, name, createdAt',
        });

        // Version 4: Add preferences table
        this.version(4).stores({
            songs: 'id, titel',
            files: 'id, filename',
            auth: 'id',
            users: 'id, email, role',
            playlists: 'id, name, createdAt',
            preferences: 'id',
        });

        // Version 5: Add favorites table
        this.version(5).stores({
            songs: 'id, titel',
            files: 'id, filename',
            auth: 'id',
            users: 'id, email, role',
            playlists: 'id, name, createdAt',
            preferences: 'id',
            favorites: 'id, createdAt',
        });

        // Version 6: Add meta table; purge persisted dev skip-auth records
        // (the dev bypass is in-memory only now and must not survive in IndexedDB)
        this.version(6)
            .stores({
                songs: 'id, titel',
                files: 'id, filename',
                auth: 'id',
                users: 'id, email, role',
                playlists: 'id, name, createdAt',
                preferences: 'id',
                favorites: 'id, createdAt',
                meta: 'key',
            })
            .upgrade((tx) =>
                tx
                    .table('users')
                    .filter((u) => u.skipAuth === true || u.id === 'guest')
                    .delete(),
            );

        // Version 7: Add services table (the temporary Gottesdienst selection).
        // Indexed by expiry so pruning does not have to read every row.
        this.version(7).stores({
            songs: 'id, titel',
            files: 'id, filename',
            auth: 'id',
            users: 'id, email, role',
            playlists: 'id, name, createdAt',
            preferences: 'id',
            favorites: 'id, createdAt',
            meta: 'key',
            services: 'id, date, expiresAt',
        });

        // Version 8: no schema change — drop the `lastServerUpdate` watermark.
        // The delta sync compares per-song timestamps against the manifest
        // instead of one collection-wide mark (src/utils/syncDiff.ts), so the
        // row is dead. Leaving it would only invite a future reader to trust it.
        this.version(8)
            .stores({
                songs: 'id, titel',
                files: 'id, filename',
                auth: 'id',
                users: 'id, email, role',
                playlists: 'id, name, createdAt',
                preferences: 'id',
                favorites: 'id, createdAt',
                meta: 'key',
                services: 'id, date, expiresAt',
            })
            .upgrade((tx) => tx.table('meta').delete('lastServerUpdate'));

        // Version 9: Lesezeichen in the Bible.
        this.version(9).stores({
            songs: 'id, titel',
            files: 'id, filename',
            auth: 'id',
            users: 'id, email, role',
            playlists: 'id, name, createdAt',
            preferences: 'id',
            favorites: 'id, createdAt',
            meta: 'key',
            services: 'id, date, expiresAt',
            lesezeichen: 'id, createdAt',
        });

        // Version 10: the reader's own marks in the Bible — chapters read,
        // highlights, notes — and the reading plans they follow.
        this.version(10).stores({
            songs: 'id, titel',
            files: 'id, filename',
            auth: 'id',
            users: 'id, email, role',
            playlists: 'id, name, createdAt',
            preferences: 'id',
            favorites: 'id, createdAt',
            meta: 'key',
            services: 'id, date, expiresAt',
            lesezeichen: 'id, createdAt',
            gelesen: 'id, slug, readAt',
            markierungen: 'id, slug, createdAt',
            notizen: 'id, slug, updatedAt',
            leseplaene: 'id',
        });

        // Version 11: the reader's own data in the shape the server keeps it,
        // so it can be synced to the account (src/services/userData). The
        // older tables are copied over and left as they were — read by nothing
        // from here on, cleared with the rest on logout, and a way back should
        // the copy ever have to be made again.
        this.version(11)
            .stores({
                songs: 'id, titel',
                files: 'id, filename',
                auth: 'id',
                users: 'id, email, role',
                playlists: 'id, name, createdAt',
                preferences: 'id',
                favorites: 'id, createdAt',
                meta: 'key',
                services: 'id, date, expiresAt',
                lesezeichen: 'id, createdAt',
                gelesen: 'id, slug, readAt',
                markierungen: 'id, slug, createdAt',
                notizen: 'id, slug, updatedAt',
                leseplaene: 'id',
                lists: 'id, kind, dirty',
                listEntries: 'id, listId, dirty',
                marks: 'id, work, dirty',
            })
            .upgrade(async (tx) => {
                const [owner] = await tx.table('users').toArray();
                const rows = convertLegacyUserData(
                    {
                        playlists: await tx.table('playlists').toArray(),
                        favorites: await tx.table('favorites').toArray(),
                        lesezeichen: await tx.table('lesezeichen').toArray(),
                        services: await tx.table('services').toArray(),
                        markierungen: await tx.table('markierungen').toArray(),
                        notizen: await tx.table('notizen').toArray(),
                        gelesen: await tx.table('gelesen').toArray(),
                    },
                    owner?.id ?? null,
                    new Date().toISOString(),
                );
                await tx.table('lists').bulkPut(rows.lists);
                await tx.table('listEntries').bulkPut(rows.entries);
                await tx.table('marks').bulkPut(rows.marks);
            });
    }
}

// Export singleton instance
export const db = new GesangbuchDatabase();
