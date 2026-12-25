# Ephemeral Chat · launch candidate

A build-free refinement of the Ephemeral Chat website and its browser client. It keeps Nexus Link’s existing Slate/Light palette, self-hosted fonts, icon, interactive room, walkthrough, platforms and protocol details. It is a local release candidate; nothing has been published.

## Preview

From this folder, run:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open **http://127.0.0.1:8080/**. Click **Open a private room** to run the actual browser client. **Room preview** is a simulation; it does not open a real room. Use **Room appearance** to try all 14 themes or preview camouflage. The header’s **Slate / Light** changes the reading mode of the website, not the chat.

## What changed

- Main navigation now covers **How it works, Get the app, Group rooms, Privacy**. Appearance lives with the room preview rather than as its own navigation tab.
- Designed the hero for a MacBook-sized viewport, tightened the mobile layout, enlarged touch targets, and provided keyboard-friendly controls and reduced-motion behavior.
- Rewrote the walkthrough, FAQs, metadata and Markdown mirror in plain language. The group-room preview is distinct from the regular two-person client. No claims of protection against screenshots or operating-system records.
- Restored the newer publicly deployed chat client and all of its local companion assets. A ZIP download includes the complete browser distribution rather than a lone HTML file.
- The website does not include the production analytics collector or host-injected WebMCP/search machinery. The live product’s existing communication, relay and update code is not redesigned.

## Review and prepare static assets

```sh
python3 tools/check_release.py
node --check app.js && node --check polish.js   # optional syntax checks
python3 tools/package_client.py                 # rebuild bundled client if needed
python3 tools/build_site.py ../ephemeral-static # new/empty directory; no deployment
```

Publish only the static output directory, never the repository or its Git metadata. Use HTTPS, an `application/wasm` MIME type for `.wasm`, and `no-store` for the browser client HTML. Consult your host’s configuration for response headers. The browser can also preview the website over localhost. Do not rely on double-clicking HTML for a fully working secure-context client.

**When the real custom domain is known:** `python3 tools/set_origin.py https://YOUR-DOMAIN` previews the metadata changes. Rerun with `--write`, review the diff, run the checks and rebuild the static directory. Until then, canonical/social URLs intentionally point at the established site. The tool never edits upstream project, relay, or update URLs.

**Release boundary:** TLS/DNS, infrastructure ownership, real relay connectivity/peer interoperability on the target domain and physical Safari/phone performance are not certified by this handoff. Before launch, the owner should test a real room with two authorized devices on the new HTTPS origin: create → invite → compare safety codes → exchange a message → end room.

See **[provenance and source history](docs/PROVENANCE.md)**. The old upstream `gate-report.json` is historical, not QA evidence for this candidate.
