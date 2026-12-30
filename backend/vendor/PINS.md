# Vendored Package Pins

Packages in this directory are NOT managed by npm. They are imported directly
from `vendor/` paths and updated only via explicit code review and re-pin.

Do NOT:
- Add these packages back to `package.json`
- Upgrade via `npm update`, Dependabot, Renovate, or any automated tool
- Modify files inside these directories without recording the change below

To update a vendored package:
1. Copy the new version from a clean `npm pack` or `node_modules/` after isolated install
2. Update the version, upstream commit hash, date, and integrity hash in this file. The commit is
   the one behind the upstream release tag (`git ls-remote --tags <repo>`), cross-checked against
   npm's `gitHead` (`npm view <pkg>@<ver> gitHead`) — when they disagree, use the tag and note it
3. Review the diff — treat it like a code review, not a dependency bump
4. Record a CHANGELOG entry explaining why the update was necessary

---

## libphonenumber-js

| Field | Value |
|---|---|
| **Version** | 1.12.41 |
| **Upstream commit** | `aa91fea8036e07231118e9d7db3a3f906229d820` (tag `v1.12.41`, gitlab.com/catamphetamine/libphonenumber-js; matches npm `gitHead`) |
| **npm integrity** | `sha512-lsmMmGXBxXIK/VMLEj0kL6MtUs1kBGj1nTCzi6zgQoG1DEwqwt2DQyHxcLykceIxAnfE3hya7NuIh6PpC6S3fA==` |
| **Pinned date** | 2026-04-12 |
| **Risk reason** | Single maintainer; sits at the front of every phone auth code path |
| **Import site** | `backend/src/shared/utils/crypto.util.js` |

## jose

| Field | Value |
|---|---|
| **Version** | 4.15.9 |
| **Upstream commit** | `051a18e13c9df98d0cfb7d9a7cca7f3746f23526` (tag `v4.15.9`, github.com/panva/jose; matches npm `gitHead`) |
| **npm integrity** | `sha512-1vUQX+IdDMVPj4k8kOxgUqlcK518yluMuGZwqlr44FS1ppZB/5GWh4rZG89erpOBOJjU/OBsnCVFfapsRz6nEA==` |
| **Pinned date** | 2026-11-03 |
| **Risk reason** | Auth infrastructure; signs and verifies every primID session token and Apple identity token |
| **Import sites** | `backend/src/shared/utils/jwt.util.js`, `backend/src/modules/verify/verify.controller.js` |
| **Vendored files** | Only `LICENSE.md`, `package.json`, and `dist/node/cjs/` from the `npm pack` tarball. `dist/browser`, `dist/node/esm`, `dist/types`, and `README.md` are deliberately omitted |

Zero dependencies. The vendored tree's only `require()`s are the Node built-ins `buffer`,
`crypto`, `events`, `http`, `https`, `util`, and `zlib` — verified with
`grep -rhoE "require\(\"[^.\"][^\"]*\"\)" vendor/jose/dist/node/cjs | sort -u`.

## jsonwebtoken

Removed 2026-11-03. Replaced by vendored `jose` 4.15.9 (zero dependencies). Removed
jsonwebtoken 9.0.3 and its 13 vendored runtime dependencies (jws, jwa, ecdsa-sig-formatter,
buffer-equal-constant-time, safe-buffer, ms, semver, lodash.*).

## @cyclonedx/cyclonedx-npm

| Field | Value |
|---|---|
| **Version** | 7.0.1 |
| **npm integrity** | `sha512-ad9Txz9j8cDrdzlqnqiNEu3axHDy/pv3RjnuaYk4sXvtZdl0GMts3TnKOE9ktg+oDHQiYjrIeZgjxkaRDq1nuA==` |
| **Pinned date** | 2026-12-23 |
| **Reason for last update** | 4.2.1 hard-depended on libxmljs2 (critical type-confusion advisory, no patched release), which also pulled in node-gyp, tar (critical) and cross-spawn. In 7.x libxmljs2 is an optional peer used only for XML output; primID generates JSON SBOMs only, so it is not installed. Output is now CycloneDX spec 1.7. |
| **Note** | SBOM generator — devDependency, not vendored to vendor/; pinned in package.json as exact version. The frontend CI job runs the same version via `npx --yes @cyclonedx/cyclonedx-npm@7.0.1`; keep the two in step. |

