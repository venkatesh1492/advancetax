// Advance Tax Studio — desktop wrapper.
// Serves the embedded app on 127.0.0.1, stores data under %AppData%\SVTVP Advance Tax,
// writes PDFs / exports to Documents\SVTVP Advance Tax, and opens an Edge (or Chrome) app window.
package main

import (
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed web
var webFS embed.FS

const (
	appID   = "svtvp-advtax"
	version = "2.0.0"
	defPort = 48127
)

var (
	dataDir, outDir string
	mu              sync.Mutex
	pingMu          sync.Mutex
	lastPing        time.Time
	started         = time.Now()
	origin          string
)

func main() {
	cfg, _ := os.UserConfigDir()
	home, _ := os.UserHomeDir()
	dataDir = filepath.Join(cfg, "SVTVP Advance Tax")
	docs := filepath.Join(home, "Documents")
	if st, err := os.Stat(docs); err != nil || !st.IsDir() {
		docs = home
	}
	outDir = filepath.Join(docs, "SVTVP Advance Tax")
	if v := os.Getenv("ADVTAX_DATA"); v != "" {
		dataDir = v
	}
	if v := os.Getenv("ADVTAX_OUT"); v != "" {
		outDir = v
	}
	for _, d := range []string{dataDir, filepath.Join(dataDir, "backups"), outDir} {
		_ = os.MkdirAll(d, 0o755)
	}

	port := defPort
	if v, err := strconv.Atoi(os.Getenv("ADVTAX_PORT")); err == nil && v > 0 {
		port = v
	}
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		u := fmt.Sprintf("http://127.0.0.1:%d/", port)
		if alreadyRunning(u) { // second launch: just bring up a window
			openUI(u)
			return
		}
		ln, err = net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			fatal("Could not start the local server: " + err.Error())
		}
	}
	origin = "http://" + ln.Addr().String()
	url := origin + "/"

	sub, _ := fs.Sub(webFS, "web")
	static := http.FileServer(http.FS(sub))
	mux := http.NewServeMux()
	mux.HandleFunc("/api/", api)
	mux.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !localHost(r) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		static.ServeHTTP(w, r)
	}))

	if os.Getenv("ADVTAX_NOBROWSER") == "" {
		go func() { time.Sleep(300 * time.Millisecond); openUI(url) }()
	}
	if os.Getenv("ADVTAX_NOEXIT") == "" {
		go watchdog()
	}
	srv := &http.Server{Handler: mux, ReadHeaderTimeout: 10 * time.Second}
	if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
		fatal(err.Error())
	}
}

// Exit when no window has pinged for a while (the window pings every 5 s).
func watchdog() {
	for range time.Tick(10 * time.Second) {
		pingMu.Lock()
		lp := lastPing
		pingMu.Unlock()
		if (lp.IsZero() && time.Since(started) > 5*time.Minute) || (!lp.IsZero() && time.Since(lp) > 90*time.Second) {
			os.Exit(0)
		}
	}
}

func localHost(r *http.Request) bool {
	h := r.Host
	if i := strings.LastIndex(h, ":"); i >= 0 {
		h = h[:i]
	}
	return h == "127.0.0.1" || h == "localhost"
}

