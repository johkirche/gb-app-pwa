import { type Page, expect, test } from '@playwright/test';

import { NO_RECORDING, RECORDING, hasRecording } from './support/backend';
import { type LibraryFixture, openLibrary } from './support/library';

/*
 * Größe is the whole app's size, and a page that grows until it runs off the
 * side of the phone has not honoured it — it has broken under it. The unit
 * guard in src/theme/readability.spec.ts can see that the type is stated in rem;
 * only a browser can see what the type then does to the layout.
 *
 * So: walk the shell at both ends of the band and assert that nothing sticks
 * out sideways. It caught the Einstellungen overview, where a grid item would
 * not shrink under the min-content width of its own `truncate` summaries and
 * the pane's overflow-hidden cut them off mid-word.
 *
 * Run it with `pnpm test:e2e` — playwright.config.ts starts the dev server.
 */

/** Phone first: the narrowest thing the app has to survive being enlarged on. */
const VIEWPORT = { width: 390, height: 844 };
/** The same phone on its side. */
const LANDSCAPE = { width: 844, height: 390 };

/** The ends of --app-scale, plus the resting size in between. */
const SCALES = ['0.5', '1', '2'];

test.use({
    viewport: VIEWPORT,
    // The settings panes slide in from translateX(100%), so mid-transition a
    // pane is legitimately off the right edge. Reduced motion drops the slide
    // to a fade (SettingsPage.vue honours it), which leaves nothing to race:
    // what this spec measures is settled layout, not animation.
    reducedMotion: 'reduce',
    // The dev server registers the worker too, and anything it raises would come
    // up over whatever a test is about to press, then hang around while the
    // pointer rests on it. offline.spec.ts is where the worker is tested.
    serviceWorkers: 'block',
});

/** The tab bar that is on screen — the app renders a second, hidden one for ≥ lg. */
function nav(page: Page) {
    return page.locator('nav[aria-label="Hauptnavigation"]:visible');
}

/** Let the layout stop moving before measuring it. */
async function settle(page: Page) {
    await page.waitForTimeout(200);
    await page.evaluate(
        () =>
            new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
            ),
    );
}

async function setScale(page: Page, scale: string) {
    await page.evaluate((value) => {
        document.documentElement.style.setProperty('--page-scale', value);
    }, scale);
    await settle(page);
}

/** Everything whose box leaves the viewport to the left or the right. */
async function overflowingAt(page: Page, where: string, scale: string) {
    return page.evaluate(
        ({ where, scale }) => {
            const root = document.documentElement;
            const out: string[] = [];

            const sideways = root.scrollWidth - root.clientWidth;
            if (sideways > 1) {
                out.push(`${where} @${scale}: the page scrolls sideways by ${sideways}px`);
            }

            // A `truncate` line runs past its box by design and ends in an
            // ellipsis where the box does: cut short, but on purpose. So is
            // whatever sits inline inside it — a hymn's number and title are
            // two spans in the one truncated heading.
            const cutShort = (from: Element | null) => {
                for (let at = from; at; at = at.parentElement) {
                    if (getComputedStyle(at).textOverflow === 'ellipsis') return true;
                }
                return false;
            };

            const limit = root.clientWidth + 1;
            for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
                const rect = el.getBoundingClientRect();
                if (rect.width === 0 || rect.height === 0) continue;
                if (cutShort(el.parentElement)) continue;
                // A shape inside an <svg> ends at the svg's edge, however far it
                // reaches: a map closed in on one place runs past it on purpose.
                if ((el as unknown as SVGElement).ownerSVGElement) continue;
                if (rect.right > limit || rect.left < -1) {
                    const cls = (el.className || '').toString().slice(0, 60);
                    out.push(`${where} @${scale}: <${el.tagName.toLowerCase()} class="${cls}">`);
                }
            }

            // A box can stay on screen and still lose its content: a row of
            // segments that will not shrink pushes the last one out of its
            // track, well inside the phone. Whatever does not clip or scroll
            // must hold what is in it.
            for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
                if (el.clientWidth === 0) continue;
                // A field scrolls its own value, whatever its overflow says:
                // WebKit reports a long name typed into an <input> as wider
                // than the input, which is where the caret takes the reader.
                if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) continue;
                if (getComputedStyle(el).overflowX !== 'visible') continue;
                if (el.scrollWidth > el.clientWidth + 1) {
                    const cls = (el.className || '').toString().slice(0, 60);
                    out.push(
                        `${where} @${scale}: <${el.tagName.toLowerCase()} class="${cls}"> spills ${el.scrollWidth - el.clientWidth}px`,
                    );
                }
            }

            // Text can run out of a box that itself fits: one unbreakable word
            // wider than its column — „SCHUTZ/GELEIT/KRAFT/HILFE" in tracked
            // capitals — spills past the edge while every element stays put,
            // and a scroller's overflow then cuts it off mid-word.
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            const range = document.createRange();
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                if (!node.textContent?.trim()) continue;
                if (cutShort(node.parentElement)) continue;
                range.selectNodeContents(node);
                for (const rect of Array.from(range.getClientRects())) {
                    if (rect.width === 0 || rect.height === 0) continue;
                    if (rect.right > limit || rect.left < -1) {
                        out.push(
                            `${where} @${scale}: text „${node.textContent.trim().slice(0, 40)}"`,
                        );
                        break;
                    }
                }
            }
            return [...new Set(out)];
        },
        { where, scale },
    );
}

