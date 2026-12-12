import { RouteRecordRaw, createRouter, createWebHistory } from 'vue-router';

import { useSongsStore } from '@/stores/songs';
import { useUserStore } from '@/stores/user';

import { isRunningStandalone } from '@/composables/usePWA';

import { clearSessionData } from '@/services/errorHandler';
import { readingWithoutSignInUntil } from '@/services/lastAccount';

import AddSongsToPlaylistPage from '../views/AddSongsToPlaylistPage.vue';
import BibelChapterPage from '../views/BibelChapterPage.vue';
import BibelLeseplaenePage from '../views/BibelLeseplaenePage.vue';
import BibelPage from '../views/BibelPage.vue';
import BibelSearchPage from '../views/BibelSearchPage.vue';
import BibelStellenPage from '../views/BibelStellenPage.vue';
import CreatePlaylistPage from '../views/CreatePlaylistPage.vue';
import DatenschutzPage from '../views/DatenschutzPage.vue';
import DemoEndPage from '../views/DemoEndPage.vue';
import DemoPage from '../views/DemoPage.vue';
import DownloadPage from '../views/DownloadPage.vue';
import FavoritesPage from '../views/FavoritesPage.vue';
import GebetPage from '../views/GebetPage.vue';
import ImpressumPage from '../views/ImpressumPage.vue';
import InstallPWAPage from '../views/InstallPWAPage.vue';
import InstallPage from '../views/InstallPage.vue';
import LandingPage from '../views/LandingPage.vue';
import LesenPage from '../views/LesenPage.vue';
import NotFoundPage from '../views/NotFoundPage.vue';
import OnboardingPage from '../views/OnboardingPage.vue';
import PasswordResetPage from '../views/PasswordResetPage.vue';
import PlaylistDetailPage from '../views/PlaylistDetailPage.vue';
import PlaylistsListPage from '../views/PlaylistsListPage.vue';
import ServicePage from '../views/ServicePage.vue';
import SettingsPage from '../views/SettingsPage.vue';
import SignInPage from '../views/SignInPage.vue';
import SongPage from '../views/SongPage.vue';
import SongsListPage from '../views/SongsListPage.vue';
import TabsPage from '../views/TabsPage.vue';

/**
 * What a view needs before it may be entered.
 *
 * The distinction that matters is not "logged in or not" but *what the view is
 * for*. Almost everything in this app reads a Gesangbuch that already sits in
 * IndexedDB; a Directus session had to fetch it once, but nothing about turning
 * its pages needs one afterwards. Sessions expire, phones go offline, and a
 * hymnal that locks itself in a pew is no use — so:
 *
 *  - `'public'`  – needs nothing. The way in and the pages that must stay
 *                  readable from outside the app (the start page, the
 *                  sign-in, Impressum, Datenschutz).
 *  - `'library'` – needs a session, which may be offline for thirty days, or
 *                  a demo's songs. The whole reading app: songs, playlists,
 *                  Gottesdienst, settings. The session's renewal is the licence
 *                  check, so a book whose session the server ended, or that
 *                  went thirty days without reaching it, stays on the device
 *                  but opens only after a code (see `handleInvalidCredentials`)
 *                  once the fourteen days' grace after the thirty are over,
 *                  with a connection or without (services/offlineFrist).
 *                  Offline within the thirty days nothing changes; the few
 *                  features that need the server say so themselves (see
 *                  `LoginRequiredNotice`).
 *  - `'session'` – genuinely useless without a live account, because the view's
 *                  entire purpose is to talk to the server (the onboarding
 *                  download). These are the only views that still bounce to the
 *                  login form.
 */
export type RouteAccess = 'public' | 'library' | 'session';

declare module 'vue-router' {
    interface RouteMeta {
        /**
         * Required on every route that renders a view, so a new page cannot be
         * added without deciding what it needs. Pure redirect records may omit
         * it — vue-router resolves them before the guard runs, so their meta is
         * never read. A view that omits it anyway is treated as `'session'`: the
         * guard fails closed.
         */
        access: RouteAccess;
    }
}

