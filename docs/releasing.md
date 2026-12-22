# Releases

Every merge to `main` releases a new version of both SDKs. The release tag identifies both. The manifest format has its own version. Customer revision IDs are independent of both.

## How a merge becomes a release

The [release workflow](../.github/workflows/release.yml) runs on every push to `main`.

1. **Plan.** It collects the pull requests merged since the last `v*` tag and reads their labels. The largest requested bump wins. No label means patch.
2. **Verify.** It applies the version to `package.json` and `package-lock.json`, runs the full test suite, then packs and installs the exact npm tarball in an isolated client alongside a separate Go consumer.
3. **Tag.** It commits the version change as `Release vX.Y.Z [skip ci]` and pushes that commit and its tag to `main` in one atomic push. The push fast-forwards only. If `main` moved during the run, nothing is pushed and the newer run releases everything.
4. **GitHub release.** It attaches the tested tarball, JSON Schema, role catalog and SHA-256 checksums.
5. **npm.** It publishes the same tarball through npm trusted publishing with provenance. No npm token is stored in the repository.

| Label on the PR | Effect                                                 |
| --------------- | ------------------------------------------------------ |
| _(none)_        | Patch: `0.1.0` → `0.1.1`                               |
| `release:minor` | Minor: `0.1.4` → `0.2.0`                               |
| `release:major` | Major: `0.9.2` → `1.0.0`                               |
| `release:none`  | Do not release this PR. It ships with the next release |

Label the PR before merging. The workflow reads labels at merge time.

A `release:none` PR opts only itself out. If another PR merged since the last tag asks for a release, that release includes both.

To ship an exact version, raise `version` in `package.json` and `package-lock.json` within the PR, for example with `npm version 1.0.0 --no-git-tag-version`. A version above every released version ships as written.

The next version always comes after the highest version that is tagged or on npm. A half-finished run therefore never reuses a number. Never reuse or delete a published tag.

### Manual runs

Actions → Release Brand Context → Run workflow on `main`. Choose `auto` to read PR labels, or force `patch`, `minor` or `major`. Use this to release `release:none` changes or retry after fixing a failure.

### Re-running a failed job

Use "Re-run failed jobs", not "Re-run all jobs". Failed jobs reuse the tested artifacts from the original run. The GitHub and npm jobs compare digests with assets already published and proceed only if they match. A failed npm job therefore never leaves a different tarball on npm than on GitHub. Re-running all jobs plans again from the original commit, sees that `main` has moved past it and stops without publishing.

### Required repository settings

GitHub Actions must be able to push to `main`. A ruleset or branch protection rule that requires pull requests on `main` must list GitHub Actions in its bypass list. Otherwise the Tag job fails with a push error and nothing is published.

## One-time npm setup

Do this once, ideally before merging the PR that adds automatic releases. Trusted publishing cannot create a new package, so `@texturehq/brand-context` must exist on npm first. Until then the npm job fails with a pointer to this section. The GitHub release still completes.

You need an npmjs.com account with two-factor authentication. The account needs permission to publish public packages in the `@texturehq` org.

### 1. Publish v0.1.0 by hand from the verified release

Work in a fresh temporary directory, outside any Texture checkout. The mono repo routes `@texturehq` to GitHub Packages, and a stray `.npmrc` would send this package to the wrong registry.

```sh
cd "$(mktemp -d)"
printf '@texturehq:registry=https://registry.npmjs.org/\n' > .npmrc
npm login --registry=https://registry.npmjs.org/
npm whoami --registry=https://registry.npmjs.org/

gh release download v0.1.0 --repo TextureHQ/brand-context
sha256sum -c SHA256SUMS   # on macOS: shasum -a 256 -c SHA256SUMS

npm publish ./texturehq-brand-context-0.1.0.tgz --access public --ignore-scripts \
  --registry=https://registry.npmjs.org/
```

Check that `npm view @texturehq/brand-context@0.1.0 --registry=https://registry.npmjs.org/` returns the package.

### 2. Configure the trusted publisher

Use npm 11.10 or newer from the same directory:

```sh
npm trust github @texturehq/brand-context \
  --repository TextureHQ/brand-context --file release.yml \
  --registry=https://registry.npmjs.org/
```

Or on npmjs.com, open the package → Settings → Trusted publishing → GitHub Actions. Enter organization `TextureHQ`, repository `brand-context` and workflow `release.yml`. Leave the environment empty. Allow `npm publish`.

npm expires a new trusted publisher if no publish uses it within two days. Merge a PR, or start a manual run, within that window. If it lapses, delete the configuration and create it again.

### 3. Lock down token publishing

After the first automated publish succeeds, open the package → Settings → Publishing access. Choose "Require two-factor authentication and disallow tokens". Trusted publishing keeps working.

### If the first automated release ran before setup

The GitHub release will be complete, but the npm job will have failed. Finish steps 1 and 2. Then use "Re-run failed jobs" on that workflow run. The run publishes its own tested tarball.

## Verify consumers

```sh
npm view @texturehq/brand-context version --registry=https://registry.npmjs.org/
npm install @texturehq/brand-context
go get github.com/TextureHQ/brand-context@latest
```

Each release also lists its archive, JSON Schema, role catalog and `SHA256SUMS` on GitHub. Validate a real profile and the role exports before upgrading consumer lockfiles.
