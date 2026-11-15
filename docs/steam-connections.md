# Steam sign-in and friend discovery

Steam OpenID 2.0 sign-in and account linking work without a Steam Web API key. First-time Steam users receive a Reborn account and choose their public handle in Com Center. Existing Reborn users should sign in first and use Connect Steam to retain their existing account, friends, favorites and launcher pairing.

The new connection page is `/bf4/connections` (also accessible under the other game sections). Sign-in is offered through the account form and Connections navigation. EA app login and EA friend syncing are not implemented: no supported public integration has been verified for this community site. An EA soldier name remains a stats lookup, not proof of account ownership.

## Enable Steam friend syncing

1. Register a Steam Web API user key through Steam's official portal: https://steamcommunity.com/dev/apikey. Use the actual Reborn host/domain.
2. Store it as the production secret `STEAM_WEB_API_KEY` in the host's environment settings. Do not put it into browser JavaScript, source control, hosting.json or a public configuration file. Visitors never supply a Steam API key.
3. Deploy the saved site version again to apply the environment revision. For a later cPanel Node deployment, set the same server-side environment variable in the Node application configuration.
4. On Connections, connect Steam and click Refresh Steam friends. The owner must have an accessible Steam friends list; OpenID sign-in does not grant access to a private list.

Steam documents the key-based GetFriendList endpoint at https://partner.steamgames.com/doc/webapi/ISteamUser and website authentication at https://partner.steamgames.com/doc/features/auth.

## Behavior

- Sync imports only SteamIDs from the current user's verified linked account. It never accepts an arbitrary source SteamID from a client request.
- Sync is on demand, with a one-minute per-account cooldown. It does not modify Steam friendships or send Steam messages.
- Friends already on Reborn appear only if they linked Steam, enabled discovery (off by default), created a public profile, and are not blocked by either user.
- Matching uses SteamIDs. Display names and public soldier-name fields do not establish identity.
- Imported contacts are suggestions. Each Add / Accept button uses the existing Reborn friendship workflow. Sync never creates friendships automatically.
- Refresh replaces the imported IDs. A private-list response clears the previous imported IDs. Import deletion and Steam disconnection remove that account's cached import.
- Friend suggestions older than seven days are not used until refreshed. Users can disable discovery without disconnecting Steam.
- Steam-only users can add a Reborn password/recovery code after recent Steam sign-in. They cannot disconnect their only sign-in method. Disconnect requires the Reborn password and revokes existing sessions.

## Authentication and storage

The normal Reborn session cookie remains HttpOnly, Secure and SameSite=Strict. A separate ten-minute HttpOnly/Secure/Lax browser correlation cookie allows the Steam cross-site callback. Flows are browser-bound and single-use; link flows additionally bind to the initiating account, account revision and active Reborn session.

Assertions require the pinned Steam endpoint, exact signed return URL, Steam-owned claimed identity, mandatory signed fields and a fresh response nonce. Verification goes to the fixed Steam endpoint with redirects disabled. Nonce digests are replay-protected. User-supplied endpoints and redirect destinations are not fetched.

New migration: `drizzle/0005_slow_wallflower.sql` creates Steam identity, flow, nonce and import tables and adds the Steam authentication timestamp to sessions. Deployments must apply migrations before serving the new account code.

## Verification

Automated checks cover forged identities/endpoints, changed return URLs, missing signed fields, browser cookie correlation, expiration, nonce replay, provider rejection, existing-account linking, ownership conflicts, revoked sessions, Steam-only password setup, disconnect protection, blocked/discoverable matching, sync cooldown, malformed/unavailable/private lists, import deletion during sync, and HTTP CSRF/cookie handling.

A real Steam account login/link round trip and live friend sync still need acceptance testing. Production friend sync remains unavailable until the owner configures `STEAM_WEB_API_KEY`. Browser QA is unavailable in the current managed execution environment.
