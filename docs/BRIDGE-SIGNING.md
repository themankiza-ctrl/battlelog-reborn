# Windows Bridge signing

The Step 8 workflow uses SignPath as an optional provider. A code-signing certificate and provider approval are still required. Do not use the Reborn ticket key for Authenticode. The certificate private key stays with the signing provider.

## One-time setup

1. Review the branch changes before merging. The signing workflow expects the Step 7 Bridge source and manifest. The deployed Step 7 binary remains unsigned.
2. Connect the repository to SignPath and configure the project to accept only builds from its protected main branch and the Build Windows Go Bridge workflow. Use an artifact configuration with one file at the ZIP root named RebornBridge.exe. Use production Authenticode signing with SHA-256, a trusted timestamp and required approval. See the [SignPath GitHub integration](https://docs.signpath.io/trusted-build-systems/github).
3. Protect the GitHub environment named `bridge-signing` with main-only deployment and required reviewers where available. Use a submitter-only credential. Never put a private key, password or provider token into source files, chat or cPanel.
4. Add the following GitHub environment settings before dispatch.

| Kind | Name | Value |
|---|---|---|
| Secret | SIGNPATH_API_TOKEN | Scoped SignPath submission token |
| Variable | SIGNPATH_ORGANIZATION_ID | Provider organization ID |
| Variable | SIGNPATH_PROJECT_SLUG | Approved project |
| Variable | SIGNPATH_SIGNING_POLICY_SLUG | Production signing policy |
| Variable | BRIDGE_SIGNER_SHA256 | Expected SHA-256 fingerprint of the signing certificate, 64 hexadecimal characters without separators |

Obtain the fingerprint independently from the approved certificate. Review changes on certificate renewal. The public GitHub repository has no detected project license. Confirm ownership, license and eligibility before requesting SignPath Foundation sponsorship.

## Release

Run **Build Windows Go Bridge** manually on main with **sign_release** enabled. Review the commit and approve the request in the configured systems. Ordinary pushes only build the unsigned test artifact. If approval, signature validation, publisher matching or timestamp verification fails, there is no signed release artifact.

Use only **RebornBridge-signed** for a signed release. Confirm that the release version and key ID match the target deployment. Copy RebornBridge.exe to the private app's bridge directory, restart Reborn and verify the public download. Publish the accompanying bridge-manifest.json under public/downloads. Run npm run release in the repository so release.json and bridge-manifest.json record the signed hash. Keep the original executable and manifest together for rollback. No automatic production deployment occurs.

On a Windows test machine, check both public download URLs with SignTool and compare each SHA-256 to the signed manifest. Test Chrome pairing and joining before announcing the update. Authenticode does not guarantee disappearance of SmartScreen reputation warnings.
