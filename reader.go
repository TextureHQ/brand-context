// Package brandcontext resolves previously validated Brand Context manifests.
// Callers validate the manifest at ingestion. This reader never loads external references.
package brandcontext

import (
	"encoding/json"
	"fmt"
	"regexp"
	"slices"
	"strings"
)

type Layer struct {
	Source string
	Tokens map[string]any
}
type Binding struct {
	Token  string `json:"token"`
	Origin string `json:"origin"`
	Source string `json:"source"`
}
type Choice struct {
	Binding
	Token
}
type Profile struct {
	Roles                map[string]*Binding
	Parent, Locale, Mark string
	Voice                []string
	Terms                map[string]string
	Layers               []Layer
}
type Asset struct {
	ID, Product, Form, Color string
	Backgrounds              []string
}
type Brand struct {
	Roles                       map[string]*Binding
	Version, ID, Name, Revision string
	Base                        []Layer
	Themes                      map[string][]Layer
	Profiles                    map[string]Profile
	Assets                      []Asset
}
type Token struct {
	Type  string `json:"type"`
	Value any    `json:"value"`
}
type Output struct {
	Roles    map[string]Choice `json:"roles"`
	Lockup   *string           `json:"lockup"`
	Version  string            `json:"version"`
	ID       string            `json:"id"`
	Name     string            `json:"name"`
	Revision string            `json:"revision"`
	Theme    string            `json:"theme"`
	Profile  string            `json:"profile"`
	Locale   string            `json:"locale"`
	Logo     *string           `json:"logo"`
	Tokens   map[string]Token  `json:"tokens"`
	Voice    []string          `json:"voice"`
	Terms    map[string]string `json:"terms"`
	Sources  map[string]string `json:"sources"`
}

