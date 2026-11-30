# Repo conventions

## Git

**Never squash commits.** Not when merging a branch, not when landing work on `dev` or
`main`, not to "tidy up" a series. Every commit that was written stays its own commit.

Squashing has already cost this repo real pain: `main` carries two squashed commits
(`4f2269f`, `7173797`) that reproduce eleven commits still living on `dev`. The trees are
byte-identical, but git no longer knows that — so any branch cut from `main` collides with
`dev` across the whole view layer in conflicts that are pure history artefacts, with the
"correct" resolution already sitting in both sides.

Merge or rebase, keep the individual commits, and let the history stay honest about what
happened.

## Readability

The app is read in a pew, at arm's length, often by someone who needs the page
larger than the person who wrote it does. Four rules follow from that.
`src/theme/readability.spec.ts` (runs with `pnpm test:unit`) fails if any of
them is broken in the source.

**Never lock the viewport.** No `user-scalable=no`, no `maximum-scale`. Pinch is
the floor under everything else; the app's own Größe is the comfortable path,
not a replacement.

**Never lock the orientation.** The manifest (`src/config/pwaManifest.ts`) sets
no `orientation`. Sideways is how a narrow screen gets long verse lines, and
every page already lays out at any width.

**Set type in rem, never px.** One control — Größe, in Einstellungen and in the
song menu — is the whole app's size. It reaches the type through
`--page-scale` → `--app-scale` → the root `font-size` in `src/theme/main.css`,
so every rem in the codebase moves with it and every px ignores it. The same
goes for icons and badges that sit with type: size them in rem, or they stay
put while their label grows.

There are three deliberate exceptions, each commented where it stands: two SVG
previews, where px is a user unit inside the viewBox, and the A–Z index rail,
which is aimed at rather than read and must fit the viewport's height.

**A new page scales, or it isn't finished.** Anything measured in px stays
where it is, which is right for device geometry (`--page-col-max`,
`--notation-max`, the phone frame in the dev preview) and wrong for anything
the reader reads.

Stating the type in rem is only half of it: the layout then has to survive the
type getting bigger. `tests/e2e/readability-scale.spec.ts` walks the shell at
50%, 100% and 200% and fails on anything that leaves the side of a 390px phone
— which is how the Einstellungen overview was caught truncating its summaries
into the void. It walks it three times over — Chromium, Firefox and WebKit —
because a rem is only as good as the engine laying it out, and WebKit is not
Safari's alone: every browser on iOS is WebKit underneath, Chrome included.
Playwright starts the dev server itself (port 8100, reusing one that is
already up), so the run is one command:

```sh
pnpm exec playwright install   # once per clone: the three engines
pnpm test:e2e                  # --ui to step through it
pnpm test:e2e --project=webkit # or narrow it to the engine that failed
```

Add a new page to that spec. The usual cause of a failure is a flex or grid
item without `min-w-0`: neither will shrink below its content's min-content
width, and a `truncate`d line's min-content is the whole unbroken string.

## End-to-end tests

The suite runs on Playwright, on all three engines, against a dev server it
starts itself:

```sh
pnpm test:e2e                  # --ui to step through, --project=webkit to narrow
```

Eleven specs, and they divide by what they need behind them:

- `public-pages.spec.ts` — the `access: 'public'` routes, with **no recording
  and no session**, which is the point: each has to work for someone who cannot
  get in. It fails if one of them starts reaching off-origin to render.
- `readability-scale.spec.ts` — the shell at 50%, 100% and 200% (see above).
- `notation-bundle.spec.ts` — the reader of the notation archive
  (`src/utils/notationBundle.ts`), imported on its own into an empty page and
  handed a small synthetic archive built in Node. No recording and no session:
  only the dev server has to answer. The reader leans on what differs per engine
  — `DecompressionStream`, `Blob.stream`, the type a Blob ends up with — and the
  unit spec's Node streams say nothing about those, so all three engines read it.
- `session.spec.ts` — a session outliving its access token: an app left open past
  it, and two tabs sharing one refresh token. No recording here either. Its backend
  is a small stand-in with made-up tokens for the one rule that matters, that a
  refresh token dies the moment it is used, and the fake clock does the waiting.
  And a session the server ends: after its thirty days the book stays open
  without one for the rest of the fourteen days' grace (`services/offlineFrist`),
  before them it closes at once. Weeks go by with `setSystemTime`, not
  `fastForward`, which takes anything past 2^31 ms for a jump into the past.
- `toast.spec.ts` — a toast swiped away, by mouse on all three engines and by a
  thumb on Chromium, the only one Playwright can send a touch swipe to. No recording
  and no session: `/dev/ui` has a button that raises one.
- `sync.spec.ts` — login, onboarding and the whole download, asserting rows in
  IndexedDB. This is the only test of `src/api/`'s queries. Which download
  depends on the recording: one taken while the archive is in the file library
  replays through it and no longer walks the per-file path, and one taken before
  has no answer for the archive's lookup, so the sync falls back as it would for
  a reader.
- `song.spec.ts`, `playlists.spec.ts`, `service-and-data.spec.ts` — the reading
  app, against a synced library.
- `offline.spec.ts` — the service worker, which every other context blocks. It
  runs against the **built** app (`support/preview.ts`, a static server over
  dist/) because the production worker and the dev one are different files with
  different manifests, so it needs `pnpm build` first and skips with a message
  if there is none. It lets the worker install, checks it stored every entry the
  build listed, then aborts all traffic — the app's own origin included — and
  asks for a hymn, engraving and all. It also fetches every entry in the
  manifest from inside the offline page, which is the only thing that covers
  the files nothing else reaches: the two 2.7 MB soundfonts load on the first
  press of play, so no walk of the app touches them. Chromium and Firefox only
  past the install: Playwright's WebKit will not let a worker answer a
  navigation it has intercepted.
