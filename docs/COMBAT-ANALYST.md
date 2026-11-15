# Combat Analyst — 0.7.0

BF4 and BF6 are supported. BF1 remains work in progress. Reborn has no subscriptions or microtransactions for these features. The default coach needs no model or paid API.

## Use

1. Sign in to Reborn and create a community profile in Com Center.
2. Open Combat Analyst from BF4/BF6 navigation, or the Soldier profile button. Add an exact public PC soldier name to enable tracking (up to six soldiers per account across both games).
3. Refresh to save the latest daily snapshot. Enable the optional 15-minute refresh while this tab is visible and online. This setting is off by default and is not a server scheduler.
4. Return on another UTC day for progress history. Choose 7 or 30 days, a weapon, or a second weapon for comparison. Download report image creates a PNG locally for sharing yourself.
5. Start a session before playing, then end it afterwards. These are requested cumulative snapshots, not an integration with match telemetry.
6. Enter a friend's public game name for current weapon totals. Private Reborn history is never used for that comparison.
7. Join a community group to create or opt into a weapon challenge. Joining shares only your known contribution in a group aggregate. Refresh before the deadline to update it. Leaving or deleting tracking removes your participation and contribution.

## Data and privacy

Tracking is explicit and scoped to the signed-in Reborn member. Public soldier names do not verify game-account ownership. Only backend-loaded provider data is accepted; clients cannot submit fabricated readings. Account cookies and existing request-origin protections apply to the analyst API. The account that enabled tracking owns its private history, even if the public soldier is also tracked by another member.

One snapshot per UTC day is retained, using that day's latest received reading. Reads cover the past 31 days; older daily snapshots are pruned on the next write. Session history shows the latest 30 sessions; ended sessions older than 31 days are pruned when a new session starts. There is no claim of an unattended deletion scheduler. Deleting tracking removes its snapshots, sessions and challenge memberships immediately.

Challenges keep a baseline and last received weapon kill count for each explicitly joined participant. Only the combined known difference and available-participant count are returned to group members. Updates stop at the deadline. There is no automatic fetch at the deadline; this is the last received progress, not a verified final game score. Membership changes or leaving can change the group aggregate. Creators or group owners can delete a challenge.

## Interpretation and limits

- History starts at opt-in. No older days or missing matches are backfilled.
- BF4 Battlelog / GameTools and BF6 GameTools remain external dependencies. BF6 live profile availability has not been verified for this release; missing permissions or stats produce an error or unavailable fields, not demo data.
- Provider responses can be cached for several minutes. A received timestamp is not a last-played timestamp or a guarantee of fresh game telemetry. Session windows can include delayed or multiple matches.
- Missing counts and counter resets produce an unavailable difference. A newly reported weapon without a baseline is excluded from change totals. K/D, KPM, accuracy and headshot percentage are lifetime values supplied by the provider; period percentages are not invented from differences.
- Charts show recorded dates in order. Missing fields break the line. The table is the exact record.
- The free coach uses deterministic rules, including a minimum of 50 kills for KPM recommendations. It does not infer aim, recoil control, tactics or play style. Weapon Lab alternatives use approximate same-class archived specs, not a verified current meta or attachment optimizer.
- Milestones at 500 / 1,000 / 5,000 weapon kills are portal labels and do not unlock anything in the game.

## Optional model

The AI model button is disabled until all required server settings are configured. The model is not installed or activated by this release. Use an OpenAI-compatible chat-completions service. A self-hosted model can avoid API charges; its hardware, hosting and licensing are your choice.

Server environment variables:

```dotenv
# Full chat completions endpoint, not just the base URL:
REBORN_ANALYST_AI_URL=http://127.0.0.1:1234/v1/chat/completions
REBORN_ANALYST_AI_MODEL=your-installed-model-id
# Optional, server-only credential:
REBORN_ANALYST_AI_TOKEN=
```

HTTP is accepted only for loopback hosts, useful when the standalone Node/cPanel server and model run on the same machine. A hosted Sites Worker needs a reachable HTTPS model service; its localhost is not your desktop. Do not expose a local model publicly without appropriate authentication. The endpoint is configured by the operator, never supplied by a visitor. Secrets must not be added to source control, browser code, or an exported ZIP.

Before each use, the visitor chooses AI mode and checks the sharing checkbox. The server sends the question (up to 300 characters), selected soldier name, current and earliest available saved statistics (up to 20 weapons each) to the displayed configured host. It sends no Reborn credentials, private messages, friends or other members' histories. The response is plain text and may be wrong. Five model requests per account per five minutes are allowed; requests time out after 12 seconds and oversized responses are rejected. The default rule-based coach does not make these external requests.

## Development

`npm run test:analyst` checks private ownership, missing data, identity changes, deletion during an in-flight refresh, sessions, challenge consent/deadlines and the optional model contract. `npm run typecheck` checks the full TypeScript application. Migrations 0008–0010 are additive and must be applied in order by the normal deployment or standalone SQLite startup.
