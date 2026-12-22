// Decide which version a merge to main releases.
//
// Explicit beats implicit: a change that raises package.json past every
// released version ships exactly that version. Otherwise the highest version
// already released (npm or git tag, whichever is ahead) gets the requested
// bump. "Released" is the union so a half-finished run (published to npm but
// not tagged, or the reverse) never hands out the same number twice.
import { pathToFileURL } from "node:url";

const STABLE = /^(\d+)\.(\d+)\.(\d+)$/;
export const LEVELS = ["major", "minor", "patch", "none"];
const RANK = { none: 0, patch: 1, minor: 2, major: 3 };

export function parse(version) {
  const match = STABLE.exec(version);
  if (!match) throw new Error("Not a stable x.y.z version: " + version);
  return match.slice(1).map(Number);
}

export function compare(a, b) {
  const x = parse(a),
    y = parse(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export function bump(version, level) {
  const [major, minor, patch] = parse(version);
  if (level === "major") return `${major + 1}.0.0`;
  if (level === "minor") return `${major}.${minor + 1}.0`;
  if (level === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error("Unknown release level: " + level);
}

// One pull request's labels choose its level. release:none wins so a label
// can always opt a PR out; the larger bump wins otherwise. No label = patch.
export function levelFromLabels(labels) {
  const set = new Set(labels);
  for (const level of ["none", "major", "minor", "patch"])
    if (set.has("release:" + level)) return level;
  return "patch";
}

// Several PRs can land between two releases (queued runs collapse). The
// release carries the largest bump any of them asked for. A release:none PR
// opts itself out but cannot veto a sibling that wants to ship. A push with
// no associated PR (an admin commit) counts as patch.
export function combineLevels(levels) {
  if (levels.length === 0) return "patch";
  for (const level of levels)
    if (!LEVELS.includes(level))
      throw new Error("Unknown release level: " + level);
  return levels.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "none");
}

export function nextVersion({ current, released, level }) {
  if (!LEVELS.includes(level))
    throw new Error("Unknown release level: " + level);
  if (level === "none") return null;
  parse(current);
  const stable = released.filter((v) => STABLE.test(v)).sort(compare);
  const highest = stable.at(-1);
  if (!highest || compare(current, highest) > 0) return current;
  return bump(highest, level);
}

// CI entry point. Inputs arrive as environment variables so the workflow never
// interpolates untrusted text (PR labels) into a shell command.
//   CURRENT    package.json version on the commit being released
//   RELEASED   newline-separated versions already on npm or tagged
//   LEVEL      explicit level (workflow_dispatch); overrides PR_LABELS
//   PR_LABELS  JSON array with one label array per PR merged since the
//              last release, e.g. [["release:minor"],[]]
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const lines = (s) =>
    (s ?? "")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
  const prs = JSON.parse(process.env.PR_LABELS || "[]");
  if (!Array.isArray(prs) || !prs.every(Array.isArray))
    throw new Error("PR_LABELS must be a JSON array of label arrays");
  const level =
    process.env.LEVEL || combineLevels(prs.map((l) => levelFromLabels(l)));
  const version = nextVersion({
    current: process.env.CURRENT,
    released: lines(process.env.RELEASED),
    level,
  });
  process.stdout.write(`level=${level}\nversion=${version ?? ""}\n`);
}
