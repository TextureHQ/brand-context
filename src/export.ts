import { srgb, measure } from "./values.js";
import type { Resolved } from "./index.js";
// Strict conversion subset. Do not label CSS expressions as interoperable DTCG.
export function dtcg(r: Resolved) {
  const tokens: Record<string, any> = Object.create(null),
    skipped: string[] = [];
  for (const [path, t] of Object.entries(r.tokens)) {
    let value: any = t.value;
    const unit =
      typeof value === "string" &&
      value.match(/^(-?\d+(?:\.\d+)?)(px|rem|ms|s)$/);
    if (t.type === "color" && /^#[\da-f]{6}$/i.test(value)) {
      value = {
        colorSpace: "srgb",
        components: [1, 3, 5].map(
          (i) => parseInt(value.slice(i, i + 2), 16) / 255,
        ),
        hex: value,
      };
    } else if (
      unit &&
      ((t.type === "dimension" && ["rem", "px"].includes(unit[2])) ||
        (t.type === "duration" && ["ms", "s"].includes(unit[2])))
    ) {
      value = { value: Number(unit[1]), unit: unit[2] };
    } else if (!(
      (t.type === "color" && srgb(value)) ||
      measure(t.type, value) ||
      (t.type === "number" && Number.isFinite(value)) ||
      (t.type === "fontWeight" &&
        Number.isInteger(value) &&
        value >= 1 &&
        value <= 1000) ||
      (t.type === "fontFamily" &&
        Array.isArray(value) &&
        value.length &&
        value.every((s) => typeof s === "string")) ||
      (t.type === "cubicBezier" &&
        Array.isArray(value) &&
        value.length === 4 &&
        value.every(Number.isFinite) &&
        [value[0], value[2]].every((n) => n >= 0 && n <= 1))
    )) {
      skipped.push(path);
      continue;
    }
    const parts = path.split("."),
      last = parts.pop()!;
    const group = parts.reduce(
      (o, key) => (o[key] ??= Object.create(null)),
      tokens,
    );
    group[last] = { $type: t.type, $value: value };
  }
  return { tokens, skipped };
}
