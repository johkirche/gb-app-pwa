/** What the start page says, on the phone and on the desk alike. */

/** The steps of the sampler's A−/A+, as a factor of the page's own size. */
export const SIZES = [0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];

export const VERSE = [
    'Lobe den Herren, den mächtigen König der Ehren,',
    'meine geliebete Seele, das ist mein Begehren.',
    'Kommet zuhauf,',
    'Psalter und Harfe, wacht auf,',
    'lasset den Lobgesang hören!',
];

export const ACTIVATION_NOTE =
    'Für ein neues Konto brauchen Sie Ihren Lizenzschlüssel. Er steht auf dem Aufkleber auf der Rückseite Ihres Gesangbuch-Lesezeichens.';

/**
 * What the desk's showcase walks through, a tab each (LandingShowcase). The
 * sketches are the onboarding tour's and the Bible settings' own, so what is
 * shown here is what the reader then finds; the words are the start page's,
 * because the tour's say where a control is and these say why to come in.
 */
export const SHOWCASE = [
    {
        key: 'lesen',
        tab: 'Lesen',
        title: 'Größer lesen',
        text: 'Die Schrift so groß, wie Sie sie brauchen. Eine Einstellung gilt für die ganze App.',
    },
    {
        key: 'hoeren',
        tab: 'Hören',
        title: 'Melodie anhören',
        text: 'Die App spielt jedes Lied vor und färbt dabei die Note, die gerade klingt.',
    },
    {
        key: 'suchen',
        tab: 'Finden',
        title: 'Lieder finden',
        text: 'Nach Nummer, Titel oder einer Zeile aus dem Text suchen.',
    },
    {
        key: 'ablauf',
        tab: 'Ablauf',
        title: 'Für den Gottesdienst',
        text: 'Lieder und Lesungen in eine Reihenfolge bringen und als Playlist sichern.',
    },
    {
        key: 'bibel',
        tab: 'Bibel',
        title: 'Bibel lesen',
        text: 'Menge-Bibel oder Luther 1912, mit Markierungen, Notizen und Leseplänen. Neben dem Gebet, unter „Lesen“.',
    },
] as const;

export type ShowcaseKey = (typeof SHOWCASE)[number]['key'];

/** What the showcase has no picture for: the desk's foot, the phone's last list. */
export const POINTS = [
    { title: 'Offline', text: 'Einmal geladen, auch im Gottesdienst ohne Netz dabei.' },
    {
        title: 'Geräte',
        text: 'Ein Konto für bis zu vier Geräte, mit denselben Listen, Markierungen und Einstellungen.',
    },
    { title: 'Bibelstellen', text: 'Zu den Liedern die Stellen, auf die sie sich beziehen.' },
    { title: 'Hell & dunkel', text: 'Hell, dunkel oder so, wie es das Gerät vorgibt.' },
];
