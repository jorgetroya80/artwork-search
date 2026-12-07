# Spec: Artwork detail page (Detail B — immersive)

- Created: 2026-12-07
- Status: **implemented** 2026-12-07 (approved 2026-12-07, design version `1796636216-5f41`).
  Open: check a detail-URL reload on Render after the merge deploys.
- Plan: [PLAN-artwork-detail.md](../plans/PLAN-artwork-detail.md)
- Design: "Detalle de obra — opciones A y B" and "Detalle B — abierto desde un enlace" in the
  [design canvas](https://claude.ai/artifact/Jo81oYMj5kBCKwr9iHJuPx), version `1796636216-5f41`:
  `ModernDetailB` (1440 px), `ModernDetailBMobile` (390 px), `ModernDetailBLink` (1440 px),
  `ModernDetailBLinkMobile` (390 px). Option A (`ModernDetailA*`) is not built.
- Related: [SPEC-modern-museum.md](SPEC-modern-museum.md) (layout, tokens, fonts),
  [SPEC-artwork-search-ui.md](SPEC-artwork-search-ui.md) (search behavior),
  [SPEC-artwork-search-api.md](SPEC-artwork-search-api.md) (API layer)

## Objective

Let a visitor open one artwork from the search results and see it large, with its details. Today a
result card is a dead end: it shows a thumbnail, title, artists and date, and nothing more.

The page has two variants, chosen by how the visitor arrived:

| Variant                                       | URL                       | Top-left link           | Extra                      |
| --------------------------------------------- | ------------------------- | ----------------------- | -------------------------- |
| **From results** (`ModernDetailB*`)           | `/artworks/200107928?q=…` | "Back to results: {q}"  | Previous / Next            |
| **Opened from a link** (`ModernDetailBLink*`) | `/artworks/200107928`     | "Search the collection" | "More by {artist}" section |

User: a visitor on phone, tablet or desktop who searched for an artist, or who got a link to an
artwork from someone else.

### User stories

1. As a visitor, I click a result card and see the artwork large on a dark stage, with its title,
   artist, type, date, description and a list of facts.
2. As a visitor on the detail page, I step to the previous or next result without going back to the
   list.
3. As a visitor, I go back to the results and find the list as I left it.
4. As a visitor, I copy the URL of a detail page or a search, send it, and the receiver sees the
   same artwork or the same search.
5. As a visitor who opened a shared artwork link, I see other works by the same artist and can start
   my own search.

### Assumptions

Decisions marked "maintainer" were answered on 2026-12-07; the rest are mine. Correct any of them
before approving.

1. **Router: TanStack Router** (maintainer). Code-based route tree (no file-based routing, no
   code generation plugin), two routes. This is the first new runtime dependency since the API layer.
2. **The search term is in the URL** (maintainer): `/?q=Rembrandt`. This replaces assumption 7 of
   SPEC-modern-museum ("a reload starts from the idle state"). The boundary "Ask first: putting the
   search term in the URL; a router or artwork detail page" in that spec is answered by this one.
3. **Scope** (maintainer): detail page, Previous / Next, the opened-from-a-link variant.
   **Out:** the "Full screen" control in the design; it gets its own spec later (maintainer,
   2026-12-07). Its slot stays empty, so adding it later changes no layout.
4. **Description: English only** (maintainer). If the object has no English description, the
   paragraph is not rendered. The English text is the museum's label text in `subject_of`
   (found 2026-12-07 during T4: `referred_to_by` descriptions are Dutch only, but 23 of 25
   Rembrandt works checked have an English label). The Night Watch has one.
5. **Artwork ids in URLs are the numeric part** of the Linked Art id:
   `https://id.rijksmuseum.nl/200107928` ⇄ `/artworks/200107928`.
6. **The dark stage uses the existing theme tokens** (maintainer, 2026-12-07): background `fg`,
   text and borders `bg`, muted text and link hover `bg-subtle`, like the footer already does. No
   new tokens. In `modern` this gives the design's `#111111` stage with `#FFFFFF` text; the
   design's `#2A2A28` image box is not needed, because the image sits on the stage itself
   (`object-contain`). Other themes get their own inverted colors (a light stage in `theme-1-dark`).
7. **The image is never cropped**: `object-contain` on the stage. The design shows a placeholder
   box; artworks have every aspect ratio.
8. **"More by" items open in the from-results variant with `q` = that artist** (maintainer,
   2026-12-07), as the design's prototype links do (`ModernDetailBLink` → `ModernDetailB`). So Back
   and Previous / Next then walk the artist's works.
9. **Previous / Next walk the results list the visitor sees**, in grid order. Next past the last
   visible card shows one more batch, exactly like Load more (maintainer, 2026-12-07).
10. **A reload starts the list fresh** (maintainer, 2026-12-07). After a reload of a detail URL, Back
    to results and Load more run the search again and show the first batch; the list is not rebuilt
    to reach the artwork.
11. UI copy stays English, as today.

## Design

### Routes

| Path            | Search params | Shows                                                              |
| --------------- | ------------- | ------------------------------------------------------------------ |
| `/`             | none          | Search page, idle state (hero, featured artwork)                   |
| `/`             | `q` (string)  | Search page, search state for `q`                                  |
| `/artworks/$id` | `q` optional  | Detail page; with `q`: from-results variant, without: link variant |
| anything else   |               | Not-found page inside `Layout`, with a link to `/`                 |

- `q` is validated with the route's `validateSearch`: trimmed and whitespace-collapsed through
  `normalizeSearchInput`; empty or blank `q` is dropped (`/?q=%20` behaves like `/`).
- `$id` must match `^\d+$`. Anything else renders the not-found state without an API request.
- **Submitting a search navigates** to `/?q={term}` (push, so the browser Back button returns to
  the previous search or the idle page). `SearchPage` reads the submitted term from the URL instead
  of `useState`. The draft input starts from `q` on load. Retrying a failed search with the same
  term keeps its current behavior (`search.retry()`), no navigation.
- Featured artwork and result cards become links (see "Links into the detail page").
- **Document title:** `/` → "Artwork Search"; `/?q=X` → "X — Artwork Search"; detail →
  "{title} — Artwork Search" once loaded.
- **Focus on navigation:** after a route change, focus moves to the page's `<h1>` (`tabIndex={-1}`,
  no visible outline on that heading), so screen reader users hear the new page. On the first load
  focus is left alone.
