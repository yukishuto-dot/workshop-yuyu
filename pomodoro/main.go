package main

import (
	"embed"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"time"
)

//go:embed web/index.html web/static
var webFiles embed.FS

func newHandler() (http.Handler, error) {
	web, err := fs.Sub(webFiles, "web")
	if err != nil {
		return nil, fmt.Errorf("配信用ファイルの読み込み: %w", err)
	}

	files := http.FileServer(http.FS(web))
	mux := http.NewServeMux()
	mux.Handle("GET /{$}", files)
	mux.Handle("GET /static/{asset}", files)
	return mux, nil
}

func main() {
	handler, err := newHandler()
	if err != nil {
		log.Fatal(err)
	}

	server := &http.Server{
		Addr:              ":8080",
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Println("ポモドーロタイマー: http://localhost:8080/")
	log.Fatal(server.ListenAndServe())
}
