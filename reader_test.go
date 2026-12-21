package brandcontext

import (
	"os"
	"testing"
)

func TestRead(t *testing.T) {
	data, err := os.ReadFile("examples/tide/brand.json")
	if err != nil {
		t.Fatal(err)
	}
	r, err := Read(data, "dark", "default")
	if err != nil || r.Roles["surface.canvas"].Value != "#181740" || r.Logo == nil || *r.Logo != "tide-white" {
		t.Fatal(err, len(r.Tokens))
	}
	if _, err := r.Visual("unknown"); err == nil {
		t.Fatal("accepted unknown role")
	}
	for _, bad := range []string{`{}`, `{"version":"1","name":"X","id":"x","revision":"a"}`, `{"version":"0.1","name":"X","id":"x","revision":"a","profiles":{"default":{"parent":"default"}}}`, `{"version":"0.1","name":"X","id":"x","revision":"a","base":[{"tokens":{"a":{"$type":"color","$value":"{a}"}}}]}`} {
		if _, err := Read([]byte(bad), "light", "default"); err == nil {
			t.Fatal("accepted", bad)
		}
	}
}
