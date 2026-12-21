import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const color = ($value) => ({ $type: "color", $value });
const layer = (source, tokens) => ({ source, tokens });
for (const [id, name, canvas, ink, accent, night, bright] of [
  [
    "alder",
    "Alder Electric",
    "#fff4df",
    "#143d32",
    "#d6581c",
    "#102e27",
    "#ffb272",
  ],
  ["tide", "Tide Power", "#eeedff", "#272551", "#5452dd", "#181740", "#a5bcff"],
]) {
  const simple = id === "alder",
    dir = "examples/" + id + "/";
  mkdirSync(dir + "assets", { recursive: true });
  const assets = ["dark", "white"].map((color) => {
    const path = "assets/" + id + "-" + color + ".svg";
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="' +
      (color === "dark" ? ink : "#fff") +
      '">' +
      (simple
        ? '<path d="M24 1 2 29h12L4 41h17v6h6v-6h17L34 29h12z"/>'
        : [0, 11, 22]
            .map(
              (y) =>
                '<path transform="translate(0 ' +
                y +
                ')" d="M2 14Q13 0 24 9T46 4v9Q35 27 24 18T2 23Z"/>',
            )
            .join("")) +
      "</svg>";
    writeFileSync(dir + path, svg);
    return {
      id: id + "-" + color,
      product: id,
      name: name + " symbol",
      form: "symbol",
      color,
      path,
      sha256: createHash("sha256").update(svg).digest("hex"),
      width: 48,
      height: 48,
      source: "scripts/fixtures.mjs",
    };
  });
  // Preserve each supplier’s own vocabulary. Only the bindings are shared.
  const palette = (background, foreground, highlight) =>
    simple
      ? {
          swatches: {
            cream: color(background),
            pine: color(foreground),
            ember: color(highlight),
          },
        }
      : {
          palette: {
            wash: color(background),
            midnight: color(foreground),
            wave: color(highlight),
            lagoon: color("#009a92"),
            sunset: color("#ce6633"),
          },
        };
  const base = [
    layer("identity.json", {
      ...palette(canvas, ink, accent),
      lettering: {
        $type: "fontFamily",
        $value: [simple ? "Georgia" : "Inter", "serif"],
      },
    }),
  ];
  const themes = {
    light: [],
    dark: [layer("night.json", palette(night, "#fffafa", bright))],
  };
  const bind = (token) => ({
    token,
    origin: "mapped",
    source: "scripts/fixtures.mjs",
  });
  const roles = {
    "surface.canvas": bind(simple ? "swatches.cream" : "palette.wash"),
    "content.primary": bind(simple ? "swatches.pine" : "palette.midnight"),
    "brand.accent": bind(simple ? "swatches.ember" : "palette.wave"),
    "type.display": bind("lettering"),
  };
  const profiles = {
    default: {
      name: "Residential",
      locale: "en",
      terms: simple ? { customer: "member" } : { ratepayer: "customer" },
      voice: [
        simple
          ? "Talk to members as neighbors. Give one practical next step."
          : "Start with the result. Use short sentences and everyday words.",
      ],
    },
  };
  const ev = (id, title, body, profile = "default", locale = "en") => ({
    id,
    kind: "reference",
    title,
    body,
    locale,
    scope: "public",
    status: "published",
    source: "Fictional utility handbook / " + id,
    profile,
  });
  const evidence = [
    ev(
      "report",
      "Energy reports",
      simple
        ? "Members receive an energy report each month."
        : "Customers can compare monthly usage in the app.",
    ),
  ];
  if (!simple) {
    profiles.ev = {
      name: "EV charging",
      parent: "default",
      voice: ["Use the full program name on first mention."],
      terms: { SmartCharge: "Tide Nights" },
      roles: { "brand.accent": bind("palette.lagoon") },
    };
    profiles.solar = {
      name: "Community solar",
      parent: "default",
      terms: { SolarPlus: "Tide Solar" },
      voice: ["Describe credits only when a rate sheet is supplied."],
      roles: { "brand.accent": bind("palette.sunset") },
    };
    evidence.push(
      ev(
        "solar",
        "Community solar",
        "Tide Solar enrollment is by invitation.",
        "solar",
      ),
    );
    profiles.es = {
      name: "Carga de VE",
      parent: "ev",
      locale: "es",
      terms: { SmartCharge: "Noches de Tide", ratepayer: "cliente" },
      voice: ["Usa el nombre Noches de Tide. Escribe en español."],
    };
    evidence.push(
      ev(
        "hours",
        "Tide Nights",
        "Tide Nights starts at 10 p.m. local time.",
        "ev",
      ),
      ev(
        "horario",
        "Noches de Tide",
        "Noches de Tide comienza a las 10 de la noche, hora local.",
        "es",
        "es",
      ),
    );
  }
  writeFileSync(
    dir + "brand.json",
    JSON.stringify(
      {
        version: "0.1",
        id,
        name,
        revision: "fictional-1",
        roles,
        base,
        themes,
        profiles,
        assets,
        evidence,
        notes: ["Fictional demonstration brand."],
      },
      null,
      2,
    ) + "\n",
  );
}
