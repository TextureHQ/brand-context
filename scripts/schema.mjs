import { writeFileSync } from "node:fs";
const str = { type: "string", minLength: 1 },
  id = { ...str, pattern: "^[a-z][a-z0-9-]*$" },
  obj = (properties, required = Object.keys(properties)) => ({
    type: "object",
    additionalProperties: false,
    properties,
    required,
  }),
  arr = (items) => ({ type: "array", items }),
  one = (...values) => ({ enum: values }),
  dict = (v) => ({
    type: "object",
    propertyNames: id,
    additionalProperties: v,
  });
import roleCatalog from "../src/roles.json" with { type: "json" };
const binding = obj({
  token: str,
  origin: one("supplied", "mapped", "derived"),
  source: str,
});
const roles = (override = false) => ({
  type: "object",
  propertyNames: { enum: Object.keys(roleCatalog) },
  additionalProperties: override
    ? { anyOf: [binding, { type: "null" }] }
    : binding,
});
const tree = { type: "object", additionalProperties: true };
const layer = obj({ source: str, tokens: tree });
const profile = obj(
  {
    name: str,
    parent: id,
    locale: str,
    voice: arr(str),
    terms: {
      type: "object",
      propertyNames: str,
      additionalProperties: str,
    },
    roles: roles(true),
    layers: arr(layer),
    mark: id,
  },
  ["name"],
);
const asset = obj({
  id: str,
  product: id,
  name: str,
  form: one("symbol", "lockup"),
  color: one("dark", "white", "original"),
  path: {
    ...str,
    pattern: "^assets/[a-zA-Z0-9_-]+\\.(svg|png|webp|jpg|jpeg)$",
  },
  sha256: { ...str, pattern: "^[a-f0-9]{64}$" },
  width: { type: "number", exclusiveMinimum: 0 },
  height: { type: "number", exclusiveMinimum: 0 },
  source: str,
});
asset.properties.backgrounds = {
  type: "array",
  items: id,
  minItems: 1,
  uniqueItems: true,
};
asset.allOf = [
  {
    if: { properties: { color: { const: "original" } } },
    then: { required: ["backgrounds"] },
  },
];
const evidence = obj(
  {
    id: str,
    kind: one(
      "voice",
      "terminology",
      "positioning",
      "claim",
      "example",
      "usage",
      "imagery",
      "composition",
      "reference",
    ),
    title: str,
    body: str,
    locale: str,
    scope: one("public", "internal"),
    status: one("published", "planned", "withdrawn"),
    source: str,
    profile: id,
  },
  ["id", "title", "body", "locale", "scope", "status", "source"],
);
const schema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  title: "Brand Context 0.1",
  ...obj(
    {
      version: { const: "0.1" },
      id,
      name: str,
      revision: str,
      source: str,
      roles: roles(),
      base: arr(layer),
      themes: dict(arr(layer)),
      profiles: dict(profile),
      assets: arr(asset),
      evidence: arr(evidence),
      notes: arr(str),
      extensions: {
        properties: {
          "brand-context.artwork": {
            ...arr(obj({
              id: str,
              png: obj({
                path: { ...str, pattern: "^assets/[a-zA-Z0-9_-]+\\.png$" },
                sha256: asset.properties.sha256,
                width: { type: "integer", minimum: 1 },
                height: { type: "integer", minimum: 1 },
              }),
            })),
            minItems: 1,
          },
        },
        type: "object",
        propertyNames: { pattern: "^[a-z0-9-]+\\.[a-z0-9.-]+$" },
      },
    },
    ["version", "id", "name", "revision"],
  ),
};
writeFileSync(
  "schema/brand.schema.json",
  JSON.stringify(schema, null, 2) + "\n",
);
