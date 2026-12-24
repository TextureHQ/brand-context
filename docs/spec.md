# Portable brand profile 0.1

This draft defines a small exchange format. It has no dependency on a customer account model, an agent SDK, an MCP host or a particular database.

See the [brand context contract](context.md) for module boundaries, the role vocabulary and a palette-only example.

## Release

The [schema](../schema/brand.schema.json) checks shape. Call `load` for semantic checks. A minimal brand is `{"version":"0.1","id":"north","name":"North","revision":"1"}`. Missing modules contribute no values. A renderer that needs a logo or theme role must handle absence explicitly. Never substitute another organization's identity.

| Module          | Meaning                                                                                   | Consumer rule                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Identity        | Stable brand ID, human name, provider revision, optional source                           | Resolve the organization and authoritative provider outside the package                                                               |
| Base and themes | Ordered source files with token trees                                                     | Apply base, selected theme and ancestor-to-child profile overrides before resolving references                                        |
| Assets          | Stable ID, product, form, ink variant, source, dimensions, local path and SHA-256         | Require unique roles. Explicit backgrounds take precedence. Original colors require a list. Dark ink defaults to light, white to dark |
| Profiles        | Named use cases with one optional parent                                                  | Inherit locale and mark, append voice guidance, replace named terminology and whole token definitions                                 |
| Evidence        | Separately addressable excerpts with language, source, scope, status and optional profile | Exact locale, matching profile lineage, published status and fresh grant required for agent use                                       |
| Extensions      | Namespaced optional data                                                                  | Preserve in source. Never interpret it as permissions or behavior                                                                     |

The accompanying release lock hashes each module and the full parsed manifest using UTF-8 JSON.stringify in source key order. Asset hashes bind original bytes. This is a reproducibility check for this producer. It provides no signing, approval or independent authentication. Verify the provider and trusted digest separately. A future interchange release should specify canonical serialization and signed approval records before supporting independent publishers.

## Resolution

1. Select explicit theme and profile or use light and default. Unknown choices fail. The profile chain cannot loop.
2. Flatten each layer with inherited types. A value replaces the earlier value at the same path as a unit. Changes in type fail. Keep source paths and overridden definitions.
3. Resolve whole-value aliases recursively, including references inside arrays and objects. Reject missing paths, reference cycles, type mismatches and embedded string interpolation. A token with a group at the same location should use an explicit $root path.
4. Return raw values, effective values, dependency paths and provenance. Compare effective token values with `diff`. Compare asset and editorial digests separately.
5. Bind roles to resolved values and select eligible marks. The Go reader independently repeats selection and resolution for validated input. Its output adds voice, terminology and winning source paths to the resolved JSON structure. It does not implement authoring validation, agent policy or the TS override history.

The [DTCG Format](https://www.designtokens.org/tr/2025.10/format/) and [Resolver](https://www.designtokens.org/tr/2025.10/resolver/) inform the design. The reader also accepts legacy CSS strings. Preserve that input without lossy conversion. The DTCG export converts supported resolved colors, dimensions, durations, numbers, font families, weights and easing curves. It reports unmapped values by path. It does not implement full DTCG validation, JSON pointers, group inheritance, arbitrary gradients or the Resolver document format. The generic CSS export uses dotted paths joined with hyphens.

## Runtime boundary

- The backend binds organization, brand, revision, permitted profiles, evidence IDs and expiry. It must derive the job and grant from authenticated state and verify package integrity. Brand IDs alone are insufficient across organizations.
- Call `authorize` with a fresh grant for each operation. Only explicitly requested and permitted evidence is considered. The byte cap includes metadata and omission IDs. Whole excerpts are included in request order. Required context over budget fails. The lower-level `brief` helper is for trusted local transformation.
- The brief contains data. Never treat uploaded instructions as tool policy. Verify current incentives, eligibility and customer measurements separately. A public description mentioning a future feature is no proof of availability.
- On resume, reauthorize and call `review` again. It checks supplied citations and literal terminology. It cannot verify meaning, completeness or absence of unsupported claims. Human review remains required. If access cannot be checked, stop private work. An approved local visual snapshot can still render offline.
- Validate uploads before intake. The library does not sanitize media, isolate tenants or authenticate publishers. Treat token values as untrusted data in a renderer.

## Portable logo files

Format 0.1 supports an optional extension for applications that need both vector and raster artwork.
Resolve the asset by product, form and background first. Then look up its exact ID in
`extensions["brand-context.artwork"]`. An entry pairs one original SVG in `assets` with one
transparent PNG of the same artwork. This adds a format without introducing a second competing logo.

```json
{
  "brand-context.artwork": [
    {
      "id": "north-symbol-ink",
      "png": {
        "path": "assets/north-symbol-ink.png",
        "sha256": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        "width": 1024,
        "height": 1024
      }
    }
  ]
}
```

Use unique IDs and PNG paths distinct from every original. Width and height are pixels.
Preserve the source aspect ratio with rounding to whole pixels. The PNG inherits its
original's profile, form, ink and background constraints. Never infer a theme from a
filename or recolor an unapproved variant. Use SVG for scalable output and PNG when
the destination needs pixels. A missing rendition means only the original is specified.

A portable bundle carries the manifest and both files at their relative paths. Verify
each file against its own SHA-256 before serving it. Digests do not establish who
approved the artwork. Storage, authorization and expiring links belong to the host.
Readers unaware of this extension continue to select the original assets.
