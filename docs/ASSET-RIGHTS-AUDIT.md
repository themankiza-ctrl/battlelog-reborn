# Asset & Font Rights

Where every font, icon and image in `public/` comes from, and on what terms it is used.
Update this list whenever an asset is added. It is a working record, not legal advice.

## Fonts (`public/fonts/`)

| Files | License |
| :--- | :--- |
| `Barlow-*.woff2`, `BarlowCondensed-*.woff2` | SIL Open Font License 1.1. The license text ships as `public/fonts/OFL.txt` and must stay with the fonts. |

The commercial Purista font was removed. Do not add it back: a web license does not allow
publishing the font files in a public repository.

## Original Reborn artwork

| Files | Notes |
| :--- | :--- |
| `favicon.ico` | Drawn for this project. |
| `images/*-guide-*.webp` | Setup guide illustrations of the Reborn interface. |
| Rank insignia 141+ and expansion badges | Drawn in code. |

## EA game content

Copyright Electronic Arts Inc. and its licensors. Used under
[EA's content policy](https://help.ea.com/en/articles/security-and-rules/ea-content-policy/)
for non-commercial fan sites. It is not open source, and EA can change or withdraw the policy.

| Files | Notes |
| :--- | :--- |
| `img/themes/bg/*.webp` | Battlefield key art and Battlelog backgrounds. The community theme images are credited to their theme authors in `battlelog/web/lib/themes.ts`; most contain EA artwork. |
| `bl/bg-video.mp4`, `bl/bg-bf4-still.webp` | Battlelog background video and still. |
| `bl/icon-rank-*.png`, `bl/loadingicon.png` | Battlelog server-type icons and loading animation. |
| `img/weapons/bf1`, `bf4`, `bf6` | Weapon silhouettes. **Original source not recorded.** The policy does not cover assets obtained by data mining, so confirm where these came from or replace them. |
| Rank images, map images and flags | Loaded from GameTools and Battlelog servers, not stored in this repository. |

## Rules for this site

- Keep it non-commercial. No paid access or paywalls; EA allows passive banner ads.
- Keep the footer notice: "This website is not endorsed by or affiliated with EA or its licensors."
- Do not use Battlefield, Battlelog, expansion, EA or DICE logos. Write the names as plain text.
- Do not add music, voices or real-world brands from the games.

## Open questions

- The project name contains "Battlelog", an EA trademark. EA's policy asks fans not to combine
  EA trademarks with their own branding.
- Source of the weapon silhouettes (see above).
- The repository has no project license. If one is added, exclude the EA content listed here.

## Dependency notices

`npm run build` regenerates `THIRD-PARTY-NOTICES/` from the bundled runtime dependencies, and
`.github/workflows/node-ci.yml` checks that it matches `package-lock.json`.
