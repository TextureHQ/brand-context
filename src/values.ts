// Common structured values shared by the exchange and CSS adapters.
export type Srgb = {
  colorSpace: "srgb";
  components: number[];
  alpha?: number;
  hex?: string;
};
const unitInterval = (v: unknown) => typeof v === "number" && v >= 0 && v <= 1;
export function srgb(v: unknown): v is Srgb {
  if (!v || typeof v !== "object") return false;
  const { colorSpace, components, alpha, hex } = v as Srgb;
  return (
    colorSpace === "srgb" &&
    Array.isArray(components) &&
    components.length === 3 &&
    components.every(unitInterval) &&
    (alpha === undefined || unitInterval(alpha)) &&
    (hex === undefined ||
      (typeof hex === "string" && /^#[a-f0-9]{6}$/i.test(hex)))
  );
}
export function measure(
  type: string,
  v: unknown,
): v is { value: number; unit: string } {
  if (!v || typeof v !== "object") return false;
  const { value, unit } = v as { value: unknown; unit: string };
  return (
    Number.isFinite(value) &&
    (type === "duration"
      ? ["s", "ms"]
      : type === "dimension"
        ? ["px", "rem"]
        : []
    ).includes(unit)
  );
}
export function cssValue(type: string, value: unknown): string {
  if (type === "color" && srgb(value)) {
    const channels = value.components.map((n) =>
      Math.round(n * 255)
        .toString(16)
        .padStart(2, "0"),
    );
    if (value.alpha !== undefined && value.alpha !== 1)
      channels.push(
        Math.round(value.alpha * 255)
          .toString(16)
          .padStart(2, "0"),
      );
    return "#" + channels.join("");
  }
  if (measure(type, value)) return value.value + value.unit;
  if (Array.isArray(value))
    return type === "cubicBezier"
      ? "cubic-bezier(" + value.join(", ") + ")"
      : value.join(", ");
  if (value && typeof value === "object")
    throw Error("Unsupported CSS value for " + type);
  return String(value);
}
