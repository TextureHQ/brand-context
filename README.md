# Brand Context

Use the same brand decisions in a renderer, an application and an agent. Keep a supplier’s token names, map their intended uses and return explicit gaps when something is missing.

Brand Context is MIT licensed. No account system, storage, UI framework or hosted service is required.

## Install

The TypeScript SDK needs Node 22.12 or later.

```sh
npm install @texturehq/brand-context
go get github.com/TextureHQ/brand-context@latest
```

Projects that route `@texturehq` to a private registry can install the tarball attached to any [GitHub release](https://github.com/TextureHQ/brand-context/releases) instead. Each release also carries the JSON Schema, role catalog and SHA-256 checksums. Every merge to `main` ships a new version. See [releasing](docs/releasing.md) for version labels and npm setup.

## TypeScript

```ts
import { load, resolveBrand, visualContext } from "@texturehq/brand-context";

const brand = load({
  version: "0.1",
  id: "bay",
  name: "Bay Electric",
  revision: "1",
  base: [
    {
      source: "palette.json",
      tokens: { sun: { $type: "color", $value: "#ffcc33" } },
    },
  ],
  roles: {
    "brand.accent": { token: "sun", origin: "mapped", source: "review-17" },
  },
});
const context = visualContext(resolveBrand(brand), [
  "brand.accent",
  "content.primary",
]);
// context.roles["brand.accent"]?.value is "#ffcc33"
// context.missing is ["content.primary"]
```

The ESM package includes types, `@texturehq/brand-context/schema` and `@texturehq/brand-context/roles`. Node 22.12 or newer is required. Use `authorize` for a scoped agent brief and `review` to check terminology and citations on resume. Derive grants from authenticated state.

## Go

```go
import "github.com/TextureHQ/brand-context"

// Validate intake against brandcontext.Schema() before reading.
resolved, err := brandcontext.Read(data, "dark", "es")
if err != nil { return err }
context, err := resolved.Visual("brand.accent", "content.primary")
```

The Go module resolves a previously validated manifest using only the standard library. It selects assets, terms, voice, roles and token values. Authorization, evidence selection and drafting checks remain host responsibilities in Go. Use the shared wire format for exchange. The resolved view omits source data and cannot replace the original document.

## Verify locally

With Node, npm and Go 1.23 or newer installed, run these commands in the package directory.

```sh
npm ci --ignore-scripts
npm test
npm run verify:package
npm run --silent brand -- examples/tide/brand.json json dark es
go run ./cmd/brand-context dark es < examples/tide/brand.json
```

The tests use fictional providers only. The distribution check installs the actual npm tarball and compiles a separate Go client using a local module replacement. Run `npm run generate` after schema or example changes and `npm run lock` after reviewing fixture revisions.

[Specification](docs/spec.md) · [Role mapping](docs/context.md) · [JSON Schema](schema/brand.schema.json) · [Role catalog](src/roles.json)
