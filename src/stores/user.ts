import { computed, ref } from 'vue';

import type { Table } from 'dexie';
import { defineStore } from 'pinia';

import { type AuthData, type UserData, db } from '@/db';
import { offlineFrist } from '@/services/offlineFrist';
import {
    forgetSessionCopy,
    keepSessionCopy,
    noteRestoredFromCopy,
    readSessionCopy,
} from '@/services/sessionCopy';

/**
 * Put the one row of the table in place of the one there, in one transaction:
 * afterwards the new row is there, or the old one still is.
 *
 * As two steps — a clear, then an add — a page that ended between them left the
 * table empty: a tab closed, or a phone putting the app away, while the profile
 * came in (every visit to the Einstellungen reads it) or a renewal was saved.
 * The next start found tokens without a user, or a user without tokens, and the
 * reader was signed out without the server having said so. The copy beside the
 * database (services/sessionCopy) only steps in when both are gone.
 */
function replaceRow<T>(table: Table<T, string>, row: T): Promise<void> {
    return db.transaction('rw', table, async () => {
        await table.clear();
        await table.add(row);
    });
}

export const useUserStore = defineStore('user', () => {
    // State
    const user = ref<UserData | null>(null);
    const authData = ref<AuthData | null>(null);
    const isLoading = ref(false);
    const error = ref<string | null>(null);

    // Dev-only auth bypass. Deliberately a plain in-memory ref, never written to
    // Dexie: a persisted flag from a dev session would survive into later production
    // builds. The router guard additionally gates on import.meta.env.DEV, so the
    // bypass is dead code in production bundles.
    const devSkipAuth = ref(false);

    // Set when a session ends underneath a reader who keeps their downloaded
    // Gesangbuch (see endSession). It exists so the shell can say so once, and
    // for nothing else: whether a server feature is available is read from
    // isLoggedIn, never from here.
    const sessionExpired = ref(false);

    // Computed
    //
    // Logged in = a cached user AND session tokens. Requiring both is defense-in-depth
    // against a hand-inserted db.users row granting access to requiresAuth routes — it
    // is NOT real authorization: client-side storage can always be forged, and every
    // server request still needs valid tokens. Login sets both (setUser), logout and
    // clearSessionData clear both, so legitimate sessions are unaffected.
    const isLoggedIn = computed(() => !!user.value && !!authData.value);
    const isActivated = computed(() => user.value?.activated || user.value?.role === 'activated');

    // Check if token is expired (with 5 minute buffer).
    //
    // A function, not a computed: what changes here is the time, and a computed only
    // looks again when authData does. As one it kept its first answer for as long as
    // the app stayed open, so an app open past the token's quarter of an hour went on
    // sending the dead token instead of renewing it.
    function isTokenExpired(): boolean {
        if (!authData.value) return true;
        const bufferMs = 5 * 60 * 1000; // 5 minutes
        return Date.now() >= authData.value.expiresAt - bufferMs;
    }

    /**
     * Whether the book has gone too long without reaching the server: past the
     * session's thirty days and the grace after them (services/offlineFrist).
     * A function for the same reason as isTokenExpired.
     */
    function isPastGrace(): boolean {
        return offlineFrist(authData.value?.refreshExpiresAt).state === 'vorbei';
    }

    // Actions
    async function loadUserFromDB() {
        try {
            isLoading.value = true;
            error.value = null;

            // Load auth data
            const authRecords = await db.auth.toArray();
            if (authRecords.length > 0) {
                authData.value = authRecords[0];
            }

            // Load user data
            const userRecords = await db.users.toArray();
            if (userRecords.length > 0) {
                user.value = userRecords[0];
            }

            // Neither in the database, and a copy beside it: the browser emptied
            // IndexedDB to make room, and left localStorage (services/sessionCopy).
            // The session goes back where it was, and the book after it.
            if (!authData.value && !user.value) {
                const copy = readSessionCopy();
                if (copy) {
                    await db.users.put(copy.user);
                    await db.auth.put(copy.auth);
                    user.value = copy.user;
                    authData.value = copy.auth;
                    noteRestoredFromCopy();
                }
            }
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Failed to load user data';
            console.error('Error loading user from DB:', err);
        } finally {
            isLoading.value = false;
        }
    }

    async function saveAuthData(data: AuthData) {
        try {
            await replaceRow(db.auth, data);
            authData.value = data;
            keepSessionCopy(user.value, data);
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Failed to save auth data';
            console.error('Error saving auth data:', err);
            throw err;
        }
    }

    async function saveUserData(data: UserData) {
        try {
            await replaceRow(db.users, data);
            user.value = data;
            keepSessionCopy(data, authData.value);
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Failed to save user data';
            console.error('Error saving user data:', err);
            throw err;
        }
    }

    async function setUser(
        userData: UserData,
        tokens: {
            accessToken: string;
            refreshToken: string;
            expiresAt: number;
            refreshExpiresAt?: number;
        },
    ) {
        try {
            await saveUserData(userData);
            await saveAuthData({
                id: 'current',
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
                expiresAt: tokens.expiresAt,
                ...(tokens.refreshExpiresAt ? { refreshExpiresAt: tokens.refreshExpiresAt } : {}),
            });
            sessionExpired.value = false;
        } catch (err) {
            console.error('Error setting user:', err);
            throw err;
        }
    }

    async function updateUserRole(role: string) {
        if (!user.value) return;

        const updatedUser = {
            ...user.value,
            role,
            activated: role === 'activated',
        };

        await saveUserData(updatedUser);
    }

    /** Change some of the signed-in user's fields, keeping the rest. */
    async function patchUser(patch: Partial<Omit<UserData, 'id'>>) {
        if (!user.value) return;
        await saveUserData({ ...user.value, ...patch });
    }

    async function updateTokens(
        accessToken: string,
        refreshToken: string,
        expiresAt: number,
        refreshExpiresAt?: number,
    ) {
        if (!authData.value) return;

        // A renewal at Directus' own route says nothing about the session's end;
        // the one known so far is then a lower bound and stays.
        const end = refreshExpiresAt ?? authData.value.refreshExpiresAt;
        await saveAuthData({
            id: 'current',
            accessToken,
            refreshToken,
            expiresAt,
            ...(end ? { refreshExpiresAt: end } : {}),
        });
    }

    /**
     * Take up tokens another tab of the app has renewed. The tabs share the database
     * but not this store, and Directus takes a refresh token back the moment it is
     * used, so a tab going by its own copy would present a dead one and be told the
     * session is over.
     *
     * @returns whether there was a newer pair to take up
     */
    async function adoptStoredTokens(): Promise<boolean> {
        const [stored] = await db.auth.toArray();
        if (!stored || !authData.value) return false;
        if (stored.refreshToken === authData.value.refreshToken) return false;
        authData.value = stored;
        return true;
    }

    function setDevSkipAuth(skip: boolean) {
        devSkipAuth.value = skip;
    }

    /**
     * End the session in memory, and leave everything else on the device alone.
     *
     * The counterpart to `clearSessionData()` in the error handler: that drops the
     * persisted tokens, this drops the copies the UI reads off. Songs, playlists,
     * favourites and preferences stay — an expired or rotated-away token says
     * nothing about the account, and the downloaded Gesangbuch has to outlive it.
     * Without this the store would keep reporting a session that no longer exists
     * and the UI would go on offering server features that cannot work.
     *
     * Idempotent, and that matters: a sync fires its requests in batches, so a
     * session dying mid-download gets rejected several times over. Only the first
     * rejection has anything to end — and only it should raise the notice.
     */
    function endSession() {
        if (!user.value && !authData.value) return;

        user.value = null;
        authData.value = null;
        sessionExpired.value = true;
    }

    /** The shell has told the reader their session ended; do not tell them twice. */
    function acknowledgeSessionExpired() {
        sessionExpired.value = false;
    }

    async function logout() {
        try {
            isLoading.value = true;
            error.value = null;

            // Clear IndexedDB, and the copy beside it
            forgetSessionCopy();
            await db.auth.clear();
            await db.users.clear();

            // Clear reactive state. Leaving on purpose is not an expiry, so the
            // "Sitzung abgelaufen" notice must not fire behind the logout.
            user.value = null;
            authData.value = null;
            sessionExpired.value = false;
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Failed to logout';
            console.error('Error during logout:', err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // Initialize store on creation - expose promise for router guard
    const initPromise = loadUserFromDB();

    return {
        // State
        user,
        authData,
        isLoading,
        error,
        sessionExpired,

        // Computed
        isLoggedIn,
        isActivated,
        isTokenExpired,
        isPastGrace,

        // Dev-only, in-memory
        devSkipAuth,

        // Actions
        loadUserFromDB,
        setUser,
        updateUserRole,
        patchUser,
        updateTokens,
        adoptStoredTokens,
        setDevSkipAuth,
        endSession,
        acknowledgeSessionExpired,
        logout,

        // Initialization promise
        initPromise,
    };
});
