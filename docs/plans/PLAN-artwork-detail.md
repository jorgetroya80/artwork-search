# Plan: Artwork detail page (Detail B — immersive)

- Created: 2026-12-07
- Status: **done** 2026-12-07, except the PR (approved 2026-12-07)
- Spec: [SPEC-artwork-detail.md](../specs/SPEC-artwork-detail.md) (approved 2026-12-07)

The task list lives in this file. Check off tasks here as they are done.

## Overview

Build the Detail B design as the spec describes:

- **Routing:** TanStack Router with `/`, `/?q=…` and `/artworks/$id`, the search term in the URL,
  and a server fallback so deep links survive a reload.
- **Detail page:** four new `Artwork` fields, the dark stage, facts, loading / not-found / error
  states, focus and document title, and links from result cards and the featured artwork.
- **Navigation:** a visible card count that outlives the results page, then Previous / Next on top
  of it.
- **Link variant:** "More by {artist}".
- **Docs:** README.

Spec, plan and implementation land in one PR from `feat/artwork-detail`, titled
`feat: add artwork detail page`.

## Dependency graph

```
Phase 1: routing foundation
T1 router + route tree + test helper ──┬──► T2 search term in URL
                                       │
T3 SPA fallback (nginx, Render) ───────┤  (independent)
                                       ▼
                    Checkpoint 1: existing app works on the router, deep links reload

Phase 2: detail page
T4 new Artwork fields (independent of T1) ─┐
T5 route ids + optional useArtwork ────────┼──► T6 ArtworkPage + facts ──► T7 stage + phone header
                                           │                              │
                                           │                 T8 states, focus, titles ◄┘
                                           └──► T9 links from card and featured artwork (needs T2, T6)
                                                          ▼
                    Checkpoint 2: card → detail, both layouts match, reload works

Phase 3: Previous / Next
T10 shared visible count ──► T11 neighbor lookup hook ──► T12 pager UI
                                                          ▼
                    Checkpoint 3: walk results, Back restores list, reload rule

Phase 4: link variant and docs
T13 More by artist (needs T6 only) ──► T14 README ──► Checkpoint 4: review, PR
```

T3 and T4 can start at once, in parallel with T1. T13 can start after Checkpoint 2, in parallel
with Phase 3.

## Architecture decisions

- **Code-based route tree in `src/router.ts`** (spec assumption 1). No file-based routing, no Vite
  plugin, no codegen. The module exports `createAppRouter(history?)`, so tests build the same tree
  on a memory history. Pages read params with `useParams({ from: '/artworks/$id' })`, not the route
  object, to avoid a router ↔ page import cycle. Type registration (`declare module
'@tanstack/react-router' { interface Register … }`) lives there too.
- **`@tanstack/react-router` `1.170.46`, pinned exact** like every other dependency. `1.171.0` was
  refused by the `minimumReleaseAge` supply-chain policy (published 2026-12-05); `1.170.46` is the
  newest version that passes it. Bump once 1.171 matures. Peer
  dependencies accept React 19.
- **Components read data through hooks, not route loaders.** Same as today (`useArtwork`,
  `useArtworkSearch`); loaders that block rendering are "ask first" in the spec. Neighbor prefetch
  uses `queryClient.prefetchQuery`.
- **`q` is normalized once, in the root route's `validateSearch`** (the router merges a child's
  result over the raw search, so only the root can drop a blank `q`; it returns `q: undefined`), with `normalizeSearchInput`. Every consumer
  (search page, detail page, visible count key) gets the same string, so the search cache entry
  and the visible count are shared between pages.
- **The visible count lives in the query cache**, under `rijksQueryKeys.visibleCount(params)`,
  read with `useQuery({ initialData: PAGE_SIZE, staleTime: Infinity, gcTime: Infinity })` and
  written with `queryClient.setQueryData`. It outlives the results page, is shared with the detail
  page, and disappears on reload, which is exactly spec assumption 10. No new state library, not in
  the URL.
- **Not found = API 400 or 404.** The real API answers 400 for an unknown object id (checked
  2026-12-07: `https://id.rijksmuseum.nl/999999999999` → 400), and the MSW handler already does the
  same. `isNotFoundError(error)` checks `kind === 'http'` and those statuses. Not retried (today's
  `isRetryable` already skips 4xx).
