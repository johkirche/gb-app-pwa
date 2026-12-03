import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/db';
import { resetDb } from '@/db/testing';

import { useUserStore } from './user';

/**
 * The user and the tokens are each one row, replaced whole on every change. It
 * used to be a clear and then an add, two transactions: a page that ended
 * between them — a tab closed, or a phone putting the app away while the
 * profile came in — left the table empty, and the next start had tokens without
 * a user, which reads as signed out. Here the add fails as the page's end would
 * have cut it off, and the row it was to replace has to still be there.
 */

const MINUTE = 60 * 1000;

const ERIKA = {
    id: 'user-1',
    email: 'erika@example.invalid',
    firstName: 'Erika',
    role: 'activated',
    activated: true,
};

async function signedIn() {
    const store = useUserStore();
    await store.initPromise;
    await store.setUser(ERIKA, {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        expiresAt: Date.now() + 15 * MINUTE,
    });
    return store;
}

describe('the user and the tokens, replaced', () => {
    beforeEach(async () => {
        await resetDb();
        setActivePinia(createPinia());
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('keeps the user when the new one never gets written', async () => {
        const store = await signedIn();
        vi.spyOn(db.users, 'add').mockRejectedValueOnce(new Error('the page ended'));

        await expect(store.patchUser({ gemeinde: 'bremen' })).rejects.toThrow('the page ended');

        expect(await db.users.toArray()).toEqual([ERIKA]);
    });

    it('keeps the tokens when the renewed ones never get written', async () => {
        const store = await signedIn();
        vi.spyOn(db.auth, 'add').mockRejectedValueOnce(new Error('the page ended'));

        await expect(
            store.updateTokens('access-2', 'refresh-2', Date.now() + 15 * MINUTE),
        ).rejects.toThrow('the page ended');

        expect((await db.auth.toArray()).map((row) => row.refreshToken)).toEqual(['refresh-1']);
    });

    it('still replaces the row when nothing goes wrong', async () => {
        const store = await signedIn();

        await store.patchUser({ gemeinde: 'bremen' });
        await store.updateTokens('access-2', 'refresh-2', Date.now() + 15 * MINUTE);

        expect(await db.users.toArray()).toEqual([{ ...ERIKA, gemeinde: 'bremen' }]);
        expect((await db.auth.toArray()).map((row) => row.refreshToken)).toEqual(['refresh-2']);
    });
});
