# BF6 Portal live feed

The main server browser reads BF6 server data on the backend. The browser calls Reborn's same-origin `servers.list` oRPC procedure. It never calls an external feed directly or receives a provider credential.

The default provider is GameTools' documented BF6 Portal endpoint:

`https://api.gametools.network/bf6/servers/?region=all&limit=250`

This is a third-party view of reported Portal servers. It may be incomplete and does not represent the full official matchmaking pool. The browser displays up to 250 validated entries, sorted by population by default. A receipt time is the time Reborn successfully fetched the response, not a guarantee of upstream freshness. Missing player/capacity/queue values display as unknown. This feed cannot measure the visitor's PC ping; the BF6 list displays region instead.

## Refresh and failure behavior

- Server snapshots are shared within a backend process/isolate for 30 seconds. Concurrent callers share one pending fetch. Names, modes, maps and regions can be filtered without generating a separate upstream feed for each request.
- The visible BF6 browser can refresh every 60 seconds. It pauses in a hidden tab and after a failed feed response. The manual refresh control uses the same backend cache.
- A failed refresh preserves a previously successful snapshot for at most five minutes, explicitly labeled stale. Older rows are removed. An unavailable response differs from a successful empty list.
- Malformed JSON, provider errors and records with invalid IDs/names do not replace a good snapshot. Unreported counters are never presented as reported zeroes, and no ping or tick rate is fabricated.
- HTTP 403 stops further provider requests for that adapter instance. There is no proxy rotation, alternate host, fingerprint change or access-control bypass. The operator must resolve authorized access and restart the process, or configure an independently authorized compatible provider. A Worker deployment may have multiple independent isolates.
- Temporary failures have a cooldown. The UI stops automatic refresh until the feed succeeds again. Credentials and provider error bodies never appear in public responses.

## Optional operator configuration

Leave these unset to use GameTools. If you have an authorized BF6 Portal data provider that returns the compatible JSON shape below, configure:

```text
REBORN_BF6_FEED_URL=https://your-authorized-provider.example/bf6/servers
REBORN_BF6_FEED_TOKEN=optional-server-only-bearer-token
```

The URL is an operator-controlled setting, never a request parameter or public form field. It requires HTTPS, no embedded username/password or fragment, and a public hostname/address. Literal private/local addresses and redirects are rejected. The optional token is sent only in the outbound Authorization header. Store it in the hosting secret manager or cPanel environment variables, never client code, Git or a public file. These settings are not a way to bypass a provider's denial.

Configure the optional values as Worker bindings/secrets on Sites, or as Node application environment variables in the standalone cPanel package. Restart after changes. Do not enter EA browser session cookies or Portal session IDs here.

## Compatible provider shape

The illustrative contract below is not a captured live server:

```json
{
  "servers": [{
    "serverId": "public-server-id",
    "prefix": "Example server",
    "currentMap": "Example map",
    "mode": "Conquest",
    "playerAmount": 40,
    "maxPlayers": 64,
    "inQue": 0,
    "region": "Europe"
  }]
}
```

`name`/`server`, `maxPlayerAmount`, `inQueue`, `mapName`/`map` and `mapImage` are accepted aliases. Empty `errors: []` does not reject an otherwise valid successful response. IDs are deduplicated; malformed entries are discarded. A nonempty response with no usable entries is invalid, not an empty success. Counter values must be nonnegative integers. Only approved HTTPS EA/Battlelog map-image hosts and GameTools’ `https://cdn.gametools.network/maps/bf6/` artwork are accepted.

## Skills and source review

The find-skills workflow was run for Battlefield and API integration. No dedicated BF6 live-feed skill was found among those results. A well-used general option was `wshobson/agents@nodejs-backend-patterns`; it provides backend patterns, not a Battlefield data source or permission to bypass access controls. No new skill was installed into the project. The existing source-driven, API design and test-driven workflows were used.

An alternative community client, `Battlefield6/API`, was reviewed. Its examples require a Portal gateway session and focus on experiences/blueprints; it was not treated as a verified public live-server feed. Reborn does not collect EA session headers to use that client.

References:

- GameTools API documentation: https://api.gametools.network/docs
- TanStack Query v5 retry controls: https://tanstack.com/query/v5/docs/framework/react/guides/query-retries
- TanStack Query v5 previous-data handling: https://tanstack.com/query/v5/docs/framework/react/guides/paginated-queries
- Skill candidate: https://skills.sh/wshobson/agents/nodejs-backend-patterns
- Alternative client source: https://github.com/Battlefield6/API

## Validation and limits

Run `npm run test:servers`, the existing service tests, typecheck and the production build. Tests cover real adapter code with deterministic provider responses, including success, empty/malformed payloads, coalescing, 403, stale expiry, cooldowns and secret confinement.

Earlier development requests returned HTTP 403. On 14 November 2026 a new ordinary public API request succeeded with HTTP 200 and 100 Portal server records. The same records were successfully fetched through the bundled Node application's actual oRPC endpoint. These checks are snapshots of availability, not a promise of complete or perpetual coverage.

The hosted 0.7.0 Worker still returned NETWORK_ERROR because `redirect: error` is not supported by Cloudflare Workers and throws during Request construction, before a network request is sent. Version 0.7.1 uses `redirect: manual`; every non-2xx response, including a redirect, is rejected without following it. This preserves the credential boundary. The same fix applies to Steam and the optional model adapter. `tests/worker-fetch.mjs` executes the production feed/model code in the actual Worker engine, rather than testing only with Node's more permissive Request implementation.

The live provider now supplies map artwork on cdn.gametools.network. The parser accepts only its BF6 maps path; lookalike domains, embedded credentials, HTTP and unrelated paths are rejected. Fixture-based tests are still labeled as fixtures, separately from live checks.

Provider-side contract reference: https://github.com/community-network/gametools.network-website/blob/main/src/api/ReturnTypes.tsx and its server results component. These references confirm field compatibility, not a successful live retrieval.
