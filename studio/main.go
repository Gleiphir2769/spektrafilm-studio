// Studio serves the embedded browser client and delegates image processing to Rust workers.
package main

import (
	"context"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

//go:embed web/*
var assets embed.FS

type studio struct {
	root, bin, data string
	profiles        map[string]profile
	slot            chan struct{}
	progress        sync.Map
}
type profile struct {
	Name   string
	Stage  string
	Target string
}
type renderRequest struct {
	Image, Film, Paper, Mode, Format, Backend string
	Job                                       string
	ScanFilm                                  bool
	Params                                    json.RawMessage
}

func newImageID() string {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}
func binary(dir, name string) string {
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	return filepath.Join(dir, name)
}
func catalogue(data string) (map[string]profile, error) {
	entries, err := filepath.Glob(filepath.Join(data, "profiles", "*.json"))
	if err != nil {
		return nil, err
	}
	out := map[string]profile{}
	for _, p := range entries {
		var doc struct {
			Info struct {
				Name, Stage string
				Target      string `json:"target_print"`
			}
		}
		b, err := os.ReadFile(p)
		if err != nil {
			return nil, err
		}
		if err = json.Unmarshal(b, &doc); err != nil {
			return nil, fmt.Errorf("%s: %w", p, err)
		}
		id := strings.TrimSuffix(filepath.Base(p), ".json")
		out[id] = profile{doc.Info.Name, doc.Info.Stage, doc.Info.Target}
	}
	if len(out) == 0 {
		return nil, fmt.Errorf("no profiles in %s", data)
	}
	return out, nil
}

const extensions = " png jpg jpeg tif tiff dng cr2 cr3 nef nrw arw srf sr2 raf orf rw2 pef srw x3f iiq 3fr crw rwl mrw mef kdc ari bay dcr drf erf fff k25 mos ptx "

func (s *studio) api(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	switch {
	case r.Method == "GET" && r.URL.Path == "/api/progress":
		stage, ok := s.progress.Load(r.URL.Query().Get("job"))
		if !ok {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		fmt.Fprint(w, stage)
	case r.Method == "GET" && r.URL.Path == "/api/profiles":
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(s.profiles)
	case r.Method == "POST" && r.URL.Path == "/api/upload":
		ext := strings.ToLower(r.URL.Query().Get("ext"))
		if len(ext) < 2 || len(ext) > 4 || strings.ContainsAny(ext, " /\\.") || !strings.Contains(extensions, " "+ext+" ") {
			http.Error(w, "Unsupported file type", 400)
			return
		}
		id := newImageID() + "." + ext
		p := filepath.Join(s.root, id)
		f, err := os.OpenFile(p, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		n, e := io.Copy(f, http.MaxBytesReader(w, r.Body, 512<<20))
		closeErr := f.Close()
		if e != nil || closeErr != nil || n == 0 {
			os.Remove(p)
			http.Error(w, "Incomplete or oversized upload (512 MiB maximum)", 400)
			return
		}
		fmt.Fprint(w, id)
	case r.Method == "POST" && r.URL.Path == "/api/render":
		s.render(w, r)
	default:
		http.NotFound(w, r)
	}
}

func (s *studio) render(w http.ResponseWriter, r *http.Request) {
	var q renderRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 128<<10)).Decode(&q); err != nil {
		http.Error(w, "Invalid render request", 400)
		return
	}
	id, ext, ok := strings.Cut(q.Image, ".")
	_, err := hex.DecodeString(id)
	if !ok || len(id) != 48 || err != nil || !strings.Contains(extensions, " "+ext+" ") || strings.ContainsAny(ext, " /\\.") {
		http.Error(w, "Invalid image", 400)
		return
	}
	original := q.Mode == "original"
	if _, ok := s.profiles[q.Film]; !original && !ok {
		http.Error(w, "Unknown film", 400)
		return
	}
	if q.Paper != "" {
		if _, ok := s.profiles[q.Paper]; !ok {
			http.Error(w, "Unknown paper", 400)
			return
		}
	}
	input := filepath.Join(s.root, q.Image)
	if _, err = os.Stat(input); err != nil {
		http.Error(w, "Image expired. Open it again.", 410)
		return
	}
	report := func(stage string) {
		if q.Job != "" {
			s.progress.Store(q.Job, stage)
		}
	}
	if q.Job != "" {
		if _, err := hex.DecodeString(q.Job); len(q.Job) != 32 || err != nil {
			http.Error(w, "Invalid job ID", 400)
			return
		}
		if _, exists := s.progress.LoadOrStore(q.Job, "Waiting for renderer"); exists {
			http.Error(w, "Duplicate job ID", 409)
			return
		}
		defer s.progress.Delete(q.Job)
	}
	// One image job at a time; disconnecting cancels both queued and running work.
	select {
	case s.slot <- struct{}{}:
		defer func() { <-s.slot }()
	case <-r.Context().Done():
		return
	}
	report("Starting engine")
	_ = os.Chtimes(input, time.Now(), time.Now())
	job, err := os.MkdirTemp(s.root, "render-")
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	defer os.RemoveAll(job)
	name := "spektrafilm"
	preview := q.Mode == "preview"
	if !preview && !original && q.Mode != "export" {
		http.Error(w, "Unknown mode", 400)
		return
	}
	if q.Mode == "export" {
		name = "spektrafilm-f64"
	} else {
		q.Format = "png"
	}
	formats := map[string]string{"png": "image/png", "tiff": "image/tiff", "jpg": "image/jpeg"}
	mime, ok := formats[q.Format]
	if !ok {
		http.Error(w, "Unknown output format", 400)
		return
	}
	if !original && q.Backend != "cuda" && q.Backend != "cpu" && !(preview && q.Backend == "wgpu") {
		http.Error(w, "Unsupported backend", 400)
		return
	}
	output := filepath.Join(job, "render."+q.Format)
	args := []string{"process", input, "--data-dir", s.data, "--film", q.Film, "-o", output}
	if original {
		args = []string{"preview-original", input, "-o", output}
	} else if q.ScanFilm {
		args = append(args, "--scan-film")
	} else if q.Paper != "" {
		args = append(args, "--paper", q.Paper)
	}
	if preview {
		args = append(args, "--preview-edge", "1280")
	}
	if !original && len(q.Params) > 0 {
		p := filepath.Join(job, "params.json")
		if err = os.WriteFile(p, q.Params, 0600); err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		args = append(args, "--params", p)
	}
	cmd := exec.CommandContext(r.Context(), binary(s.bin, name), args...)
	cmd.Env = append(os.Environ(), "SPEKTRAFILM_BACKEND="+q.Backend)
	if q.Job != "" {
		cmd.Env = append(cmd.Env, "SPEKTRAFILM_STAGE_TIMINGS=1")
	}
	outputLog := renderLog{report: report}
	cmd.Stdout = &outputLog
	cmd.Stderr = &outputLog
	err = cmd.Run()
	b := outputLog.buf.Bytes()
	if err != nil {
		if r.Context().Err() != nil {
			return
		}
		msg := string(b)
		if len(msg) > 4096 {
			msg = msg[len(msg)-4096:]
		}
		http.Error(w, fmt.Sprintf("Render failed: %v\n%s", err, msg), 422)
		return
	}
	for _, line := range strings.Split(string(b), "\n") {
		if strings.HasPrefix(line, "Backend: ") {
			w.Header().Set("X-Render-Backend", strings.TrimSpace(line[9:]))
		}
	}
	w.Header().Set("Content-Type", mime)
	http.ServeFile(w, r, output)
}

func run() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	here := filepath.Dir(exe)
	addr := flag.String("listen", "127.0.0.1:8787", "HTTP listen address")
	bin := flag.String("bin-dir", here, "Rust engine directory")
	data := flag.String("data", filepath.Join(here, "data"), "profile and LUT data directory")
	flag.Parse()
	profiles, err := catalogue(*data)
	if err != nil {
		return err
	}
	for _, name := range []string{"spektrafilm", "spektrafilm-f64"} {
		if _, err := os.Stat(binary(*bin, name)); err != nil {
			return err
		}
	}
	root, err := os.MkdirTemp("", "spektrafilm-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(root)
	s := studio{root: root, bin: *bin, data: *data, profiles: profiles, slot: make(chan struct{}, 1)}
	ln, err := net.Listen("tcp", *addr)
	if err != nil {
		return err
	}
	defer ln.Close()
	mux := http.NewServeMux()
	mux.HandleFunc("/api/", s.api)
	web, _ := fs.Sub(assets, "web")
	mux.Handle("/", http.FileServer(http.FS(web)))
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	srv := http.Server{Handler: mux, ReadHeaderTimeout: 10 * time.Second, BaseContext: func(net.Listener) context.Context { return ctx }}
	defer srv.Close()
	go func() {
		ticker := time.NewTicker(30 * time.Minute)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				entries, _ := os.ReadDir(root)
				for _, e := range entries {
					if !e.IsDir() {
						if i, err := e.Info(); err == nil && time.Since(i.ModTime()) > 24*time.Hour {
							os.Remove(filepath.Join(root, e.Name()))
						}
					}
				}
			}
		}
	}()
	done := make(chan error, 1)
	go func() { done <- srv.Serve(ln) }()
	address := ln.Addr().String()
	if tcp, ok := ln.Addr().(*net.TCPAddr); ok && tcp.IP.IsUnspecified() {
		address = net.JoinHostPort("127.0.0.1", fmt.Sprint(tcp.Port))
	}
	url := "http://" + address + "/"
	fmt.Println("Studio URL:", url)
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		return nil
	}
}
func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
