# Provenance and release boundary

Public Git base: [nexuslinkproductions/ephemeral-chat-website](https://github.com/nexuslinkproductions/ephemeral-chat-website), commit `2d375c718f9dfb26f5b654a2667939183303ea92`. Feature branch: `release/site-polish`.

The public Git landing page and client were an older edition. The deployed site included a room simulator, chapter walkthrough, distinct platforms/group-preview sections and a fourteen-theme client missing in that checkout. This release reconciles them against the [public deployed distribution](https://ephemeral.nexuslink.gg/) as observed on 2026-12-25 rather than pretending the older Git snapshot was production. Logos, fonts and the social poster use the public website repository’s checked-in assets. No private DOCX, saved credentials, account data or third-party stock assets were used.

## Raw deployed asset fingerprints

Source paths below are relative to the current production origin. These are **pre-edit** SHA-256 hashes, for identifying the snapshot, not a security certification.

| Resource | Bytes | SHA-256 |
|---|---:|---|
| `index.html` | 55,477 | `19bc2b0a0c6b9e706588f057d97e3b195a0a9cf84ec04a4a10b016c6d6ce4d85` |
| `styles.css` | 73,877 | `1ba7c640e7c65948c3103f9387b01471710915b1f1811b579d2d706b970f0328` |
| `app.js` | 76,988 | `10336b70803ea7908b5213185390e4aa1c3fa8036e2611a7771a506649100ce0` |
| `app.html` | 170,502 | `16dd70d6fe8638f4b3f17596617b633ebc18e3b823b384f0f1bbb8d1a058a656` |
| `index.md` | 9,128 | `e2d50f97640f178f5359d5b034f1e6bb10f3ca0e47f170059a247129ea2efd4a` |
| `llms.txt` | 2,652 | `b6eaece0ad985902e24606d46e6da42da7046a0614e37787a27ad43c16de9196` |
| `eph-wasm.js` | 8,300 | `fe672f435c50e411bc0d969d072b4eaef0d234d528059e25a3f7201310f9b724` |
| `eph-v4.js` | 37,406 | `c5671a57763728c2a4cde53d176ad5a93ae084f6e7cf0682ca3ecf7440ff4e3f` |
| `eph-spake2p.js` | 8,765 | `c32a40492aaf8ba96bb451b17fd81bc6eafe29559caadbab9d805572d117dd90` |
| `eph-v4.css` | 5,505 | `658c454f01dca3979be5e7e4c72e5650b8bfcb45e13097d47e3d59b1c86f33a4` |
| `wasm/eph_frame.wasm` | 8,310 | `8b1eab2275a4e3e8f40930ded063c6d4659e196975e132d656f69e76d4492889` |

The independent client fetch was `3d07a7860cfcd7f2b274c584a655d931967eb8200a1474ea20617d85d4a2305d`. The host varied the ordering of its injected WebMCP and search metadata between the two captures. After removing **only** those injected tags, both HTML documents are byte-identical: `5b581a580344b5e8ed680f01123838f04d60e18ff3bf99e42462379abba66129`.

## What is intentionally different

- The landing page is edited. HTML content, presentation JS, existing CSS, and additional `polish.css`, `mobile-polish.css` and `polish.js` implement the refreshed navigation, responsive interface and copy. `styles.css` itself is preserved from production. Markdown and JSON-LD now match the visible product description.
- The landing page omits host search/bridge injection and the pulse analytics loader/collection origin. It introduces no trackers, web fonts from outside origins or external artwork. There are still ordinary links to the project, maintainer and upstream launchers.
- `app.html` removes only the host attachment described above and adds **one link** to local `client-mobile.css`. The complete release client HTML hash is `1bae6491d39a5cd25ac2d3ec5e38f97ef7900cdd440cae06cd74a55483f8e95d`. Removing that stylesheet link exactly restores the sanitized production bytes; the release integrity check enforces this.
- All app companion JS, WASM and base client CSS are served distribution bytes unchanged. The local responsive CSS only fits the physical header, toolbar, fields and theme picker to narrow viewports. No edits to encryption, pairing, room lifecycle, networking, updates or relay settings.
- The client’s real-room and optional update operations can require network access; no relay server is included. The downloadable client contains the same assets as the local room page and a short preview guide.
- DNS, public repository pushes, production deploys, privileged infrastructure, and independent cryptographic audits are outside this release. No title, copyright, or software-licensing permission is implied by public accessibility; reuse remains subject to the upstream owner's permissions.
