# Releases

The release tag identifies both SDKs. The manifest format has its own version. Customer revision IDs are independent of both.

## Cut a release

1. Update the npm version and lockfile in a reviewed change. Run `npm ci --ignore-scripts`, `npm test` and `npm run release:pack`. Check the tarball inventory and license.
2. After checks pass on main, tag that commit using the matching stable version, for example `v0.1.0`. Push the tag. Never reuse a published tag.
3. The release workflow verifies the tag, tests both SDKs and installs the exact npm archive in an isolated client. It attaches the archive, JSON Schema, role catalog and SHA-256 checksums to GitHub. A separate job handles npm. Re-running a tag checks existing asset and package digests before proceeding.

## First npm publication

An npm maintainer with permission to create a public package under `@texturehq` must do this once. Use a fresh directory outside an application checkout. Ensure `npm config get @texturehq:registry` does not point to another registry. Sign in to the public npm registry with two-factor authentication.

```sh
gh release download v0.1.0 --repo TextureHQ/brand-context
shasum -a 256 -c SHA256SUMS
npm publish ./texturehq-brand-context-0.1.0.tgz --access public --ignore-scripts --registry=https://registry.npmjs.org/
```

Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) on that package. Choose GitHub Actions, organization `TextureHQ`, repository `brand-context` and workflow `release.yml`. Leave the environment empty and permit direct publishing. Configure trust close to the next release so the first authenticated workflow publish falls within npm’s validation window. No repository token is required.

If the initial package is absent, the v0.1.0 job reports registry publication pending. Re-run the workflow on that tag after the manual upload to compare the npm integrity digest. Later versions use OIDC automatically and fail if npm rejects the upload.

## Verify consumers

Install the pinned module with `go get github.com/TextureHQ/brand-context@v0.1.0`. For TypeScript use the GitHub release archive in the README, or `npm install @texturehq/brand-context@0.1.0` once it is on the public registry. Validate a real profile and the role exports before upgrading consumer lockfiles.
