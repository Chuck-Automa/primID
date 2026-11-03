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

| Field | Value |
|---|---|
| **Version** | 9.0.3 |
| **Upstream commit** | `ed59e76ea37a80f54b833668c02a5271984dcba3` (tag `v9.0.3`, github.com/auth0/node-jsonwebtoken; matches npm `gitHead`) |
| **npm integrity** | `sha512-MT/xP0CrubFRNLNKvxJ2BYfy53Zkm++5bX9dtuPbqAeQpTVe0MQTFhao8+Cp//EmJp244xt6Drw/GVEGCUj40g==` |
| **Pinned date** | 2026-04-12 |
| **Risk reason** | Auth infrastructure; total platform compromise if tampered |
| **Import site** | `backend/src/shared/utils/jwt.util.js` |

### jsonwebtoken runtime dependencies — `vendor/jsonwebtoken/node_modules/`

Committed alongside jsonwebtoken so it resolves without npm. Previously these were supplied only
implicitly, hoisted into `backend/node_modules` by an unrelated, unused dependency (since removed);
without it a clean `npm ci` fails with `Cannot find module 'jws'`. `jws`/`jwa`/`ecdsa-sig-formatter`
perform the actual JWT signature work and get the same review bar as jsonwebtoken itself.

| Field | Value |
|---|---|
| **Pinned date** | 2026-10-26 |
| **Source** | `npm pack <name>@<version>`; each tarball integrity verified equal to the backend `package-lock.json` entry before extraction; no install scripts or native bindings in any package |
| **Reason for last update** | Initial vendoring — closes a transitive-dependency gap that left jsonwebtoken resolving its dependencies from npm |

