import assert from "node:assert/strict";
import test from "node:test";
import { load, resolveBrand } from "../dist/index.js";

const id = "north-symbol-ink";
const png = { path: "assets/ink.png", width: 512, height: 512, sha256: "a".repeat(64) };
const source = { ...png, path: "assets/ink.svg", id, form: "symbol", product: "north",
  color: "dark", name: "Ink", source: "approved" };
const brand = { version: "0.1", id: "north", name: "North", revision: "1", assets: [source],
  profiles: { default: { name: "North", mark: "north" } } };
const candidate = (...items) => ({ ...brand, extensions: { "brand-context.artwork": items } });

test("raster alternatives keep original role selection intact", () => {
  assert.deepEqual(resolveBrand(load(candidate({ id, png }))).logo, source);
  assert.deepEqual(resolveBrand(load(brand)).logo, source);
  for (const item of [{ id: "other", png }, { id, png: { ...png, width: 0 } },
    { id, png: { ...png, path: "../outside.png" } }, { id, png: { ...png, sha256: "" } }])
    assert.throws(() => load(candidate(item)));
  assert.throws(() => load(candidate({ id, png }, { id, png })));
});
