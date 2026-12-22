import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  bump,
  combineLevels,
  levelFromLabels,
  nextVersion,
} from "../scripts/next-version.mjs";

const cli = (env) =>
  execFileSync(process.execPath, ["scripts/next-version.mjs"], {
    env: { PATH: process.env.PATH, ...env },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

test("patch-bumps the highest released version by default", () => {
  assert.equal(
    nextVersion({ current: "0.1.0", released: ["0.1.0"], level: "patch" }),
    "0.1.1",
  );
});

test("bumps from npm or tags when package.json lags behind", () => {
  // main still says 0.1.0 but 0.1.3 already shipped (e.g. a failed push-back).
  assert.equal(
    nextVersion({
      current: "0.1.0",
      released: ["0.1.0", "0.1.3", "0.1.2"],
      level: "patch",
    }),
    "0.1.4",
  );
});

test("an explicit version raised in the PR ships as-is", () => {
  assert.equal(
    nextVersion({ current: "0.2.0", released: ["0.1.7"], level: "patch" }),
    "0.2.0",
  );
});

test("the first-ever release uses package.json", () => {
  assert.equal(
    nextVersion({ current: "0.1.0", released: [], level: "patch" }),
    "0.1.0",
  );
});

test("ignores prerelease placeholders such as 0.0.0-stage", () => {
  assert.equal(
    nextVersion({
      current: "0.1.0",
      released: ["0.0.0-stage", "0.1.0"],
      level: "minor",
    }),
    "0.2.0",
  );
});

test("release:none skips the release", () => {
  assert.equal(
    nextVersion({ current: "0.1.0", released: ["0.1.0"], level: "none" }),
    null,
  );
});

test("bump levels reset lower components", () => {
  assert.equal(bump("1.4.9", "patch"), "1.4.10");
  assert.equal(bump("1.4.9", "minor"), "1.5.0");
  assert.equal(bump("1.4.9", "major"), "2.0.0");
});

test("labels choose the level; none wins, larger bump wins otherwise", () => {
  assert.equal(levelFromLabels([]), "patch");
  assert.equal(levelFromLabels(["documentation"]), "patch");
  assert.equal(levelFromLabels(["release:minor"]), "minor");
  assert.equal(levelFromLabels(["release:minor", "release:major"]), "major");
  assert.equal(levelFromLabels(["release:major", "release:none"]), "none");
});

test("queued merges ship the largest bump; release:none only opts itself out", () => {
  assert.equal(combineLevels([]), "patch");
  assert.equal(combineLevels(["none"]), "none");
  assert.equal(combineLevels(["none", "none"]), "none");
  assert.equal(combineLevels(["none", "patch"]), "patch");
  assert.equal(combineLevels(["patch", "minor", "patch"]), "minor");
  assert.equal(combineLevels(["major", "none"]), "major");
  assert.throws(() => combineLevels(["huge"]));
});

test("CLI reads labels per PR and prints step outputs", () => {
  assert.equal(
    cli({
      CURRENT: "0.1.0",
      RELEASED: "0.1.0\n0.1.1\n",
      PR_LABELS: JSON.stringify([["release:none"], ["release:minor", "bug"]]),
    }),
    "level=minor\nversion=0.2.0\n",
  );
  assert.equal(
    cli({
      CURRENT: "0.1.0",
      RELEASED: "0.1.0",
      PR_LABELS: '[["release:none"]]',
    }),
    "level=none\nversion=\n",
  );
  // A manual dispatch level overrides labels.
  assert.equal(
    cli({
      CURRENT: "0.1.0",
      RELEASED: "0.1.0",
      LEVEL: "major",
      PR_LABELS: '[["release:none"]]',
    }),
    "level=major\nversion=1.0.0\n",
  );
  assert.throws(() =>
    cli({ CURRENT: "0.1.0", RELEASED: "", PR_LABELS: '["release:minor"]' }),
  );
});

test("rejects malformed input instead of guessing", () => {
  assert.throws(() =>
    nextVersion({ current: "0.1", released: [], level: "patch" }),
  );
  assert.throws(() =>
    nextVersion({ current: "0.1.0", released: [], level: "huge" }),
  );
});
