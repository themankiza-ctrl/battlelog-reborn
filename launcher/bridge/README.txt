REBORN BF4 JOIN BRIDGE — BETA 0.4.2
Developer: KizaTheMan. Inspired by Better Battlelog.

1. Extract the ZIP. In Chrome or Edge, open the Extensions page, enable
   Developer mode and use Load unpacked to select RebornJoinBridge.
2. Sign in to Battlelog with the EA account that owns BF4, select your BF4 PC
   soldier and keep EA app running and signed in.
3. In the same browser profile, click Join server in Reborn. Confirm your
   soldier in the official server tab. Use Battlelog's Join button if the
   Reborn panel is unavailable.

The browser opens the selected server without pairing a Windows companion.
The extension only offers its join panel in the exact Battlelog tab it opened.
It displays the local queue and launch events on both pages. Open Launch Doctor
in Reborn for the Bridge version, tab check and copyable diagnostics. Use official
Battlelog controls for EA sign-in, launch prompts and server passwords.

To update, remove the previous unpacked extension or replace the original
extension folder and reload it. Refresh both tabs.

Trusted Reborn site: https://battlelog-reborn.validibis.chatgpt.site
The extension also accepts older signed requests from the optional launcher.
Release status: live Windows and actual match entry still require testing.

BATTLESCREEN — NEW IN 0.3.1
This bridge includes an independent Reborn implementation of HumanBurger's extension WebSocket relay approach. See ATTRIBUTION.txt.
Requires Chrome / Edge 116 or newer. Disable the standalone Battlescreen Fix extension while testing to avoid two WebSocket overrides. Reload this extension, then refresh Battlelog.
Join a BF4 PC multiplayer match, sign into Battlelog with the same EA account, and click Battlescreen in the official bottom game bar. Move that page to your second monitor. No new Windows executable is needed if you already have Launcher 0.3.

Only ws://<official-client-ip>:<official-client-port>/battlescreen is relayed. The worker rechecks the exact sender document and endpoint before opening a socket. Secure presence and other WebSockets remain native. Binary/text frames and close/error events are supported, with connection and buffer limits. Ports, heartbeat timers and sockets are closed when the page leaves or disconnects. No game payload or token is written to storage, logs or the Reborn server. EA's game connection itself is still unencrypted; this fix does not turn it into TLS.

A browser local-network permission prompt may appear. Allow only the requested game connection; never disable browser security or the firewall as a workaround. If no map appears, verify the game/account, leave and reopen Battlescreen, and check Battlelog's own errors. The feature depends on the game exposing its Battlescreen endpoint and has NOT been tested with a real Windows match. Reborn can display the official tab through its local, user-selected Battlescreen viewer. This is a tab mirror, not a replacement map renderer.

NATIVE REBORN GAME BAR — NEW IN 0.3.2
The Reborn homepage now has a persistent bottom dock. The bridge sends only phase, message, selected server, map, soldier display name and queue position to the dock. Site messages can request a display refresh or check the current tracked Battlelog tab. Join and queue actions stay in the extension. The official-tab panel retains queue cancellation. Four progress segments represent reported launch stages, not a percentage. A game-ready report is the last reported state, not continuous in-game presence. Refresh both pages after updating.

ON-SITE BATTLESCREEN VIEWER
Open /bf4/battlescreen on Reborn. While BF4 runs, open the official Battlescreen map, return to Reborn and choose that browser tab using Show Battlescreen here. Browser permission is requested per session. It uses a local video stream with no audio, recording or upload; controls remain in the official tab. Stop sharing or leave the page to release the stream. Requires a desktop browser supporting tab capture; if unavailable, use the official map directly.
