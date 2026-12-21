import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  load,
  resolveBrand,
  portable,
  visualContext,
  roleCatalog,
  brief,
  checkDraft,
} from "../dist/index.js";
const read = (file) => JSON.parse(readFileSync(file));
const brands = ["alder", "tide"].map((id) =>
  load(read("examples/" + id + "/brand.json")),
);
const [alder, tide] = brands;
const min = { version: "0.1", name: "Demo", id: "demo", revision: "1" };
const hash = (v) => createHash("sha256").update(v).digest("hex");
test("independent Go and TypeScript readers agree across all contexts", () => {
  mkdirSync(".cache", { recursive: true });
  execFileSync("go", ["build", "-o", ".cache/reader", "./cmd/brand-context"]);
  for (const b of [...brands, min, load(read("examples/palette.json"))])
    for (const theme of Object.keys(b.themes ?? { light: [] }))
      for (const profile of Object.keys(b.profiles ?? { default: {} })) {
        const r = resolveBrand(b, { theme, profile });
        const go = JSON.parse(
          execFileSync(".cache/reader", [theme, profile], {
            input: JSON.stringify(b),
          }),
        );
        const roles = [...Object.keys(roleCatalog), "brand.accent"];
        const projection = JSON.parse(
          execFileSync(".cache/reader", [theme, profile, ...roles], {
            input: JSON.stringify(b),
          }),
        );
        assert.deepEqual(projection, visualContext(r, roles));
        assert.deepEqual(go, {
          ...portable(r),
          terms: r.terms,
          voice: r.voice,
          sources: Object.fromEntries(
            Object.entries(r.tokens).map(([key, t]) => [key, t.source]),
          ),
        });
      }
});
test("all asset digests, dimensions and SVG view boxes", () => {
  for (const b of brands)
    for (const a of b.assets) {
      const svg = readFileSync("examples/" + b.id + "/" + a.path);
      assert.equal(hash(svg), a.sha256);
      const [, w, h] = svg
        .toString()
        .match(/viewBox="[^ ]+ [^ ]+ ([\d.]+) ([\d.]+)"/);
      assert.ok(Math.abs((a.width * h) / w - a.height) <= 0.5, a.path);
      assert.doesNotMatch(
        svg.toString(),
        /<script|<foreignObject|\son\w+=|(?:href|src)="(?!#)/i,
      );
    }
});
test("invalid packages and missing contexts fail closed", () => {
  const token = ($value, $type = "color") => ({ $value, $type });
  for (const tokens of [
    { a: token("{a}") },
    { a: token("{missing}") },
    { a: token("{b}"), b: token(1, "number") },
    { a: token({ value: "{b}" }), b: token("{a}") },
    { "bad.key": token(1) },
    { a: { $extends: "x" } },
    { a: { $value: 1 } },
  ])
    assert.throws(() => load({ ...min, base: [{ source: "demo", tokens }] }));
  for (const patch of [
    { version: "2" },
    { requiredModules: ["x"] },
    { themes: {} },
    { profiles: { default: { name: "X", parent: "default" } } },
    { assets: [alder.assets[0], alder.assets[0]] },
    { assets: [{ ...alder.assets[0], path: "../x.svg" }] },
  ])
    assert.throws(() => load({ ...min, ...patch }));
  assert.throws(() => resolveBrand(tide, { profile: "constructor" }));
  assert.throws(() => resolveBrand(tide, { theme: "missing" }));
  const extensions = { "org.example": { x: true } };
  assert.deepEqual(load({ ...min, extensions }).extensions, extensions);
});
test("brief respects provider selection, audience, revision, status, locale and size", () => {
  const record = alder.evidence[0],
    b = {
      ...alder,
      evidence: [
        record,
        { ...record, id: "hidden", scope: "internal" },
        { ...record, id: "retired", status: "withdrawn" },
      ],
    };
  const request = {
    brandId: "alder",
    ids: ["hidden", "retired", "report", "report", "no"],
  };
  assert.throws(() => brief(tide, request));
  assert.throws(() => brief(b, { ...request, maxBytes: 8 }));
  const full = brief(b, request, ["hidden"]);
  assert.equal(full.evidence.length, 2);
  assert.deepEqual(brief(b, request).evidence, [record]);
  const short = brief(
    b,
    { ...request, maxBytes: Buffer.byteLength(JSON.stringify(full)) - 1 },
    ["hidden"],
  );
  assert.equal(short.evidence.length, 1);
  assert.deepEqual(short.omitted, ["report"]);
  assert.deepEqual(
    brief(tide, {
      brandId: "tide",
      profile: "es",
      ids: ["hours", "horario"],
    }).evidence.map((e) => e.id),
    ["horario"],
  );
  assert.equal(
    brief(tide, { brandId: "tide", ids: ["missing"] }).evidence.length,
    0,
  );
  assert.equal(checkDraft(full, "Customer care", ["retired"]).length, 2);
  assert.equal(checkDraft(full, "Member care", ["report"]).length, 0);
});
