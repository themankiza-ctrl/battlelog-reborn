# Reborn Launcher BF4 beta 0.2

This release adds EA app launch and a selected-server join bridge to the existing paired Windows companion. Game integration is BF4 PC only. Reborn accounts and community chat remain independent from EA accounts.

## EA app launch

On Windows, choose `bf4.exe` in the installed BF4 directory. The companion does not execute it: it reads `__Installer/installerdata.xml`, extracts and deduplicates `contentID` values, and stores those locally in DPAPI-protected device state. It opens a reconstructed `origin2://game/launch/?offerIds=...` URI through the installed EA handler. This avoids assuming a single product ID for every edition. XML external entities/DTDs are disabled, file/input sizes are bounded, and IDs accept only a restricted character set. The web server cannot set offer IDs, paths or extra command arguments.

The Steam alternative retains the fixed `steam.exe -applaunch 1238860` command and local Steam path selection. EA app / Steam must be installed and signed in with a licensed, installed BF4 copy. A process or protocol handoff does not prove the game started.

## Selected-server join

1. Install Launcher beta 0.2 and preserve or complete Reborn device pairing.
2. Install `RebornJoinBridge` as an unpacked extension in the Windows user's default Chrome/Edge browser. The beta is not published in an extension store.
3. Sign in to official BF4 Battlelog using the EA account that owns the game. Select its PC soldier, enable plugin-free launching, and keep EA app signed in.
4. Select a BF4 server with a Battlelog GUID in Reborn, prepare its join request and open the launcher.
5. Confirm on Windows. The launcher opens EA app's library and that exact official server page with the signed request in a fragment.
6. The extension removes the fragment, verifies the signature, shows the Reborn requester and current EA soldier, and asks for `Join with my EA account` confirmation. Its background script invokes the current official `gamemanager.joinServerByGuid(guid, platforms.PC, games.WARSAW, false, gameServerRoleTypes.SOLDIER)` function in the page's main world.
7. EA's own frontend handles ownership, session authentication, slot reservation, queueing, server passwords, launching, and joining an already-running game. Keep Battlelog open for those prompts and status.

This is an experimental bridge to the real official join flow, rather than an independently implemented EA matchmaking service. It cannot work if Battlelog/EA changes or removes that frontend integration. It fails with an explanation if the expected function, authenticated BF4 PC soldier or plugin-free launch mode is unavailable. Server IDs without a Battlelog GUID are not offered this flow. BF1/BF6 joining is not implemented.

The extension has scripting/storage permissions for the single Battlelog origin, no cookie permission, no externally-connectable entrypoint and no Reborn network endpoint. EA credentials, session cookies, reservations and launch auth codes stay inside the official frontend. Reborn's account may differ from the EA account; the extension confirms the actual EA soldier locally and does not claim to link or verify those accounts.

## Signed requests and pairing

Local state uses Windows DPAPI CurrentUser. The server stores device UUID, challenge hash, owning Reborn account and password revision. Session-authenticated requests require exact-origin JSON POST, ownership/revision checks and a durable 20-request/minute limit. Revocation blocks new requests. Previously issued requests can live for up to 60 seconds; local unpairing replaces the device UUID/challenge.

`reborn://ticket/<base64url JSON>.<RSA SHA-256 signature>` binds the game, device/proof, account, trusted site, nonce and time bounds. Pairing uses v1. New launch/join requests use v2 and additionally bind the selected client and, for join, exact server GUID. New clients accept legacy v1 launch/pair requests; beta 0.1 clients reject new v2 requests, so update before using the new controls.

The companion verifies its pinned key/site, device proof, account, allowed action/client/game, expiry and replay history; it rechecks expiry after Windows confirmation. The extension independently verifies the pinned RSA key, expiry, action/client/game, official page origin and exact matching GUID, and consumes each join nonce before invoking the official flow. It serializes requests and records recently used nonces in local extension storage. No localhost listener or remote shell is introduced.

`REBORN_LAUNCHER_SIGNING_KEY` remains a server-only PKCS#8 PEM secret. The matching public key is tracked in `launcher/public-key.pem`, `launcher/windows/TrustedSite.cs` and `launcher/bridge/trust.js`. Do not ship or commit the private key. Moving to cPanel requires a Node runtime/database adapter, proper sessions and the existing authorization/limit checks. Update both pinned site origins and rebuild both downloads for a new domain; migrate the private key securely or explicitly issue a new key/client release. The current host allows anonymous browsing; chat, friends and launcher requests require Reborn authentication.

## Build and verification

Windows: `launcher/windows/build.cmd` uses the .NET Framework compiler; no third-party packages are required. The distributed PE/.NET binary was cross-compiled with Mono. It is not Authenticode-signed. Exit an older tray instance before replacing the installed binary; run the new extracted EXE and choose Install / register browser links again. Existing pairing persists.

`python scripts/package-launcher.py` packages the compiled EXE, source, public key, metadata and extension into the downloadable ZIPs. No EA frontend source is redistributed.

`tests/launcher.mjs` covers server authorization, device/revision revocation, request validation and signatures. With `REBORN_MONO_ROOT`, it runs the real C# verifier against 25 signed vectors and parses five EA manifest cases, including XML injection rejection. `tests/join-bridge.mjs` checks actual WebCrypto verification, wrong-server/domain/expiry rejection, and the arguments/readiness checks of the official-flow adapter with mocked EA globals. Auth/community regressions also pass.

Windows UI, Chrome/Edge extension loading, browser-to-launcher handoff, local EA installation and actual game/server entry have **not** been exercised in this Linux environment. Browser QA is unavailable here. These are required acceptance checks on a real gaming PC; do not describe this release as end-to-end verified.

## Implementation references

Inspected first-party Battlelog frontend on 2026-10-08:
- https://battlelog.battlefield.com/bf4/servers/pc/
- https://cdn.battlelog.com/bl-cdn/cdnprefix/develop-20260605/public/generated/en_US/bundle_base_bottombundles_438223020.js

The official join click handler calls `gamemanager.joinServerByGuid`; the frontend creates authenticated reservations and passes launch parameters to EA app. We reuse that authenticated frontend rather than extracting tokens or fabricating game command lines.

EA-installed manifest content IDs as documented by launch-integration implementers:
- https://github.com/lutris/lutris/issues/4996

Those references are implementation observations, not a guarantee of a supported or stable public EA API.