const routes: Array<RouteRecordRaw> = [
    {
        path: '/',
        redirect: '/tabs/lieder',
    },
    // Legacy bookmark redirects (pre-tab-bar URLs)
    {
        path: '/home',
        redirect: '/tabs/lieder',
    },
    {
        path: '/tabs/',
        component: TabsPage,
        meta: { access: 'library' },
        children: [
            {
                path: '',
                redirect: '/tabs/lieder',
            },
            {
                path: 'lieder',
                name: 'Songs',
                component: SongsListPage,
                meta: { access: 'library' },
            },
            {
                path: 'playlisten',
                name: 'Playlists',
                component: PlaylistsListPage,
                meta: { access: 'library' },
            },
            // The Ablauf tab — songs and readings put together for a service,
            // an evening prayer or no occasion at all. The route exists whether
            // or not the tab is currently offered, so a link to it always resolves.
            {
                path: 'ablauf',
                name: 'Service',
                component: ServicePage,
                meta: { access: 'library' },
            },
            // Its name until it outgrew the one occasion: installed apps and
            // bookmarks may still point here.
            {
                path: 'gottesdienst',
                redirect: '/tabs/ablauf',
            },
            // Lesen: a phone's one place for what is read rather than sung —
            // the Gebet and the Bible, which a wide screen lists in its
            // sidebar instead.
            {
                path: 'lesen',
                name: 'Lesen',
                component: LesenPage,
                meta: { access: 'library' },
            },
            // The Gebet — the Vaterunser and the first Psalm, prayed as one.
            // For every reader: it ships with the app.
            {
                path: 'gebet',
                name: 'Gebet',
                component: GebetPage,
                meta: { access: 'library' },
            },
            // The Bibel. Always there; until the reader has picked a
            // translation it offers the onboarding's choice instead.
            {
                path: 'bibel',
                name: 'Bibel',
                component: BibelPage,
                meta: { access: 'library' },
            },
            // The tab's own pages: the search, choosing a reading plan, and the
            // reader's kept verses.
            // Inside the shell, so the sidebar and the tab bar stay — unlike
            // a chapter, which is read full-page like a song.
            {
                path: 'bibel/suche',
                name: 'BibelSearch',
                component: BibelSearchPage,
                meta: { access: 'library' },
            },
            {
                path: 'bibel/plaene',
                name: 'BibelLeseplaene',
                component: BibelLeseplaenePage,
                meta: { access: 'library' },
            },
            {
                path: 'bibel/stellen',
                name: 'BibelStellen',
                component: BibelStellenPage,
                meta: { access: 'library' },
            },
            {
                path: 'einstellungen',
                name: 'Settings',
                component: SettingsPage,
                meta: { access: 'library' },
            },
        ],
    },
    // The way in. The start page is for the browser; the installed app starts
    // at the sign-in (see the guard below).
    {
        path: '/willkommen',
        name: 'Willkommen',
        component: LandingPage,
        meta: { access: 'public' },
    },
    {
        path: '/installieren',
        name: 'Installieren',
        component: InstallPage,
        meta: { access: 'public' },
    },
    // One page for every way in: a code by mail, a new account with the
    // Lizenzschlüssel, the password, a device to swap out, and the return
    // after the session ended.
    {
        path: '/anmelden',
        name: 'Anmelden',
        component: SignInPage,
        meta: { access: 'public' },
    },
    // Where the way in used to be. Old links, installed apps and the reset
    // page still point here; the query (a logout reason) comes along.
    {
        path: '/login',
        redirect: (to) => ({ path: '/anmelden', query: to.query }),
    },
    {
        path: '/register',
        redirect: '/anmelden',
    },
    // The onboarding *is* the download, so it is one of the two views that a
    // session is genuinely required for. A reader who already has the book
    // never comes back here.
    {
        path: '/onboarding',
        name: 'Onboarding',
        component: OnboardingPage,
        meta: { access: 'session' },
    },
    {
        path: '/password-reset',
        name: 'PasswordReset',
        component: PasswordResetPage,
        meta: { access: 'public' },
    },
    // The demo link a QR code at an event carries (see worker/demo.ts): a few
    // songs for people without an account. Public, because nobody arriving
    // here has a session or a library yet — the page fetches the songs, makes
    // them the library, and sends the visitor on into the ordinary app.
    {
        path: '/demo/:key',
        name: 'Demo',
        component: DemoPage,
        meta: { access: 'public' },
    },
    // Where a demo ends, once its link has closed (see worker/demo.ts for the
    // three ways to close it). Public: by then the songs are gone again.
    {
        path: '/vorschau-beendet',
        name: 'DemoEnd',
        component: DemoEndPage,
        meta: { access: 'public' },
    },
    // Legal pages: public so they are reachable from the login page while logged out
    {
        path: '/impressum',
        name: 'Impressum',
        component: ImpressumPage,
        meta: { access: 'public' },
    },
    {
        path: '/datenschutz',
        name: 'Datenschutz',
        component: DatenschutzPage,
        meta: { access: 'public' },
    },
    {
        path: '/songs',
        redirect: '/tabs/lieder',
    },
    // Where the search and the reading plans stood before they moved into the
    // tab. Kept, before the chapter route, so an old link still lands.
    {
        path: '/bibel/suche',
        redirect: (to) => ({ path: '/tabs/bibel/suche', query: to.query }),
    },
    {
        path: '/bibel/plaene',
        redirect: '/tabs/bibel/plaene',
    },
    // One chapter of the Bible, opened from the Bibel tab or from a passage
    // under a song (?vers= scrolls to the verse). The text is public domain and
    // ships with the app, so it needs nothing a library route does not.
    {
        path: '/bibel/:buch/:kapitel',
        name: 'BibelChapter',
        component: BibelChapterPage,
        meta: { access: 'library' },
    },
    {
        path: '/songs/:id',
        name: 'Song',
        component: SongPage,
        meta: { access: 'library' },
    },
    // The hymn by its number: the address a bulletin prints and a message to
    // the choir carries, and the one the share button hands out. Same view as
    // /songs/:id — the page resolves the number itself against the library,
    // rather than a guard redirecting to the id, so that a number the device
    // has not downloaded yet shows the page's own "nicht gefunden" state and
    // resolves on its own the moment the songs arrive. Nothing here needs the
    // network: the global guard already waits for the IndexedDB read before
    // any 'library' route is entered, so a cold, offline open works.
    {
        path: '/lied',
        redirect: '/tabs/lieder',
    },
    // The number may carry the title behind a hyphen (/lied/122-grosser-gott)
    // so the link reads as well as it types; only the number is looked at.
    {
        path: '/lied/:nummer(\\d+)-:slug([a-z0-9-]*)?',
        name: 'SongByNumber',
        component: SongPage,
        meta: { access: 'library' },
    },
    // Reachable without a session on purpose: the page reports what is stored
    // on the device and can delete it, both of which work offline. Only the
    // sync itself needs an account, and the page says so where the button is.
    {
        path: '/download',
        name: 'Download',
        component: DownloadPage,
        meta: { access: 'library' },
    },
    {
        path: '/install-pwa',
        name: 'InstallPWA',
        component: InstallPWAPage,
        meta: { access: 'library' },
    },
    {
        path: '/settings',
        redirect: '/tabs/einstellungen',
    },
    {
        path: '/favorites',
        name: 'Favorites',
        component: FavoritesPage,
        meta: { access: 'library' },
    },
    {
        path: '/playlists',
        redirect: '/tabs/playlisten',
    },
    {
        path: '/playlists/create',
        name: 'CreatePlaylist',
        component: CreatePlaylistPage,
        meta: { access: 'library' },
    },
    {
        path: '/playlists/:id',
        name: 'Playlist',
        component: PlaylistDetailPage,
        meta: { access: 'library' },
    },
    {
        path: '/playlists/:id/add-songs',
        name: 'AddSongsToPlaylist',
        component: AddSongsToPlaylistPage,
        meta: { access: 'library' },
    },
    // Dev-only design-system kitchen sink. import.meta.env.DEV is statically
    // replaced by Vite, so production builds drop the route and its chunk.
    ...(import.meta.env.DEV
        ? [
              {
                  path: '/dev/ui',
                  name: 'DevUi',
                  component: () => import('../views/DevUiPage.vue'),
                  meta: { access: 'public' },
              } satisfies RouteRecordRaw,
          ]
        : []),
    // Catch-all, last on purpose. The edge serves the SPA for every path, so an
    // unknown URL reaches the router rather than a server 404 — without this
    // record the outlet would render nothing and a standalone PWA would be
    // stranded on a blank page. Public, so it also shows while logged out
    // instead of bouncing a mistyped address to the login form.
    {
        path: '/:pathMatch(.*)*',
        name: 'NotFound',
        component: NotFoundPage,
        meta: { access: 'public' },
    },
];

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes,
});

