REBORN BF4 BRIDGE FOR WINDOWS 0.5

Requires Windows 10/11, .NET Framework 4.8 and an installed licensed BF4 copy with its game client signed in.

Install or update
1. Open Launcher settings on Reborn and download Reborn Bridge Setup.exe.
2. Exit any older Bridge from the tray, then run Setup. It installs for this Windows user and detects bf4.exe. Choose the file if prompted.
3. Confirm pairing in Reborn and on this PC. An upgrade keeps your existing device pairing.
4. With BF4 closed, select Join server on Reborn and confirm the displayed game ID on Windows. Check the game for entry or queue.
5. For repair, run Setup again. To switch accounts or recover a revoked device, unpair locally, then pair again.

The Windows status window detects the local BF4 process and offers Return to BF4 when a game window is available. Process detection is not proof of server entry. Closing or hiding a status panel does not cancel a join.

When upgrading the bridge, replace its folder and click Reload in the browser extension manager (or remove the old extension and load the new folder). Allow access to the Reborn site and refresh both pages before testing.

If no bridge panel appears, verify the extension is installed in the default browser and request a fresh link. A login redirect or slow page may consume the 60-second validity; sign in first and return to Reborn for a new request. If Battlelog changes its frontend, the bridge may need an update. BF1/BF6 direct joining is not included.

Trusted test site
https://battlelog-reborn.validibis.chatgpt.site/bf4/launcher
The site opens without a ChatGPT account; pairing and launcher requests require your Reborn account. Neither download contains a hosting bypass credential or an EA password. Reborn sign-in is independent of your EA sign-in. The bridge confirms the locally signed-in EA soldier; it does not send EA cookies, tokens or passwords to Reborn.

Trust and removal
Requests have RSA signatures, account/device scope, expiry and replay checks. The website cannot set executable paths or game arguments. There is no local HTTP listener or remote shell. EA launch IDs stay on your PC. Closing the main window minimizes it to the tray; Exit stops it. BF4 process detection stays local.
Use Revoke selected PC on the website to block new requests, and Unpair on Windows to replace local device secrets immediately. Already issued tickets expire within 60 seconds.
To remove: Unregister browser links, revoke the PC on Reborn, exit the tray app, delete %LOCALAPPDATA%\RebornLauncher, and remove Reborn BF4 Join Bridge from browser extensions. Do not delete the extracted bridge folder while its unpacked extension is installed.

Build from source
Use build.cmd on Windows with .NET Framework installed. Maintainers changing the domain/key must update TrustedSite.cs and bridge/trust.js and rebuild both downloads. Never ship the server signing private key.

Acceptance test still needed
Install, pairing, DPAPI persistence, protocol prompts, EA launch for your edition, extension loading, and actual server entry require a real Windows gaming PC. Automated checks cover signatures, ownership, revocation, manifest parsing, and the bridge adapter/status lifecycle. See TESTING.txt for the remaining Windows checks.

Battlescreen: The included Join Bridge 0.3.1 adds a scoped connection fix for the official tactical map. Existing Launcher 0.3 users only need to reload the extension and refresh Battlelog. While in a BF4 match, click Battlescreen in Battlelog's bottom bar. See RebornJoinBridge/README.txt and ATTRIBUTION.txt. Windows executable unchanged.

Bridge 0.3.2 connects to Reborn's new bottom game bar. Reload the extension and refresh both pages. The Reborn Battlescreen viewer can show the official map locally through the browser tab-sharing picker. The Windows executable remains unchanged.