- **Scroll:** TanStack Router scroll restoration on. A new detail page starts at the top; Back to
  results restores the previous scroll position.

### Hosting: deep links

Both servers must return `index.html` for app paths, or a reload of `/artworks/200107928` is a 404.

- `nginx.conf`: `location / { try_files $uri $uri/ /index.html; }`, plus
  `location /assets/ { try_files $uri =404; }` so a missing hashed file is still a real 404.
- `render.yaml`: a `routes` rewrite `/*` → `/index.html` (Render applies it only when no file
  matches). A missing `/assets/` file then gets `index.html` with status 200; accepted, Render
  has no way to exclude a prefix from a rewrite.
- Unknown app paths return 200 with the in-app not-found page. `public/404.html` stays for nginx
  asset misses.

### Detail page layout, desktop (`ModernDetailB`, `ModernDetailBLink`)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ■ ARTWORK SEARCH                                                        │ Layout header (sticky)
├──────────────────────────────────────────────────────────────────────────┤ ─ dark stage (fg bg) ─
│ ← BACK TO RESULTS: REMBRANDT                                            │ mono 13px uppercase
│ ┌──┐ ┌────────────────────────────────────────────────────────────┐ ┌──┐ │
│ │ ←│ │                                                            │ │→ │ │ 56px square links,
│ └──┘ │                 artwork image, 640px tall                  │ └──┘ │ 2px border (bg color)
│      └────────────────────────────────────────────────────────────┘      │
├──────────────────────────────────────────────────────────────────────────┤ ─ light (bg) ─
│ ■ PAINTING / 1642                        ┏━━━━━━━━━━━━━┳━━━━━━━━━━━━━┓ │
│ The Night                                ┃ ARTIST      ┃ DATE        ┃ │ <dl>, 2 columns
│ Watch                                    ┃ Rembrandt…  ┃ 1642        ┃ │
│ Rembrandt van Rijn                       ┃ MATERIAL    ┃ DIMENSIONS  ┃ │
│ Description paragraph, max 62ch          ┃ …           ┃ …           ┃ │
├──────────────────────────────────────────────────────────────────────────┤
│ MORE BY REMBRANDT VAN RIJN                    SEE ALL WORKS BY … →      │ link variant only
│ [card] [card] [card] [card]                                              │
├──────────────────────────────────────────────────────────────────────────┤
│ Collection data and images: Rijksmuseum                   Artwork Search │ Layout footer
└──────────────────────────────────────────────────────────────────────────┘
```

| Part          | Desktop                                                                                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header        | Existing `Layout` header, sticky, no toolbar                                                                                                                                        |
| Stage         | Full-width `fg` background; inner `max-w-[1360px]`, padding 20 px top, 24 px sides, 40 px bottom, gap 20 px                                                                         |
| Stage top row | Left: back link or "Search the collection" (icon + mono 13 px uppercase, 0.06em, min 44 px tall). Right: empty (full screen is out of scope)                                        |
| Image row     | Prev link, image box (`flex: 1`, 640 px tall), Next link; gap 24 px. Link variant: image only, full width                                                                           |
| Body          | `max-w-[1360px]`, padding 56 px top, 24 px sides, 96 px bottom (88 px in link variant); wrapping row, gap 48 × 64 px                                                                |
| Text column   | `flex: 999 1 520px`, gap 24 px: kicker, `<h1>`, artist, description                                                                                                                 |
| Kicker        | `mark` square 10 px + "{Type} / {date}", mono 13 px uppercase                                                                                                                       |
| `<h1>`        | Weight 800, stretch 112%, `clamp(48px, 6vw, 96px)`, line-height 0.9, tracking -0.035em, `overflow-wrap: break-word`                                                                 |
| Artist        | 24 px, weight 500                                                                                                                                                                   |
| Description   | `max-w-[62ch]`, `fg-muted`                                                                                                                                                          |
| Facts `<dl>`  | `flex: 1 1 360px`, 2-column grid, 2 px `fg` top rule; each item 1 px `fg` bottom rule, padding 16 px 16 px 16 px 0; `<dt>` mono 12 px uppercase `fg-muted`, `<dd>` 18 px weight 600 |

### Detail page layout, phone (`ModernDetailBMobile`, `ModernDetailBLinkMobile`)

Under `sm` (640 px), as in SPEC-modern-museum.

| Part            | Phone                                                                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header          | The `Layout` header is **not shown** on the detail page. The stage starts at the top                                                                                                                                          |
| Stage bar       | Three slots, padding 8 px: left 48 px icon link (back arrow "Back to results", or search icon "Search the collection"; `aria-label` either way), center wordmark (14 px, square 10 px) linking to `/`, right empty 48 px slot |
| Image           | Full width, 420 px tall, 8 px top margin                                                                                                                                                                                      |
| Body            | Padding 28 px 16 px 40 px, column, gap 24 px                                                                                                                                                                                  |
| Order           | Kicker, `<h1>` (40 px, line-height 0.95, tracking -0.03em, `hyphens: auto`), artist (18 px), facts, description                                                                                                               |
| Facts           | Same as desktop but **without Artist and Date** (already above); padding 12 px, `<dt>` 11 px, `<dd>` 15 px                                                                                                                    |
| Previous / Next | From-results variant only: sticky bottom bar, `fg` background, 2 equal cells 56 px tall, mono 12 px uppercase, 1 px divider; "← Previous", "Next →"                                                                           |
| Footer          | Existing `Layout` footer                                                                                                                                                                                                      |

### Content and data

`Artwork` (API layer) gains four fields, parsed from the same object response (no extra requests):

| Field         | Source in the Linked Art object                                                                         | Night Watch                                |
| ------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `type`        | `classified_as[]` entry classified as "Type of Work" (`aat/300435443`), English `notation`              | `painting`                                 |
| `description` | `subject_of[]` text in English (`aat/300388277`), its `part` classified as label text (`aat/300048722`) | "Rembrandt’s largest, most famous canvas…" |
| `material`    | `referred_to_by[]` classified as materials statement (`aat/300435429`), English                         | `oil on canvas`                            |
| `dimensions`  | `dimension[]` height and width with unit cm, formatted `{h} × {w} cm`; `null` if either is missing      | `379.5 × 453.5 cm`                         |

All four are `string | null`. A missing or malformed part never fails the whole artwork, same as
today's parsers. The exact AAT ids go in `constants.ts` (`AAT`), checked against the fixtures.

What the page renders:

- **Kicker:** `{Type} / {date}` with the type's first letter upper-cased; only the part that exists
  if one is missing; no kicker if both are.
- **Artist line:** `artists.join(', ')`; hidden if empty.
- **Facts**, in this order, each row only if it has a value: Artist (label "Artists" when more than
  one), Date (`formatDateRange`), Material (first letter upper-cased), Dimensions, Object no.,
  Collection ("Rijksmuseum", always).
- **Image:** `toImageUrl(imageUrl, DETAIL_IMAGE_WIDTH)` with `DETAIL_IMAGE_WIDTH = 1600`,
  `object-contain`, centered on the stage, `alt` = title. No image: the 640 px (phone 420 px) area
  shows "No image available" in mono 13 px `bg-subtle` text.

### States

| State                              | Shows                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Loading                            | Stage with an empty image box (`motion-safe:animate-pulse`), body skeleton bars; back link and Previous / Next already active  |
| Success                            | As designed                                                                                                                    |
| Not found (API 400 or 404, bad id) | Stage collapsed; `<h1>` "Artwork not found", text, link "Search the collection" to `/` (and "Back to results" when `q` is set) |
| Other error                        | Existing `ErrorMessage` with Retry (`role="alert"`), plus the back / search link                                               |

### Previous / Next (from-results variant)

How results load today: the API returns pages of 100 ids (`useInfiniteQuery`); the UI shows them
in batches of `PAGE_SIZE` (10), one more batch per Load more (`useVisibleBatch`), and fetches the
next API page only when a batch needs ids not loaded yet (`needsNextApiPage`).

- **The list:** Previous / Next use the same list as the results grid: the visible ids for `q`
  (`getVisibleIds(pages, visibleCount)`), from the shared search cache. The current id's index in
  that list gives the neighbors.
- **Previous** links to the card before. **Next** links to the card after.
- **Next on the last visible card** shows the next batch first, the same action as Load more
  (`loadMore`), then links to the first card of that batch. An API page is fetched only when
  Load more would fetch one. While it loads, Next shows as pending (disabled, `aria-busy`); if it
  fails, Next stays disabled and the Load more error text shows under the pager.
- **Ends:** at the first card, Previous is disabled; at the last card when `hasMore` is false,
  Next is disabled. Disabled = a non-link element with `aria-disabled="true"`, muted, same size, so
  the layout does not jump.
- **Visible count is shared:** the count of shown cards per search must outlive the results page
  (today `useState` in `useVisibleBatch`), so Next can grow it and Back to results shows the grown
  list. The plan decides where it lives (query cache or router state); it is not put in the URL.
- **After a reload** (assumption 10) the visible count is back to one batch. The current id is
  looked up in that first batch; if it is not there, Previous / Next are hidden and only Back
  stays. The list is never grown to reach the artwork.
- If the current id is not in the results at all (edited URL), Previous / Next are hidden; Back
  stays.
- Accessible names: desktop "Previous artwork" / "Next artwork" (icon-only, `aria-label`); phone
  visible text "Previous" / "Next" inside `<nav aria-label="Browse results">`.
- Navigation keeps `q`: `/artworks/{neighborId}?q={q}`, **replace** history (stepping through 30
  works must not take 30 Back presses to leave). Back to results is a normal link.
- After a successful load, the neighbors' artwork queries are prefetched
  (`queryClient.prefetchQuery`), so the next step usually renders from cache.

### Back to results

- Link to `/?q={q}`. Label "Back to results: {q}" (desktop) / icon with `aria-label="Back to
results"` (phone).
- **Same session:** the list comes back as the visitor left it, including any batches Next added;
  scroll position restored.
