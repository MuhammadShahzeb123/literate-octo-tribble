#!/usr/bin/env python3
"""Assemble only publishable static assets in a new directory. No network or deployment."""
import sys,shutil,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2: sys.exit('Usage: python3 tools/build_site.py NEW_EMPTY_OUTPUT_DIR')
out=Path(sys.argv[1]).resolve()
if out.exists() and (not out.is_dir() or any(out.iterdir())): sys.exit('Refusing to overwrite a nonempty destination.')
out.mkdir(parents=True,exist_ok=True)
files=['index.html','app.js','styles.css','polish.css','polish.js','wire.js','how.js','chamber.js','vendor/three.min.js','vendor/three-LICENSE.txt','mobile-polish.css','index.md','llms.txt','llms-full.txt','app.html','eph-wasm.js','eph-spake2p.js','eph-v4.js','eph-v4.css','downloads/ephemeral-chat-client.zip','wasm/eph_frame.wasm','img/triquetra-icon.svg','img/live-proof-poster.webp']+list(('fonts/inter.woff2','fonts/inter-LICENSE.txt','fonts/ibm-plex-mono-400.woff2','fonts/ibm-plex-mono-500.woff2'))
if (ROOT/'client-mobile.css').is_file(): files.append('client-mobile.css')
for f in files:
    d=out/f;d.parent.mkdir(exist_ok=True,parents=True);shutil.copyfile(ROOT/f,d)
print(f'{len(files)} static files written to {out}. No deployment performed.')
