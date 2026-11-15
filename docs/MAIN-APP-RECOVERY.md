# Main application server recovery

This release preserves the original main-project design. No showcase layout, artwork, typography, sample friends, simulated joining or tactical-map presentation is transferred.

## Reproduced failures and repairs

- Server and home pages required crypto.randomUUID while creating a favourites query ID. It is absent in ordinary HTTP previews and threw before rows could render. The ID now uses getRandomValues, safe storage and an in-memory fallback. Favourite ownership still comes from authenticated account cookies.
- Theme/game preference reads could throw when local storage was denied. These now degrade to defaults. Weapon selections remain usable in memory when storage is blocked.
- Server search, source, favourites tab and hide-empty state carried between games. The server page is now mounted separately for each game, with explicit reset controls.
- Missing/error BF4/BF1 responses appeared as successful empty lists. They now fail validation. Malformed records cannot crash valid rows.
- BF4 could silently switch from Battlelog to GameTools, changing coverage and filter semantics. The official source now stays selected; GameTools is an explicit alternative choice.

- BF6 parsing now accepts successful responses containing an empty errors array and the provider’s server/map/image aliases. These compatibility cases are covered by regression tests.

## Verification and limits

The real BF4 list procedure returned HTTP 200 with 60 official Battlelog server rows during verification. BF6 live retrieval is still unverified: GameTools previously denied this development environment. No different fingerprint, proxy or deployed-server relay is used to bypass that denial.

Controlled provider responses cover empty, malformed and denied feeds. Regression tests also reproduce browser-ID and blocked-storage crashes. Test fixtures are never represented as live game data.
