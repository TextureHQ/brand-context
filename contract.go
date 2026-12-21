package brandcontext

import (
	_ "embed"
	"encoding/json"
	"fmt"
)

//go:embed schema/brand.schema.json
var schema string

// Schema returns the same JSON Schema as the npm package for host-side intake validation.
func Schema() []byte { return []byte(schema) }

//go:embed src/roles.json
var catalogJSON string

type role struct {
	Type string
	Use  string
}

var catalog = func() map[string]role {
	var roles map[string]role
	if err := json.Unmarshal([]byte(catalogJSON), &roles); err != nil {
		panic(err)
	}
	return roles
}()

// VisualChoice carries the mapping decision and its intended use.
type VisualChoice struct {
	Choice
	Use string `json:"use"`
}

// VisualContext contains only requested visual decisions plus eligible mark IDs.
type VisualContext struct {
	Theme   string                  `json:"theme"`
	Roles   map[string]VisualChoice `json:"roles"`
	Missing []string                `json:"missing"`
	Logo    *string                 `json:"logo"`
	Lockup  *string                 `json:"lockup"`
}

// Visual returns missing assignments explicitly and rejects unknown role names.
func (r Output) Visual(requested ...string) (VisualContext, error) {
	v := VisualContext{Theme: r.Theme, Roles: map[string]VisualChoice{}, Missing: []string{}, Logo: r.Logo, Lockup: r.Lockup}
	seen := map[string]bool{}
	for _, key := range requested {
		def, ok := catalog[key]
		if !ok {
			return VisualContext{}, fmt.Errorf("unknown role %s", key)
		}
		if seen[key] {
			continue
		}
		seen[key] = true
		if choice, ok := r.Roles[key]; ok {
			v.Roles[key] = VisualChoice{choice, def.Use}
		} else {
			v.Missing = append(v.Missing, key)
		}
	}
	return v, nil
}
