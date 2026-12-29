# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

One-page portfolio and price list for a creative & motion designer. Next.js 16 (App Router), React 19, Tailwind 4, exported as static files and served by Cloudflare. All UI copy, including `alt` and `aria-label`, is in Ukrainian; code and comments are in English.

## Commands

```bash
npm run dev          # dev server; regenerates the media manifest first
npm run build        # static export to out/; regenerates the media manifest first
npm run lint         # ESLint
npx tsc --noEmit     # type check only (the build also runs it)
npm start            # serve the built out/ locally (run the build first)
node scripts/build-media-manifest.mjs  # regenerate the manifest by hand, e.g. while dev is running
```

- There are no tests.
- Do not switch `npm start` back to `next start`: it refuses to run with `output: "export"`.
- If `npm run dev` fails to resolve the Google font while `npm run build` works, the dev cache is stale: remove `.next/dev`.

## Deployment

- A push to `main` deploys to https://nb-design.com.ua in about a minute. The build status shows up as the "Workers Builds" check on the commit. If a push has no such check, look at Settings → Build in Cloudflare: the Git connection may be lost.
- Cloudflare builds with `npm ci` and serves `out/` as static assets (`wrangler.jsonc`). The build has failed more than once because `package-lock.json` drifted from `package.json`. After a dependency change, check that `npm ci && npm run build` passes locally. Node is pinned in `.node-version`, which Cloudflare reads too.
- Static export means no server features: no API routes, server actions, middleware or image optimization (`images.unoptimized`). Commit images already sized and compressed as WebP: 9:16 cases at 1080px wide, Instagram grids at 2160px.
- `worker/index.js` serves `/media/*.mp4` in byte ranges, because Cloudflare static assets ignore the `Range` header and Safari needs it to play video. It does not run under `npm start`; to check it, build and run `npx wrangler dev`, then `curl -H "Range: bytes=0-1"` must return 206. Inside the Worker the asset has no `Content-Length`, so the size comes from reading the file.

## Architecture

`app/page.tsx` stacks the sections: Hero, About, Services, Reviews, Terms, Footer. Navigation is by anchors (`#about`, `#services`, `#reviews`, `#terms`, `#contact`), so a renamed section `id` must also change in `NAV_LINKS` in `Hero.tsx`.

Services, prices and the About stats live in `data/services.ts`. Terms text is in `Terms.tsx`, and contact links are in `Footer.tsx`.

### Case media

Case images and videos are matched by file name, not listed in code:

1. `buildCases(idPrefix, count, ...)` in `data/services.ts` creates `count` slots with ids `<idPrefix>-0`, `<idPrefix>-1`, and so on.
2. Each slot looks for `public/media/<id>.webp` (the photo, or a video's poster frame) and, for videos, `<id>.mp4`.
3. A path is set only if the file is in `data/media-manifest.json`. Otherwise `MediaPlaceholder` draws a striped placeholder. This is deliberate: requests for missing files show up as 404s in Cloudflare metrics.

To add a case, drop in the files, raise `count` if there is no free slot, and commit the regenerated manifest. Never edit the manifest by hand.

`hero.webp` and the three `reviews*.webp` crops are referenced directly in their components, not through the manifest.

### Services section

`Services.tsx` holds the state for tabs, the open service card, the gallery and the lightbox. Things that are easy to break:

- Every service has a direct link: `/#<key>` (for example `/#decks`) opens its card and scrolls to it. The `key` is also the card's element id, so renaming a key breaks links already sent to clients, and a key must not repeat a section id.
- `priceHint` on the closed card is written by hand. Change it together with `prices`.
- `showcaseContent` is rendered twice: inline in the open card on mobile (`md:hidden`) and as a side panel on desktop (`hidden md:flex`). Check both layouts after a change.
- Items per gallery page come from the media ratio through `perPageFor()`. A new `Ratio` needs a decision there.
- Only the service with key `design` has the 9:16 / 4:5 toggle, backed by `mediaByFormat`. The two sets must never mix.
- The 4-second auto-advance is set in two places that must match: the `setTimeout` and the `rail-fill_4000ms` animation class on the progress rail.
- Auto-advance pauses on hover, keyboard focus, touch and while the lightbox is open, and is off under `prefers-reduced-motion`. Only `:focus-visible` counts as focus: the lightbox returns focus to the example that opened it, and after a mouse click that must not keep the gallery paused.

### Seasonal snow

`Snow.tsx` exports `Snow` (falling flakes in Hero and Footer) and `SnowCap` (the snowdrift on the Hero button that wipes off under the pointer). Both render only from December to February.

- The season is checked in the visitor's browser because the page is prerendered. The static HTML never contains snow, so check it in a browser, with a mocked date outside the season.
- `SnowCap` is drawn for a 56px-high pill button and mirrored below the `sm` breakpoint, where the snowball would cover the name.
- While `[data-snow]` is present, the Hero button keeps its dark fill on hover; otherwise white snow disappears on the white hover state.

### Metadata and icons

- Icons are listed by hand in `metadata.icons` in `app/layout.tsx`, so Next.js ignores an `app/icon.*` file. The set is `app/favicon.ico`, `public/icon.svg` and two identical `public/apple-touch-icon*.png` files (iOS requests the `-precomposed` one by itself). Update all of them together.
- `public/og.jpg` (1200×630) is the link preview image. Messengers cache it by URL, so give a changed image a new file name.

## Styling

- There is no dark theme. `colorScheme: "only light"` in `app/layout.tsx` stops Safari and Chrome from recoloring the page in dark mode; do not drop the `only`.
- Design tokens (colors, radii) are CSS variables in `app/globals.css`, exposed to Tailwind through `@theme inline`. A new token must be added in both blocks.
- The glass, scrim and glow classes in `globals.css` and some classes in components repeat token colors as raw `rgba`/hex, so changing a token does not update them.
- `--color-tally` (red) is reserved for video markers. The accent is `bronze` / `bronze-deep`.
- Custom CSS must stay inside `@layer base` or `@layer components`; unlayered rules override Tailwind utilities.
- Sizes are written for desktop, with `max-sm:` overrides for mobile. Section headings share `text-[clamp(38px,9vw,108px)]`.
- New animations must respect `prefers-reduced-motion`, as `Reveal` and `AnimatedStat` do.
