package main

import (
	"crypto"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"math/big"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Release trust anchors. Never accept a trust root from a filename or URL parameter.
const bootstrapOrigin = "https://reborn.prodajazlata.com"
const releasePin = "16a856d9eb8e6dc3d544264b6acbaf07e616ecf2a444615392a648374afe889b"
const manifestLimit = 16384

var serverName = regexp.MustCompile(`^RebornBridge-([a-zA-Z0-9_-]{1,128})(?: \([0-9]+\))?\.exe$`)

func selectedServer(path string) string {
	if match := serverName.FindStringSubmatch(filepath.Base(path)); match != nil {
		return match[1]
	}
	return ""
}

func verifyManifest(raw []byte, origin, pin string) (trustedSite, error) {
	var envelope struct{ Kid, Payload, Signature string }
	var m struct {
		Purpose, Origin, Modulus, Exponent, Kid, ActiveKid string
		Keys                                               []ticketKey
		Issued, Expires                                    int64
	}
	invalid := errors.New("Invalid Reborn Bridge configuration. Download the current Bridge from Reborn.")
	if len(raw) > manifestLimit || json.Unmarshal(raw, &envelope) != nil {
		return trustedSite{}, invalid
	}
	payload, err := base64.RawURLEncoding.Strict().DecodeString(envelope.Payload)
	if err != nil || json.Unmarshal(payload, &m) != nil || m.Purpose != "reborn-bridge-config-v1" || m.Origin != origin || hash(m.Modulus+"\n"+m.Exponent) != pin {
		return trustedSite{}, invalid
	}
	n, err := base64.StdEncoding.Strict().DecodeString(m.Modulus)
	if err != nil || len(n) < 256 || m.Exponent != "AQAB" {
		return trustedSite{}, invalid
	}
	sig, err := base64.RawURLEncoding.Strict().DecodeString(envelope.Signature)
	digest := sha256.Sum256(payload)
	key := &rsa.PublicKey{N: new(big.Int).SetBytes(n), E: 65537}
	if err != nil || rsa.VerifyPKCS1v15(key, crypto.SHA256, digest[:], sig) != nil {
		return trustedSite{}, invalid
	}
	site := trustedSite{Origin: m.Origin, Modulus: m.Modulus, Exponent: m.Exponent}
	// Old setup records contain only the root. They cannot delegate authority.
	if m.Kid == "" && envelope.Kid == "" && len(m.Keys) == 0 {
		return site, nil
	}
	if m.Kid != pin || envelope.Kid != pin || len(m.Keys) < 1 || len(m.Keys) > 2 || m.Issued <= 0 || m.Expires <= m.Issued || m.Expires-m.Issued > 180000 {
		return trustedSite{}, invalid
	}
	seen := map[string]bool{}
	for _, k := range m.Keys {
		b, e := base64.StdEncoding.Strict().DecodeString(k.Modulus)
		if seen[k.Kid] || e != nil || len(b) < 256 || len(b) > 512 || k.Exponent != "AQAB" || hash(k.Modulus+"\n"+k.Exponent) != k.Kid {
			return trustedSite{}, invalid
		}
		seen[k.Kid] = true
	}
	if !seen[m.ActiveKid] {
		return trustedSite{}, invalid
	}
	site.Keys = m.Keys
	site.Issued = m.Issued
	site.Expires = m.Expires
	return site, nil
}

func fetchManifest() ([]byte, error) {
	client := http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	resp, err := client.Get(bootstrapOrigin + "/api/launcher/bridge-config")
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, errors.New("Reborn configuration is unavailable. Please retry setup later.")
	}
	return io.ReadAll(io.LimitReader(resp.Body, manifestLimit+1))
}

func (site trustedSite) selectKey(kid string, now time.Time) (ticketKey, error) {
	root := hash(site.Modulus + "\n" + site.Exponent)
	if kid == "" || kid == root {
		return ticketKey{root, site.Modulus, site.Exponent}, nil
	}
	if site.Issued <= now.UnixMilli()+30000 && site.Expires > now.UnixMilli() {
		for _, k := range site.Keys {
			if k.Kid == kid {
				return k, nil
			}
		}
	}
	return ticketKey{}, errors.New("Unknown or expired Reborn ticket key.")
}

// Only a well-formed non-root identifier triggers a refresh at the fixed origin.
// The unverified hint cannot supply a URL or public key.
func requiresRefresh(link string) bool {
	if len(link) > 4096 {
		return false
	}
	body, _, ok := strings.Cut(link, ".")
	if !ok {
		return false
	}
	body = strings.TrimPrefix(strings.TrimPrefix(body, "bfreborn://ticket/"), "reborn://ticket/")
	raw, err := base64.RawURLEncoding.Strict().DecodeString(body)
	var hint struct{ Kid string }
	return err == nil && json.Unmarshal(raw, &hint) == nil && hint.Kid != releasePin && regexp.MustCompile(`^[0-9a-f]{64}$`).MatchString(hint.Kid)
}