- **After a reload:** Back to results runs the search for `q` and shows the first batch, as a new
  search does. Load more works from there as usual.

### Opened-from-a-link variant: "More by {artist}"

- Shown only without `q` and when the artwork has at least one artist.
- Data: `useArtworkSearch({ creator: artists[0] })`, first batch, the current id removed, first 4.
- Heading `<h2>` "More by {artist}" (32 px desktop / 24 px phone, weight 800); link "See all works
  by {artist}" to `/?q={artist}` (desktop: mono link right of the heading; phone: full-width 52 px
  bordered button-style link under the grid).
- Grid: desktop `repeat(auto-fill, minmax(240px, 1fr))`, gap 40 × 24 px, 4 items; phone 2
  columns, gap 24 × 16 px, **first 2 items only** (items 3–4 hidden under `sm`).
- Items reuse the result card look (4:3 image on `bg-subtle`, 1 px rule, title, date) and link to
  `/artworks/{id}?q={artist}` (assumption 8).
- Loading: skeleton cards. Error, or no other works: the whole section is not rendered (it is
  secondary content, like the featured artwork).

### Links into the detail page

- **Result card:** the whole card becomes one link to `/artworks/{id}?q={q}`; the title stays the
  card's `<h2>`, inside the link. Skeleton and error cards are not links. Visible focus ring on the
  card.
