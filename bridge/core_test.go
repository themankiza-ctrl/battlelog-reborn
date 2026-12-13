package main

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"os"
	"testing"
	"time"
)

func TestSignedRequests(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	site := trustedSite{Origin: "https://www.reborn.prodajazlata.com", Modulus: base64.StdEncoding.EncodeToString(key.N.Bytes()), Exponent: base64.StdEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes())}
	state := deviceState{Device: "11111111-2222-4333-8444-555555555555", Challenge: "secret", Account: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"}
	now := time.Now()
	original := ticket{Version: 3, Action: "direct-join", Device: state.Device, Proof: hash(state.Challenge), Account: state.Account, Site: site.Origin, Game: "bf4", GameID: "36028797039321897", Nonce: "99999999-8888-4777-8666-555555555555", Issued: now.UnixMilli(), Expires: now.Add(time.Minute).UnixMilli()}
	sign := func(v ticket) string {
		payload, _ := json.Marshal(v)
		body := base64.RawURLEncoding.EncodeToString(payload)
		digest := sha256.Sum256([]byte(body))
		signature, _ := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, digest[:])
		return "bfreborn://ticket/" + body + "." + base64.RawURLEncoding.EncodeToString(signature)
	}
	link := sign(original)
	if _, err = verifyTicket(link, state, site, now); err != nil {
		t.Fatal(err)
	}
	changes := map[string]func(*ticket){
		"account":   func(v *ticket) { v.Account = "bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee" },
		"device":    func(v *ticket) { v.Device = "22222222-2222-4333-8444-555555555555" },
		"site":      func(v *ticket) { v.Site = "https://outside.example" },
		"expired":   func(v *ticket) { v.Expires = now.UnixMilli() },
		"future":    func(v *ticket) { v.Issued = now.Add(time.Minute).UnixMilli() },
		"overflow":  func(v *ticket) { v.GameID = "18446744073709551616" },
		"injection": func(v *ticket) { v.GameID = "123 --flag" },
		"version":   func(v *ticket) { v.Version = 2 },
		"store":     func(v *ticket) { v.Store = "ea" },
	}
	for name, change := range changes {
		t.Run(name, func(t *testing.T) {
			v := original
			change(&v)
			if _, err := verifyTicket(sign(v), state, site, now); err == nil {
				t.Fatal("invalid request accepted")
			}
		})
	}
	used := state
	used.Used = []string{original.Nonce}
	if _, err = verifyTicket(link, used, site, now); err == nil {
		t.Fatal("replay accepted")
	}
	for _, bad := range []string{link + "x", "bfreborn://join?game=bf4&server=123"} {
		if _, err = verifyTicket(bad, state, site, now); err == nil {
			t.Fatal("unsigned or altered request accepted")
		}
	}
}
func TestExactGameID(t *testing.T) {
	for _, id := range []string{"36028797039321897", "18446744073709551615", "1"} {
		args, err := launchArguments(id)
		if err != nil || args[len(args)-1] != id {
			t.Fatalf("ID changed: %s", id)
		}
	}
	for _, id := range []string{"0", "01", "-1", "1 2", "18446744073709551616"} {
		if _, err := launchArguments(id); err == nil {
			t.Fatalf("accepted %s", id)
		}
	}
}
func TestNodeVectors(t *testing.T) {
	path := os.Getenv("REBORN_GO_VECTORS")
	if path == "" {
		t.Skip("Supply Node-generated fixtures for the cross-language check")
	}
	var vectors []struct {
		Link  string
		State deviceState
		Site  trustedSite
		Now   int64
		Valid bool
	}
	content, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if err = json.Unmarshal(content, &vectors); err != nil {
		t.Fatal(err)
	}
	for i, v := range vectors {
		_, err := verifyTicket(v.Link, v.State, v.Site, time.UnixMilli(v.Now))
		if (err == nil) != v.Valid {
			t.Fatalf("Node fixture %d: %v", i, err)
		}
	}
}