- **Ids:** `toShortId('https://id.rijksmuseum.nl/200107928')` → `'200107928'`;
  `fromShortId('200107928')` → the full id, `null` unless `^\d+$`. `useArtwork(id | null)` uses
  `skipToken` for `null`, so a bad id makes no request.
- **Focus and title are router-level.** The root route subscribes to `onResolved`: after any
  navigation except the first load it focuses `main h1` (`tabIndex={-1}`). Each page sets
  `document.title` in an effect, from the data it already has.
- **Stage colors come from existing tokens** (spec assumption 6): `bg-fg text-bg`, muted
  `text-bg-subtle`. No theme file changes.
- **The detail page uses `Layout`** with a new `hideHeaderOnPhone` prop (`max-sm:hidden` on the
  header). The phone stage bar draws its own wordmark.

## Task list

### Phase 1: Routing foundation

- [x] **T1: Router, route tree and test helper**
  - `pnpm add @tanstack/react-router@1.170.46` (see Architecture decisions for the version).
  - `src/router.ts`: root route (renders `<Outlet />`), index route `/` with `SearchPage`,
    `/artworks/$id` with a placeholder `ArtworkPage` (`<h1>` with the id), `notFoundComponent`
    inside `Layout` with a link to `/`; `scrollRestoration: true`.
  - `src/main.tsx`: `RouterProvider` inside `QueryClientProvider`. `src/App.tsx` removed (only
    rendered `SearchPage`), or kept as the provider wrapper if tests import it.
  - `src/test/render.tsx`: `renderWithRouter(path)` with a memory history and the test
    QueryClient; returns `router` for asserting `router.state.location`.
  - Acceptance: every existing test passes unchanged except for render helpers; `/unknown` shows
    the not-found page; `/artworks/200107928` shows the placeholder.
  - Verify: `pnpm lint && pnpm test && pnpm build`; `pnpm start`, open `/`, `/artworks/200107928`,
    `/x`.
  - Files: `package.json`, `pnpm-lock.yaml`, `src/router.ts`, `src/main.tsx`, `src/App.tsx`,
    `src/test/render.tsx`, `src/test/smoke.test.ts` if it imports `App`.
  - Size: M. Highest risk (new dependency, test setup), so first.

- [x] **T2: Search term in the URL (test first)**
  - Tests first in `SearchPage.test.tsx`: `/?q=Rembrandt` renders the search state; `/?q=%20`
    renders idle; submitting pushes `/?q=Rembrandt` and history back returns to idle; the input
    starts with `q`; retrying a failed search does not navigate; document title per state.
  - Root route `validateSearch` returns `{ q?: string }` via `normalizeSearchInput`.
  - Submit counts as running while the router navigates (`useRouterState` status), so a fast
    second submit is still ignored.
  - `SearchPage`: `submittedTerm` from `useSearch`, `handleSubmit` calls
    `navigate({ search: { q: term } })`; draft `useState(q ?? '')`. Focus restoration logic stays.
  - Acceptance: tests pass; reloading `/?q=Rembrandt` in the browser shows the same search.
  - Verify: `pnpm test -- src/features/search`; manual reload.
  - Files: `src/router.ts`, `src/features/search/SearchPage.tsx`,
    `src/features/search/SearchPage.test.tsx`.
  - Size: S.

- [x] **T3: SPA fallback for deep links**
  - `nginx.conf`: `location / { try_files $uri $uri/ /index.html; }` and
    `location /assets/ { try_files $uri =404; }` (no `add_header` inside, so the server-level
    headers stay).
  - `render.yaml`: `routes: [{ type: rewrite, source: /*, destination: /index.html }]`.
  - Acceptance: in the Docker image `/artworks/200107928` and `/?q=x` return 200 with
    `index.html`; `/assets/missing.js` returns 404; security headers present on both.
  - Verify: `docker build -t artwork-search . && docker run --rm -p 8080:8080 artwork-search`, then
    `curl -sI` the three URLs. Render: checked after merge (see Risks).
  - Files: `nginx.conf`, `render.yaml`.
  - Size: XS. Independent of T1/T2.

