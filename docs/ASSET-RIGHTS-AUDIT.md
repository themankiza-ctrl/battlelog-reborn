# Asset & Font Redistribution Audit

This document tracks third-party fonts, artwork, and icons bundled in `public/` so
contributors can replace any assets that lack explicit redistribution rights.

## Fonts (`public/fonts/`)

| File(s) | Status | Action Recommended |
| :--- | :--- | :--- |
| `Barlow-400/500/600.woff2` | Open license (SIL OFL / Barlow) | Safe to keep and redistribute. |
| `BarlowCondensed-500/600/700.woff2` | Open license (SIL OFL / Barlow Condensed) | Safe to keep and redistribute. |
| `PuristaMedium.woff2`, `PuristaSemibold.woff2`, `PuristaBold.woff2` | **Commercial typeface** (Suitcase Type Foundry — Purista) | Confirm commercial webfont license covers self-hosting and repo redistribution, or switch `--font-display` in `client/styles.css` to `Barlow Condensed` (already configured as the immediate fallback) and remove `Purista*.woff2` plus the preload link in `index.html`. |

## Game Imagery, Backgrounds & Icons

| Path | Origin / Notes | Action Recommended |
| :--- | :--- | :--- |
| `public/img/themes/bg/*.webp` | Battlefield / DICE / Battlelog theme backgrounds | Not covered by open-source licenses. Replace with original/CC-licensed artwork or load only with permission. |
| `public/img/themes/logo-xp{0,1,2,4}.webp` | Battlefield expansion logos (EA / DICE trademarks) | Replace with plain text labels or original SVG badges if redistributing broadly. |
| `public/bl/bg-video.mp4`, `bg-bf4-still.webp` | Legacy Battlelog video and still | Review redistribution rights. The GIF flags and expansion icons were removed; expansion badges are now plain text. |

## Automated Dependency Notices

`scripts/build.mjs` regenerates `THIRD-PARTY-NOTICES/` (license files +
`packages.json`) on every `npm run build` from bundled runtime dependencies.
`.github/workflows/node-ci.yml` verifies `THIRD-PARTY-NOTICES/packages.json`
stays in sync with the repository and `package-lock.json`.
