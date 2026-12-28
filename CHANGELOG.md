# Battlelog Reborn changes

## Unreleased

- Add the paired Go Windows helper at /downloads/RebornBridge.exe and account-protected /api/launcher/join-ticket with the existing signed BF4 game ID requests.
- Add an on-demand 3D inspector to weapon pages with bundled Three.js, a labeled generic illustration and optional licensed GLB models, including Meshopt-compressed ones. OBJ/MTL models are no longer supported.
- Load weapon lists from a small compressed index and fetch attachments and variants for one weapon at a time.
- Replace the commercial Purista font with the open-licensed Barlow Condensed, and the Battlelog, Battlefield 4 and expansion logos with plain text.
- Replace the damaged BF4 and BF1 cover images on Home and in the game menu, and add an original site icon.
- Show EA's fan-site notice in the footer.
- Serve theme artwork as WebP, and re-encode the background video from 1.38 MB to 152 KB. Phones, reduced-motion and data-saver visitors get the still image only.
- Load the Com Center and search panel separately from the main bundle, and keep React in its own long-cached file.
- Replace both bridge preview pages with /bridge-preview.html, which shows the real panel in English or Serbian.
- Offer the whole site in English and Serbian. The header button and Settings → Appearance switch the language, `?lang=sr` links to it, and a Serbian browser starts in Serbian.
- Join Bridge 0.4.4 shows its panel in the language chosen on Reborn.
- Keep text readable (WCAG AA contrast, at least 4.5:1) on all 46 themes and over your own background image. Panels, text and accent colours adjust only where a theme needs it.
- Show the theme menu above an open Com Center panel instead of behind it.
- Open the game and theme menus with the arrow keys, Home, End and Escape, skip straight to the page content with Tab, and close search by clicking outside it.
- Stop background video, page animations, menu transitions and 3D motion when the system asks for reduced motion.
- Keep the player lookup buttons inside the scoreboard on narrow columns.


- Join a selected BF4 PC server from Reborn using its numeric game ID and the paired Reborn Windows Bridge. The Windows installer sets up browser links and opens pairing. The server browser, server page and Squad Night use Reborn for joining and recovery.

## 0.7.7

- The launcher stays compact until opened. It collapses after inactivity, scrolling outside the launcher, or clicking outside it. Open it from the bottom-left button with a mouse, keyboard or tap.
- The server details sidebar scrolls independently on desktop and uses the space available above the launcher.

## 0.7.6

- Detect ended BF4 Battlescreen sharing and reconnect through the browser tab picker.
- Zoom and pan the map with mouse, touch or keyboard and save the framing to reuse it after reconnecting or reloading.
- The map fullscreen hides controls after inactivity and offers an optional server strip on the second screen.

## 0.7.5

- Browse existing saved loadouts with weapons, attachment selections, class labels and notes. Open any card in Loadout Lab or on the second screen.
- Chart reported kills, accuracy and time used from existing Combat Analyst snapshots. Add local unlock reminders with optional dates and mark them complete from the main page or second screen.
- Switch the second screen between server information and loadout tools.

## 0.7.4

- Open a server on a second screen from the server browser or server page. BF4 supports the shared Battlelog Battlescreen tab, recent Bridge join status from another Reborn tab and configurable panels. BF6 shows selected server status.
- Settings groups appearance, second-screen preferences and per-game homepage layouts. Rearrange, hide or reset homepage panels.
- Import a BF4 `user.cfg` or `PROFSAVE_profile`, compare against a reference, and download an original or edited copy. Files are processed in the browser.

## 0.7.3

- Search from any page using the header or Ctrl+K / Command+K. Search across game sections for pages, weapons, live servers and BF4 maps, and exact soldier names.
- Launch Doctor shows the expected and detected BF4 Bridge versions, Battlelog tab checks and a copyable diagnostic report without account or server details.
- Loadout Lab adds shareable target health, hit patterns, distance and optional flight time to the existing comparison data. Results identify the fastest modeled time at the chosen range and flag reloads.