func api(w http.ResponseWriter, r *http.Request) {
	// Block other websites: only same-origin requests carrying our header are accepted.
	if !localHost(r) || r.Header.Get("X-AdvTax") != "1" {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	if o := r.Header.Get("Origin"); o != "" && o != origin {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	switch strings.TrimPrefix(r.URL.Path, "/api/") {
	case "ping":
		pingMu.Lock()
		lastPing = time.Now()
		pingMu.Unlock()
		writeJSON(w, map[string]any{"app": appID, "version": version, "dataDir": dataDir, "outDir": outDir, "os": runtime.GOOS})
	case "data":
		handleData(w, r)
	case "log":
		handleLog(w, r)
	case "file":
		handleFile(w, r)
	case "open":
		handleOpen(w, r)
	default:
		http.NotFound(w, r)
	}
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_ = json.NewEncoder(w).Encode(v)
}

func handleData(w http.ResponseWriter, r *http.Request) {
	p := filepath.Join(dataDir, "data.json")
	mu.Lock()
	defer mu.Unlock()
	switch r.Method {
	case http.MethodGet:
		b, err := os.ReadFile(p)
		if err != nil || len(b) == 0 {
			writeJSON(w, map[string]any{})
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		_, _ = w.Write(b)
	case http.MethodPut:
		b, err := io.ReadAll(io.LimitReader(r.Body, 200<<20))
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		var probe map[string]any
		if json.Unmarshal(b, &probe) != nil {
			http.Error(w, "invalid JSON", 400)
			return
		}
		dailyBackup(p)
		if err := atomicWrite(p, b); err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		writeJSON(w, map[string]any{"ok": true})
	default:
		http.Error(w, "method", 405)
	}
}

// One copy of data.json per day in backups\, keeping the latest 30.
func dailyBackup(p string) {
	if _, err := os.Stat(p); err != nil {
		return
	}
	dst := filepath.Join(dataDir, "backups", "data-"+time.Now().Format("2006-01-02")+".json")
	if _, err := os.Stat(dst); err == nil {
		return
	}
	if b, err := os.ReadFile(p); err == nil {
		_ = os.WriteFile(dst, b, 0o644)
	}
	m, _ := filepath.Glob(filepath.Join(dataDir, "backups", "data-*.json"))
	sort.Strings(m)
	for len(m) > 30 {
		_ = os.Remove(m[0])
		m = m[1:]
	}
}

func atomicWrite(p string, b []byte) error {
	tmp := p + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if _, err = f.Write(b); err == nil {
		err = f.Sync()
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, p)
}

func handleLog(w http.ResponseWriter, r *http.Request) {
	p := filepath.Join(dataDir, "activity-log.jsonl")
	mu.Lock()
	defer mu.Unlock()
	switch r.Method {
	case http.MethodGet:
		b, _ := os.ReadFile(p)
		out := []json.RawMessage{}
		for _, ln := range strings.Split(string(b), "\n") {
			ln = strings.TrimSpace(ln)
			if ln != "" && json.Valid([]byte(ln)) {
				out = append(out, json.RawMessage(ln))
			}
		}
		writeJSON(w, out)
	case http.MethodPost:
		b, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		var probe map[string]any
		if err != nil || json.Unmarshal(b, &probe) != nil {
			http.Error(w, "invalid JSON", 400)
			return
		}
		cb, _ := json.Marshal(probe)
		f, err := os.OpenFile(p, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		_, err = f.Write(append(cb, '\n'))
		f.Close()
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		writeJSON(w, map[string]any{"ok": true})
	case http.MethodDelete: // archived, never destroyed
		if _, err := os.Stat(p); err == nil {
			_ = os.Rename(p, filepath.Join(dataDir, "activity-log-cleared-"+time.Now().Format("20060102-150405")+".jsonl"))
		}
		writeJSON(w, map[string]any{"ok": true})
	default:
		http.Error(w, "method", 405)
	}
}

var badName = regexp.MustCompile(`[^\p{L}\p{N} ._()-]`)

func handleFile(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method", 405)
		return
	}
	kind := r.URL.Query().Get("kind")
	sub := map[string]string{"pdf": "PDF", "csv": "Exports", "xlsx": "Exports", "backup": "Backups", "template": "Templates", "zip": "PDF"}[kind]
	if sub == "" {
		sub = "Exports"
	}
	name := filepath.Base(strings.ReplaceAll(r.URL.Query().Get("name"), "\\", "/"))
	name = strings.TrimSpace(badName.ReplaceAllString(name, ""))
	ext := strings.ToLower(filepath.Ext(name))
	if name == "" || name == "." || (ext != ".pdf" && ext != ".csv" && ext != ".json" && ext != ".xlsx" && ext != ".zip") {
		http.Error(w, "bad file name", 400)
		return
	}
	dir := filepath.Join(outDir, sub)
	if d := strings.TrimSpace(badName.ReplaceAllString(filepath.Base(strings.ReplaceAll(r.URL.Query().Get("dir"), "\\", "/")), "")); d != "" && d != "." && d != ".." {
		dir = filepath.Join(dir, d)
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	stem := strings.TrimSuffix(name, filepath.Ext(name))
	p := filepath.Join(dir, name)
	for i := 2; ; i++ {
		if _, err := os.Stat(p); errors.Is(err, os.ErrNotExist) {
			break
		}
		p = filepath.Join(dir, fmt.Sprintf("%s (%d)%s", stem, i, filepath.Ext(name)))
	}
	b, err := io.ReadAll(io.LimitReader(r.Body, 100<<20))
	if err != nil || len(b) == 0 {
		http.Error(w, "empty file", 400)
		return
	}
	if err := os.WriteFile(p, b, 0o644); err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	writeJSON(w, map[string]any{"path": p})
}

func handleOpen(w http.ResponseWriter, r *http.Request) {
	var q struct{ What, Path string }
	if json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&q) != nil {
		http.Error(w, "bad request", 400)
		return
	}
	target, sel := "", false
	switch q.What {
	case "data":
		target = dataDir
	case "out":
		target = outDir
	case "file":
		abs, err := filepath.Abs(q.Path)
		root, _ := filepath.Abs(outDir)
		rel, rerr := filepath.Rel(root, abs)
		if err != nil || rerr != nil || strings.HasPrefix(rel, "..") {
			http.Error(w, "outside output folder", 403)
			return
		}
		target, sel = abs, true
	default:
		http.Error(w, "bad request", 400)
		return
	}
	if os.Getenv("ADVTAX_NOBROWSER") == "" {
		reveal(target, sel)
	}
	writeJSON(w, map[string]any{"ok": true, "path": target})
}

func reveal(p string, sel bool) {
	switch runtime.GOOS {
	case "windows":
		if sel {
			_ = exec.Command("explorer", "/select,", p).Start()
		} else {
			_ = exec.Command("explorer", p).Start()
		}
	case "darwin":
		_ = exec.Command("open", "-R", p).Start()
	default:
		if sel {
			p = filepath.Dir(p)
		}
		_ = exec.Command("xdg-open", p).Start()
	}
}

func alreadyRunning(u string) bool {
	c := http.Client{Timeout: 1500 * time.Millisecond}
	req, _ := http.NewRequest("GET", u+"api/ping", nil)
	req.Header.Set("X-AdvTax", "1")
	res, err := c.Do(req)
	if err != nil {
		return false
	}
	defer res.Body.Close()
	var m map[string]any
	return json.NewDecoder(res.Body).Decode(&m) == nil && m["app"] == appID
}

func openUI(u string) {
	if runtime.GOOS == "windows" {
		cands := []string{}
		for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
			if b := os.Getenv(env); b != "" {
				cands = append(cands, filepath.Join(b, "Microsoft", "Edge", "Application", "msedge.exe"), filepath.Join(b, "Google", "Chrome", "Application", "chrome.exe"))
			}
		}
		for _, c := range cands {
			if _, err := os.Stat(c); err == nil {
				if exec.Command(c, "--app="+u, "--window-size=1440,940", "--new-window").Start() == nil {
					return
				}
			}
		}
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", u).Start()
		return
	}
	if runtime.GOOS == "darwin" {
		_ = exec.Command("open", u).Start()
		return
	}
	_ = exec.Command("xdg-open", u).Start()
}

func fatal(msg string) {
	_ = os.WriteFile(filepath.Join(dataDir, "startup-error.txt"), []byte(time.Now().Format(time.RFC3339)+"  "+msg+"\n"), 0o644)
	fmt.Fprintln(os.Stderr, msg)
	os.Exit(1)
}
