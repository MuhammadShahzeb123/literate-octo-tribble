# Ephemeral Chat · launch candidate

A build-free refinement of the Ephemeral Chat website and its browser client. It defaults to a pure-white cryptographic instrument theme with an opt-in dark mode, and keeps the self-hosted fonts, icon, interactive room, walkthrough, platforms and protocol details. It is a local release candidate; nothing has been published.

## Preview

From this folder, run:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open **http://127.0.0.1:8080/**. Click **Open a room** to run the actual browser client. **Try the demo** opens a simulated room with all 14 themes and the camouflage preview. The **Encrypt a message** panel (`wire.js`) runs real AES-256-GCM in the tab and sends nothing. The header’s **Dark / Light** changes the reading mode of the website, not the chat.

## What changed

- Main navigation now covers **How it works, Get the app, Group rooms, Privacy**. Appearance lives with the room preview rather than as its own navigation tab.
- Designed the hero for a MacBook-sized viewport, tightened the mobile layout, enlarged touch targets, and provided keyboard-friendly controls and reduced-motion behavior.
- Rewrote the walkthrough, FAQs, metadata and Markdown mirror in plain language. The group-room preview is distinct from the regular two-person client. No claims of protection against screenshots or operating-system records.
- Restored the newer publicly deployed chat client and all of its local companion assets. A ZIP download includes the complete browser distribution rather than a lone HTML file.
- The website does not include the production analytics collector or host-injected WebMCP/search machinery. The live product’s existing communication, relay and update code is not redesigned.

- `client-mobile.css` now skins the whole chat client. `app.html` is unchanged and still matches its pinned hash.
- `fonts/inter.woff2` is the Latin variable font (weights 100 to 900, OFL licence alongside). Icons in `index.html` and `client-mobile.css` are from Lucide (ISC licence).

## The "How it works" scene

- `how.js` mounts the zero-dependency High-DPI Canvas 2D protocol bench synchronously, scrubs it with scroll position (zero layout thrash while stationary), drives the X-ray, Inject MITM, Step-3 Flip 1 bit, and Sound buttons, supports keyboard shortcuts (`1`–`5`, `X`, `M`, `S`, `F`), and syncs live with the site light/dark theme.
- `bench.js` draws the 3-zone trust-boundary schematic (`YOU — TAB RAM`, `UNTRUSTED WIRE` with ephemeral relay slot, WebRTC P2P bus, 60-digit SAS comparator, and hostile passive wiretap + Shannon entropy oscilloscope, and `SAM — TAB RAM`) purely from story clock `t` (`0` to `60`). On localhost, `__chamber.seek(39.2)` jumps to a frame, `__chamber.seek(31.2, true)` shows the MITM attack, and `__chamber.flipBit()` runs the live 1-bit tamper test.
- What it shows follows `app.html`: X25519 key generation with non-extractable private keys in volatile tab RAM, a 120-second RAM-only encrypted invite relay that evicts once direct WebRTC P2P connects, Triple-DH into HKDF and a 60-digit safety code check, per-message HMAC chain-key ratcheting with real in-tab WebCrypto AES-256-GCM sealing and real 1-bit tamper decryption failure (`OperationError`), and `Uint8Array.fill(0)` RAM zeroization on Burn Room.
- It pauses off screen and in background tabs, throttles idle frames (`20 FPS` desktop / `12 FPS` mobile), displays crisp still frames under reduced motion, and falls back to the written steps if Canvas 2D is unavailable.

## Review and prepare static assets

```sh
python3 tools/check_release.py
node --check app.js && node --check wire.js && node --check polish.js && node --check bench.js && node --check how.js   # optional syntax checks
python3 tools/package_client.py                 # rebuild bundled client if needed
python3 tools/build_site.py ../ephemeral-static # new/empty directory; no deployment
```

Publish only the static output directory, never the repository or its Git metadata. Use HTTPS, an `application/wasm` MIME type for `.wasm`, and `no-store` for the browser client HTML. Consult your host’s configuration for response headers. The browser can also preview the website over localhost. Do not rely on double-clicking HTML for a fully working secure-context client.

**When the real custom domain is known:** `python3 tools/set_origin.py https://YOUR-DOMAIN` previews the metadata changes. Rerun with `--write`, review the diff, run the checks and rebuild the static directory. Until then, canonical/social URLs intentionally point at the established site. The tool never edits upstream project, relay, or update URLs.

**Release boundary:** TLS/DNS, infrastructure ownership, real relay connectivity/peer interoperability on the target domain and physical Safari/phone performance are not certified by this handoff. Before launch, the owner should test a real room with two authorized devices on the new HTTPS origin: create → invite → compare safety codes → exchange a message → end room.

See **[provenance and source history](docs/PROVENANCE.md)**. The old upstream `gate-report.json` is historical, not QA evidence for this candidate.