## 0.7.2

- BF4 Bridge 0.4.1 removes a duplicate legacy click handler and creates a fresh request after a failed join. Server cards include an explicit manual Battlelog link.
- BF6 restores the latest scoped Portal snapshot from SQLite after restart and labels it stale while the provider is unavailable. Saved BF6 server names remain searchable independently of the feed.
- Squad Night extends BF4 and BF6 community events with a group, primary and backup servers, RSVPs, and a shareable event link. BF4 uses Bridge or official Battlelog; BF6 supports copying Portal experience and lobby codes.
- The standalone /api/health endpoint reports the Reborn and Bridge versions for deployment checks.

## BF4 Bridge 0.4.0

- Join server opens the selected Battlelog server in the current browser profile. The Bridge confirms the EA soldier on that tab and reports queue and launch events back to Reborn.
- Windows pairing is optional for BF4 server joins. The same server link opens Battlelog for manual joining without the extension.
- Added regression coverage for exact tab and document matching, local confirmation and queue reporting. Live BF4 on Windows remains to be verified.

## 0.7.1

- Fixed BF6 live requests in Cloudflare Workers: `redirect: error` is unsupported there and threw before sending the request. Requests now use manual redirects and reject non-success responses without following them.
- Applied the same compatibility fix to Steam verification/contact requests and the optional model adapter. Added a real Worker-runtime regression check and redirect rejection tests.
- Restored BF6 map artwork from GameTools' HTTPS `/maps/bf6/` CDN path, while rejecting unrelated and lookalike hosts.
- Verified a live BF6 Portal feed through the standalone Node application on 14 November 2026. Provider access remains external and the feed does not establish complete official-server coverage.
- EA account sign-in still requires an approved Reborn OAuth client; no EA credentials or desktop sessions are collected.

## 0.7.0

- Added BF4/BF6 Combat Analyst with private account-backed daily player/weapon snapshots, 7/30-day counter reports and charts, and explicit tracking deletion.
- Added manual start/end session reports, public friend weapon comparisons, weapon progress comparisons, Reborn milestones and downloadable report images.
- Added free rule-based coaching and approximate Weapon Lab alternatives based on personal usage. Optional OpenAI-compatible model integration is disabled until the owner configures it; each model question requires an explicit sharing checkbox.
- Added opt-in group weapon challenges. Only aggregate known contributions are shared; updates received after the deadline do not alter the result.
- Added optional 15-minute snapshot refresh while the page is visible and online. No background collector or historical backfill is enabled.
- Preserved the existing main design and BF1 work-in-progress status. See docs/COMBAT-ANALYST.md for retention and provider limitations.

## 0.6.0

- Added BF4/BF6 community groups, shareable group pages, member lists, events and RSVPs for signed-in Reborn members. Group creators manage their own groups and events; blocks are respected.
- Added soldier comparisons, downloadable profile cards and device-local daily career history collected from future profile visits.
- Added device-local weapon loadouts, shareable comparisons and approximate similar-weapon suggestions.
- Added BF4 automatic server refresh, recently viewed servers and a free-slot filter for known capacities.
- Grouped friends by their current Reborn section, added optional message notifications and an on-demand BF4 Battlelog server check.
- Added theme account save/restore, local background upload, darkness controls, performance mode and local Battlescreen viewer zoom.
- Marked BF1 as work in progress.

## Limits

- BF6 live data remains dependent on the upstream Portal feed. Live Node retrieval was verified in 0.7.1; availability on each hosting environment can differ. BF6 direct server or friend joining is not implemented.
- A BF4 join and active Battlescreen still require validation in an actual Windows, EA and game session. Reborn group and event attendance do not join an in-game squad or server.
- The older Soldier-page visit history and saved loadouts are device-local. Combat Analyst history is stored per account. Custom background images remain on the device. Theme, performance and darkness settings can be explicitly saved to an account.
