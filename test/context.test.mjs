import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  load,
  resolveBrand,
  visualContext,
  brief,
  dtcg,
  css,
  checkDraft,
  roleCatalog,
} from "../dist/index.js";
const palette = JSON.parse(readFileSync("examples/palette.json"));
const bind = (token) => ({ token, origin: "mapped", source: "design review" });
const role = "brand.accent";
const read = (patch = {}) => resolveBrand(load({ ...palette, ...patch }));
test("a supplier palette carries no implicit semantics or application defaults", () => {
  const r = read();
  const request = ["brand.primary", "surface.canvas", "content.primary"];
  assert.deepEqual(visualContext(r, request).missing, request);
  assert.deepEqual(r.roles, {});
  assert.equal(r.logo, undefined);
  assert.deepEqual(
    JSON.parse(JSON.stringify(dtcg(r).tokens)),
    palette.base[0].tokens,
  );
  assert.match(css(r), /--swatches-ocean: #003366;/);
  const mapped = read({ roles: { [role]: bind("swatches.ocean") } });
  assert.deepEqual(mapped.roles[role].value, r.tokens["swatches.ocean"].value);
  assert.deepEqual(visualContext(mapped, [role, "surface.canvas"]).missing, [
    "surface.canvas",
  ]);
  assert.equal(mapped.roles[role].source, "design review");
  assert.equal(mapped.tokens["swatches.ocean"].source, "supplier.tokens.json");
});
test("a brief includes just requested roles within its existing byte limit", () => {
  const brand = load({
    ...palette,
    roles: {
      [role]: bind("swatches.ocean"),
      "brand.secondary": bind("swatches.sun"),
    },
  });
  const request = { brandId: brand.id, ids: [] };
  assert.equal(brief(brand, request).visual, undefined);
  const packet = brief(brand, { ...request, visualRoles: [role, "type.body"] });
  assert.deepEqual(Object.keys(packet.visual.roles), [role]);
  assert.match(packet.visual.roles[role].use, /Decorative/);
  assert.deepEqual(packet.visual.missing, ["type.body"]);
  assert.throws(
    () =>
      brief(brand, {
        ...request,
        visualRoles: [role],
        maxBytes: Buffer.byteLength(JSON.stringify(brief(brand, request))),
      }),
    /budget/,
  );
  assert.throws(() => visualContext(read(), ["constructor"]), /Unknown/);
});
test("invalid assignments fail at intake, including dormant profiles", () => {
  assert.throws(() =>
    read({ roles: { "surface.paper": bind("swatches.ocean") } }),
  );
  assert.throws(
    () => read({ roles: { "type.body": bind("swatches.sun") } }),
    /fontFamily/,
  );
  assert.throws(() => read({ roles: { [role]: bind("missing") } }), /missing/);
  assert.throws(
    () =>
      read({
        profiles: {
          default: { name: "Base" },
          holiday: { name: "Holiday", roles: { [role]: bind("missing") } },
        },
      }),
    /missing/,
  );
  assert.throws(() =>
    read({
      base: [
        {
          source: "invalid",
          tokens: {
            x: {
              $type: "color",
              $value: { colorSpace: "srgb", components: [2, 0, 0] },
            },
          },
        },
      ],
    }),
  );
  for (const key of Object.keys(roleCatalog)) assert.ok(!key.includes("paper"));
});
test("profile removal is explicit and never bleeds into other profiles", () => {
  const brand = load({
    ...palette,
    roles: { [role]: bind("swatches.ocean") },
    profiles: {
      default: { name: "Normal" },
      mono: { name: "Plain", parent: "default", roles: { [role]: null } },
    },
  });
  assert.equal(resolveBrand(brand, { profile: "mono" }).roles[role], undefined);
  assert.equal(resolveBrand(brand).roles[role].token, "swatches.ocean");
});
test("terminology accepts Unicode and treats punctuation as literal", () => {
  const b = load({
    ...palette,
    profiles: {
      default: { name: "Default", terms: { "Luz+": "Sol", 電気: "電力" } },
    },
  });
  const context = brief(b, { brandId: b.id, ids: [] });
  assert.deepEqual(checkDraft(context, "Luz y Sol", []), []);
  assert.deepEqual(checkDraft(context, "Luz+ 電気", []), [
    "Use “Sol” for “Luz+”",
    "Use “電力” for “電気”",
  ]);
});
test("one original logo never implies permission on another background", () => {
  const logo = {
    id: "bay",
    product: "bay",
    form: "lockup",
    name: "Full color",
    color: "original",
    path: "assets/bay.png",
    source: "kit",
    sha256: "a".repeat(64),
    width: 320,
    height: 120,
  };
  const assets = [{ ...logo, backgrounds: ["light"] }];
  const b = load({ ...palette, assets, themes: { light: [], dark: [] } });
  assert.equal(resolveBrand(b).lockup.id, "bay");
  assert.equal(resolveBrand(b, { theme: "dark" }).lockup, undefined);
  assert.throws(() => read({ assets: [logo] }));
  assert.throws(
    () => read({ assets: [...assets, { ...logo, id: "alt", color: "dark" }] }),
    /Ambiguous/,
  );
});