- `update.spec.ts` — „Eine neue Version des Gesangbuchs ist verfügbar.", the
  path that only exists on the *second* deploy. It serves a copy of dist/ it
  owns and rewrites `sw.js` underneath the browser, which is all a deploy is
  from the worker's side. Each version appends a marker that answers to a
  message, so "did the new worker take over?" is asked rather than inferred.
  All three engines — it never cuts the network, so WebKit is fine here. Needs
  `pnpm build` too, and no backend at all: the worker registers on mount and
  the toast is in App.vue, so the start page is enough. Last, it spoils the
  page the worker cached so that it names a script the server does not have,
  which is what a deploy still spreading did to a Pixel (2026-11-18): black,
  for good. The guard in index.html has to bring the app back in one reload.
  Chromium and Firefox only, for WebKit's worker cannot answer the navigation.

A spec that needs the book calls `openLibrary()` once in `beforeAll` and shares
it (`test.describe.configure({ mode: 'serial' })`), because syncing per test
would cost five seconds each to re-watch what `sync.spec.ts` already asserts.
Anything that marks, favourites or creates puts it back afterwards, so the
shared library is left as the next test expects it.

Two things that will bite when adding a spec. Reach a tab with `openTab()`,
never by pressing the tab bar: a hymn, a playlist and a settings section are all
top-level routes with no bar on them, so a test that just finished something is
never standing where it could press one. And scope text assertions to `main` —
the desktop sidebar is in the document at phone widths too, hidden, and
`getByText('Favoriten').first()` will happily find its link instead of the page.

**The backend is recorded, not faked.** The app talks to a handful of things —
a GraphQL endpoint, the way in (the register extension's `/login`, `/sitzung`,
`/code` … and Directus' own auth routes), `/files` to find the notation archive
and the Bibelstellen by name, `/assets/<id>` for those and for the two
notation files a song carries, `/users/me` for the reader's own profile,
`/items/gemeinde` for the list onboarding offers, and `/items/app_liste`,
`/items/app_liste_eintrag` and `/items/app_markierung` for the reader's lists and
marks (`src/services/userData`). A hand-built fake of that
would drift from the real schema the moment someone adds a field and would go on passing while it
did. So the suite records the real traffic into a HAR and replays it: what the
tests run against is not an imitation of the backend but a photograph of it.

```sh
pnpm test:e2e:record           # once, and again whenever the schema moves
```

Recording needs a real Directus account in `.env` — `E2E_DIRECTUS_EMAIL` and
`E2E_DIRECTUS_PASSWORD`, **without** a `VITE_` prefix, because anything carrying
that prefix is inlined verbatim into the built JS and shipped to every visitor.
They are read by `playwright.config.ts` in Node and never reach the bundle.
Only the recording uses them, and it leaves the way in out of what it writes
down (`isRecordable` in `support/recorder.ts`): a replay stubs the login and the
renewal, so no password and no real token is ever written into a fixture. The
recording browser always calls itself the same device, so repeated recordings
take one of the account's four places, not a new one each.

The recording signs in with the password, past the page that says the book
comes next. Onboarding is a wizard, so the recording walks it: „Weiter" past
the Gemeinde, then the download starts on its own and the run
sits out the whole book, printing each phase as it goes. (A phone would first
wait for „Herunterladen", with the transfer size beside it; the projects are
desktops with a mouse, so that never comes up.) Then through the tour, a step per
slide, to the profile step and its „Fertig". The Gemeinde and the profile are left
empty on purpose: empty ones are saved without a request, so the recording never
writes to the account it runs as. The one write „Fertig" does make, the mark on the
account that its onboarding is done (`markOnboarded`), the recorder holds back
(`marksOnboarded` in `support/recorder.ts`): with it there, the next recording would
log in to an account that skips straight to the download, and have no wizard to walk. The user-data sync reads the account's lists, marks
and settings after the login, and writes only what was changed on the device — which
in a recording is nothing. `walkOnboarding()` in `support/library.ts` is the same walk
without the watching, for the specs that just need the book. In a replay recorded before
the sync existed, its reads are not in the recording and are aborted: the app treats
that as being offline, and the specs do not notice. Re-record to have them answered.

The recorder is our own (`tests/e2e/support/recorder.ts`), not Playwright's
`routeFromHAR`. The HAR tracer reads response bodies back out of Chromium after
the fact, and at this scale every one of the 1121 asset bodies came back empty
while the four GraphQL responses recorded fine — reproducible locally at 600
requests, in every combination of its options. Ours intercepts the request and
does the fetch itself, so the bytes are in hand before anything can evict them.
Bodies are content-addressed and gzipped on disk, so identical files are stored
once.

**The recording never gets committed.** It holds real hymn texts and engravings,
which are not ours to redistribute, so `tests/e2e/fixtures/` is git-ignored. A
clone without one reports the backend specs as skipped and says what to run —
it does not quietly pass having tested nothing.

On a replay, anything the recording cannot answer is aborted rather than let
through, so a request that would have reached the real backend fails the test
instead of turning the suite into a live integration run by accident. When
replay starts failing on requests that used to match, the schema has moved:
re-record.