// Navigation guard for authentication
router.beforeEach(async (to) => {
    const userStore = useUserStore();

    // Wait for user data to be loaded from IndexedDB
    await userStore.initPromise;

    // Dev-only auth bypass. import.meta.env.DEV is statically replaced by Vite, so
    // production builds dead-code-eliminate this branch entirely; the flag itself is
    // in-memory only and never persisted.
    if (import.meta.env.DEV && userStore.devSkipAuth) {
        return true;
    }

    // An undeclared view is treated as the most restrictive kind (see RouteMeta).
    const access = to.meta.access ?? 'session';

    // Thirty days without a renewal: the session is over, whatever the device
    // knows. The book stays and opens again after a code.
    if (userStore.authData && userStore.isPastGrace()) {
        await clearSessionData();
        userStore.endSession();
    }

    if (access !== 'public') {
        // Whether the songs are a demo's, which open without an account, has
        // to wait for that read before it can be decided.
        const songsStore = useSongsStore();
        await songsStore.initPromise;

        // `hasSongs`, not `songs.length`: the exposed `songs` is the sorted
        // computed, and re-sorting the whole book on every navigation to ask
        // whether it is empty would be a strange way to spend the frame.
        // Without a session the book still opens as a demo, or for the rest
        // of the grace after the server ended a session whose thirty days were
        // up (services/lastAccount `readUntil`).
        const mayEnter =
            userStore.isLoggedIn ||
            (access === 'library' &&
                songsStore.hasSongs &&
                (songsStore.isDemo || readingWithoutSignInUntil() !== null));

        if (!mayEnter) {
            // The installed app has no use for the start page, which is about
            // getting it installed, and goes straight to the sign-in. A browser
            // tab starts at the start page, a book on the device or not: an
            // address typed in that lands on a sign-in form nobody asked for
            // reads as a wall. The start page knows the book is there and
            // leads to the sign-in in one press (LandingPage).
            if (isRunningStandalone()) return { name: 'Anmelden' };
            return { name: 'Willkommen' };
        }
    }

    // The way in, for someone who is already in.
    if (
        userStore.isLoggedIn &&
        (to.name === 'Willkommen' || to.name === 'Installieren' || to.name === 'Anmelden')
    ) {
        return { path: '/tabs/lieder' };
    }

    if (to.name === 'Willkommen' && isRunningStandalone()) {
        return { name: 'Anmelden' };
    }

    // If onboarding is in progress, keep the user on onboarding instead of landing on the tabs
    // (e.g. when the PWA is installed and launched fresh)
    try {
        const onboardingInProgress = localStorage.getItem('onboarding.inProgress') === '1';
        if (onboardingInProgress && userStore.isLoggedIn && to.path.startsWith('/tabs')) {
            return { name: 'Onboarding' };
        }
    } catch {
        // ignore storage errors
    }

    // Allow navigation
    return true;
});

export default router;
