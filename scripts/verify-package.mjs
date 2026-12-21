// Verify exactly what a consumer gets, outside the checkout and its node_modules.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "brand-context-client-"));
const run = (cmd, args) =>
  execFileSync(cmd, args, {
    cwd: dir,
    stdio: "inherit",
    env: { ...process.env, GOWORK: "off" },
  });
try {
  const pkg = JSON.parse(readFileSync("package.json"));
  const [packed] = JSON.parse(
    execFileSync(
      "npm",
      ["pack", "--json", "--ignore-scripts", "--pack-destination", dir],
      { encoding: "utf8" },
    ),
  );
  assert.equal(packed.name, "@texturehq/brand-context");
  assert.equal(packed.version, pkg.version);
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.publishConfig.access, "public");
  assert.ok(!pkg.private);
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages[
    ""
  ];
  assert.equal(lock.license, pkg.license);
  assert.equal(lock.version, pkg.version);
  const files = [
    "package.json",
    "README.md",
    "LICENSE",
    "schema/brand.schema.json",
    "dist/roles.json",
    ...["index", "context", "policy", "values", "export"].flatMap((m) => [
      "dist/" + m + ".js",
      "dist/" + m + ".d.ts",
    ]),
  ];
  assert.deepEqual(packed.files.map((f) => f.path).sort(), files.sort());
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ type: "module", private: true }),
  );
  run("npm", [
    "install",
    "--prefer-offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "./" + packed.filename,
  ]);
  const client = [
    'import {load,resolveBrand,visualContext,type Role} from "@texturehq/brand-context";',
    'import schema from "@texturehq/brand-context/schema" with {type:"json"};',
    'import roles from "@texturehq/brand-context/roles" with {type:"json"};',
    'const role:Role="surface.canvas";',
    'const brand=load({version:"0.1",id:"demo",name:"Demo",revision:"1"});',
    "const context=visualContext(resolveBrand(brand),[role]);",
    'if (context.missing[0]!==role || !roles[role] || !schema.properties) throw Error("Invalid exports");',
  ].join("\n");
  writeFileSync(join(dir, "client.ts"), client);
  run(process.execPath, [
    resolve("node_modules/typescript/bin/tsc"),
    "--strict",
    "--module",
    "nodenext",
    "--target",
    "es2022",
    "--resolveJsonModule",
    "client.ts",
  ]);
  run(process.execPath, ["client.js"]);
  const path = "github.com/TextureHQ/brand-context";
  run("go", ["mod", "init", "example.com/consumer"]);
  run("go", [
    "mod",
    "edit",
    "-require=" + path + "@v" + pkg.version,
    "-replace=" + path + "=" + process.cwd(),
  ]);
  writeFileSync(
    join(dir, "main.go"),
    [
      "package main",
      'import ("' + path + '"; "encoding/json")',
      "func main(){",
      "b,err:=brandcontext.Read([]byte(" +
        JSON.stringify(
          JSON.stringify({
            version: "0.1",
            id: "demo",
            name: "Demo",
            revision: "1",
          }),
        ) +
        '),"light","default")',
      'if err!=nil || b.Name!="Demo" || !json.Valid(brandcontext.Schema()) {panic("Invalid import")}',
      "}",
    ].join("\n"),
  );
  run("go", ["run", "."]);
  if (process.argv.includes("--release")) {
    mkdirSync(".cache/release", { recursive: true });
    for (const file of [
      "schema/brand.schema.json",
      "src/roles.json",
      join(dir, packed.filename),
    ]) {
      copyFileSync(file, join(".cache/release", basename(file)));
    }
  }
  console.log("Verified " + packed.filename + " and independent Go consumer.");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
