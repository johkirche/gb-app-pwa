/**
 * The stages of the way in, as the desk's left page names them (WayInRail).
 * The phone has no use for the names: it shows one stage at a time and counts
 * the onboarding's steps in dots.
 */

export type WayInStage = 'installieren' | 'anmelden' | 'gemeinde' | 'laden' | 'tour' | 'profil';

export const STAGES: Record<WayInStage, { title: string; text: string }> = {
    installieren: {
        title: 'Installieren',
        text: 'Auf den Startbildschirm, damit das Gesangbuch startet wie eine App.',
    },
    anmelden: {
        title: 'Anmelden',
        text: 'Mit einem Code per E-Mail, ohne Passwort. Ein neues Konto braucht den Lizenzschlüssel von Ihrem Lesezeichen.',
    },
    gemeinde: {
        title: 'Gemeinde',
        text: 'Wenn Sie mögen: zu welcher Gemeinde Sie gehören.',
    },
    laden: {
        title: 'Gesangbuch laden',
        text: 'Alle Lieder mit Noten auf dieses Gerät, damit sie auch ohne Netz da sind.',
    },
    tour: {
        title: 'Kurz erklärt',
        text: 'Was Sie zuerst suchen werden, und wo es ist.',
    },
    profil: {
        title: 'Name & Symbol',
        text: 'Wie die App Sie nennen darf. Auch das ist freiwillig.',
    },
};

/** Everything a first visit goes through, from the sign-in on. */
export const FIRST_VISIT: readonly WayInStage[] = [
    'anmelden',
    'gemeinde',
    'laden',
    'tour',
    'profil',
];

/** An account that has been through it all before only needs the book. */
export const RETURNING: readonly WayInStage[] = ['anmelden', 'laden'];

/**
 * Said under the list wherever the reader cannot yet be told apart: before
 * the sign-in it is not known whether the account has been here before.
 */
export const RETURNING_NOTE =
    'Waren Sie schon einmal angemeldet, fallen die Schritte weg, die Sie schon hinter sich haben.';
