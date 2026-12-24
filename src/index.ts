import { cssValue, srgb, measure } from "./values.js";
export { cssValue } from "./values.js";
import {
  bindRoles,
  visualContext,
  type Roles,
  type Overrides,
  type Role,
} from "./context.js";
export * from "./context.js";
import { Ajv } from "ajv";
import schema from "../schema/brand.schema.json" with { type: "json" };
export type Layer = { source: string; tokens: Record<string, unknown> };
export type Profile = {
  name: string;
  parent?: string;
  roles?: Overrides;
  locale?: string;
  voice?: string[];
  terms?: Record<string, string>;
  layers?: Layer[];
  mark?: string;
};
export type Asset = {
  id: string;
  product: string;
  name: string;
  form: "symbol" | "lockup";
  color: "dark" | "white" | "original";
  backgrounds?: string[];
  path: string;
  sha256: string;
  width: number;
  height: number;
  source: string;
};
/** An additional transparent PNG for an approved SVG, with the same usage rules. */
export type Artwork = {
  id: string;
  png: Pick<Asset, "path" | "sha256" | "width" | "height">;
};
export type Evidence = {
  id: string;
  kind?:
    | "voice"
    | "terminology"
    | "positioning"
    | "claim"
    | "example"
    | "usage"
    | "imagery"
    | "composition"
    | "reference";
  title: string;
  body: string;
  source: string;
  status: "published" | "planned" | "withdrawn";
  scope: "public" | "internal";
  profile?: string;
  locale: string;
};
export type Brand = {
  version: "0.1";
  id: string;
  name: string;
  revision: string;
  source?: string;
  base?: Layer[];
  roles?: Roles;
  themes?: Record<string, Layer[]>;
  profiles?: Record<string, Profile>;
  assets?: Asset[];
  evidence?: Evidence[];
  notes?: string[];
  extensions?: Record<string, unknown> & {
    "brand-context.artwork"?: Artwork[];
  };
};
export type Options = { theme?: string; profile?: string };
type Definition = { raw: unknown; type: string; source: string };
export type Token = Definition & {
  value: unknown;
  refs: string[];
  overrides: Definition[];
};

