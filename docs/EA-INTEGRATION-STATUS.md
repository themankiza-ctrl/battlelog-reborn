# EA integration status — 14 November 2026

Reborn has independent accounts and Steam sign-in. EA sign-in is not configured. Official EA app / Battlelog sign-in remains on EA's own pages and in its desktop app. The BF6 Portal server feed does not require a Reborn visitor to sign in to EA.

## What was confirmed

An unauthenticated request to EA's published OpenID configuration at `https://accounts.ea.com/.well-known/openid-configuration` returned HTTP 200. It declares authorization, token and user-info endpoints and identity scopes including openid/profile. The existence of these endpoints is not permission for Reborn to use another application's client ID or callback.

EA's public Community API documentation describes approved EA SPORTS FC community sites. This does not establish Battlefield access, EA friend-list scopes or permission to join BF6 servers. No public self-service Battlefield OAuth registration route was found during this review.

## Required before implementing EA sign-in

- An EA-issued/approved OAuth client specifically for Reborn, and its actual supported grant, token authentication and scopes.
- The exact HTTPS callback URI registered with EA for the intended Reborn domain.
- The approved client credentials supplied through hosting secrets, never source, chat, browser code or a ZIP.
- Verified token/identity validation against EA's actual contract; one-use state tied to the browser; explicit linking into the currently authenticated Reborn account; unique EA subject ownership and conflict handling.
- Separate explicit consent and approved scopes for any additional account data. Identity login alone must not be presented as EA friend import, game presence or matchmaking access.

Until those requirements exist, no working Continue with EA button is claimed. Reborn does not collect EA passwords, cookies, local app tokens or gateway sessions.

## Sources

- EA OpenID configuration: https://accounts.ea.com/.well-known/openid-configuration
- EA approved community-site integration: https://help.ea.com/en/articles/ea-sports-fc/community-api/
- EA BF6 browser rollout: https://www.ea.com/games/battlefield/battlefield-6/news/battlefield-6-community-update-server-browser-coming-soon
- GameTools BF6 Portal API: https://api.gametools.network/docs

EA's new in-game official server browser rollout does not itself publish a web integration contract. Reborn continues to label the current feed as reported Portal servers with potentially incomplete coverage. BF1 remains work in progress.
