package main

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
	"unicode/utf16"
	"unsafe"
)

var user32 = syscall.NewLazyDLL("user32.dll")
var kernel32 = syscall.NewLazyDLL("kernel32.dll")
var crypt32 = syscall.NewLazyDLL("crypt32.dll")

func main() {
	if err := run(); err != nil {
		message("Reborn Bridge", err.Error(), 0x30)
	}
}
func run() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	site, err := readSite(exe)
	if err != nil {
		return err
	}
	name, _ := syscall.UTF16PtrFromString(`Local\RebornLauncher-` + hash(os.Getenv("USERNAME"))[:16])
	mutex, _, err := kernel32.NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(name)))
	if mutex == 0 {
		return err
	}
	defer syscall.CloseHandle(syscall.Handle(mutex))
	result, _, _ := kernel32.NewProc("WaitForSingleObject").Call(mutex, 5000)
	if result != 0 && result != 0x80 {
		return errors.New("Another Bridge request is active. Try again.")
	}
	defer kernel32.NewProc("ReleaseMutex").Call(mutex)
	state, err := loadState()
	if err != nil {
		return err
	}
	if len(os.Args) == 1 {
		return setup(exe, site, &state)
	}
	if len(os.Args) != 2 {
		return errors.New("Invalid Bridge arguments.")
	}
	link := os.Args[1]
	if link == "bfreborn://settings" {
		return settings(&state)
	}
	t, err := verifyTicket(link, state, site, time.Now())
	if err != nil {
		return err
	}
	if t.Action == "pair" {
		if message("Pair this PC?", "Pair with @"+t.Username+" on "+site.Origin+"?", 0x124) != 6 {
			return nil
		}
	} else {
		if t.Action == "direct-join" && isRunning() {
			return errors.New("BF4 is already running. Close it when ready, then click Join server again.")
		}
		if message("Reborn Bridge", "Confirm "+t.Action+" for BF4"+targetLabel(t)+"?\nRequested by @"+t.Username+" on "+site.Origin, 0x124) != 6 {
			return nil
		}
	}
	if _, err = verifyTicket(link, state, site, time.Now()); err != nil {
		return err
	}
	if t.Action == "pair" {
		state.Account = t.Account
		state.Username = t.Username
	} else {
		if err = prepareGame(&state); err != nil {
			return err
		}
	}
	if _, err = verifyTicket(link, state, site, time.Now()); err != nil {
		return err
	}
	// Persist the nonce while holding the cross-client mutex, before starting the game.
	state.Used = append(state.Used, t.Nonce)
	if len(state.Used) > 100 {
		state.Used = state.Used[len(state.Used)-100:]
	}
	if err = saveState(state); err != nil {
		return err
	}
	if t.Action == "pair" {
		return openInChrome(readyURL(site, state.Device))
	}
	if t.Action == "direct-join" {
		if isRunning() {
			return errors.New("BF4 is already running. Request a new join after closing it.")
		}
		args, _ := launchArguments(t.GameID)
		cmd := exec.Command(state.Bf4Path, args...)
		cmd.Dir = filepath.Dir(state.Bf4Path)
		return cmd.Start()
	}
	if t.Store == "ea" {
		offers := state.EaOffers
		if offers == "" {
			offers, err = eaOffers(state.Bf4Path)
			if err != nil {
				return err
			}
		}
		if !regexp.MustCompile(`^[A-Za-z0-9._:-]{1,80}(,[A-Za-z0-9._:-]{1,80}){0,63}$`).MatchString(offers) {
			return errors.New("Invalid EA app content IDs.")
		}
		return openEAProtocol("origin2://game/launch/?offerIds=" + url.QueryEscape(offers))
	}
	steam := state.SteamPath
	if !localExe(steam, "steam.exe") {
		steam = queryRegistry(`HKCU\Software\Valve\Steam`, "SteamExe")
	}
	if !localExe(steam, "steam.exe") {
		return errors.New("Open Steam and start BF4 from its library.")
	}
	return exec.Command(steam, "-applaunch", "1238860").Start()
}
func targetLabel(t ticket) string {
	if t.GameID != "" {
		return " game ID " + t.GameID
	}
	return ""
}
func readSite(path string) (trustedSite, error) {
	var site trustedSite
	f, err := os.Open(path)
	if err != nil {
		return site, err
	}
	defer f.Close()
	stat, err := f.Stat()
	if err != nil || stat.Size() < 8 {
		return site, errors.New("Download RebornBridge.exe from your Reborn site.")
	}
	footer := make([]byte, 8)
	if _, err = f.ReadAt(footer, stat.Size()-8); err != nil {
		return site, err
	}
	size := int64(binary.LittleEndian.Uint32(footer[:4]))
	if string(footer[4:]) != "RBQ1" || size < 1 || size > 16384 || size > stat.Size()-8 {
		return site, errors.New("Download RebornBridge.exe from your running Reborn site.")
	}
	payload := make([]byte, size)
	if _, err = f.ReadAt(payload, stat.Size()-8-size); err != nil {
		return site, err
	}
	fields := strings.Split(string(payload), "\n")
	if len(fields) != 4 {
		return site, errors.New("Invalid site settings.")
	}
	origin, err := url.Parse(fields[0])
	if err != nil || origin.Scheme != "https" || origin.Host == "" || origin.User != nil || origin.String() != origin.Scheme+"://"+origin.Host {
		return site, errors.New("Invalid Reborn origin.")
	}
	site = trustedSite{fields[0], fields[1], fields[2], fields[3]}
	if site.Server != "" && !regexp.MustCompile(`^[a-zA-Z0-9_-]{1,128}$`).MatchString(site.Server) {
		return site, errors.New("Invalid selected server.")
	}
	return site, nil
}
func stateFile() string {
	return filepath.Join(os.Getenv("LOCALAPPDATA"), "RebornLauncher", "device.dat")
}

