# Integrated Go Bridge and weapon inspector

This complete cPanel package integrates the uploaded source update into the
production Node app for https://reborn.prodajazlata.com. Start with
START-HERE.txt for upload and data preservation instructions.

The Go helper is compiled for Windows x64. Setup fetches signed settings over HTTPS
and verifies them against the release trust anchor. Running
RebornBridge.exe installs the per-user link handler, finds BF4 and opens Reborn
pairing. Its protected device state is compatible with existing C# Bridge
pairings. Join requests require the authenticated account, a paired device,
a fresh RSA-signed ticket and the exact numeric BF4 game instance ID.

The new route is POST /api/launcher/join-ticket. It takes game=bf4, gameId,
device and an optional role=soldier. It returns ok, protocolUri and expires.
Requests use the existing exact-origin checks and launcher rate limits.
The bfreborn://ticket/ link opens the new helper. Existing reborn:// ticket
links continue to work after installing the Go helper. The helper exits after
handing the launch to BF4 or the selected game client.

The available direct-join implementation is BF4 PC as soldier, using the
working -gameMode MP -role soldier -asSpectator false -gameId command. BF1/BF6
and alternate-role joins require separate verified game integration.
The browser reports that a request was sent. Verify server entry in BF4.
Updates are installed by downloading and running the current helper.

The manifest at /downloads/bridge-manifest.json is generated for the configured
origin and includes the SHA-256 of its immutable RebornBridge.exe download.
GitHub Actions builds a new executable after Go source changes.
Copy its artifact into bridge/RebornBridge.exe, run node scripts/update-bridge-hash.mjs and restart the Node app.

The 3D inspector appears on weapon detail pages and initializes WebGL when
opened. It uses archived damage, fire-rate and velocity values. The packaged
model is a labeled generic illustration. Add licensed GLB or OBJ/MTL files
through public/models/weapons/manifest.json to show actual weapon meshes.
Sound is opt-in. Closing the view releases controls and graphics resources.

The package passes TypeScript, production build and Node integration checks.
Go request validation is tested with signed fixtures from the actual Node
service. Native Windows dialogs, pairing persistence and game joining need
a hands-on acceptance check on your Windows BF4 installation.