- **Featured artwork** (idle page): the figure links to `/artworks/200107928` (link variant, no `q`).

### Icons

Inline stroke SVGs from the design (24 px viewBox, `stroke="currentColor"`, 2 px, square caps,
`aria-hidden`): arrow left, arrow right, search. No icon library. The full-screen icon is not used.

### Components touched

| File                                                                     | Change                                                                                  |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `package.json`                                                           | `@tanstack/react-router` (pinned exact, as the other deps)                              |
| `src/router.ts`                                                          | New: route tree (`/`, `/artworks/$id`, not found), `validateSearch`, scroll restoration |
| `src/main.tsx`, `src/App.tsx`                                            | `RouterProvider` inside `QueryClientProvider`                                           |
| `src/components/layout/Layout.tsx`                                       | Option to hide the header under `sm`                                                    |
| `src/features/search/SearchPage.tsx`                                     | Term from `q`; submit navigates                                                         |
| `src/features/search/ArtworkCard.tsx`                                    | Success card is a link                                                                  |
| `src/features/search/FeaturedArtwork.tsx`                                | Figure is a link                                                                        |
| `src/features/artwork/*`                                                 | New: `ArtworkPage`, `ArtworkStage`, `ArtworkFacts`, `ArtworkPager`, `MoreByArtist`      |
| `src/api/rijksmuseum/parse.ts`, `artwork.ts`, `types.ts`, `constants.ts` | New `Artwork` fields and parsers                                                        |
| `src/api/rijksmuseum/queries.ts`                                         | Neighbor lookup helper; visible count that survives navigation                          |
| `nginx.conf`, `render.yaml`                                              | SPA fallback                                                                            |
| `src/test/render.tsx`                                                    | Render with a memory-history router                                                     |

