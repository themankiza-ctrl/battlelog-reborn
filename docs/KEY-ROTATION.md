# Reborn Bridge 1.0.3 and browser extension 0.4.3

Steps 5 and 10 are skipped. Keep the existing hosting layout and https://reborn.prodajazlata.com.

## First rollout

The release ZIP is an overlay for the Step 6 cPanel app only. Verify a private rollback copy of the application, environment, data and signing key. Extract into a private staging folder first. Preserve the existing data directory, private key, .env and Apache rules. Copy the included runtime and launcher files, then server/index.mjs. Restart the Reborn Node process. Publish public/downloads/bridge-manifest.json after verifying both executable URLs match the new SHA-256. Check /api/health, /api/launcher/bridge-config and the extension ZIP. Keep the existing signing key in place. To roll back, restore the replaced files as a set and restart with the previous environment.

The current root signs the settings and remains the default ticket signer. The public key ID is SHA-256 in lowercase hex over the standard Base64 modulus, one LF, and the standard Base64 exponent. The Windows root pin remains unchanged. Generated extension ZIPs pin the configured root. The checked-in launcher/public-key.pem is a historical development fixture and is not a production key source.

Update installed Windows and extension clients before selecting a different ticket signer. Verify on Windows with Chrome, including pairing and direct join. Older clients and the legacy C# launcher only trust the original key and cannot follow a new signer. The Windows build has no Authenticode signature.

## Later ticket rotation

1. Keep REBORN_LAUNCHER_SIGNING_KEY or data/launcher-private.pem unchanged. Back up the current environment privately. Provision a separate RSA 2048–4096 bit private key with exponent 65537 in protected deployment storage.
2. Set REBORN_TICKET_SIGNING_KEY to the new private PEM via the hosting environment. For a rotation between delegated keys, set REBORN_PREVIOUS_TICKET_PUBLIC_KEY to the outgoing public SPKI PEM. Escaped newlines are supported. Never place either private PEM in the repository or release archive.
3. Restart, confirm the root kid stayed fixed and activeKid changed, then verify an actual join on updated clients. An unfamiliar ticket ID requires a fresh root-signed list from the fixed HTTPS endpoint. A failed refresh rejects the ticket.
4. Once every worker has switched, allow at least 90 seconds for outstanding tickets, remove the previous public key and restart. If needed, restore the previous signer and restart. Signed lists are valid for 180 seconds plus clock tolerance. Removing a delegated key does not revoke the root. Root compromise requires a new pinned release.