- [x] **Checkpoint 1: routing foundation** (2026-12-07: 225 tests, lines 100 %, statements
      92.4 %; Docker curls pass; JS bundle 299.5 → 374.5 kB, gzip 95.0 → 120.9 kB, +25.9 kB for the
      router)
  - `pnpm lint && pnpm test && pnpm build` pass; coverage ≥ 90 %.
  - The app looks and behaves as on `main` at `/`; search, Load more and errors unchanged.
  - Docker deep-link curls as in T3.

### Phase 2: Detail page

- [x] **T4: New `Artwork` fields (test first)**
  - No new fixture: the Night Watch has all four fields, generated objects have none. (The plan
    expected the Night Watch to lack an English description; the API has one as label text in
    `subject_of`, see spec assumption 4.)
  - Tests first in `parse.test.ts`: `pickWorkType`, `pickDescription`, `pickMaterial`,
    `pickDimensions` on the Night Watch (`painting`, its label text, `oil on canvas`,
    `379.5 × 453.5 cm`) and on small hand-made objects (other language, missing width, not cm);
    malformed input gives `null`.
  - AAT ids added to `AAT` in `constants.ts` (type of work `300435443`, label text `300048722`,
    materials `300435429`, height `300055644`, width `300055647`, cm `300379098`).
  - `Artwork` type and `fetchArtwork` gain `type`, `description`, `material`, `dimensions`.
    `makeGeneratedObject` fixtures stay valid (fields `null`).
  - Acceptance: tests pass; result cards unchanged.
  - Verify: `pnpm test -- src/api`.
  - Files: `src/api/rijksmuseum/parse.ts`, `parse.test.ts`, `constants.ts`, `types.ts`,
    `artwork.ts`, `artwork.test.ts`, `src/features/search/ArtworkCard.test.tsx`.
  - Size: M. Independent of Phase 1.

- [x] **T5: Short ids and optional `useArtwork` (test first)**
  - `src/api/rijksmuseum/ids.ts`: `toShortId`, `fromShortId`, exported from the barrel. In the API
    layer, not `features/artwork`, because the Linked Art id format is an API detail (README
    decision 1). Unit tests: round trip; `''`, `abc`, `12a`, `-1`, `1.5`, `../…` give `null`.
  - `useArtwork(id: string | null)` with `skipToken`; `isNotFoundError(error)` in `errors.ts`
    (HTTP 400 or 404); tests for both, including an unknown id answered with 400 and not retried.
  - Acceptance: `useArtwork(null)` makes no request; existing callers unchanged.
  - Verify: `pnpm test -- src/api`.
  - Files: `src/api/rijksmuseum/ids.ts`, `ids.test.ts`, `errors.ts`, `errors.test.ts`,
    `queries.ts`, `queries.test.tsx`, `index.ts`, `index.test.ts`.
  - Size: S.

- [x] **T6: `ArtworkPage` and facts (success state)**
  - Done 2026-12-07. Layout: column on phone (title, facts, description), one column with the
    description above the facts from `sm`, and a `[1fr_360px]` grid from `lg`. `formatDateRange`,
    `ArtworkImage`, `ErrorMessage` and `getErrorMessage` moved to `src/components/collection/` after
    review, so neither feature imports the other.
  - Route `/artworks/$id` gets `validateSearch` for `q` and the real `ArtworkPage` container:
    `fromShortId`, `useArtwork`, variant from `q`.
  - `ArtworkFacts`: kicker (`{Type} / {date}`, partial or none), `<h1>`, artist line, English
    description, `<dl>` in spec order with missing rows hidden, "Artists" plural, Collection
    "Rijksmuseum"; phone hides Artist and Date rows (`max-sm:hidden`) and moves description after
    the facts (order classes).
  - Tests: Night Watch shows "Painting / 1642", title, "Rembrandt van Rijn", its description,
    6 facts in order; a generated object shows no description; missing type shows date only.
  - Acceptance: tests pass; desktop body matches the `ModernDetailB` body at 1440 px.
  - Verify: `pnpm test -- src/features/artwork`; `pnpm start`, `/artworks/200107928`.
  - Files: `src/router.ts`, `src/features/artwork/ArtworkPage.tsx`, `ArtworkFacts.tsx`,
    `ArtworkFacts.test.tsx`, `ArtworkPage.test.tsx`.
  - Size: M.

