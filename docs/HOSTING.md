# Battlelog Reborn 0.4 — hosting and integration handover

This is a community-portal beta, not a drop-in replacement for EA's authentication, matchmaking or game backend.

## Implemented

- Independent Reborn username/password accounts, sign-out, password change and single-use recovery codes. No ChatGPT login is used for application identity. Reborn handles and friend relationships are separate from EA friendships.
- Scrypt password hashing (N=32768, r=8, p=3), random 256-bit sessions stored as SHA-256 digests, HttpOnly/Secure/SameSite=Strict host-only cookies, 7-day expiry and per-account session revision checks. Password changes and recovery revoke existing sessions.
- Registration/login/recovery are rate limited by normalized username and ingress IP. Recovery codes are displayed once and stored only as hashes. There is no email recovery service.
- Cross-game BF4/BF1/BF6 direct messages between accepted friends, persisted in D1.
- Exact-handle member lookup, incoming/outgoing requests, accept/decline/cancel, friend removal, blocking/unblocking, unread counters, history pagination and retry deduplication.
- Server-authorized reads and writes. Authenticated identity is never accepted from request JSON. Email and platform authentication IDs are not included in community responses.
- Same-origin JSON mutations, bounded messages, durable per-account rate limits, no-store responses.
- Portal presence (90-second timeout); current game means selected portal section, not detected gameplay. Active conversation refresh: 5 seconds. Friends refresh: 15 seconds. Heartbeat: 30 seconds while the tab is visible.
- Favourites bound to the authenticated account. Legacy anonymous favourites are retained in storage but are not automatically claimed by accounts.
- Steam launch links with fixed app IDs: BF4 1238860, BF1 1238840, BF6 2807960. A browser cannot confirm successful launch. This does not join a selected server.
- Player lookup, server browser, weapons, comparison, mechanics guide, observed-player rankings, sym.gg data browser, Reborn rank calculator and theme gallery.

## Current hosted deployment

Cloudflare Worker + D1 through Sites. `.openai/hosting.json` retains the existing project and DB binding. Publishing applies appended Drizzle migrations before activating the new Worker.

Application authentication is handled by `battlelog/auth/` and `/api/auth`. Chat, favourites and profile ownership require a valid Reborn session. Sites identity headers alone never authorize these actions. The hosting gateway remains an independent access layer while the site is private.

For existing users only, registration can explicitly transfer a legacy profile when its ownership is proven by trusted hosting identity headers. Member IDs are preserved, so friends and messages remain attached. No matching by names or email is performed; no automatic transfer occurs. Outside the existing trusted Sites gateway, strip all `oai-authenticated-*` headers and disable legacy migration. Never treat public client-supplied headers as proof of ownership.

The test site currently preserves owner-only access. Multi-account testing needs explicitly granted access for the testers or an owner-approved change to public access. A public page must still require sign-in for social writes. Changing the website audience does not expose chats to nonparticipants.

## Moving to your own hosting

The source is included, but **this build is not turnkey standalone VPS hosting**. It uses the Cloudflare Worker runtime and D1. Reborn authentication is now self-contained, but copying the source to an arbitrary web server does not provision the runtime or database.

1. Choose the deployment target before migration. A Cloudflare Worker/D1 target is the closest to the current runtime; a Node/VPS target also needs a database/runtime adapter.
2. Keep the Reborn account/session implementation and HTTPS cookie settings. It needs Node-compatible `crypto.scrypt` and the D1 database API. Disable legacy migration and strip all `oai-authenticated-*` headers on a standalone deployment. Those headers must never become a public account-claim mechanism.
3. Provision your own database, apply `drizzle/*.sql` in order, and migrate `reborn_accounts`, `reborn_sessions` and community data together. Expire sessions during cutover. Preserve account IDs; do not infer ownership from matching names or email strings.
4. Replace Sites-specific hosting configuration with the new target's configuration only in the migration branch. Keep the current hosted deployment intact until the new host passes integration tests.
5. Configure HTTPS, secret storage, database backups and retention. Test two independent accounts and a third unauthorized account against the deployed destination.

No third-party hosting account, domain or Cloudflare credentials were supplied for this release. None has been invented or provisioned outside the current Site.

## EA and launch boundaries

The portal does not verify EA account ownership, import EA friendships, reuse EA passwords/cookies, impersonate the official Battlelog backend, or directly join BF1/BF6 servers. Soldier names in a profile are explicitly self-reported. Steam links require the licensed game installed on the user's PC; BF4 EA app copies can use Launcher beta 0.2, with locally read edition IDs. BF4 selected-server joining uses the experimental browser bridge to the authenticated official EA flow; it does not verify that the match was entered.

Reference pages checked for this release:
- https://store.steampowered.com/app/1238860/
- https://store.steampowered.com/app/1238840/
- https://store.steampowered.com/app/2807960/
- https://developer.valvesoftware.com/wiki/Steam_browser_protocol
- https://help.ea.com/en/articles/ea-account/ea-account-linking/

## Recommended next architecture

Keep Reborn as a shared community identity across games. Make EA/Steam connections optional verified adapters once supported credentials and official integration access are available. Keep community membership independent of those providers so a game API outage does not take down chat.

For richer Windows integration, a separately installed companion could open approved game executables and report opt-in game presence. It must use a paired authenticated channel, an executable allowlist and explicit user actions; never accept arbitrary shell commands from a web page. A companion alone cannot provide unavailable EA matchmaking capabilities. A BF4 EA app / Steam Windows companion beta and selected-server browser bridge are now included; see `docs/LAUNCHER.md`.

At larger scale, replace polling with authorized WebSocket rooms and durable delivery; retain the same friend/block authorization in every transport. Add operator moderation/report handling and a documented data retention/deletion policy before a broad public launch.

## Verification and acceptance

Run `pnpm run typecheck`, `pnpm run test:community`, `pnpm run test:auth`, then the supported Sites build/publish workflow. The community suite exercises real SQLite migrations and service queries, including cross-user denial, request direction, block/remove behavior, pagination, unread markers, sender binding, retry deduplication and rate limits.

The auth suite also verifies password failures, cookie flags, session rotation/expiry, revocation, recovery-code reuse denial, legacy migration and rejection of platform-only identity.

Browser-driven sign-in, two real users exchanging messages and launching installed Windows games require hands-on acceptance. They were not executed in the build environment. External GameTools/sym.gg/EA availability remains outside this application's control.

Suggested acceptance sequence:
1. Open the public site with two anonymous browsers, then register separate Reborn accounts, save recovery codes and create different public handles.
2. Add one from the other; verify no message can be sent before acceptance.
3. Select BF4 on one account and BF1/BF6 on the other; exchange messages, reload and check history/unread counts.
4. Block the sender; verify both sides lose chat access. Unblock and establish a new friendship.
5. On a PC with each licensed Steam game installed, click its launch link and approve the browser prompt. Verify the game locally.
