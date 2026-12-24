package brandcontext

import "testing"

func TestReadArtwork(t *testing.T) {
	doc := []byte(`{"version":"0.1","id":"north","name":"North","revision":"1","profiles":{"default":{"name":"North","mark":"north"}},"themes":{"light":[],"dark":[]},"assets":[{"id":"ink","form":"symbol","color":"dark","product":"north"}],"extensions":{"brand-context.artwork":[{"id":"ink","png":{"path":"assets/ink.png","width":512}}]}}`)
	files, err := ReadArtwork(doc, "light", "default")
	if err != nil || len(files) != 1 || files[0].PNG.Width != 512 {
		t.Fatalf("%v: %v", files, err)
	}
	if dark, err := ReadArtwork(doc, "dark", "default"); err != nil || len(dark) != 0 {
		t.Fatalf("%v: %v", dark, err)
	}
	if _, err := ReadArtwork(doc, "unknown", "default"); err == nil {
		t.Fatal("accepted unknown theme")
	}
}
