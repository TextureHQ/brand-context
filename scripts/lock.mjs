import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { load } from "../dist/index.js";
import assert from "node:assert/strict";
const digest = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
export function checkLock(id) {
  const dir = "examples/" + id + "/",
    b = load(JSON.parse(readFileSync(dir + "brand.json")));
  const { base, themes, roles, assets, profiles, evidence, ...identity } = b;
  const parts = {
    identity,
    visuals: { base, themes, roles },
    assets,
    profiles,
    evidence,
  };
  const modules = Object.fromEntries(
    Object.entries(parts).map(([key, v]) => [key, digest(v)]),
  );
  const lock = {
    format: b.version,
    id,
    revision: b.revision,
    modules,
    digest: digest(b),
  };
  const file = dir + "release.lock.json";
  if (process.argv.includes("--write"))
    writeFileSync(file, JSON.stringify(lock, null, 2) + "\n");
  else
    assert.deepEqual(
      JSON.parse(readFileSync(file)),
      lock,
      "Package differs from " +
        file +
        ". Review changes and regenerate with npm run lock.",
    );
}