## Tech Stack

React 19.3, TypeScript, Tailwind CSS 4.3, Base UI 1.8, TanStack Query 5.103, Vite 8, Vitest +
Testing Library + MSW. **New:** `@tanstack/react-router` (current 1.x, pinned exact). No router
devtools, no file-based routing plugin.

## Commands

```sh
pnpm start                                   # dev server, modern theme
pnpm lint && pnpm test && pnpm build         # gate before every commit
pnpm test:coverage                           # 90% lines threshold
pnpm test -- src/features/artwork            # detail page tests only
docker build -t artwork-search . && docker run --rm -p 8080:8080 artwork-search
# deep link check against the container:
curl -sI http://localhost:8080/artworks/200107928 | head -1     # expect 200
curl -sI http://localhost:8080/assets/missing.js | head -1      # expect 404
```

## Project Structure

```
src/router.ts                       → route tree, search param validation
src/features/artwork/                → detail page (new feature folder)
  ArtworkPage.tsx                    → container: reads $id and q, picks variant and state
  ArtworkStage.tsx                   → dark stage: top link, image, desktop Prev/Next
  ArtworkFacts.tsx                   → kicker, h1, artist, description, <dl>
  ArtworkPager.tsx                   → Prev/Next links (desktop arrows, phone bottom bar)
  MoreByArtist.tsx                   → link variant section
  (ids: toShortId / fromShortId live in src/api/rijksmuseum/ids.ts)
  *.test.tsx                         → next to each component
src/features/search/                 → search page; term now from the URL
src/api/rijksmuseum/                 → new Artwork fields, parsers, neighbor helper
src/test/fixtures/                   → existing fixtures (the Night Watch has every new field)
nginx.conf, render.yaml              → SPA fallback
```