| Package | Version | Upstream commit | npm integrity |
|---|---|---|---|
| `jws` | 4.0.1 | `34c45b2c04434f925b638de6a061de9339c0ea2e` (tag `v4.0.1`; npm `gitHead` points at an unrelated 2013 commit — tag used) | `sha512-EKI/M/yqPncGUUh44xz0PxSidXFr/+r0pA70+gIYhjv+et7yxM+s29Y+VGDkovRofQem0fs7Uvf4+YmAdyRduA==` |
| `jwa` | 2.0.1 | `02f44f3bfaacb43d5b4199157bfdc715ee2e70f0` (tag `v2.0.1`; matches `gitHead`) | `sha512-hRF04fqJIP8Abbkq5NKGN0Bbr3JxlQ+qhZufXVr0DvujKy93ZCbXZMHDL4EOtodSbCWxOqR8MS1tXA5hwqCXDg==` |
| `ecdsa-sig-formatter` | 1.0.11 | `c730235f4a54526f33f5309d80beb12ee298db6b` (tag `v1.0.11`; matches `gitHead`) | `sha512-nagl3RYrbNv6kQkeJIpt6NJZy8twLB/2vtz6yN9Z4vRKHN4/QZJIEbqohALSgwKdnksuY3k5Addp5lg8sVoVcQ==` |
| `buffer-equal-constant-time` | 1.0.1 | `a48282ae383e6728d1dea74e2de43e8a8a434326` (tag `v1.0.1`; no `gitHead` published) | `sha512-zRpUiDwd/xk6ADqPMATG8vc9VPrkck7T07OIx0gnjmJAnHnTVXNQG3vfvWNuiZIkwu9KrKdA1iJKfsfTVxE6NA==` |
| `safe-buffer` | 5.2.1 | `e4d9032c56faa8a024dce8b501b4e31d5c2ab300` (tag `v5.2.1`; `gitHead` is its parent commit — tag used) | `sha512-rp3So07KcdmmKbGvgaNxQSJr7bGVSVk5S9Eq1F+ppbRo70+YeaDxkw5Dd8NPN+GD6bjnYm2VuPuCXmpuYvmCXQ==` |
| `lodash.includes` | 4.3.0 | — none: generated by lodash-cli `modularize`, not published from a tagged commit; pinned by integrity only | `sha512-W3Bx6mdkRTGtlJISOvVD/lbqjTlPPUDTMnlXZFnVwi9NKJ6tiAk6LVdlhZMm17VZisqhKcgzpO5Wz91PCt5b0w==` |
| `lodash.isboolean` | 3.0.3 | — none: generated by lodash-cli `modularize`, not published from a tagged commit; pinned by integrity only | `sha512-Bz5mupy2SVbPHURB98VAcw+aHh4vRV5IPNhILUCsOzRmsTmSQ17jIuqopAentWoehktxGd9e/hbIXq980/1QJg==` |
| `lodash.isinteger` | 4.0.4 | — none: generated by lodash-cli `modularize`, not published from a tagged commit; pinned by integrity only | `sha512-DBwtEWN2caHQ9/imiNeEA5ys1JoRtRfY3d7V9wkqtbycnAmTvRRmbHKDV4a0EYc678/dia0jrte4tjYwVBaZUA==` |
| `lodash.isnumber` | 3.0.3 | — none: generated by lodash-cli `modularize`, not published from a tagged commit; pinned by integrity only | `sha512-QYqzpfwO3/CWf3XP+Z+tkQsfaLL/EnUlXWVkIk5FUPc4sBdTehEqZONuyRt2P67PXAk+NXmTBcc97zw9t1FQrw==` |
| `lodash.isplainobject` | 4.0.6 | — none: generated by lodash-cli `modularize`, not published from a tagged commit; pinned by integrity only | `sha512-oSXzaWypCMHkPC3NvBEaPHf0KsA5mvPrOPgQWDsbg8n7orZ290M0BmC/jgRZ4vcJ6DTAhjrsSYgdsW/F+MFOBA==` |
| `lodash.isstring` | 4.0.1 | — none: generated by lodash-cli `modularize`, not published from a tagged commit; pinned by integrity only | `sha512-0wJxfxH1wgO3GrbuP+dTTk7op+6L41QCXbGINEmD+ny/G/eCqGzxyCsh7159S+mgDDcoarnBw6PC1PS5+wUGgw==` |
| `lodash.once` | 4.1.1 | — none: generated by lodash-cli `modularize`, not published from a tagged commit; pinned by integrity only | `sha512-Sb487aTOCr9drQVL8pIxOzVhafOjZN9UU54hiN8PU3uAiSV7lx1yYNpbNmex2PK6dSJoNTSJUUswT651yww3Mg==` |
| `ms` | 2.1.3 | `1c6264b795492e8fdecbc82cb8802fcfbfc08d26` (tag `2.1.3`; matches `gitHead`) | `sha512-6FlzubTLZG3J2a/NVCAleEhjzq5oxgHyaCU9yYXvcLsvoVaHJq/s5xXI6/XXP6tz7R9xAOtHnSO/tXtF3WRTlA==` |
| `semver` | 7.7.4 | `5993c2e42bdf17c5f03e6360da51bc707fcee460` (tag `v7.7.4`; matches `gitHead`) | `sha512-vFKC2IEtQnVhpT78h1Yp8wzwrf8CM+MzKMHGJZfBtzhZNycRFnXsHk6E5TxIkkMsgNS7mdX3AGB7x2QM2di4lA==` |

## @cyclonedx/cyclonedx-npm

| Field | Value |
|---|---|
| **Version** | 4.2.1 |
| **npm integrity** | `sha512-SOA/96sf0wsgUYCRtFkLFm6WoFhG+q1BxdC84hPSn9J3xWlH1e7OnTPJT+WNUzTqzX1nSm5JhjRX4krozu2X+g==` |
| **Pinned date** | 2026-04-12 |
| **Note** | SBOM generator — devDependency, not vendored to vendor/; pinned in package.json as exact version |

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

## bcrypt

Not vendored — removed from the codebase. `bcrypt` was listed in `package.json`
but was unused in Sprint 1 source. Sprint 1 has no password auth. If bcrypt
becomes necessary in a future sprint, vendor it at that time following the
procedure above (native `node-pre-gyp` bindings require extra scrutiny of the
prebuilt binary provenance).
