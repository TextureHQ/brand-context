import { readFileSync } from "node:fs";
import {
  load,
  resolveBrand,
  explain,
  portable,
  css,
  dtcg,
  diff,
} from "../dist/index.js";
const [file, operation = "json", theme = "light", profile = "default", key] =
  process.argv.slice(2);
if (!file)
  throw Error(
    "Usage: node scripts/cli.mjs FILE [json|css|dtcg|explain|diff] [theme] [profile] [token or second file]",
  );
const read = (path) =>
  resolveBrand(load(JSON.parse(readFileSync(path))), { theme, profile });
const r = read(file);
let value;
switch (operation) {
  case "json":
    value = portable(r);
    break;
  case "css":
    value = css(r);
    break;
  case "dtcg":
    value = dtcg(r);
    break;
  case "explain":
    value = explain(r, key);
    break;
  case "diff":
    value = diff(r, read(key));
    break;
  default:
    throw Error("Unknown operation " + operation);
}
console.log(typeof value === "string" ? value : JSON.stringify(value, null, 2));