## Code Style

As in the rest of the project: container / presentational split, semantic tokens only, no manual
memoization (React Compiler), comments only where the reason is not obvious, exact-pinned deps.

```tsx
// src/router.ts
const artworkRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/artworks/$id',
  validateSearch: (search): ArtworkSearchParams => ({
    q: normalizeSearchInput({ creator: String(search.q ?? '') })?.creator,
  }),
  component: ArtworkPage,
});

// src/features/artwork/ArtworkPage.tsx
export function ArtworkPage() {
  const { id } = artworkRoute.useParams();
  const { q } = artworkRoute.useSearch();
  const artworkId = fromShortId(id);
  const { data: artwork, status, error, refetch } = useArtwork(artworkId);

  if (!artworkId || isNotFoundError(error)) return <ArtworkNotFound q={q} />;

  return (
    <Layout hideHeaderOnPhone>
      <ArtworkStage artwork={artwork} q={q} />
      {status === 'error' ? (
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      ) : (
        <ArtworkFacts artwork={artwork} />
      )}
      {!q && artwork && <MoreByArtist artwork={artwork} />}
    </Layout>
  );
}
```

`useArtwork` needs an optional-id form (`skipToken` when `fromShortId` returns `null`); the snippet
shows the shape, not final code.

## Testing Strategy

Vitest + Testing Library + MSW with the existing fixtures. Tests next to the code.

1. **API (unit):** `type`, `description`, `material`, `dimensions` parsers against
   `object-200107928.json` (`painting`, its English label text, `oil on canvas`,
   `379.5 × 453.5 cm`) and small hand-made objects; missing / malformed parts give `null`, never
   throw.
2. **Ids (unit):** `toShortId` / `fromShortId` round trip; non-digit ids give `null`.
3. **Neighbors (unit):** first / middle / last visible card; last visible card with and without
   more results; id not in the visible list.
4. **Routing (component, memory history):**
   - `/?q=Rembrandt` renders the search state for "Rembrandt"; `/?q=%20` renders idle.
   - Submitting the form pushes `/?q=…`; history back returns to idle.
   - Clicking a result card opens `/artworks/{id}?q=Rembrandt`; Back to results returns to the list
     with the same number of cards.
   - Unknown path shows the not-found page.
