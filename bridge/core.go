package main

import (
	"crypto"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math/big"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const bridgeVersion = "1.0.3"

type ticketKey struct{ Kid, Modulus, Exponent string }
type trustedSite struct {
	Origin, Modulus, Exponent, Server string
	Keys                              []ticketKey
	Issued, Expires                   int64
}
type deviceState struct {
	Manifest                                                           []byte
	SelectedServer                                                     string
	Device, Challenge, Account, Username, SteamPath, EaOffers, Bf4Path string
	Used                                                               []string
}
type ticket struct {
	Kid      string `json:"kid"`
	Version  int    `json:"v"`
	Action   string `json:"action"`
	Device   string `json:"device"`
	Proof    string `json:"proof"`
	Account  string `json:"account"`
	Username string `json:"username"`
	Site     string `json:"site"`
	Game     string `json:"game"`
	Store    string `json:"store"`
	Server   string `json:"server"`
	GameID   string `json:"gameId"`
	Nonce    string `json:"nonce"`
	Issued   int64  `json:"issued"`
	Expires  int64  `json:"expires"`
}

var uuidPattern = regexp.MustCompile(`^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$`)
var gameIDPattern = regexp.MustCompile(`^[1-9][0-9]{0,19}$`)

func hash(value string) string { b := sha256.Sum256([]byte(value)); return hex.EncodeToString(b[:]) }
func launchArguments(id string) ([]string, error) {
	if !gameIDPattern.MatchString(id) {
		return nil, errors.New("Invalid BF4 game ID.")
	}
	if _, err := strconv.ParseUint(id, 10, 64); err != nil {
		return nil, errors.New("Invalid BF4 game ID.")
	}
	return []string{"-gameMode", "MP", "-role", "soldier", "-asSpectator", "false", "-gameId", id}, nil
}
func verifyTicket(link string, state deviceState, site trustedSite, now time.Time) (ticket, error) {
	var t ticket
	prefix := "bfreborn://ticket/"
	if strings.HasPrefix(link, "reborn://ticket/") {
		prefix = "reborn://ticket/"
	}
	if len(link) > 4096 || !strings.HasPrefix(link, prefix) {
		return t, errors.New("Open a fresh signed request from Reborn.")
	}
	parts := strings.Split(strings.TrimPrefix(link, prefix), ".")
	if len(parts) != 2 {
		return t, errors.New("Invalid signed request.")
	}
	payload, err := base64.RawURLEncoding.Strict().DecodeString(parts[0])
	if err != nil || json.Unmarshal(payload, &t) != nil {
		return ticket{}, errors.New("Invalid ticket payload.")
	}
	selected, err := site.selectKey(t.Kid, now)
	if err != nil {
		return ticket{}, err
	}
	n, err := base64.StdEncoding.DecodeString(selected.Modulus)
	if err != nil {
		return t, err
	}
	exponent, err := base64.StdEncoding.DecodeString(selected.Exponent)
	if err != nil || len(exponent) > 4 {
		return t, errors.New("Invalid public key.")
	}
	e := 0
	for _, b := range exponent {
		e = e*256 + int(b)
	}
	signature, err := base64.RawURLEncoding.Strict().DecodeString(parts[1])
	if err != nil {
		return t, err
	}
	digest := sha256.Sum256([]byte(parts[0]))
	if err = rsa.VerifyPKCS1v15(&rsa.PublicKey{N: new(big.Int).SetBytes(n), E: e}, crypto.SHA256, digest[:], signature); err != nil {
		return t, errors.New("The request was not signed by this Reborn site.")
	}
	if t.Site != site.Origin || t.Game != "bf4" || !uuidPattern.MatchString(t.Account) || !uuidPattern.MatchString(t.Nonce) {
		return t, errors.New("Unsupported site, game or request.")
	}
	switch t.Action {
	case "pair":
		if t.Version != 1 || t.Store != "" || t.Server != "" || t.GameID != "" {
			return t, errors.New("Invalid pairing request.")
		}
	case "direct-join":
		if t.Version != 3 || t.Store != "" || t.Server != "" {
			return t, errors.New("Invalid direct join request.")
		}
		if _, err = launchArguments(t.GameID); err != nil {
			return t, err
		}
	case "launch":
		if t.Server != "" || t.GameID != "" || !(t.Version == 1 && t.Store == "" || t.Version == 2 && (t.Store == "ea" || t.Store == "steam")) {
			return t, errors.New("Invalid launch request.")
		}
	default:
		return t, errors.New("Return to the server on Reborn and choose Join server.")
	}
	stamp := now.UnixMilli()
	if t.Issued > stamp+30000 || t.Expires <= stamp || t.Expires <= t.Issued || t.Expires-t.Issued > 60000 {
		return t, errors.New("Request expired. Click Try again on Reborn.")
	}
	if t.Device != state.Device || t.Proof != hash(state.Challenge) {
		return t, errors.New("This request belongs to another PC. Run Bridge setup.")
	}
	if t.Action != "pair" && (state.Account == "" || t.Account != state.Account) {
		return t, errors.New("Pair this PC with the correct Reborn account.")
	}
	for _, used := range state.Used {
		if used == t.Nonce {
			return t, errors.New("This request has already been used.")
		}
	}
	return t, nil
}