async function expectNoOverflow(page: Page, where: string) {
    for (const scale of SCALES) {
        await setScale(page, scale);
        expect(await overflowingAt(page, where, scale), `${where} at ${scale}`).toEqual([]);
    }
    await setScale(page, '1');
}

test.describe('the app at every size it offers', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/anmelden');
        // The app has no content until it is synced; the dev skip is what gets
        // the shell on screen, which is what this spec is about.
        await page.getByRole('button', { name: /^Überspringen/ }).click({ timeout: 20_000 });
        await expect(nav(page)).toBeVisible({ timeout: 20_000 });
        // A fallback face is a different set of widths than the real one.
        await page.evaluate(() => document.fonts.ready);
    });

    test('keeps the tabs inside the phone', async ({ page }) => {
        await expectNoOverflow(page, 'Lieder');

        for (const tab of ['Playlisten', 'Einstellungen']) {
            const link = nav(page).getByRole('link', { name: tab });
            await link.click();
            await expect(link).toHaveAttribute('aria-current', 'page');
            await expectNoOverflow(page, tab);
        }
    });

    // „Lesen“, the phone's one place for what is read, and both pages it
    // lists: the Gebet — the Vaterunser in lines, the psalm in numbered
    // verses — and the Bible before it is set up, asking for a translation.
    // Both ship with the app, so the dev skip is all they need.
    test('keeps Lesen and what it lists inside the phone', async ({ page }) => {
        const lesen = nav(page).getByRole('link', { name: 'Lesen' });
        const main = page.locator('main');
        const back = page.getByRole('button', { name: 'Zurück' });

        await lesen.click();
        await expect(lesen).toHaveAttribute('aria-current', 'page');
        await expectNoOverflow(page, 'Lesen');

        await main.getByRole('link', { name: /^Gebet/ }).click();
        await expect(page.getByRole('heading', { name: 'Vaterunser' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Psalm 1' })).toBeVisible();
        // Behind „Lesen“, and still under it.
        await expect(lesen).toHaveAttribute('aria-current', 'page');
        await settle(page);
        await expectNoOverflow(page, 'Lesen/Gebet');

        await back.click();
        await main.getByRole('link', { name: /^Bibel/ }).click();
        await expect(
            page.getByRole('heading', { name: 'Welche Bibel möchten Sie lesen?' }),
        ).toBeVisible();
        await expect(lesen).toHaveAttribute('aria-current', 'page');
        await settle(page);
        await expectNoOverflow(page, 'Lesen/Bibel (Wahl)');
    });

    // The search row and the options popover hanging off it — „Titel + Text"
    // is the longest label in the shell that looks unbreakable. Both are only
    // on screen while searching, so the tab walk above never reaches them.
    test('keeps the open search and its options inside the phone', async ({ page }) => {
        await page.getByRole('button', { name: 'Suchen' }).click();
        await expect(page.getByPlaceholder('Suchen...')).toBeVisible();
        await settle(page);
        await expectNoOverflow(page, 'Lieder/Suche');

        await page.getByRole('button', { name: 'Suchoptionen' }).click();
        await expect(page.getByRole('group', { name: 'Suchbereich' })).toBeVisible();
        await settle(page);
        await expectNoOverflow(page, 'Lieder/Suchoptionen');
    });

    test('keeps every Einstellungen section inside the phone', async ({ page }) => {
        // Every section at three sizes, each measured over the whole DOM. Alone
        // that fits the default budget; WebKit in a full run's load does not.
        test.slow();
        await nav(page).getByRole('link', { name: 'Einstellungen' }).click();

        // The overview's rows are the only buttons in the pane; the one in the
        // header is the way back out of a section.
        const rows = page.locator('main section button');
        const back = page.getByRole('button', { name: 'Zurück zur Übersicht' });

        // Read the sections off the page rather than listing them here, so one
        // added later is walked without anyone remembering to add it.
        const titles = await rows.evaluateAll((buttons) =>
            buttons.map((button) => button.querySelector('p')?.textContent?.trim() ?? ''),
        );
        expect(titles.length, 'the Einstellungen overview lists no sections').toBeGreaterThan(0);

        for (const [index, title] of titles.entries()) {
            // Both panes are in the DOM while one is leaving; wait for the
            // overview to be alone again before counting rows off it.
            await expect(rows).toHaveCount(titles.length);
            await rows.nth(index).click();
            await expect(back).toBeVisible();
            await settle(page);

            await expectNoOverflow(page, `Einstellungen/${title}`);

            await back.click();
            await expect(back).toBeHidden();
            await settle(page);
        }
    });

    // Meine Stellen full, and the Bibel tab's short lists leading to it. The
    // dev tool's demo data is a reader's worth of marks; the Bible ships with
    // the app, so none of this needs the recording. Each test has a context of
    // its own, so what is seeded here is gone with it.
    test('keeps Meine Stellen inside the phone', async ({ page }) => {
        // Walked to, not gone to: a reload would forget the dev skip.
        await nav(page).getByRole('link', { name: 'Einstellungen' }).click();
        await page.locator('main section button').filter({ hasText: 'Bibel' }).click();
        // The Bible is set up by picking a translation.
        await page.getByRole('radio', { name: /^Luther/ }).click();
        await page.locator('main').getByText('Funktionen', { exact: true }).click();
        await page.getByRole('button', { name: 'Demodaten einfüllen' }).click();
        await expect(page.getByText(/^Fertig\./)).toBeVisible({ timeout: 20_000 });

        // A phone reaches it through „Lesen“, which it shares with the Gebet.
        await nav(page).getByRole('link', { name: 'Lesen' }).click();
        await page
            .locator('main')
            .getByRole('link', { name: /^Bibel/ })
            .click();
        const more = page.locator('main').getByRole('link', { name: /^Alle \d+ anzeigen/ });
        await expect(more.first()).toBeVisible({ timeout: 20_000 });
        await expectNoOverflow(page, 'Bibel');

        // Markierungen: the colour chips, and a passage joined into one row.
        await more.first().click();
        await page.getByRole('button', { name: 'Markierungen', exact: true }).click();
        const passage = page.locator('main').getByText('Psalm 23,1-3');
        await expect(passage).toBeVisible();
        await settle(page);
        await expectNoOverflow(page, 'Meine Stellen');

        await page.getByRole('button', { name: 'Auswählen' }).click();
        await passage.click();
        await expect(page.getByText('1 ausgewählt')).toBeVisible();
        await settle(page);
        await expectNoOverflow(page, 'Meine Stellen/Auswählen');
    });
});

/*
 * The pages that only exist with the book in them. The walk above runs on an
 * empty library, so the Liederliste it sees has no rows, no Lied der Woche and
 * no hymn to open — and every one of those had broken at 200%: the card stood
 * its title one word to a line beside the number, the rows gave the title a
 * quarter of the phone, and the song menu, 20rem wide, ran off the side.
 *
 * Nothing here sticking out is not enough for the list: a column squeezed to a
 * word a line fits perfectly well. So it also asks that the title keep a
 * reading measure — the share of the phone it had before Größe was found to
 * take it away was 25%.
 */
test.describe('the book at every size it offers', () => {
    test.skip(!RECORDING && !hasRecording, NO_RECORDING);
    test.describe.configure({ mode: 'serial' });

    let lib: LibraryFixture;
    let page: Page;

    test.beforeAll(async ({ browserName, baseURL }) => {
        test.setTimeout(240_000);
        lib = await openLibrary(browserName, baseURL!);
        page = lib.page;
        await page.setViewportSize(VIEWPORT);
    });

    test.afterAll(async () => {
        await lib?.close();
    });

    test('keeps the list readable', async () => {
        await page.goto('/tabs/lieder');
        await expect(page.locator('.song-row').first()).toBeVisible({ timeout: 30_000 });
        await page.evaluate(() => document.fonts.ready);
        await expectNoOverflow(page, 'Lieder mit Buch');

        for (const scale of SCALES) {
            await setScale(page, scale);
            const titleShare = await page.evaluate(() => {
                const title = document.querySelector('.song-row button > span:nth-child(2)');
                return title!.getBoundingClientRect().width / document.documentElement.clientWidth;
            });
            expect(titleShare, `the row's title column at ${scale}`).toBeGreaterThan(0.45);
        }
        await setScale(page, '1');
    });

    test('keeps the song menu inside the phone', async () => {
        await page.goto('/tabs/lieder');
        await page.locator('.song-row button').first().click();
        await page.waitForURL(/\/(songs|lied)\//, { timeout: 30_000 });

        for (const scale of SCALES) {
            await setScale(page, scale);
            await page.getByRole('button', { name: 'Einstellungen' }).click();
            await expect(page.getByRole('slider', { name: 'Größe' })).toBeVisible();
            await settle(page);
            expect(await overflowingAt(page, 'Liedmenü', scale), `Liedmenü at ${scale}`).toEqual(
                [],
            );
            await page.keyboard.press('Escape');
            await expect(page.getByRole('slider', { name: 'Größe' })).toBeHidden();
        }
        await setScale(page, '1');
    });

    // The same phone on its side (the `short:` variant in main.css). The tab
    // bar becomes a rail down the left, the song's transport folds into one
    // row, and the song's header and transport step aside while the reader
    // scrolls on — all of which has to hold at every size too.
    test('turned sideways, keeps the shell and the song inside the phone', async () => {
        await page.setViewportSize(LANDSCAPE);
        try {
            await page.goto('/tabs/lieder');
            await expect(page.locator('.song-row').first()).toBeVisible({ timeout: 30_000 });
            const rail = await nav(page).boundingBox();
            expect(rail, 'the tabs as a rail at the left edge').not.toBeNull();
            expect(rail!.x).toBeLessThan(1);
            expect(rail!.height).toBeGreaterThan(LANDSCAPE.height - 2);
            await expectNoOverflow(page, 'Lieder quer');

            await page.locator('.song-row button').first().click();
            await page.waitForURL(/\/(songs|lied)\//, { timeout: 30_000 });
            const play = page.getByRole('button', { name: 'Wiedergabe' });
            const slider = page.getByRole('slider', { name: 'Position im Lied' });
            await expect(play).toBeVisible({ timeout: 30_000 });
            await expectNoOverflow(page, 'Lied quer');

            // One row: the slider sits beside the play button, not above it.
            const [playBox, sliderBox] = [await play.boundingBox(), await slider.boundingBox()];
            expect(
                Math.abs(playBox!.y + playBox!.height / 2 - (sliderBox!.y + sliderBox!.height / 2)),
            ).toBeLessThan(8);

            // Folded, not removed: the rows the header and the transport sit in
            // close to nothing, and the clipped bars are inert meanwhile.
            const folded = () =>
                page.evaluate(() => [
                    document.querySelector('header')!.parentElement!.getBoundingClientRect().height,
                    document.querySelector('footer')!.getBoundingClientRect().height,
                ]);
            const scroller = page.locator('main').first();
            await scroller.evaluate((el) => el.scrollBy(0, 300));
            await expect.poll(folded).toEqual([0, 0]);
            await scroller.evaluate((el) => el.scrollBy(0, -100));
            await expect.poll(async () => (await folded()).every((h) => h > 30)).toBe(true);
        } finally {
            await page.setViewportSize(VIEWPORT);
        }
    });
});

// The onboarding's tour, and its profile step: a grid of pictures that has to
// give up columns rather than room as the type grows, and a name typed in long.
// No session behind it — the dev skip again — so the backend is answered here: a folder of
// symbols with a roundel each, and nothing else. What is measured is the step.
test.describe('the onboarding at every size it offers', () => {
    test('keeps the tour and the profile step inside the phone', async ({ page }) => {
        // Every slide at three sizes: as long a walk as the Einstellungen above.
        test.slow();
        const backend = (process.env.VITE_BACKEND_URL ?? '').replace(/\/$/, '');
        const roundel =
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">' +
            '<circle cx="5" cy="5" r="5" fill="#63beeb"/></svg>';
        await page.route(`${backend}/**`, (route) => {
            const { pathname } = new URL(route.request().url());
            if (pathname === '/files') {
                return route.fulfill({
                    json: {
                        data: Array.from({ length: 32 }, (_, i) => ({
                            id: `symbol-${i + 1}`,
                            title: null,
                            filename_download: `Gesangbuch-Symbole_v06_${i + 1}_Heilige_Drei_Koenige.svg`,
                        })),
                    },
                });
            }
            if (pathname.startsWith('/assets/')) {
                return route.fulfill({ contentType: 'image/svg+xml', body: roundel });
            }
            return route.abort();
        });

        await page.goto('/anmelden');
        await page.getByRole('button', { name: /^Überspringen/ }).click({ timeout: 20_000 });
        await expect(nav(page)).toBeVisible({ timeout: 20_000 });
        // The skip lives in memory, so the way in is the router, not a reload.
        await page.evaluate(() => {
            localStorage.setItem('onboarding.schritt', '3');
            history.pushState({}, '', '/onboarding');
            dispatchEvent(new PopStateEvent('popstate'));
        });
        await expect(page.getByRole('heading', { name: 'Lieder finden' })).toBeVisible({
            timeout: 20_000,
        });
        await page.evaluate(() => document.fonts.ready);

        // The tour, each of its slides: the sketches are drawn in rem, so they
        // grow with the type, and none of them may grow past the phone. The
        // row of dots above them has one for every slide and has to survive
        // that too. The Bible's slide is measured with the longest note showing.
        // „Rechtsklick" because the projects have a mouse; it is the longer text
        // of the two a slide can have, so „Gedrückt halten" fits where it fits.
        for (const title of [
            'Lieder finden',
            'Rechtsklick',
            'Größer lesen',
            'Melodie anhören',
            'Für den Gottesdienst',
            'Bibel lesen',
        ]) {
            await expect(page.getByRole('heading', { name: title })).toBeVisible();
            if (title === 'Bibel lesen') {
                await page.getByRole('radio', { name: /Luther/ }).click();
            }
            await expectNoOverflow(page, title);
            if (title === 'Bibel lesen') {
                await page.getByRole('button', { name: 'Übersetzungen vergleichen' }).click();
                const comparison = page.getByRole('dialog', { name: /im Vergleich/ });
                await expect(comparison.getByText('Johannes 3,16')).toBeVisible();
                await expectNoOverflow(page, 'Bibelvergleich');
                await comparison.getByRole('button', { name: 'Zurück zur Auswahl' }).click();
                await expect(comparison).toHaveCount(0);
            }
            await page.getByRole('button', { name: 'Weiter' }).click();
        }

        const heading = 'Wie dürfen wir Sie nennen?';
        await expect(page.getByRole('heading', { name: heading })).toBeVisible();
        await expect(page.getByRole('radio').last().locator('img')).toBeVisible();
        await page.getByLabel('Vorname').fill('Maximiliane-Theodora');
        await page.getByLabel('Nachname').fill('Hohenzollern-Sigmaringen');
        await page.getByRole('radio').nth(5).click();
        await expect(page.getByRole('radio').nth(5)).toBeChecked();

        await expectNoOverflow(page, heading);
        await expect(page.getByRole('button', { name: 'Fertig' })).toBeVisible();
    });

    // Installing is no step of the onboarding any more: it comes before the
    // account, on the way in (see „the way in" below).

    // The Gemeinde: the map stays while the list goes by beneath it. Made-up rows,
    // the first few each at the width that tests something, a long name and a place
    // under it, and enough after them for the list to have somewhere to go.
    test('keeps the Gemeinde step inside the phone', async ({ page }) => {
        test.slow();
        const backend = (process.env.VITE_BACKEND_URL ?? '').replace(/\/$/, '');
        const rows = [
            ['Musterstadt St.-Michaels-Heim-Nord', 'Musterstadt', 13.28, 52.49],
            ['Urgemeinde Beispielsfriedensstadt', 'Trebbin an der Nuthe', 13.13, 52.24],
            ['Beispielheim', 'Beispielheim', 13.09, 52.38],
            ['Ohnekarte', 'Nirgendwo', null, null],
            ...Array.from({ length: 20 }, (_, i) => [
                `Gemeinde ${i + 1}`,
                null,
                7 + i / 3,
                48 + i / 4,
            ]),
        ].map(([name, city, longitude, latitude], i) => ({
            id: `gemeinde-${i + 1}`,
            name,
            city,
            coordinates: longitude === null ? null : { coordinates: [longitude, latitude] },
        }));
        await page.route(`${backend}/**`, (route) =>
            new URL(route.request().url()).pathname === '/items/gemeinde'
                ? route.fulfill({ json: { data: rows } })
                : route.abort(),
        );

        await page.goto('/anmelden');
        await page.getByRole('button', { name: /^Überspringen/ }).click({ timeout: 20_000 });
        await expect(nav(page)).toBeVisible({ timeout: 20_000 });
        await page.evaluate(() => {
            localStorage.setItem('onboarding.schritt', '1');
            history.pushState({}, '', '/onboarding');
            dispatchEvent(new PopStateEvent('popstate'));
        });
        const heading = 'Zu welcher Gemeinde gehören Sie?';
        await expect(page.getByRole('heading', { name: heading })).toBeVisible({
            timeout: 20_000,
        });
        const first = page.getByRole('radio', { name: /^Musterstadt/ });
        await expect(first).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expectNoOverflow(page, heading);

        const map = page.locator('.gemeinde-map');
        const label = page.locator('.gemeinde-map + p');
        const none = page.getByRole('radio', { name: 'Keine Angabe' });
        const wholeCountry = await map.getAttribute('viewBox');
        await expect(none).toBeChecked();

        // A scroll no hand made chooses nothing: it is what a screen reader causes
        // on its way down the rows.
        const main = page.locator('main');
        await main.evaluate((element) => element.scrollTo(0, 600));
        await page.waitForTimeout(200);
        await expect(none).toBeChecked();
        await expect(map).toHaveAttribute('viewBox', wholeCountry!);
        await main.evaluate((element) => element.scrollTo(0, 0));

        // Scrolled by hand to the end: the last row is chosen, on the screen, and
        // the map stands where it stood and has gone to it.
        const last = page.getByRole('radio', { name: 'Gemeinde 20' });
        await page.mouse.move(195, 500);
        // Repeated, because Firefox takes even a long wheel as a page at a time.
        await expect(async () => {
            await page.mouse.wheel(0, 1500);
            await expect(last).toBeChecked({ timeout: 300 });
        }).toPass();
        await expect(last).toBeInViewport();
        await expect(map).toBeInViewport({ ratio: 1 });
        await expect(label).toHaveText('Gemeinde 20');
        await expect.poll(() => map.getAttribute('viewBox')).not.toBe(wholeCountry);
        await expectNoOverflow(page, `${heading} (ans Ende gescrollt)`);

        // And all the way back up, to no answer and the whole country.
        await expect(async () => {
            await page.mouse.wheel(0, -1500);
            await expect(none).toBeChecked({ timeout: 300 });
        }).toPass();
        await expect.poll(() => map.getAttribute('viewBox')).toBe(wholeCountry);

        // A tapped row is chosen and stays chosen while the list brings it into
        // place, so that a nudge of the wheel afterwards goes on from that row.
        await first.click();
        await expect(first).toBeChecked();
        await expect(label).toHaveText(/^Musterstadt/);
        await page.waitForTimeout(800);
        await expect(first).toBeChecked();
        await expect(first).toBeInViewport();
        await page.mouse.wheel(0, 3);
        await page.waitForTimeout(200);
        await expect(first).toBeChecked();

        // The arrow keys choose too, and the scroll they cause does not undo it.
        const second = page.getByRole('radio', { name: /^Urgemeinde/ });
        // Held for a moment as a finger would: the radio group only takes a focus
        // for a choice while it sees the key still down.
        await first.focus();
        await page.keyboard.press('ArrowDown', { delay: 100 });
        await expect(second).toBeChecked();
        await page.waitForTimeout(800);
        await expect(second).toBeChecked();
        await expect(second).toBeInViewport();
    });
});

// The page a demo QR code lands on, in each state it can be read in, and the
// one a closed link goes on to. No library and no session behind it, which is
// the point: nobody arriving there has either. The endpoint is our own Worker,
// not the recorded backend, so it is answered here.
test.describe('the way in at every size it offers', () => {
    test('keeps the start page inside the phone', async ({ page }) => {
        await page.goto('/willkommen');
        await expect(page.getByRole('heading', { name: 'Gesangbuch', exact: true })).toBeVisible({
            timeout: 20_000,
        });
        await page.evaluate(() => document.fonts.ready);
        await expectNoOverflow(page, 'Startseite');

        // The verse at the largest the page offers, on top of the app's Größe.
        const larger = page.getByRole('button', { name: 'Schrift größer' });
        while (await larger.isEnabled()) await larger.click();
        await expectNoOverflow(page, 'Startseite, Vers am größten');

        // And every other sketch of „Was es kann", under the fold.
        const tabs = page.locator('main').getByRole('tab');
        for (const tab of (await tabs.all()).slice(1)) {
            await tab.click();
            await expectNoOverflow(page, `Startseite, ${await tab.innerText()}`);
        }
    });

    // At a desk the start page is a page of its own (LandingSpread): two pages
    // either side of a gutter, which close to one column where the reader's
    // Größe leaves the window too narrow for two. The narrowest window that
    // gets it is the desktop line itself, 64rem.
    test.describe('at the narrowest desk', () => {
        test.use({ viewport: { width: 1024, height: 768 } });

        test('keeps the start page inside the window', async ({ page }) => {
            await page.goto('/willkommen');
            const main = page.locator('main');
            const tabs = main.getByRole('tab');
            await expect(tabs.first()).toBeVisible({ timeout: 20_000 });
            await page.evaluate(() => document.fonts.ready);

            // The verse at the largest the page offers, on top of the app's Größe.
            const larger = page.getByRole('button', { name: 'Schrift größer' });
            while (await larger.isEnabled()) await larger.click();
            await expectNoOverflow(page, 'Startseite am Schreibtisch, Vers am größten');

            // And every other sketch the showcase can turn to.
            for (const tab of (await tabs.all()).slice(1)) {
                await tab.click();
                await expectNoOverflow(
                    page,
                    `Startseite am Schreibtisch, ${await tab.innerText()}`,
                );
            }
        });

        // The rest of the way in shares the start page's frame at a desk, with
        // its stages named on the left page (WayInFrame). The onboarding is in it
        // too, but it needs a session; these three do not.
        // Each waits for what says the page has settled: the install page asks
        // the browser first, under a spinner whose turning box would be measured.
        for (const [path, settled, where] of [
            ['/anmelden', 'Code senden', 'Anmeldung'],
            ['/installieren', 'Die App scheint bereits installiert', 'Installieren'],
            ['/password-reset', 'Link senden', 'Passwort'],
        ] as const) {
            test(`keeps ${path} inside the window`, async ({ page }) => {
                await page.goto(path);
                const main = page.locator('main');
                await expect(main.getByText(settled)).toBeVisible({ timeout: 20_000 });
                await expect(
                    main.getByRole('heading', { name: 'Der Weg ins Gesangbuch' }),
                ).toBeVisible();
                await page.evaluate(() => document.fonts.ready);
                await expectNoOverflow(page, `${where} am Schreibtisch`);
            });
        }
    });

    // The install page as a browser without an install prompt gets it: the notice,
    // and under it the steps. The dev button brings up the other devices' steps,
    // and an installation turns it into the way across to the app.
    test('keeps the install page inside the phone', async ({ page }) => {
        await page.goto('/installieren');
        await expect(page.getByText('Die App scheint bereits installiert')).toBeVisible({
            timeout: 20_000,
        });
        await page.evaluate(() => document.fonts.ready);

        for (const [device, step] of [
            ['Auto', 'Installations-Symbol'],
            ['iOS', 'Teilen-Symbol'],
            ['Android', 'Menü-Symbol'],
            ['Desktop', 'Installations-Symbol'],
        ]) {
            const preview = page.getByRole('button', { name: /^Vorschau:/ });
            if (device !== 'Auto') await preview.click();
            await expect(preview).toHaveText(`Vorschau: ${device}`);
            await expect(page.getByText(step)).toBeVisible();
            await expect(page.getByRole('button', { name: /im Browser weiter/i })).toBeVisible();
            await expectNoOverflow(page, `Installation, ${device}`);
        }

        // And once it has been installed from the tab: the page that sends the
        // reader across to the app. The event is what Chromium raises then. As
        // Android, which is where it is met, and which says the most.
        const preview = page.getByRole('button', { name: /^Vorschau:/ });
        while ((await preview.textContent())?.trim() !== 'Vorschau: Android') {
            await preview.click();
        }
        await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
        await expect(page.getByRole('heading', { name: 'Jetzt die App öffnen' })).toBeVisible();
        await expect(page.getByText('Menü mit den drei Punkten')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Im Browser weiter' })).toBeVisible();
        await expectNoOverflow(page, 'Installation, installiert');
    });

    // Every step of the sign-in, with the register extension's answers made up:
    // a wrong code, an account on four devices, then an address without one.
    // The address and the device names are long on purpose.
    test('keeps every step of the sign-in inside the phone', async ({ page }) => {
        test.slow();
        const backend = (process.env.VITE_BACKEND_URL ?? '').replace(/\/$/, '');
        const extension = '/directus-user-register-extension';
        const refusal = (status: number, extensions: Record<string, unknown>) => ({
            status,
            json: { errors: [{ message: String(extensions.code), extensions }] },
        });
        const now = new Date().toISOString();
        const answers = [
            refusal(400, { code: 'CODE_INVALID', attempts_left: 4 }),
            refusal(409, {
                code: 'DEVICE_LIMIT',
                limit: 4,
                ticket: 'ticket',
                devices: [
                    'Android-Tablet · Samsung Internet',
                    'iPhone · Gesangbuch-App',
                    'Windows-PC · Edge',
                    'Linux-Rechner · Firefox',
                ].map((name, i) => ({
                    id: i + 1,
                    name,
                    last_seen: now,
                    signed_in: now,
                    current: false,
                })),
            }),
            {
                status: 200,
                json: { data: { result: 'needs_registration', ticket: 't', expires_in: 1800 } },
            },
        ];
        await page.route(`${backend}/**`, (route) => {
            const { pathname } = new URL(route.request().url());
            if (pathname === `${extension}/code`) {
                return route.fulfill({ json: { data: { expires_in: 900, resend_in: 30 } } });
            }
            if (pathname === `${extension}/code/pruefen`) {
                return route.fulfill(answers.shift() ?? answers[answers.length - 1]);
            }
            if (pathname === `${extension}/register`) {
                return route.fulfill(
                    refusal(400, { code: 'REGISTRATION_CODE_INVALID', attempts_left: 4 }),
                );
            }
            return route.abort();
        });

        await page.goto('/anmelden');
        await expect(page.getByRole('heading', { name: 'Anmelden', exact: true })).toBeVisible({
            timeout: 20_000,
        });
        await page.evaluate(() => document.fonts.ready);
        await page
            .getByLabel('E-Mail-Adresse')
            .fill(
                'maximiliane-theodora.hohenzollern-sigmaringen@beispielgemeinde-musterstadt.example',
            );
        await expectNoOverflow(page, 'Anmelden');

        await page.getByRole('button', { name: 'Code senden' }).click();
        await expect(page.getByRole('heading', { name: 'Code eingeben' })).toBeVisible();
        await expectNoOverflow(page, 'Code eingeben');

        const code = page.getByLabel('Sechsstelliger Code');
        await code.fill('123456');
        await expect(page.getByText('Noch 4 Versuche')).toBeVisible();
        await expectNoOverflow(page, 'Code falsch');

        await code.fill('123456');
        await expect(page.getByRole('heading', { name: /Schon auf vier Geräten/ })).toBeVisible();
        await expectNoOverflow(page, 'Geräte');

        await page.getByRole('button', { name: 'Abbrechen' }).click();
        await page.getByRole('button', { name: 'Code senden' }).click();
        await code.fill('123456');
        await expect(page.getByRole('heading', { name: 'Willkommen!' })).toBeVisible();
        // The bookmark's longest word, filled in whole the way a paste comes in:
        // it is shared out among the three fields, one word on each line.
        await page
            .getByLabel('Erstes Wort des Lizenzschlüssels')
            .fill('johannesdertaeufer-philipusderevangelist-selbstbeherrschung');
        await expect(page.getByLabel('Zweites Wort des Lizenzschlüssels')).toHaveValue(
            'philipusderevangelist',
        );
        await expect(page.getByLabel('Drittes Wort des Lizenzschlüssels')).toHaveValue(
            'selbstbeherrschung',
        );
        await expectNoOverflow(page, 'Lizenzschlüssel');

        await page.getByRole('button', { name: 'Konto anlegen' }).click();
        await expect(page.getByText('Noch 4 Versuche')).toBeVisible();
        await expectNoOverflow(page, 'Lizenzschlüssel falsch');

        await page.getByRole('button', { name: 'Zurück' }).click();
        await page.getByRole('button', { name: 'Mit Passwort anmelden' }).click();
        await expect(page.getByRole('heading', { name: 'Mit Passwort anmelden' })).toBeVisible();
        await expectNoOverflow(page, 'Mit Passwort');
    });
});

test.describe('the demo link at every size it offers', () => {
    test('keeps the welcome inside the phone while the songs load', async ({ page }) => {
        // Never answered: the welcome is what is on screen until they arrive.
        await page.route('**/api/demo/**', () => {});
        await page.goto('/demo/readability');
        const heading = 'Willkommen beim neuen Gesangbuch';
        await expect(page.getByRole('heading', { name: heading })).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.getByRole('button', { name: 'Lieder ansehen' })).toBeDisabled();
        await page.evaluate(() => document.fonts.ready);

        await expectNoOverflow(page, heading);
    });

    for (const [status, heading] of [
        [410, 'Danke fürs Ausprobieren'],
        [503, 'Lieder konnten nicht geladen werden'],
    ] as const) {
        test(`keeps „${heading}" inside the phone`, async ({ page }) => {
            await page.route('**/api/demo/**', (route) =>
                route.fulfill({ status, json: { error: String(status) } }),
            );
            await page.goto('/demo/readability');
            await expect(page.getByRole('heading', { name: heading })).toBeVisible({
                timeout: 20_000,
            });
            await page.evaluate(() => document.fonts.ready);

            await expectNoOverflow(page, heading);
        });
    }

    // From the evening after the event the demo plays (DEMO_PLAYBACK_FROM in
    // worker/demo.ts), and says so above its list. The song is one of our own
    // setting, so nothing of the book is written into the suite.
    test('keeps the note that the songs now play inside the phone', async ({ page }) => {
        await serveDemo(page, { playback: true });
        await enterDemo(page);

        const notice = 'Jetzt auch zum Anhören.';
        await expect(page.locator('main').getByText(notice)).toBeVisible({ timeout: 20_000 });
        await page.evaluate(() => document.fonts.ready);

        await expectNoOverflow(page, notice);
    });

    test("keeps a demo hymn's transport inside the phone", async ({ page }) => {
        await serveDemo(page, { playback: true });
        await enterDemo(page);
        await page.locator('main').getByText(MEASURING_SONG.titel).click();

        // The transport only stands once the sheet has rendered.
        await expect(page.getByRole('button', { name: 'Wiedergabe', exact: true })).toBeVisible({
            timeout: 20_000,
        });
        await page.evaluate(() => document.fonts.ready);
        await expectNoOverflow(page, 'demo hymn');

        // The tempo in words and nothing finer: no BPM, no Tonhöhe.
        await page.getByRole('button', { name: /^Tempo: / }).click();
        await expect(page.getByRole('button', { name: /^Normal/ })).toBeVisible();
        await expect(page.getByText('Genaues Tempo')).toHaveCount(0);
        await expect(page.getByText('Tonhöhe')).toHaveCount(0);
    });

    test('shows no transport while the demo does not play yet', async ({ page }) => {
        await serveDemo(page, { playback: false });
        await enterDemo(page);
        await expect(page.locator('main').getByText('Jetzt auch zum Anhören.')).toHaveCount(0);
        await page.locator('main').getByText(MEASURING_SONG.titel).click();

        // Rendered, and still no transport under it.
        await expect(page.locator('main svg').first()).toBeVisible({ timeout: 20_000 });
        await expect(page.getByRole('button', { name: 'Wiedergabe', exact: true })).toHaveCount(0);
    });
});

const MEASURING_XML_ID = '00000000-0000-4000-8000-0000000000aa';

/** A hymn that exists only here: two verses, one bar of melody. */
const MEASURING_SONG = {
    id: 'readability-1',
    index: 1,
    titel: 'Ein Lied zum Nachmessen',
    strophen: [
        { strophe: '1', text: 'Eine Strophe, die nur in diesem Test gesungen wird.' },
        { strophe: '2', text: 'Und eine zweite, damit es etwas zu wählen gibt.' },
    ],
    textAutoren: [],
    melodieAutoren: [],
    noten: [],
    notentextMxml: { id: MEASURING_XML_ID, filename_download: 'nachmessen.musicxml' },
    notentextSvg: null,
    kategorien: [],
};

const MEASURING_XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Melodie</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      ${['C', 'D', 'E', 'F']
          .map(
              (step) =>
                  `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>`,
          )
          .join('')}
    </measure>
  </part>
</score-partwise>`;

/** The demo endpoint (worker/demo.ts), answering for the one song above. */
async function serveDemo(page: Page, { playback }: { playback: boolean }) {
    await page.route('**/api/demo/**', (route) =>
        route.request().url().includes('/assets/')
            ? route.fulfill({ contentType: 'application/xml', body: MEASURING_XML })
            : route.fulfill({ json: { songs: [MEASURING_SONG], until: null, playback } }),
    );
}

/** Through the welcome into the demo's song list. */
async function enterDemo(page: Page) {
    await page.goto('/demo/readability');
    const enter = page.getByRole('button', { name: 'Lieder ansehen' });
    await expect(enter).toBeEnabled({ timeout: 20_000 });
    await enter.click();
    await expect(page).toHaveURL(/\/tabs\/lieder/);
}
