package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestUploadAndRenderValidation(t *testing.T) {
	s := studio{root: t.TempDir(), profiles: map[string]profile{"film": {}}, slot: make(chan struct{}, 1)}
	request := func(method, path, body string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		w := httptest.NewRecorder()
		s.api(w, r)
		return w
	}
	if w := request("GET", "/api/profiles", ""); w.Code != http.StatusOK {
		t.Fatal(w.Code)
	}
	if w := request("POST", "/api/upload?ext=exe", "image"); w.Code != http.StatusBadRequest {
		t.Fatal(w.Code)
	}
	uploaded := request("POST", "/api/upload?ext=JPG", "original")
	if uploaded.Code != 200 {
		t.Fatal(uploaded.Body.String())
	}
	id := uploaded.Body.String()
	b, err := os.ReadFile(filepath.Join(s.root, id))
	if err != nil || string(b) != "original" {
		t.Fatal("upload was not retained intact", err)
	}
	w := request("POST", "/api/render", `{"Image":"`+id+`","Film":"missing"}`)
	if w.Code != 400 || !strings.Contains(w.Body.String(), "Unknown film") {
		t.Fatal(w.Code, w.Body.String())
	}
	w = request("POST", "/api/render", `{"Image":"../outside.tiff","Film":"film"}`)
	if w.Code != 400 {
		t.Fatal(w.Code)
	}
}
