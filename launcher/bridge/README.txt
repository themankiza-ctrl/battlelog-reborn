REBORN BF4 JOIN BRIDGE — BETA 0.3.2
Developer: KizaTheMan. Inspired by Better Battlelog.

Install in your Windows PC's DEFAULT Chrome/Edge browser:
1. Extract this folder and keep it in a permanent local location.
2. Open chrome://extensions or edge://extensions.
3. Enable Developer mode, click Load unpacked, and select the RebornJoinBridge folder containing manifest.json.
4. Install Reborn Launcher beta 0.3, pair your PC, and sign in to official BF4 Battlelog with your BF4 PC soldier and plugin-free launch mode enabled. Keep EA app signed in.
5. Use Join server / EA app on Reborn. Open the signed request in Reborn Launcher, confirm on Windows, then confirm your EA soldier in the bridge panel on the official server page.

Upgrading: replace the old folder and Reload the extension, or remove the old extension and Load unpacked from the new folder. Allow the added access to the Reborn site. Refresh Reborn and Battlelog before creating a new request.

What's new
- An original-style bottom launch panel on both Reborn and Battlelog in the same browser.
- Actual Battlelog events for reservation, queue position, connecting, map loading, game-ready and errors. A submitted request is never shown as a completed connection.
- Cancel queue only when the current soldier/server reservation is still queued. It never calls game termination. Loading-stage changes and cancellation timeouts require checking the official controls.
- Exact tab/document tracking, replay protection, explicit refused-join errors and cleanup when soldier/server changes.
- Monitoring can continue after the 60-second ticket expires, but an expired ticket cannot start a new join. Monitoring ends after two hours, a browser restart or the official tab closing/reloading. Hide stops that panel's polling; it does not cancel the game.

The bridge verifies Reborn's pinned RSA signature and exact server GUID, then invokes the existing official EA join flow. It does not read cookies, copy auth tokens or ask for your EA password. Permissions cover only the official Battlelog origin and the trusted Reborn site, scripting and browser storage. Allowlisted display status is also passed to Reborn’s native bottom game bar. Tickets, nonces, proof values and EA credentials are excluded; status is not uploaded to the Reborn server. Signed tickets are not stored by the bridge. Sessions contain the selected server, tab IDs and sanitized status only.

If login/page loading outlasts the 60-second ticket, prepare a new request. Keep Battlelog open for password/EA prompts. Reborn and the official page must use the same browser/profile for shared status. If the default browser differs, the official-page panel still works but the original Reborn tab cannot receive its status.

This beta depends on Battlelog's frontend and has not been tested end-to-end on Windows. BF4 PC only; no BF1/BF6 joining or shared multiplayer presence. Source is included.

Trusted site: https://battlelog-reborn.validibis.chatgpt.site
Remove the extension through your browser's extensions page before deleting this folder.

BATTLESCREEN — NEW IN 0.3.1
This bridge includes an independent Reborn implementation of HumanBurger's extension WebSocket relay approach. See ATTRIBUTION.txt.
Requires Chrome / Edge 116 or newer. Disable the standalone Battlescreen Fix extension while testing to avoid two WebSocket overrides. Reload this extension, then refresh Battlelog.
Join a BF4 PC multiplayer match, sign into Battlelog with the same EA account, and click Battlescreen in the official bottom game bar. Move that page to your second monitor. No new Windows executable is needed if you already have Launcher 0.3.

Only ws://<official-client-ip>:<official-client-port>/battlescreen is relayed. The worker rechecks the exact sender document and endpoint before opening a socket. Secure presence and other WebSockets remain native. Binary/text frames and close/error events are supported, with connection and buffer limits. Ports, heartbeat timers and sockets are closed when the page leaves or disconnects. No game payload or token is written to storage, logs or the Reborn server. EA's game connection itself is still unencrypted; this fix does not turn it into TLS.

A browser local-network permission prompt may appear. Allow only the requested game connection; never disable browser security or the firewall as a workaround. If no map appears, verify the game/account, leave and reopen Battlescreen, and check Battlelog's own errors. The feature depends on the game exposing its Battlescreen endpoint and has NOT been tested with a real Windows match. Reborn can display the official tab through its local, user-selected Battlescreen viewer. This is a tab mirror, not a replacement map renderer.

NATIVE REBORN GAME BAR — NEW IN 0.3.2
The Reborn homepage now has a persistent bottom dock. The bridge sends only phase, message, selected server, map, soldier display name and queue position to the dock. Site messages can request a display refresh only; they cannot join, cancel, open sockets or access secrets. The official-tab panel retains queue cancellation. Four progress segments represent reported launch stages, not a percentage. A game-ready report is the last reported state, not continuous in-game presence. Refresh both pages after updating.

ON-SITE BATTLESCREEN VIEWER
Open /bf4/battlescreen on Reborn. While BF4 runs, open the official Battlescreen map, return to Reborn and choose that browser tab using Show Battlescreen here. Browser permission is requested per session. It uses a local video stream with no audio, recording or upload; controls remain in the official tab. Stop sharing or leave the page to release the stream. Requires a desktop browser supporting tab capture; if unavailable, use the official map directly.