5. **Detail page (component):**
   - From results: back link text, kicker "Painting / 1642", `<h1>` "The Night Watch" (per fixture
     title), facts in order, the Night Watch's English label text, Collection "Rijksmuseum";
     no description paragraph for an object without one.
   - Previous disabled on the first result; Next goes to the second result with `q` kept, using
     history replace.
   - Next on card 10 shows the next batch and opens card 11; Back to results then shows 20 cards.
     Next on card 100 fetches the next API page (MSW `makeSearchPage`); on failure Next is disabled
     with the error text.
   - Reload of `/artworks/{id}?q=…` for a card past the first batch: Previous / Next hidden; Back
     to results shows the first 10 cards.
   - Link variant: "Search the collection", no Previous / Next, "More by Rembrandt van Rijn" with up to
     4 items, current artwork excluded; section absent when that search fails (MSW 500).
   - States: loading skeleton; API 404 → "Artwork not found"; API 500 → `role="alert"` with Retry;
     bad id → not found without a request (MSW `onUnhandledRequest: 'error'` proves it).
   - Focus moves to `<h1>` after navigation; document title updates.
6. **Existing tests** (`SearchPage`, `SearchResults`, `ArtworkCard`, `FeaturedArtwork`, `Layout`)
   keep passing, updated only where markup changed (card is a link, router in render helper).
7. **Manual, headless browser:** screenshots of both variants at 1440 px and 390 px for `modern`,
   compared with the four artboards; one pair for `theme-1-dark` to see the inverted stage; reload
   on a detail URL in the Docker image; keyboard-only walk: card → detail → Next → Back.

Coverage stays ≥ 90 % lines.

## Boundaries

- **Always:** semantic tokens only; real `<a href>` for navigation (router `Link`), `<button>` only
  for actions; touch targets ≥ 44 px; `aria-label` on icon-only links; new tests for new behavior;
  `pnpm lint && pnpm test && pnpm build` before each commit; work on a feature branch, not `main`.
- **Ask first:** any dependency besides `@tanstack/react-router`; file-based routing or the router
  Vite plugin; new theme tokens (e.g. a dedicated stage color); the full-screen control; Detail A;
  route loaders that block rendering; changing `public/404.html`; adding keyboard shortcuts.
- **Never:** check the theme name in a component; raw palette colors or `dark:` in components;
  crop the artwork image; put the visible card count or other UI state besides `q` in the URL;
  global `keydown` handlers.

## Success Criteria

- [x] Clicking a result opens `/artworks/{id}?q={term}` and matches `ModernDetailB` at 1440 px and
      `ModernDetailBMobile` at 390 px (minus full screen).
- [x] Opening `/artworks/{id}` directly matches `ModernDetailBLink` / `ModernDetailBLinkMobile`,
      including "More by {artist}" (4 desktop, 2 phone) and "See all works by {artist}".
- [x] Previous / Next walk the visible results in grid order; Next past the last card loads the
      next batch like Load more; disabled at the ends; keep `q`; replace history.
- [x] Back to results restores the list in the same session (card count, scroll position); after a
      reload it shows the first batch.
- [x] `/?q=Rembrandt` reload and shared link show the same search; `/` shows idle.
- [ ] Reload of a detail URL works on Render and in the Docker image; missing `/assets/` files are
      404 in nginx. (Docker and nginx checked; Render can only be checked after the merge deploys.)
- [x] Description shown only in English; facts hide missing values; no request for a bad id.
- [x] Not-found and error states as specified; focus moves to `<h1>` on navigation (except Previous / Next, which keep focus on the control); document title
      per route.
- [x] `pnpm lint && pnpm test && pnpm build` pass; coverage ≥ 90 % lines.
- [x] README mentions the detail page and shareable URLs.

## Open Questions

1. ~~**Not-found status code:** unknown routes return 200 with an in-app not-found page (no
   server rendering). Acceptable?~~ Accepted with the spec (2026-12-07).