- [x] **T7: Stage and phone header**
  - Done 2026-12-07. No empty pager slots yet: T12 adds the arrows beside the image, so the
    image is full width until then. Stage links get `outline-bg` focus and `bg-subtle` hover,
    because the default `accent` outline is invisible on the `fg` stage.
  - `ArtworkStage`: full-width `bg-fg text-bg` band; top row link: with `q` "Back to results: {q}"
    to `/?q=…`, without `q` "Search the collection" to `/` (icons from the design, inline SVG);
    image via `toImageUrl(…, DETAIL_IMAGE_WIDTH = 1600)`, `object-contain`, 640 px / 420 px, `alt`
    = title; "No image available" fallback; an empty pager slot on each side (filled in T12).
  - Phone stage bar: icon link (`aria-label`), wordmark link to `/`, empty right slot.
  - `Layout`: `hideHeaderOnPhone` prop; `Layout.test.tsx` covers it.
  - Tests: both link variants (text, href, accessible name); image `src` uses width 1600; no
    image text.
  - Acceptance: matches the `ModernDetailB` and `ModernDetailBMobile` stages at 1440 / 390 px
    (minus full screen).
  - Verify: `pnpm test -- src/features/artwork src/components`; headless screenshots at both
    widths.
  - Files: `src/features/artwork/ArtworkStage.tsx`, `ArtworkStage.test.tsx`,
    `src/components/layout/Layout.tsx`, `Layout.test.tsx`, `ArtworkPage.tsx`.
  - Size: M.

