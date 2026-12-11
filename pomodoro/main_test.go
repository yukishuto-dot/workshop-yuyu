package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestStaticSite(t *testing.T) {
	handler, err := newHandler()
	if err != nil {
		t.Fatal(err)
	}

	tests := []struct {
		name        string
		method      string
		path        string
		status      int
		contentType string
		bodyPart    string
	}{
		{"home", http.MethodGet, "/", http.StatusOK, "text/html", `<link rel="stylesheet" href="/static/style.css">`},
		{"stylesheet", http.MethodGet, "/static/style.css", http.StatusOK, "text/css", ".timer-ring"},
		{"app script", http.MethodGet, "/static/app.js", http.StatusOK, "text/javascript", `"./timer.mjs"`},
		{"timer module", http.MethodGet, "/static/timer.mjs", http.StatusOK, "text/javascript", "export function transition"},
		{"progress module", http.MethodGet, "/static/progress.mjs", http.StatusOK, "text/javascript", "export function summarizeDay"},
		{"storage module", http.MethodGet, "/static/storage.mjs", http.StatusOK, "text/javascript", "export function loadSnapshot"},
		{"unknown page", http.MethodGet, "/missing", http.StatusNotFound, "", ""},
		{"unknown asset", http.MethodGet, "/static/missing.css", http.StatusNotFound, "", ""},
		{"index only served at root", http.MethodGet, "/index.html", http.StatusNotFound, "", ""},
		{"static directory not listed", http.MethodGet, "/static/", http.StatusNotFound, "", ""},
		{"home does not accept POST", http.MethodPost, "/", http.StatusMethodNotAllowed, "", ""},
		{"stylesheet does not accept POST", http.MethodPost, "/static/style.css", http.StatusMethodNotAllowed, "", ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, httptest.NewRequest(tt.method, tt.path, nil))

			if recorder.Code != tt.status {
				t.Fatalf("status = %d, want %d", recorder.Code, tt.status)
			}
			if contentType := recorder.Header().Get("Content-Type"); tt.contentType != "" && !strings.HasPrefix(contentType, tt.contentType) {
				t.Errorf("Content-Type = %q, want prefix %q", contentType, tt.contentType)
			}
			if tt.bodyPart != "" && !strings.Contains(recorder.Body.String(), tt.bodyPart) {
				t.Errorf("body does not contain %q", tt.bodyPart)
			}
		})
	}
}
