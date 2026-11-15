# Battlelog Reborn — cPanel / Node.js 0.7.1-cpanel.1

For **GitHub → cPanel AI App Hosting** (the Git/ZIP/MCP interface), start with
**[DEPLOY-CPANEL.md](DEPLOY-CPANEL.md)**. This repository has `app.js` at its root
and includes the production build. Set `HOST=0.0.0.0` for container hosting.
The Passenger instructions below apply to the older Application Manager.

Developed by **KizaTheMan**, inspired by **Better Battlelog**. This is the
standalone export of the Reborn portal with a bundled Node server, built React
client, SQLite persistence and domain-specific launcher/bridge downloads.

Open **CPANEL-SETUP.html** for the upload instructions. Runtime dependencies
are bundled; **you do not need npm install or a build command on cPanel**.

## Required hosting settings

| Setting | Value |
| --- | --- |
| Node.js | 24.x recommended; supported 22.x requires 22.16.0 or newer |
| Application root | `battlelog-reborn`, outside the public web root |
| Domain / base URL | Your exact domain or subdomain, mounted at `/` |
| Startup file | `app.js` |
| Mode | Production |
| Environment | `NODE_ENV=production`, `APP_ORIGIN=https://your-domain.example` |

Enable SSL and force HTTPS in cPanel. Choose one canonical hostname: `www`
and the bare hostname are different origins. Redirect the other to the exact
hostname in APP_ORIGIN. The application intentionally rejects cross-origin
account changes. A `/reborn` subdirectory installation is not supported by
this bundle; use a dedicated domain or subdomain root.

The server uses the Passenger-assigned listener in cPanel. For a terminal
test you can use `APP_ORIGIN=https://your-domain.example node app.js` and
request `http://127.0.0.1:3000/api/health` locally. PORT is optional outside
Passenger. Run as your normal cPanel user.

## Included behavior

- BF4/BF1/BF6 portal sections, server browser, soldier pages, archived weapon
  data, comparison charts, rankings, themes and the bottom launch panel.
- Independent Reborn accounts, password changes, one-use recovery codes,
  secure sessions and no ChatGPT login.
- Persistent friend requests, accepted-friend cross-game chat, blocking,
  unread counts and account-scoped favourite servers.
- Steam OpenID login/linking. Optional Steam friend import requires a
  STEAM_WEB_API_KEY, an accessible Steam friend list and opt-in discovery.
- BF4 paired-device tickets for EA app / Steam launch and selected-server
  joining through the official Battlelog bridge.
- The existing Battlescreen fix and local tab viewer. Actual Windows/game
  sessions are required to use and verify these features.

BF1/BF6 companion joining is not implemented. Portal presence describes the
selected website section, not verified gameplay. EA credentials remain in
the EA client / official Battlelog. External Battlelog, GameTools and sym.gg
services remain dependencies for live data.

## Database, keys and updates

First startup creates `data/reborn.sqlite`, applies the SQL
migrations once and creates `data/launcher-private.pem`. No MySQL database,
D1 binding, Cloudflare account or ChatGPT account is needed for this build.
Keep the data directory writable by the cPanel account. Do not place it in
public/. Files there are private application state.

The ZIP starts with an empty data directory. It does not include existing
test-host accounts, messages, tokens or private keys. Those accounts stay on
the old host; preserving them needs a separate database export and migration.
Do not replace the private database with a raw D1 SQL dump and expect the
Node migration ledger to recognize it automatically.

Preserve `data/` and your `.env` / cPanel environment when uploading future
releases. Never edit an already-applied SQL migration: append new migrations.
After updating code, restart in cPanel or update `tmp/restart.txt`.

Run `node scripts/backup.mjs` from the app directory to create a consistent
SQLite snapshot and copy the generated launcher key into a private backup
folder. Back up any environment-provided signing key separately. Keep backups
outside the public directory. Restore only with the app stopped, and remove
stale SQLite -wal/-shm files when restoring an offline snapshot.

## Configuration

Set variables in cPanel, or copy `.env.example` to `.env` and edit it in File
Manager. Existing cPanel environment values take precedence over `.env`.
Never commit or distribute a real .env file.

