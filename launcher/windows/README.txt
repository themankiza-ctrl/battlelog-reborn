REBORN LAUNCHER — BF4 / EA APP + STEAM BUNDLE BETA 0.3.2 (WINDOWS APP 0.3 / BRIDGE 0.3.2)

Requires Windows 10/11, Microsoft .NET Framework 4.8, an installed EA app or Steam client and a licensed installed BF4 copy. This beta is not publisher-signed and has not been game-tested on Windows. Source and build.cmd are included.

Install / update
1. Exit an older Reborn Launcher through its tray menu before updating.
2. Extract the ZIP. Open RebornLauncher.exe in the RebornLauncher folder.
3. Click Install / register browser links. It installs for your Windows user in %LOCALAPPDATA%\RebornLauncher without administrator access or startup changes. Existing pairing survives the update.
4. For EA app launch, use Choose BF4 installation for EA app and select your installed bf4.exe. The app reads __Installer\installerdata.xml for edition-specific EA content IDs. It does not launch this EXE directly. If the manifest is missing, choose the main BF4 installation directory or repair the game in EA app.
5. If not already paired, click Pair with my Reborn account. Sign in to Reborn, name the PC, authorize pairing and open the signed link before it expires. Confirm the Reborn account shown on Windows.
6. On the Reborn launcher page, select your PC and EA app or Steam, prepare the request, open Reborn Launcher and confirm. For a nonstandard Steam path, use Choose Steam.exe.

Selected-server join (BF4 PC only)
1. Install the included RebornJoinBridge folder in your DEFAULT Chrome or Edge browser: chrome://extensions or edge://extensions, Developer mode, Load unpacked, choose RebornJoinBridge. This beta is installed locally and is not in an extension store.
2. Log in to official BF4 Battlelog with the EA account owning BF4. Select your BF4 PC soldier and enable plugin-free game launching in Battlelog settings. Keep EA app running and signed in.
3. On Reborn, select a server with a Battlelog GUID. Click Join server / EA app, choose your paired PC, prepare the request and open Reborn Launcher. Confirm on Windows.
4. The default browser opens that official server page. In the Reborn bridge panel, check the displayed EA soldier and click Join with my EA account.
5. Keep Battlelog open for server passwords and EA launch prompts. The original-style bottom bar on Battlelog and Reborn shows reported queue / loading / game-ready status when both tabs use the same browser. Cancel queue is enabled only for a matching queued reservation; it never closes BF4. The bridge invokes EA's official join flow; it does not merely leave you to select the server again. A submitted request is not proof that you entered the match.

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
