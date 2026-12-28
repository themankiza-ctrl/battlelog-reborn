package main

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"os"
	"testing"
	"time"
)

func TestManifestTrust(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	n := base64.StdEncoding.EncodeToString(key.N.Bytes())
	pin := hash(n + "\nAQAB")
	payload, _ := json.Marshal(map[string]string{"purpose": "reborn-bridge-config-v1", "origin": bootstrapOrigin, "modulus": n, "exponent": "AQAB"})
	digest := sha256.Sum256(payload)
	sig, err := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, digest[:])
	if err != nil {
		t.Fatal(err)
	}
	encode := func() []byte {
		raw, _ := json.Marshal(map[string]string{"payload": base64.RawURLEncoding.EncodeToString(payload), "signature": base64.RawURLEncoding.EncodeToString(sig)})
		return raw
	}
	if m, err := verifyManifest(encode(), bootstrapOrigin, pin); err != nil || m.Modulus != n {
		t.Fatal("valid config rejected")
	}
	if _, err := verifyManifest(encode(), bootstrapOrigin, releasePin); err == nil {
		t.Fatal("accepted unrelated signing key")
	}
	if _, err := verifyManifest(encode(), "https://example.org", pin); err == nil {
		t.Fatal("accepted wrong origin")
	}
	sig[0] ^= 1
	if _, err := verifyManifest(encode(), bootstrapOrigin, pin); err == nil {
		t.Fatal("accepted modified signature")
	}
}

func TestServerHint(t *testing.T) {
	for input, want := range map[string]string{"RebornBridge.exe": "", "RebornBridge-bf4_42 (1).exe": "bf4_42", "RebornBridge-a-b.exe": "a-b", "RebornBridge-a&b.exe": "", "other.exe": ""} {
		if selectedServer(input) != want {
			t.Fatal(input)
		}
	}
}

func TestReleaseManifest(t *testing.T) {
	path := os.Getenv("REBORN_RELEASE_MANIFEST")
	if path == "" {
		t.Skip("optional live signed manifest")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = verifyManifest(raw, bootstrapOrigin, releasePin); err != nil {
		t.Fatal(err)
	}
}

func TestRotationVectors(t *testing.T) {
	path := os.Getenv("REBORN_ROTATION_VECTORS")
	if path == "" {
		t.Skip("generate using tests/rotation.mjs")
	}
	var v struct {
		Signed, Origin, Pin string
		State               deviceState
		Now                 int64
		Cases               []struct {
			Link  string
			Valid bool
		}
	}
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if err = json.Unmarshal(b, &v); err != nil {
		t.Fatal(err)
	}
	site, err := verifyManifest([]byte(v.Signed), v.Origin, v.Pin)
	if err != nil {
		t.Fatal(err)
	}
	for i, c := range v.Cases {
		_, err = verifyTicket(c.Link, v.State, site, time.UnixMilli(v.Now))
		if (err == nil) != c.Valid {
			t.Fatalf("rotation case %d: %v", i, err)
		}
	}
	site.Expires = v.Now
	if _, err = verifyTicket(v.Cases[0].Link, v.State, site, time.UnixMilli(v.Now)); err == nil {
		t.Fatal("accepted stale key list")
	}
}