function assetThemes(a: Asset) {
  return (
    a.backgrounds ??
    (a.color === "original" ? [] : [a.color === "white" ? "dark" : "light"])
  );
}
function fail(message: string): never {
  throw Error(message);
}
function get<T>(o: Record<string, T>, key: string): T {
  return Object.hasOwn(o, key) ? o[key] : fail("Unknown reference " + key);
}
function flatten(layer: Layer, defs: Map<string, Definition[]>) {
  function walk(node: any, path: string[], type?: string) {
    const key = path.join(".");
    if (!node || typeof node !== "object" || Array.isArray(node))
      fail("Invalid group " + key);
    if (node.$extends !== undefined || node.$ref !== undefined)
      fail("Unsupported reference at " + key);
    type = node.$type ?? type;
    const keys = Object.keys(node).filter(
      (k) => !k.startsWith("$") || k === "$root",
    );
    if (Object.hasOwn(node, "$value")) {
      if (
        !key ||
        keys.length ||
        !type ||
        typeof type !== "string" ||
        node.$value == null
      )
        fail("Invalid token " + key);
      const previous = defs.get(key) ?? [];
      if (previous.length && previous.at(-1)?.type !== type)
        fail("Type changed " + key);
      defs.set(key, [
        ...previous,
        { raw: node.$value, type, source: layer.source },
      ]);
      return;
    }
    for (const child of keys) {
      if (child !== "$root" && !/^[\w-]+$/.test(child))
        fail("Invalid key " + child);
      walk(node[child], [...path, child], type);
    }
  }
  walk(layer.tokens, []);
}
function resolveLayers(layers: Layer[]) {
  const defs = new Map<string, Definition[]>(),
    tokens: Record<string, Token> = Object.create(null);
  for (const layer of layers) flatten(layer, defs);
  function visit(key: string, trail: string[]): Token {
    if (tokens[key]) return tokens[key];
    if (trail.includes(key)) fail("Cycle " + [...trail, key].join(" → "));
    const history =
      defs.get(key) ??
      fail("Missing token " + key + " via " + trail.join(" → "));
    const d = history.at(-1)!,
      refs = new Set<string>();
    function expand(v: any, top = false): any {
      if (Array.isArray(v)) return v.map((x) => expand(x));
      if (v && typeof v === "object") {
        if ("$ref" in v) fail("Unsupported JSON pointer " + key);
        return Object.fromEntries(
          Object.entries(v).map(([k, x]) => [k, expand(x)]),
        );
      }
      if (typeof v !== "string") return v;
      function alias(path: string) {
        const dep = visit(path, [...trail, key]);
        refs.add(path);
        dep.refs.forEach((r) => refs.add(r));
        if (top && v === "{" + path + "}" && dep.type !== d.type)
          fail("Alias type mismatch " + key);
        return dep.value;
      }
      const match = v.match(/^\{([^{}]+)\}$/);
      if (match) return alias(match[1]);
      if (/[{}]/.test(v)) fail("Unsupported interpolation " + key);
      return v;
    }
    const value = expand(d.raw, true);
    if (d.type === "color" && typeof value !== "string" && !srgb(value))
      fail("Unsupported color " + key);
    if (
      (d.type === "dimension" || d.type === "duration") &&
      typeof value !== "string" &&
      !measure(d.type, value)
    )
      fail("Invalid measure " + key);
    if (d.type === "number" && !Number.isFinite(value))
      fail("Invalid number " + key);
    return (tokens[key] = {
      ...d,
      value,
      refs: [...refs],
      overrides: history.slice(0, -1),
    });
  }
  for (const key of defs.keys()) visit(key, []);
  return tokens;
}
export function resolveBrand(brand: Brand, options: Options = {}) {
  const theme = options.theme ?? "light",
    profile = options.profile ?? "default";
  const profiles = brand.profiles ?? { default: { name: brand.name } },
    chain: string[] = [];
  let p: string | undefined = profile;
  while (p) {
    if (chain.includes(p)) fail("Profile cycle " + p);
    chain.unshift(p);
    p = get(profiles, p).parent;
  }
  const items = chain.map((k) => profiles[k]),
    locale =
      items
        .map((i) => i.locale)
        .filter(Boolean)
        .at(-1) ?? "en";
  const mark =
    items
      .map((i) => i.mark)
      .filter(Boolean)
      .at(-1) ?? brand.id;
  const tokens = resolveLayers([
    ...(brand.base ?? []),
    ...get(brand.themes ?? { light: [] }, theme),
    ...items.flatMap((i) => i.layers ?? []),
  ]);
  const terms: Record<string, string> = Object.fromEntries(
    items.flatMap((i) => Object.entries(i.terms ?? {})),
  );
  const voice = items.flatMap((i) => i.voice ?? []);
  const roles = bindRoles(
    tokens,
    brand.roles,
    items.map((i) => i.roles ?? {}),
  );
  const asset = (form: Asset["form"]) =>
    brand.assets?.find(
      (a) =>
        a.product === mark && a.form === form && assetThemes(a).includes(theme),
    );
  return {
    id: brand.id,
    name: brand.name,
    revision: brand.revision,
    theme,
    profile,
    chain,
    locale,
    terms,
    voice,
    logo: asset("symbol"),
    lockup: asset("lockup"),
    roles,
    tokens,
  };
}
export type Resolved = ReturnType<typeof resolveBrand>;
export function load(input: unknown): Brand {
  const validate = new Ajv({ ownProperties: true }).compile<Brand>(schema);
  if (!validate(input)) fail(JSON.stringify(validate.errors));
  const b = input;
  for (const rows of [b.assets ?? [], b.evidence ?? []])
    if (new Set(rows.map((r) => r.id)).size !== rows.length)
      fail("Duplicate ID");
  const originals = new Map(b.assets?.map((a) => [a.id, a]));
  const paths = new Set(b.assets?.map((a) => a.path));
  for (const { id, png } of b.extensions?.["brand-context.artwork"] ?? []) {
    if (!originals.get(id)?.path.endsWith(".svg") || paths.has(png.path))
      fail("Invalid or duplicate artwork " + id);
    originals.delete(id);
    paths.add(png.path);
  }
  for (const e of b.evidence ?? [])
    if (e.profile) get(b.profiles ?? { default: { name: b.name } }, e.profile);
  if (
    (b.profiles && !Object.hasOwn(b.profiles, "default")) ||
    (b.themes && !Object.hasOwn(b.themes, "light"))
  )
    fail("Missing default context");
  const roles = new Set<string>();
  for (const a of b.assets ?? []) {
    for (const background of assetThemes(a)) {
      const role = [a.product, a.form, background].join("/");
      if (roles.has(role)) fail("Ambiguous asset " + role);
      roles.add(role);
    }
  }
  for (const profile of Object.values(b.profiles ?? {}))
    if (profile.mark && !b.assets?.some((a) => a.product === profile.mark))
      fail("Unknown mark " + profile.mark);
  for (const profile of Object.keys(b.profiles ?? { default: 1 }))
    for (const theme of Object.keys(b.themes ?? { light: 1 }))
      resolveBrand(b, { theme, profile });
  return b;
}
export function explain(r: Resolved, key: string) {
  return [key, ...get(r.tokens, key).refs].map((k) => ({
    key: k,
    ...get(r.tokens, k),
  }));
}
export function diff(a: Resolved, b: Resolved) {
  return [...new Set([...Object.keys(a.tokens), ...Object.keys(b.tokens)])]
    .sort()
    .filter(
      (k) =>
        JSON.stringify(a.tokens[k]?.value) !==
        JSON.stringify(b.tokens[k]?.value),
    )
    .map((key) => ({
      key,
      before: a.tokens[key]?.value,
      after: b.tokens[key]?.value,
    }));
}
export function portable(r: Resolved) {
  const tokens = Object.fromEntries(
    Object.entries(r.tokens).map(([k, t]) => [
      k,
      { type: t.type, value: t.value },
    ]),
  );
  return {
    version: "0.1",
    id: r.id,
    name: r.name,
    revision: r.revision,
    theme: r.theme,
    profile: r.profile,
    locale: r.locale,
    logo: r.logo?.id ?? null,
    lockup: r.lockup?.id ?? null,
    roles: r.roles,
    tokens,
  };
}
export function css(r: Resolved) {
  const seen = new Set<string>();
  return (
    ":root {\n" +
    Object.entries(r.tokens)
      .map(([key, t]) => {
        const name = key.replaceAll(".", "-").replaceAll("$root", "root");
        if (seen.has(name)) fail("CSS collision " + name);
        seen.add(name);
        const value = cssValue(t.type, t.value);
        if (/[;{}<>]|url\s*\(|\/\*|\[object Object\]/i.test(value))
          fail("Unsupported CSS value " + key);
        return "  --" + name + ": " + value + ";";
      })
      .join("\n") +
    "\n}"
  );
}
export type Request = Options & {
  brandId: string;
  ids: string[];
  maxBytes?: number;
  visualRoles?: readonly Role[];
};
export function brief(
  b: Brand,
  request: Request,
  allowed: readonly string[] = [],
) {
  if (request.brandId !== b.id) fail("Wrong brand");
  const r = resolveBrand(b, request);
  const evidence: Evidence[] = [],
    omitted: string[] = [];
  const result = {
    version: b.version,
    brand: r.name,
    id: r.id,
    revision: r.revision,
    profile: r.profile,
    locale: r.locale,
    voice: r.voice,
    terms: r.terms,
    ...(request.visualRoles
      ? { visual: visualContext(r, request.visualRoles) }
      : {}),
    evidence,
    omitted,
  };
  const bytes = () => new TextEncoder().encode(JSON.stringify(result)).length;
  const budget = request.maxBytes ?? 4096;
  if (!Number.isSafeInteger(budget) || budget < 1) fail("Invalid budget");
  const candidates = new Set(request.ids);
  for (const id of candidates) {
    const e = b.evidence?.find((x) => x.id === id);
    if (
      !e ||
      e.status !== "published" ||
      e.locale !== r.locale ||
      (e.profile && !r.chain.includes(e.profile)) ||
      (e.scope !== "public" && !allowed.includes(id))
    )
      continue;
    omitted.push(id);
  }
  if (bytes() > budget) fail("Required context exceeds budget");
  for (const id of [...omitted]) {
    const index = omitted.indexOf(id);
    omitted.splice(index, 1);
    evidence.push(b.evidence!.find((x) => x.id === id)!);
    if (bytes() > budget) {
      evidence.pop();
      omitted.splice(index, 0, id);
    }
  }
  return result;
}
export function checkDraft(
  context: ReturnType<typeof brief>,
  draft: string,
  citations: string[],
) {
  const issues: string[] = [];
  for (const [word, preferred] of Object.entries(context.terms))
    if (
      new RegExp(
        "(?:^|[^\\p{L}\\p{N}])" +
          word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
          "(?=$|[^\\p{L}\\p{N}])",
        "iu",
      ).test(draft)
    )
      issues.push("Use “" + preferred + "” for “" + word + "”");
  for (const id of citations)
    if (!context.evidence.some((e) => e.id === id))
      issues.push("Unavailable citation " + id);
  return issues;
}

export { dtcg } from "./export.js";
export * from "./policy.js";
