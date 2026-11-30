import { beforeEach, describe, expect, it } from 'vitest';

import {
    allowReadingUntil,
    forgetLastAccount,
    readLastAccount,
    readingWithoutSignInUntil,
    rememberLastAccount,
} from './lastAccount';

/**
 * The last account outlives its session, and with it, for a session the server
 * ended once its thirty days were up, the day the book stops opening without
 * one (services/offlineFrist).
 */

const ERIKA = { id: 'u1', email: 'erika@example.invalid', firstName: 'Erika' };
const NOW = Date.UTC(2026, 11, 20, 12);
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
    localStorage.clear();
});

describe('reading without a session', () => {
    it('is granted to the reader the device knows, until the day given', () => {
        rememberLastAccount(ERIKA);
        allowReadingUntil(NOW + 3 * DAY);

        expect(readLastAccount()).toEqual({ ...ERIKA, readUntil: NOW + 3 * DAY });
        expect(readingWithoutSignInUntil(NOW)).toBe(NOW + 3 * DAY);
    });

    it('ends on that day', () => {
        rememberLastAccount(ERIKA);
        allowReadingUntil(NOW + 3 * DAY);

        expect(readingWithoutSignInUntil(NOW + 3 * DAY)).toBeNull();
    });

    it('is granted to nobody when the device knows no reader', () => {
        allowReadingUntil(NOW + 3 * DAY);

        expect(readLastAccount()).toBeNull();
        expect(readingWithoutSignInUntil(NOW)).toBeNull();
    });

    it('goes with a new sign-in, which writes the record afresh', () => {
        rememberLastAccount(ERIKA);
        allowReadingUntil(NOW + 3 * DAY);
        rememberLastAccount(ERIKA);

        expect(readingWithoutSignInUntil(NOW)).toBeNull();
    });

    it('goes with a logout', () => {
        rememberLastAccount(ERIKA);
        allowReadingUntil(NOW + 3 * DAY);
        forgetLastAccount();

        expect(readingWithoutSignInUntil(NOW)).toBeNull();
    });
});
