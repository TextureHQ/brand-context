# Brand context

A brand can arrive as two colors, or as a full design system with approved copy. Keep what the organization supplies. Record separately how to use it. Give each consumer only the context it requests.

## From palette to report

Start with [Bay Electric](../examples/palette.json). Its two swatches survive import and export without any assigned meaning. A designer can add one decision.

```json
{
  "roles": {
    "brand.accent": {
      "token": "swatches.sun",
      "origin": "mapped",
      "source": "design-review-17"
    }
  }
}
```

An agent requesting `brand.accent` and `content.primary` now receives a decorative accent and an explicit gap for readable text. This mapping gives no approval to use yellow for warning text, an action, or a chart series. An application may use its own accessible fallback or ask for a mapping. That fallback never becomes a customer decision.

| Report needs    | Alder          | Tide             |
| --------------- | -------------- | ---------------- |
| surface.canvas  | swatches.cream | palette.wash     |
| content.primary | swatches.pine  | palette.midnight |
| brand.accent    | swatches.ember | palette.wave     |
| type.display    | lettering      | lettering        |

A Tide EV profile changes only the accent binding to `palette.lagoon`. Its Spanish child inherits that choice. Theme selection changes underlying values. A writer asking for terminology alone pays no context cost for the palette.

## What to store together

- **Identity** gives the brand a durable ID. The provider separately binds that ID to an organization and a revision. A product or program may share the brand through a profile.
- **Visuals** preserve the supplier's token trees and mappings. Each [role](../src/roles.json) declares its expected token type and intended use. Keep brand colors separate from action, feedback and data meanings. A font family and a complete text style answer different questions.
- **Artwork** carries stable asset IDs, original bytes by digest and eligibility. A symbol and a lockup can be selected independently. A single original-color mark can list where it works. Never recolor or infer a dark version.
- **Voice and terms** live on the relevant profile. Voice provides writing guidance. Terms give literal replacements. A profile can specialize both without forking the palette. Inherited voice instructions accumulate, so put language-specific wording on the leaf profile.
- **Messaging and guidance** use stable evidence IDs. Optional kinds distinguish positioning, claims, examples, usage rules, composition, imagery, voice, terminology and general references. Language, publication status, profile and access remain independent of kind. A claim still requires fact checking. Private examples belong here behind grants.
- **Profiles** select context. A host can choose a profile for a program, channel, audience or locale. Only the trusted host decides which profiles may be used.

Preserve source records, overrides, evidence IDs and extensions across storage boundaries. Materialize the resolved view on demand. Persist the revision used for an artifact. Avoid a database column per role or copying resolved defaults back into the source.

## Resolution contract

1. Validate the manifest. Select the permitted profile and theme. Resolve source tokens, including aliases, after layering.
2. Apply brand mappings followed by profile mappings from parent to child. A later mapping replaces the entire decision. Omission inherits. Explicit null on a profile removes a role.
3. A binding points to a token path in the same package. The mapping source explains the decision. The token source explains the value. Origin records whether the supplier named the use, a person mapped it, or software derived it. None of these states conveys approval.
4. Reject unknown roles, missing token targets and incompatible types on intake. Missing assignments are valid. Preserve vendor-specific semantics in native tokens or namespaced extensions. Expand the shared vocabulary only when two independent consumers need the same meaning.
5. For a trusted local renderer use `visualContext(resolved, requestedRoles)`. For an agent set `job.request.visualRoles` and call `authorize`. The projection includes the selected mark IDs, requested choices, intended uses and missing roles. It counts against the brief budget. An absent visual request omits the entire projection. An explicit empty list requests just mark IDs and the theme.
6. A consumer still owns contrast, safety semantics, chart legibility and layout. Selecting an asset ID grants no file access. The current grant covers profile visuals, voice and terms together. Evidence has finer controls. Keep restricted material out of generally available profiles.

## Why a separate role map

The [DTCG format, section 7](https://www.designtokens.org/tr/2025.10/format/#groups) leaves group organization to producers. [Primer](https://primer.style/product/primitives/token-names/) distinguishes base, functional and component decisions. The [published resolver](https://www.designtokens.org/tr/2025.10/resolver/) and [September 2026 draft](https://www.designtokens.org/tr/drafts/resolver/) describe switching contexts. Those mechanisms can resolve inputs without assigning universal meaning to a customer's group names.

Requiring identical token paths would force every supplier to rename tokens. Inferring intent from names would turn a guess into a product default. A small typed map costs a review step and lets the same supplier keep its files. A future DTCG resolver can replace the token reader behind this contract if customers need features such as external sets. The vocabulary and source decisions remain independent.