// Read resolves a prevalidated manifest for an explicit theme and profile.
func Read(data []byte, theme, profile string) (Output, error) {
	var b Brand
	var out Output
	if err := json.Unmarshal(data, &b); err != nil {
		return out, err
	}
	if profile == "" || theme == "" {
		return out, fmt.Errorf("missing selection")
	}
	if b.Version != "0.1" || b.ID == "" || b.Revision == "" || b.Name == "" {
		return out, fmt.Errorf("unsupported or incomplete manifest")
	}
	if b.Profiles == nil {
		b.Profiles = map[string]Profile{"default": {}}
	}
	if b.Themes == nil {
		b.Themes = map[string][]Layer{"light": {}}
	}
	selected, ok := b.Themes[theme]
	if !ok {
		return out, fmt.Errorf("unknown theme")
	}
	layers := append(b.Base, selected...)
	out = Output{Version: b.Version, ID: b.ID, Name: b.Name, Revision: b.Revision, Theme: theme, Profile: profile, Locale: "en", Tokens: map[string]Token{}, Voice: []string{}, Terms: map[string]string{}, Sources: map[string]string{}, Roles: map[string]Choice{}}
	bindings := b.Roles
	if bindings == nil {
		bindings = map[string]*Binding{}
	}
	seen := map[string]bool{}
	mark := b.ID
	var inherit func(string) error
	inherit = func(k string) error {
		p, ok := b.Profiles[k]
		if !ok || seen[k] {
			return fmt.Errorf("invalid profile %s", k)
		}
		seen[k] = true
		if p.Parent != "" {
			if err := inherit(p.Parent); err != nil {
				return err
			}
		}
		if p.Locale != "" {
			out.Locale = p.Locale
		}
		if p.Mark != "" {
			mark = p.Mark
		}
		for k, v := range p.Roles {
			bindings[k] = v
		}
		for k, v := range p.Terms {
			out.Terms[k] = v
		}
		out.Voice = append(out.Voice, p.Voice...)
		layers = append(layers, p.Layers...)
		return nil
	}
	if err := inherit(profile); err != nil {
		return Output{}, err
	}
	for _, a := range b.Assets {
		backgrounds := a.Backgrounds
		if backgrounds == nil {
			switch a.Color {
			case "dark":
				backgrounds = []string{"light"}
			case "white":
				backgrounds = []string{"dark"}
			}
		}
		if a.Product == mark && slices.Contains(backgrounds, theme) {
			id := a.ID
			switch a.Form {
			case "symbol":
				out.Logo = &id
			case "lockup":
				out.Lockup = &id
			}
		}
	}
	defs := map[string]Token{}
	var walk func(map[string]any, string, string, string) error
	walk = func(group map[string]any, key, kind, source string) error {
		if t, ok := group["$type"].(string); ok {
			kind = t
		}
		if raw, ok := group["$value"]; ok {
			if kind == "" || raw == nil {
				return fmt.Errorf("invalid token %s", key)
			}
			if prev, ok := defs[key]; ok && prev.Type != kind {
				return fmt.Errorf("type change %s", key)
			}
			defs[key] = Token{kind, raw}
			out.Sources[key] = source
			return nil
		}
		for name, child := range group {
			if strings.HasPrefix(name, "$") && name != "$root" {
				continue
			}
			sub, ok := child.(map[string]any)
			if !ok {
				return fmt.Errorf("invalid group %s", name)
			}
			if key != "" {
				name = key + "." + name
			}
			if err := walk(sub, name, kind, source); err != nil {
				return err
			}
		}
		return nil
	}
	for _, l := range layers {
		if err := walk(l.Tokens, "", "", l.Source); err != nil {
			return Output{}, err
		}
	}
	visiting := map[string]bool{}
	var visit func(string) (Token, error)
	var expand func(any, string) (any, error)
	expand = func(v any, kind string) (any, error) {
		switch value := v.(type) {
		case string:
			if match := alias.FindStringSubmatch(value); match != nil {
				dep, err := visit(match[1])
				if err != nil {
					return nil, err
				}
				if kind != "" && dep.Type != kind {
					return nil, fmt.Errorf("alias type mismatch")
				}
				return dep.Value, nil
			}
			if strings.Contains(value, "{") {
				return nil, fmt.Errorf("unsupported interpolation %s", value)
			}
		case []any:
			for i, x := range value {
				next, err := expand(x, "")
				if err != nil {
					return nil, err
				}
				value[i] = next
			}
		case map[string]any:
			for k, x := range value {
				next, err := expand(x, "")
				if err != nil {
					return nil, err
				}
				value[k] = next
			}
		}
		return v, nil
	}
	visit = func(key string) (Token, error) {
		if item, ok := out.Tokens[key]; ok {
			return item, nil
		}
		d, ok := defs[key]
		if !ok || visiting[key] {
			return Token{}, fmt.Errorf("missing or cyclic alias %s", key)
		}
		visiting[key] = true
		value, err := expand(d.Value, d.Type)
		if err != nil {
			return Token{}, err
		}
		visiting[key] = false
		item := Token{d.Type, value}
		out.Tokens[key] = item
		return item, nil
	}
	for key := range defs {
		if _, err := visit(key); err != nil {
			return Output{}, err
		}
	}
	for key, binding := range bindings {
		if binding == nil {
			continue
		}
		t, ok := out.Tokens[binding.Token]
		if !ok {
			return Output{}, fmt.Errorf("missing role token %s", binding.Token)
		}
		if def, ok := catalog[key]; !ok || def.Type != t.Type {
			return Output{}, fmt.Errorf("invalid token type or unknown role %s", key)
		}
		out.Roles[key] = Choice{*binding, t}
	}
	return out, nil
}

var alias = regexp.MustCompile("^[{]([^{}]+)[}]$")

// Artwork pairs a PNG with the original SVG selected by Read.
// As with Read, callers validate the manifest and verify files separately.
type Artwork struct {
	ID  string `json:"id"`
	PNG struct {
		Path   string `json:"path"`
		SHA256 string `json:"sha256"`
		Width  int    `json:"width"`
		Height int    `json:"height"`
	} `json:"png"`
}

// ReadArtwork returns only the selected profile and theme's raster alternatives.
func ReadArtwork(data []byte, theme, profile string) ([]Artwork, error) {
	out, err := Read(data, theme, profile)
	if err != nil {
		return nil, err
	}
	var doc struct {
		Extensions struct {
			Artwork []Artwork `json:"brand-context.artwork"`
		}
	}
	if err := json.Unmarshal(data, &doc); err != nil {
		return nil, err
	}
	var result []Artwork
	for _, a := range doc.Extensions.Artwork {
		if (out.Logo != nil && a.ID == *out.Logo) || (out.Lockup != nil && a.ID == *out.Lockup) {
			result = append(result, a)
		}
	}
	return result, nil
}
