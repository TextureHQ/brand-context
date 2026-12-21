import type { Resolved, Token } from "./index.js";
import definitions from "./roles.json" with { type: "json" };
export const roleCatalog = { ...definitions };
export type Role = keyof typeof roleCatalog;
export type Binding = {
  token: string;
  origin: "supplied" | "mapped" | "derived";
  source: string;
};
export type Roles = Partial<Record<Role, Binding>>;
export type Overrides = Partial<Record<Role, Binding | null>>;
type Choice = Binding & { type: string; value: unknown };
export function bindRoles(
  tokens: Record<string, Token>,
  base: Roles = {},
  profiles: Overrides[],
) {
  const bindings: Overrides = Object.assign({}, base, ...profiles);
  const result: Partial<Record<Role, Choice>> = {};
  for (const key of Object.keys(bindings) as Role[]) {
    if (!Object.hasOwn(roleCatalog, key))
      throw Error("Unknown semantic role " + key);
    const binding = bindings[key];
    if (!binding) continue;
    const t = tokens[binding.token];
    if (!t || t.type !== roleCatalog[key].type)
      throw Error(
        "Role " +
          key +
          " needs a " +
          roleCatalog[key].type +
          " token at " +
          binding.token,
      );
    result[key] = { ...binding, type: t.type, value: t.value };
  }
  return result;
}
// Consumer requirements belong to the caller. An absent choice stays absent.
export function visualContext(r: Resolved, requested: readonly Role[]) {
  const roles: Partial<Record<Role, Choice & { use: string }>> = {},
    missing: Role[] = [];
  for (const key of new Set(requested)) {
    if (!Object.hasOwn(roleCatalog, key))
      throw Error("Unknown semantic role " + key);
    const choice = r.roles[key];
    if (choice) roles[key] = { ...choice, use: roleCatalog[key].use };
    else missing.push(key);
  }
  return {
    theme: r.theme,
    roles,
    missing,
    logo: r.logo?.id ?? null,
    lockup: r.lockup?.id ?? null,
  };
}
