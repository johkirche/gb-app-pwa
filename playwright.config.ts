import { defineConfig, devices } from '@playwright/test';
import { loadEnv } from 'vite';

/*
 * The e2e suite exists to watch the shell under the reader's Größe, so it runs
 * against the dev server the app actually develops on (`pnpm dev`, port 8100 —
 * vite.config.ts pins it with strictPort). Playwright starts it itself and
 * reuses one that is already up, so `pnpm test:e2e` is the whole command.
 */
const PORT = 8100;
const baseURL = `http://localhost:${PORT}`;

/*
 * The suite reads .env the same way the app does, through Vite, so there is one
 * place the backend URL is written down. The empty prefix loads the unprefixed
 * names too: the recording run needs a real Directus account, and those must
 * *not* be VITE_ — anything with that prefix is inlined verbatim into the built
 * JS and shipped to every visitor (see .env.example).
 */
Object.assign(process.env, loadEnv('development', process.cwd(), ''));

export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: true,
    // A stray .only would quietly shrink the suite to one case in CI.
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    // Six at most, not Playwright's half of the cores. Every worker is a browser
    // against the one dev server, and on a 24-thread machine the twelve that
    // half gave were no faster than six (6.6 against 6.4 minutes for the whole
    // suite) — they only left Firefox navigations hanging past their test's
    // budget, a different few each run, until whatever came after them in a
    // serial file was skipped. At six the suite ran through.
    workers: process.env.CI ? 1 : 6,
    reporter: [['list'], ['html', { open: 'never' }]],
    use: {
        baseURL,
        // Failures here are layout failures: the trace carries the DOM and the
        // screenshots that say which box left the phone.
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
    },
    /*
     * All three engines, in one run. Between them they are every browser the
     * hymnal is opened in: Chrome, Edge, Brave, Opera and the Android WebView
     * are Chromium; Safari *and every browser on iOS* — Chrome on an iPhone
     * included — are WebKit, which on a pew full of phones is the one that
     * would otherwise go unwatched. All three ship with Playwright, so this
     * needs nothing installed on the machine and behaves the same in CI.
     *
     * Branded Chrome or Edge would be `channel: 'chrome' | 'msedge'` on a
     * fourth project. They are Chromium too, so they add codecs and a user
     * agent rather than layout — and they fail wherever that browser is not
     * installed, which is why they are not here.
     *
     * The devices give each engine its own user agent; the 390px phone the
     * spec actually measures at is its own `test.use`. Full mobile emulation
     * is deliberately not used: `isMobile` is Chromium- and WebKit-only, and
     * an overflow guard that ran differently per engine would be worth less
     * than one narrow viewport that runs identically on all three.
     */
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        // Firefox gets twice the default budget. Against the dev server every
        // module is a request of its own, and a Firefox page load among six
        // browsers took up to 14s. At 30s a different Firefox test ran out of
        // time on every full run — none on Chromium or WebKit, though WebKit
        // is no faster, perhaps because its tests come last, when the load
        // is easing — and each passed when run alone.
        // A test that runs out skips the rest of its serial file, so one slow
        // load cost five or six results. The tests watch what the app does,
        // not how fast, and a real hang still fails, a minute later.
        { name: 'firefox', use: { ...devices['Desktop Firefox'] }, timeout: 60_000 },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    ],
    webServer: {
        command: 'pnpm dev',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
    },
});