type blob struct {
	Size uint32
	Data *byte
}

func protect(data []byte, decrypt bool) ([]byte, error) {
	if len(data) == 0 {
		return nil, errors.New("Empty device state.")
	}
	input := blob{uint32(len(data)), &data[0]}
	var output blob
	procedure := "CryptProtectData"
	if decrypt {
		procedure = "CryptUnprotectData"
	}
	ok, _, err := crypt32.NewProc(procedure).Call(uintptr(unsafe.Pointer(&input)), 0, 0, 0, 0, 1, uintptr(unsafe.Pointer(&output)))
	if ok == 0 {
		return nil, err
	}
	defer kernel32.NewProc("LocalFree").Call(uintptr(unsafe.Pointer(output.Data)))
	return append([]byte(nil), unsafe.Slice(output.Data, int(output.Size))...), nil
}
func newDeviceState() (deviceState, error) {
	var state deviceState
	id := make([]byte, 16)
	secret := make([]byte, 32)
	if _, err := rand.Read(id); err != nil {
		return state, err
	}
	if _, err := rand.Read(secret); err != nil {
		return state, err
	}
	id[6] = (id[6] & 15) | 64
	id[8] = (id[8] & 63) | 128
	state.Device = fmt.Sprintf("%x-%x-%x-%x-%x", id[0:4], id[4:6], id[6:8], id[8:10], id[10:])
	state.Challenge = hex.EncodeToString(secret)
	state.Used = []string{}
	return state, nil
}
func loadState() (deviceState, error) {
	var state deviceState
	data, err := os.ReadFile(stateFile())
	if os.IsNotExist(err) {
		return newDeviceState()
	}
	if err != nil {
		return state, err
	}
	plain, err := protect(data, true)
	if err != nil {
		return state, err
	}
	err = json.Unmarshal(plain, &state)
	if err == nil && (!uuidPattern.MatchString(state.Device) || !regexp.MustCompile(`^[a-f0-9]{64}$`).MatchString(state.Challenge)) {
		err = errors.New("Invalid stored pairing. Restore your device state or use the existing Bridge to unpair.")
	}
	return state, err
}
func saveState(state deviceState) error {
	plain, err := json.Marshal(state)
	if err != nil {
		return err
	}
	data, err := protect(plain, false)
	if err != nil {
		return err
	}
	path := stateFile()
	if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(path), "device-*.tmp")
	if err != nil {
		return err
	}
	temp := f.Name()
	defer os.Remove(temp)
	if _, err = f.Write(data); err != nil {
		f.Close()
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	from, _ := syscall.UTF16PtrFromString(temp)
	to, _ := syscall.UTF16PtrFromString(path)
	ok, _, err := kernel32.NewProc("MoveFileExW").Call(uintptr(unsafe.Pointer(from)), uintptr(unsafe.Pointer(to)), 9)
	if ok == 0 {
		return err
	}
	return nil
}
func localExe(path, name string) bool {
	if len(path) < 3 || path[1] != ':' || !filepath.IsAbs(path) || !strings.EqualFold(filepath.Base(path), name) {
		return false
	}
	s, e := os.Stat(path)
	return e == nil && !s.IsDir()
}
func prepareGame(state *deviceState) error {
	if localExe(state.Bf4Path, "bf4.exe") {
		return nil
	}
	for _, key := range []string{`HKLM\SOFTWARE\WOW6432Node\EA Games\Battlefield 4`, `HKLM\SOFTWARE\EA Games\Battlefield 4`} {
		path := filepath.Join(queryRegistry(key, "Install Dir"), "bf4.exe")
		if localExe(path, "bf4.exe") {
			state.Bf4Path = path
			return nil
		}
	}
	for _, drive := range []string{`C:\`, `D:\`, `E:\`, `F:\`, `G:\`} {
		for _, folder := range []string{`Program Files\EA Games\Battlefield 4`, `Program Files (x86)\Origin Games\Battlefield 4`, `Program Files (x86)\Steam\steamapps\common\Battlefield 4`, `SteamLibrary\steamapps\common\Battlefield 4`, `Games\Battlefield 4`} {
			path := filepath.Join(drive, folder, "bf4.exe")
			if localExe(path, "bf4.exe") {
				state.Bf4Path = path
				return nil
			}
		}
	}
	path := pickGame()
	if !localExe(path, "bf4.exe") {
		return errors.New("Choose your installed bf4.exe, then try again on Reborn.")
	}
	state.Bf4Path = path
	return nil
}
func queryRegistry(key, value string) string {
	args := []string{"query", key}
	if value == "" {
		args = append(args, "/ve")
	} else {
		args = append(args, "/v", value)
	}
	cmd := exec.Command("reg", args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	out, err := cmd.Output()
	if err != nil {
		return ""
	}
	for _, line := range strings.Split(string(out), "\n") {
		parts := strings.SplitN(line, "REG_SZ", 2)
		if len(parts) == 2 && (value == "" || strings.Contains(parts[0], value)) {
			return strings.TrimSpace(parts[1])
		}
	}
	return ""
}
func setup(exe string, site trustedSite, state *deviceState) error {
	if err := prepareGame(state); err != nil {
		return err
	}
	dest := filepath.Join(os.Getenv("LOCALAPPDATA"), "RebornPhantomBridge", "RebornBridge.exe")
	if !strings.EqualFold(exe, dest) {
		if err := os.MkdirAll(filepath.Dir(dest), 0700); err != nil {
			return err
		}
		data, err := os.ReadFile(exe)
		if err != nil {
			return err
		}
		temp := dest + ".new"
		if err = os.WriteFile(temp, data, 0600); err != nil {
			return err
		}
		defer os.Remove(temp)
		from, _ := syscall.UTF16PtrFromString(temp)
		to, _ := syscall.UTF16PtrFromString(dest)
		ok, _, err := kernel32.NewProc("MoveFileExW").Call(uintptr(unsafe.Pointer(from)), uintptr(unsafe.Pointer(to)), 9)
		if ok == 0 {
			return err
		}
	}
	for _, protocol := range []string{"bfreborn", "reborn"} {
		key := `HKCU\Software\Classes\` + protocol
		commands := [][]string{{"add", key, "/ve", "/d", "URL:Reborn Bridge", "/f"}, {"add", key, "/v", "URL Protocol", "/d", "", "/f"}, {"add", key + `\shell\open\command`, "/ve", "/d", `"` + dest + `" "%1"`, "/f"}}
		for _, args := range commands {
			cmd := exec.Command("reg", args...)
			cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
			if err := cmd.Run(); err != nil {
				return err
			}
		}
	}
	if err := saveState(*state); err != nil {
		return err
	}
	if state.Account != "" {
		return openInChrome(readyURL(site, state.Device))
	}
	query := url.Values{"bridge": {"go"}}
	if site.Server != "" {
		query.Set("server", site.Server)
	}
	return openInChrome(site.Origin + "/bf4/launcher?" + query.Encode() + "#device=" + url.QueryEscape(state.Device) + "&challenge=" + url.QueryEscape(state.Challenge))
}
func readyURL(site trustedSite, device string) string {
	q := url.Values{"ready": {device}, "bridge": {"go"}}
	if site.Server != "" {
		q.Set("server", site.Server)
	}
	return site.Origin + "/bf4/launcher?" + q.Encode()
}
func settings(state *deviceState) error {
	if message("Reborn Bridge settings", "Forget this PC's pairing? Revoke its old entry in Reborn Launcher settings, then run RebornBridge.exe again to pair.", 0x124) != 6 {
		return nil
	}
	fresh, err := newDeviceState()
	if err != nil {
		return err
	}
	fresh.Bf4Path = state.Bf4Path
	fresh.SteamPath = state.SteamPath
	fresh.EaOffers = state.EaOffers
	return saveState(fresh)
}
func isRunning() bool {
	cmd := exec.Command("tasklist", "/FI", "IMAGENAME eq bf4.exe", "/NH")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	out, err := cmd.Output()
	return err == nil && strings.Contains(strings.ToLower(string(out)), "bf4.exe")
}
func openInChrome(value string) error {
	for _, root := range []string{"LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)"} {
		path := filepath.Join(os.Getenv(root), "Google", "Chrome", "Application", "chrome.exe")
		if localExe(path, "chrome.exe") {
			return exec.Command(path, value).Start()
		}
	}
	for _, key := range []string{
		`HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe`,
		`HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe`,
		`HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe`,
	} {
		path := strings.Trim(queryRegistry(key, ""), `"`)
		if localExe(path, "chrome.exe") {
			return exec.Command(path, value).Start()
		}
	}
	return errors.New("Google Chrome was not found. Install Chrome, then run RebornBridge.exe again.")
}