- [x] **T8: States, focus and document title (test first)**
  - Done 2026-12-07. `usePageHeading(isReady)` and `useDocumentTitle(title)` in
    `src/components/layout/`, used by every page. The router sets "focus pending" in
    `onBeforeNavigate` (path changed, not first load); the flag stays set until the next
    navigation, because the page leaving still renders with the new location. Not-found reuses
    `NotFoundPage` (title, message, optional `q`); the error state has its own `<h1>` ("This
    artwork could not be loaded") above `ErrorMessage`.
  - Tests first: loading shows the pulsing stage and skeleton bars with the top link already
    active; API 400 and 404 → "Artwork not found" `<h1>` with "Search the collection" (and "Back
    to results" when `q` is set); `/artworks/abc` → not found with no request; API 500 →
    `role="alert"` with Retry that refetches; after navigating from `/?q=…` to a detail page,
    focus is on the `<h1>`; first load leaves focus alone; titles per spec.
  - Root route `onResolved` subscription for focus; `document.title` effects in `SearchPage` and
    `ArtworkPage`.
  - Acceptance: tests pass; keyboard-only walk lands on the new `<h1>` each time.
  - Verify: `pnpm test`; manual keyboard check with VoiceOver on.
  - Files: `src/router.ts`, `src/features/artwork/ArtworkPage.tsx`, `ArtworkNotFound.tsx`,
    `ArtworkPage.test.tsx`, `src/features/search/SearchPage.tsx`.
  - Size: M.

- [x] **T9: Links into the detail page**
  - Done 2026-12-07. `ArtworkCard` takes a required `searchTerm`; card tests render through a new
    `renderInRouter(ui)` helper (a bare router at `/`).
  - `ArtworkCard` success state: the whole card is a router `Link` to
    `/artworks/{toShortId(id)}?q={q}` (`q` passed from `SearchResults`); `<h2>` stays inside;
    focus ring on the link. Skeleton and error cards unchanged.
  - `FeaturedArtwork`: the figure links to `/artworks/200107928` (no `q`).
  - Tests: card link href with `q`; error card has no link; featured link href; clicking a card
    opens the detail page (router location).
  - Acceptance: tests pass; existing `ArtworkCard` and `FeaturedArtwork` tests pass with markup
    updates only.
  - Verify: `pnpm test -- src/features/search`.
  - Files: `src/features/search/ArtworkCard.tsx`, `ArtworkCard.test.tsx`, `SearchResults.tsx`,
    `FeaturedArtwork.tsx`, `FeaturedArtwork.test.tsx`.
  - Size: M.

- [x] **Checkpoint 2: detail page** (2026-12-07: 275 tests, lines 99.6 %; 1440 / 390 px match
      the Detail B stages and body; `theme-1-dark` gives a light stage as accepted; Docker deep-link
      reload works; waiting for maintainer review before Phase 3)
  - `pnpm lint && pnpm test && pnpm build` pass; coverage ≥ 90 %.
  - Headless Chrome, `modern`: search "Rembrandt", click a card, compare with `ModernDetailB`
    (1440 px) and `ModernDetailBMobile` (390 px); open `/artworks/200107928` directly and compare
    the top of `ModernDetailBLink*`; one pair in `theme-1-dark`.
  - Reload of a detail URL in the Docker image works.
  - Review with the maintainer before Phase 3.

### Phase 3: Previous / Next

- [x] **T10: Visible count that outlives the results page (test first)**
  - Done 2026-12-07. Also found in the browser check: the "Back to results" link pushed a new
    entry, so the list opened at the top. Result cards now navigate with history state
    `fromResults: true` (typed in `router.ts`), and with that state the link goes back in
    history, so scroll restoration applies. T12 must carry the state on Previous / Next.
  - Tests first in `queries.test.tsx`: Load more twice, unmount the hook, mount again with the same
    input → 30 visible; a different search starts at 10; a new QueryClient (reload) starts at 10.
  - `rijksQueryKeys.visibleCount(params)`; `useVisibleBatch` reads it with `useQuery`
    (`initialData: PAGE_SIZE`, `staleTime` and `gcTime` `Infinity`) and writes with
    `setQueryData`. `useArtworkSearch` API unchanged.
  - Acceptance: tests pass; all existing `useArtworkSearch` tests pass unchanged; in the browser,
    Load more → open a card → Back to results shows the same card count and scroll position.
  - Verify: `pnpm test -- src/api`; manual check.
  - Files: `src/api/rijksmuseum/queries.ts`, `queries.test.tsx`.
  - Size: S.

- [x] **T11: Neighbor lookup (test first)**
  - Done 2026-12-07. Shape changed from the plan: `useArtworkNeighbors(q, id)` returns
    `{ status: 'pending' | 'absent' }` or `{ status: 'ready', previousId, next, loadNext,
isLoadingNext, loadNextError }`, with `next` = `link` / `more` / `end`; `loadNext()` resolves
    with the next id or `null`. Built on a new internal `useSearchList` (split out of
    `useArtworkSearch` in a refactor commit), so the detail page loads only search pages and the
    two neighbors, not every visible artwork. `renderHookWithClient` takes an optional
    `queryClient`.
  - Pure `getNeighbors(visibleIds, id)` in `pagination.ts` → `{ index, previousId, nextId }`
    (`index: -1` when absent); unit tests for first / middle / last / absent.
  - Hook `useArtworkNeighbors(q, id)` in `queries.ts`, built on `useArtworkSearch({ creator: q })`
    (shares cache and visible count): returns `previous` (`id | null`), `next` as
    `{ kind: 'link', id } | { kind: 'loadMore' } | { kind: 'pending' } | { kind: 'error', error } |
{ kind: 'end' }`, and `found`. `loadMore` re-exported for the pager. Prefetches the neighbors'
    artwork queries after success.
  - Tests with `generatedSearchHandlers(150)`: card 10 → `next.kind === 'loadMore'`; after
    `loadMore` card 11 is the next link and the visible count is 20; card 100 → loading the next
    API page shows `pending`, then link; MSW 500 on that page → `error`; last of 150 → `end`;
    fresh client with an id at position 25 → `found: false`.
  - Acceptance: tests pass.
  - Verify: `pnpm test -- src/api`.
  - Files: `src/api/rijksmuseum/pagination.ts`, `pagination.test.ts`, `queries.ts`,
    `queries.test.tsx`, `index.ts`.
  - Size: M.

- [x] **T12: Pager UI**
  - Done 2026-12-07. Disabled controls are `<button aria-disabled="true">` (focusable, announced
    as dimmed). Previous / Next navigate with history state `keepFocus: true`, and the router
    then skips the move to `<h1>`, so keyboard users can press Next again without tabbing back.
    The stage takes `previousControl` / `nextControl` slots; the page builds them.
  - `ArtworkPager` with two looks: desktop 56 px square arrow links in the stage slots
    (`aria-label` "Previous artwork" / "Next artwork"), phone sticky bottom
    `<nav aria-label="Browse results">` with "Previous" / "Next". Disabled = non-link with
    `aria-disabled="true"`, muted, same size. Next `loadMore` → call `loadMore`, then navigate to
    the new next id with `replace: true`; `pending` → `aria-busy`; `error` → disabled plus the
    Load more error text under the pager. Rendered only with `q` and `found`.
  - Tests: Previous disabled on the first card; Next on card 1 opens card 2 with `q` kept and
    history length unchanged (replace); Next on card 10 → Back to results shows 20 cards; hidden
    without `q`; hidden after a "reload" (fresh client) for a card past the first batch.
  - Acceptance: tests pass; matches the pager in `ModernDetailB` / `ModernDetailBMobile`.
  - Verify: `pnpm test -- src/features/artwork`; headless screenshots at 1440 / 390 px.
  - Files: `src/features/artwork/ArtworkPager.tsx`, `ArtworkPager.test.tsx`, `ArtworkStage.tsx`,
    `ArtworkPage.tsx`.
  - Size: M.

- [x] **Checkpoint 3: Previous / Next** (2026-12-07: 300 tests, lines 99.6 %; browser: card 9
      → Next ×3 grows the list to 20, Back to results restores scroll; browser Back leaves the
      detail page in one step; reload on a card past the first batch hides Previous / Next and Back
      shows 10 cards; focus stays on Next across the link / button swap (fixed in `ee73f42`);
      JS gzip 126.8 kB)
  - `pnpm lint && pnpm test && pnpm build` pass; coverage ≥ 90 %.
  - Browser: search "Rembrandt", open card 9, Next three times (list grows to 20), Back to results
    shows 20 cards at the old scroll position; browser Back leaves the detail page in one step.
  - Reload on card 15's URL: Previous / Next hidden; Back to results shows 10 cards.
  - Keyboard-only walk: card → detail → Next → Back.

### Phase 4: Link variant and docs

- [x] **T13: More by artist (test first)**
  - Done 2026-12-07. New `useSearchPreview(input, { limit, excludeId })` in the API layer instead
    of `useArtworkSearch`, so the section loads 4 artworks, not 10. Cards are a small `WorkCard`
    (image, title, date), not `ArtworkCard`: no artist line, and no `fromResults` state, so Back
    from such a card opens the artist's results as a new page. Tests use a hand-made search
    response (Night Watch first, then generated works) instead of a new real fixture.
  - Tests first: without `q`, Night Watch shows "More by Rembrandt van Rijn" with up to 4 items,
    the current artwork excluded, each linking to `/artworks/{id}?q=Rembrandt%20van%20Rijn`; "See
    all works by Rembrandt van Rijn" links to `/?q=…`; with `q` the section is absent; search 500
    → section absent, no alert; artwork without artists → absent; skeleton cards while loading.
  - `MoreByArtist` uses `useArtworkSearch({ creator: artists[0] })`, first batch, filter, take 4;
    items 3–4 `max-sm:hidden`; card look reused from `ArtworkCard` (extract a shared presentational
    piece only if the duplication is real).
  - MSW: add a search fixture key for `creator=Rembrandt van Rijn` (real capture, README updated).
  - Acceptance: tests pass; matches `ModernDetailBLink` / `ModernDetailBLinkMobile`.
  - Verify: `pnpm test -- src/features/artwork`; headless screenshots at 1440 / 390 px.
  - Files: `src/features/artwork/MoreByArtist.tsx`, `MoreByArtist.test.tsx`, `ArtworkPage.tsx`,
    `src/test/msw/handlers.ts` (+ fixture and fixture README).
  - Size: M.

- [x] **T14: Update README**
  - Done 2026-12-07. Screenshot captured with headless Chrome at 1440 px, scaled to 1100 px wide.
  - **Overview:** add bullets for the detail page (large image, facts, English description),
    Previous / Next through the results, "More by {artist}", and shareable URLs (`/?q=…`,
    `/artworks/{id}`).
  - **Architecture:** diagram gets the router in the app shell (`main.tsx` with
    `RouterProvider`, `router.ts` route tree; `App.tsx` removed if T1 removed it) and a new
    `features/artwork` box (`ArtworkPage` container, `ArtworkStage`, `ArtworkFacts`,
    `ArtworkPager`, `MoreByArtist`); layer table gets the `src/features/artwork` row and the new
    app shell files.
  - **Patterns:** `ArtworkPage` is the second container; "Server state in custom hooks" adds
    `useArtworkNeighbors`.
  - **State management:** URL state (`q`, artwork id) through TanStack Router; the visible card
    count in the query cache; local `useState` only for the search draft.
  - **Architecture decisions:** new entry "10. Routing and URL state" (TanStack Router, code-based
    tree, only `q` and the id in the URL, visible count in the query cache so a reload starts
    fresh). Entry 2 ("Two-level pagination") mentions that Previous / Next reuse it.
  - **Tech stack:** add **TanStack Router 1**.
  - **Docker / Deploy:** one line each on the SPA fallback (nginx `try_files`, Render rewrite) so
    deep links reload.
  - **Known limitations:** remove "No artwork detail view"; add "Descriptions only in English;
    many objects have none", "After a reload, Previous / Next show only for the first batch of
    results", and "Full screen view: planned".
  - **Screenshot:** add `docs/images/screenshot-artwork-detail.jpg` (headless Chrome, 1440 px,
    `modern`, The Night Watch from a Rembrandt search) under the Overview.
  - Acceptance: every README statement matches the shipped behavior; links and the image path
    resolve; `pnpm exec prettier --check README.md` passes.
  - Verify: read the README against the spec's success criteria; open the rendered README on the
    PR.
  - Files: `README.md`, `docs/images/screenshot-artwork-detail.jpg`.
  - Size: S.

- [ ] **Checkpoint 4: review and PR** (2026-12-07: 309 tests, lines 99.6 %, JS gzip 127.9 kB;
      success criteria checked in the spec; push and PR wait for the maintainer)
  - Every spec success criterion checked; spec and plan statuses updated.
  - `pnpm lint && pnpm test && pnpm build` and `pnpm test:coverage` pass.
  - PR `feat: add artwork detail page` with `## What` / `## Why`, linking the spec.

## Risks and mitigations

| Risk                                                                             | Impact | Mitigation                                                                                                                       |
| -------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Router setup breaks existing tests (providers, async first render)               | High   | T1 first; one `renderWithRouter` helper; `await router.load()` before asserting; no behavior change in T1                        |
| Render rewrite not applied, or applied to `/assets/*` misses                     | Med    | Spec accepts 200 for asset misses on Render; check a deep link on the Render preview / after merge, before closing the PR's work |
| Visible count in the query cache gets garbage-collected or reset by `invalidate` | Med    | `gcTime: Infinity`, `staleTime: Infinity`; no `queryFn` that refetches; T10 tests unmount / remount                              |
| Next → `loadMore` → navigate races (neighbor id not ready yet)                   | Med    | Navigate only after `loadMore` resolves and the hook returns a link; T11 tests the `pending` path                                |
| Scroll restoration fights the focus move to `<h1>` (focus scrolls the page)      | Low    | `focus({ preventScroll: true })`; check in Checkpoint 3                                                                          |
| English description missing on some objects makes the page look empty            | Low    | Accepted by the spec; most objects have a label text (23 of 25 checked); facts and title fill the body                           |
| New dependency adds bundle weight                                                | Low    | Compare `pnpm build` output before / after T1 and note it in the PR                                                              |

## Open questions

- None blocking. The full-screen control is a later spec.