- `APP_ORIGIN`: required exact HTTPS origin, with no subdirectory.
- `STEAM_WEB_API_KEY`: optional, server-only; required for Steam friend import.
- `REBORN_DATA_DIR`: optional absolute private directory; defaults to `data/`.
- `REBORN_LAUNCHER_SIGNING_KEY`: optional RSA PKCS#8 PEM override. Normally
  leave unset so the app generates and persists its own key.
- `TRUST_PROXY`: default 0. Set to 1 only when your host guarantees the final
  X-Forwarded-For entry is the true client address. This affects IP rate limits.
  All incoming hosting-identity headers are stripped in either mode.

If cPanel has no environment-variable UI, an optional terminal shortcut is:

```sh
node scripts/configure.mjs https://your-domain.example
```

## Launcher / bridge on your domain

The old prebuilt executable is pinned to the old test site and is deliberately
not distributed as a working client for your new domain. Your running server
generates two current download ZIPs using APP_ORIGIN and its public key:

- `/downloads/RebornLauncher-BF4-beta-0.3.2.zip`: C# Windows launcher source,
  a BUILD-AND-RUN.cmd script and the matching browser bridge.
- `/downloads/Reborn-BF4-Join-Bridge-beta-0.3.2.zip`: personalized MV3 bridge.

On Windows extract the entire launcher ZIP, run BUILD-AND-RUN.cmd, and use
Install / register browser links. If the compiler is missing, install the
Microsoft .NET Framework 4.8 Developer Pack. Load the supplied bridge folder
unpacked in Chrome or Edge. Pair a PC with a Reborn account on this domain.
Users coming from the old test site must install the new client and pair again.

The private signing key is never put in either download. Keep it when updating
the server; changing it requires new client downloads. Actual EA app, Windows,
queue and in-game behavior still require testing on a gaming PC.

## Development and verification

Built browser assets are in public/; the standalone server is server/index.mjs.
Sources remain in battlelog/, db/, node/, runtime/, client/ and launcher/.
The build alias maps the original Cloudflare environment imports to runtime/env.mjs.
The database adapter implements the D1 methods used by the original services.

To change sources on a development machine, install the listed dev dependencies
with npm install, then run npm run build. Upload the rebuilt files while
preserving the private data and environment.

Run npm run test:node for real HTTP/SQLite integration checks, or npm run
test:services for the original service and bridge regressions. Python 3 is
used only by the developer ZIP-inspection test, not by the production app.
No cPanel instance or running Windows/EA game was available for acceptance
testing during packaging.

## References

- cPanel application manager: https://docs.cpanel.net/cpanel/software/application-manager/
- cPanel Node startup and restart: https://docs.cpanel.net/knowledge-base/web-services/how-to-install-a-node.js-application/
- Node SQLite: https://nodejs.org/api/sqlite.html
- Battlescreen approach: https://gitlab.com/HumanBurger/bf4-battlescreen-fix

This is a fan-made community project, not affiliated with EA or DICE. Existing
asset attributions and generated dependency licence comments are retained.

## BF6 live feed in 0.5.3

The main BF6 browser now uses a validated backend Portal feed with shared caching, stale-response status, region/map/mode filtering and optional 60-second refresh. See `docs/BF6-LIVE-FEED.md` for operator settings and provider limits. The standard provider is GameTools. Optional server-only `REBORN_BF6_FEED_URL` and `REBORN_BF6_FEED_TOKEN` support an independently authorized compatible provider. No browser session cookies are needed. Older development requests returned 403; a new public request and the actual Node API returned 100 Portal servers on 14 November 2026. Availability can differ by host. Version 0.7.1 restores the GameTools BF6 map images.

Original main-project design, with server/browser recovery fixes. See docs/MAIN-APP-RECOVERY.md.

## 0.7.1 changes

See `CHANGELOG.md`. Version 0.7.1 adds no database migration; earlier additive migrations are applied on startup when needed. Back up `data/` before updating. BF6 Portal retrieval was verified through Node in 0.7.1; actual Windows/game joining remains unverified.

Combat Analyst adds private account-backed BF4/BF6 snapshots, weapon reports, sessions, free coaching and opt-in squad challenges. Optional model integration is not configured. See docs/COMBAT-ANALYST.md for setup, privacy and provider limits. BF1 remains work in progress.

EA sign-in still needs an EA-approved client for this domain; see docs/EA-INTEGRATION-STATUS.md. The Worker-specific fetch regression test belongs to the web-source development checkout.
