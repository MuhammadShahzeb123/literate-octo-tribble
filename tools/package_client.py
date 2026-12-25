#!/usr/bin/env python3
"""Build a deterministic static-client archive; no packages, credentials or network required."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
ROOT = Path(__file__).resolve().parents[1]
FILES = ('app.html', 'eph-v4.css', 'client-mobile.css', 'eph-wasm.js', 'eph-spake2p.js', 'eph-v4.js', 'wasm/eph_frame.wasm', 'img/triquetra-icon.svg')
README = '''EPHEMERAL CHAT • BROWSER CLIENT
Extract this whole folder, keeping the nested wasm/ and img/ folders.
In Terminal from this folder:
  python3 -m http.server 8080 --bind 127.0.0.1
Open http://127.0.0.1:8080/app.html in a modern Chromium browser.
A localhost or HTTPS context is required for WebCrypto. Share invite details
instead of your localhost address. Peer pairing requires connectivity.
This archive contains the site's public client distribution, not a relay server.
Client version and peer interoperability are maintained by Nexus Link.
'''
if __name__=='__main__':
    dest=ROOT/'downloads/ephemeral-chat-client.zip';dest.parent.mkdir(exist_ok=True)
    with ZipFile(dest,'w') as z:
        for name,buf in [(k,(ROOT/k).read_bytes()) for k in FILES]+[('README.txt',README.encode())]:
            i=ZipInfo('ephemeral-chat-client/'+name,(2026,12,25,0,0,0));i.compress_type=ZIP_DEFLATED;i.external_attr=0o100644<<16;z.writestr(i,buf)
    print('Wrote', dest.relative_to(ROOT))