func openEAProtocol(value string) error {
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", value).Start()
}
func message(title, text string, flags uintptr) uintptr {
	a, _ := syscall.UTF16PtrFromString(title)
	b, _ := syscall.UTF16PtrFromString(text)
	r, _, _ := user32.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(b)), uintptr(unsafe.Pointer(a)), flags)
	return r
}

// OPENFILENAMEW for the 64-bit Windows build.
type openFileName struct {
	Size                         uint32
	Owner, Instance              uintptr
	Filter                       *uint16
	CustomFilter                 *uint16
	MaxCustomFilter, FilterIndex uint32
	File                         *uint16
	MaxFile                      uint32
	FileTitle                    *uint16
	MaxFileTitle                 uint32
	InitialDir, Title            *uint16
	Flags                        uint32
	FileOffset, FileExtension    uint16
	DefaultExtension             *uint16
	CustomData                   uintptr
	Hook                         uintptr
	TemplateName                 *uint16
	Reserved                     uintptr
	Reserved2, FlagsEx           uint32
}

func pickGame() string {
	buffer := make([]uint16, 32768)
	filter := utf16.Encode([]rune("Battlefield 4\x00bf4.exe\x00\x00"))
	title, _ := syscall.UTF16PtrFromString("Choose your installed bf4.exe")
	dialog := openFileName{Filter: &filter[0], FilterIndex: 1, File: &buffer[0], MaxFile: uint32(len(buffer)), Title: title, Flags: 0x1000 | 0x800 | 0x8}
	dialog.Size = uint32(unsafe.Sizeof(dialog))
	ok, _, _ := syscall.NewLazyDLL("comdlg32.dll").NewProc("GetOpenFileNameW").Call(uintptr(unsafe.Pointer(&dialog)))
	if ok == 0 {
		return ""
	}
	return syscall.UTF16ToString(buffer)
}
func eaOffers(path string) (string, error) {
	f, err := os.Open(filepath.Join(filepath.Dir(path), "__Installer", "installerdata.xml"))
	if err != nil {
		return "", errors.New("Repair BF4 in EA app to restore installerdata.xml.")
	}
	defer f.Close()
	decoder := xml.NewDecoder(io.LimitReader(f, 1048577))
	var ids []string
	for {
		token, e := decoder.Token()
		if e == io.EOF {
			break
		}
		if e != nil {
			return "", e
		}
		if _, ok := token.(xml.Directive); ok {
			return "", errors.New("Invalid BF4 manifest.")
		}
		if node, ok := token.(xml.StartElement); ok && strings.EqualFold(node.Name.Local, "contentID") {
			var id string
			if e = decoder.DecodeElement(&id, &node); e != nil {
				return "", e
			}
			id = strings.TrimSpace(id)
			if !regexp.MustCompile(`^[A-Za-z0-9._:-]{1,80}$`).MatchString(id) {
				return "", errors.New("Invalid EA app content ID.")
			}
			ids = append(ids, id)
		}
	}
	if len(ids) == 0 || len(ids) > 64 {
		return "", errors.New("EA content IDs unavailable.")
	}
	return strings.Join(ids, ","), nil
}
