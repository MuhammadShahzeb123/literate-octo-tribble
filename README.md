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

- `how.js` ties the scene to the scroll position, runs the X-ray, MITM and sound buttons, adapts to the site light/dark theme, and skips automatic 3D downloads on Save-Data or 2G connections (with an on-demand load button). `TRACK` in `chamber.js` maps scrolled steps to story time. It loads `chamber.js` and `vendor/three.min.js` (three.js 0.188.0, MIT, about 160 KB gzipped) in parallel only when the section is near the viewport.
- `chamber.js` draws the story from the clock alone in a lean 2-pass renderer, so it runs both ways and any moment can be seeked. On localhost, `__chamber.seek(39.5)` in the console jumps to a frame and `__chamber.seek(29, true)` does the same with the interceptor on.
- What it shows follows `app.html`: an X25519 key pair (machined padlock for the public half, hardware-token key for the private half), counter nonces, a 60-digit code, faceted AEAD message packets locked until both people confirm, and chain keys overwritten with zeros on burn. The two message frames are sealed with real AES-256-GCM in the tab, so the byte count and hex are real. The safety codes and memory rows are samples.
- It pauses off screen, throttles when idle, lowers resolution if frames run slow, shows still frames under reduced motion, and falls back to the written steps without WebGL.

## Review and prepare static assets

```sh
python3 tools/check_release.py
node --check app.js && node --check wire.js && node --check polish.js && node --check how.js && node --input-type=module --check < chamber.js   # optional syntax checks
python3 tools/package_client.py                 # rebuild bundled client if needed
python3 tools/build_site.py ../ephemeral-static # new/empty directory; no deployment
```

Publish only the static output directory, never the repository or its Git metadata. Use HTTPS, an `application/wasm` MIME type for `.wasm`, and `no-store` for the browser client HTML. Consult your host’s configuration for response headers. The browser can also preview the website over localhost. Do not rely on double-clicking HTML for a fully working secure-context client.

**When the real custom domain is known:** `python3 tools/set_origin.py https://YOUR-DOMAIN` previews the metadata changes. Rerun with `--write`, review the diff, run the checks and rebuild the static directory. Until then, canonical/social URLs intentionally point at the established site. The tool never edits upstream project, relay, or update URLs.

**Release boundary:** TLS/DNS, infrastructure ownership, real relay connectivity/peer interoperability on the target domain and physical Safari/phone performance are not certified by this handoff. Before launch, the owner should test a real room with two authorized devices on the new HTTPS origin: create → invite → compare safety codes → exchange a message → end room.

See **[provenance and source history](docs/PROVENANCE.md)**. The old upstream `gate-report.json` is historical, not QA evidence for this candidate.