## Node.js runtime

| Field | Value |
|---|---|
| **Version** | 24.22.1 (LTS) |
| **Pinned date** | 2026-10-26 |
| **Reason for last update** | Node.js October 21, 2026 security releases — https://nodejs.org/en/blog/vulnerability/october-2026-security-releases (moved off EOL 20.x) |
| **Source of truth** | `/.nvmrc` |
| **Must match** | `engines.node` in backend, frontend, primid-social-listener `package.json`; `node-version-file: .nvmrc` in `.github/workflows/ci.yml`; `NODE_VERSION` in `render.yaml` and in each Render service dashboard (the dashboard value wins on Render) |

## Socket.dev CLI

| Field | Value |
|---|---|
| **Version** | `@socketsecurity/cli@1.1.82` |
| **Pinned date** | 2026-10-26 (first recorded here; version already in use in CI) |
| **Used in** | `.github/workflows/ci.yml` — Socket.dev supply chain scan step in the backend, frontend, and social-listener jobs, invoked as `npx --yes @socketsecurity/cli@1.1.82 scan create --defaultBranch --pendingHead` |
| **Note** | Not a dependency of any package; fetched by exact version at CI time. Do not use `SocketDev/action@v1` (broken in `mode: cli`) |

## GitHub Actions

Pinned to full commit SHAs in `.github/workflows/ci.yml` (tags are mutable; SHAs are not). Each
SHA is the commit behind the exact release tag, which was also the target of the floating major
tag at pin time. Update by resolving the new release tag with
`git ls-remote --tags https://github.com/actions/<name>`, reviewing the release notes and the diff
between SHAs, and recording it here.

| Action | Release | Commit SHA | Pinned date |
|---|---|---|---|
| `actions/checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` | 2026-10-26 |
| `actions/setup-node` | v7.1.0 | `949feb2413d6458794dcd2491c4babbbce0c15c1` | 2026-10-26 |
| `actions/upload-artifact` | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` | 2026-10-26 |

**v4 → v7 review (2026-10-26).** All three now run on the `node24` action runtime (GitHub-hosted
runners satisfy the ≥2.327.1 runner requirement). Breaking changes checked against this workflow:
- checkout v6 persists credentials to a separate file; v7 refuses fork-PR checkout under
  `pull_request_target`/`workflow_run`. CI uses neither git push nor those triggers — no impact.
- setup-node v5 auto-caches when `package.json` has `packageManager` (none does; `cache: npm` is
  explicit); v6 limits auto-cache to npm; v7 drops the dummy `NODE_AUTH_TOKEN` export (CI never
  publishes). `node-version-file: .nvmrc` is unchanged — no impact.
- upload-artifact v7 adds `archive` (default `true`, unchanged zip behavior) — no impact.
Every input the workflow uses (`node-version-file`, `cache`, `cache-dependency-path`, `name`,
`path`, `retention-days`) is present in each pinned `action.yml`.

`.github/workflows/scorecard.yml` (OpenSSF Scorecard) pins its own set, separate from `ci.yml`.
Resolve `ossf/` and `github/` actions from their own repos (`https://github.com/<owner>/<name>`).

| Action | Release | Commit SHA | Pinned date |
|---|---|---|---|
| `actions/checkout` | v4.2.2 | `11bd71901bbe5b1630ceea73d27597364c9af683` | 2026-12-29 |
| `ossf/scorecard-action` | v2.4.1 | `f49aabe0b5af0936a0987cfb85d86b75731b0186` | 2026-12-29 |
| `actions/upload-artifact` | v4.6.1 | `4cec3d8aa04e39d1a68397de0c4cd6fb9dce8ec1` | 2026-12-29 |
| `github/codeql-action/upload-sarif` | v4.39.7 | `536ab0cf61cdc964bbc218ac93b5274e7c297b2c` | 2026-12-30 |

`upload-sarif` moved from the floating `@v3` tag to the v4.39.7 SHA, the same release CodeQL
default setup runs. Its only input here, `sarif_file`, is unchanged in v4.

## bcrypt

Not vendored — removed from the codebase. `bcrypt` was listed in `package.json`
but was unused in Sprint 1 source. Sprint 1 has no password auth. If bcrypt
becomes necessary in a future sprint, vendor it at that time following the
procedure above (native `node-pre-gyp` bindings require extra scrutiny of the
prebuilt binary provenance).
