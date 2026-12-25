#!/usr/bin/env python3
"""Static release integrity and packaging checks; Python standard library, offline."""
import hashlib,json,re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit,unquote
from zipfile import ZipFile
from package_client import FILES
R=Path(__file__).resolve().parents[1]
class Doc(HTMLParser):
    def __init__(self):super().__init__();self.nodes=[];self.ids=set()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs); self.nodes.append((tag,a))
        if 'id' in a: assert a['id'] not in self.ids, a['id'];self.ids.add(a['id'])
d=Doc();page=(R/'index.html').read_text();d.feed(page)
s=Doc();app=(R/'app.html').read_text();s.feed(app)
for doc in (s,d):
    for tag,attrs in doc.nodes:
        for key in (['src'] if tag in ['img','script','source'] else ['href'] if tag in ['link','a'] else []):
            v=attrs.get(key,'');u=urlsplit(v)
            if u.scheme or u.netloc or not v:continue
            if not u.path and u.fragment and doc is d:assert unquote(u.fragment) in d.ids,v
            if u.path:assert (R/u.path.lstrip('/')).is_file(),v
assert len([a for t,a in d.nodes if a.get('data-theme-pick')])==14
assert './p.js' not in page and '.webmcp/bridge.js' not in page+app
assert 'href="#themes"' not in page and 'data-dock-jump="themes"' not in page
assert 'appearanceStudio' in d.ids and 'studioShortcut' in d.ids
assert len([a for t,a in d.nodes if t=='h1'])==1
assert (R/'wasm/eph_frame.wasm').read_bytes()[:4]==b'\x00asm'
assert hashlib.sha256(app.replace('<link rel="stylesheet" href="./client-mobile.css">','').encode()).hexdigest()=='5b581a580344b5e8ed680f01123838f04d60e18ff3bf99e42462379abba66129'
for unit in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>',page):json.loads(unit)
with ZipFile(R/'downloads/ephemeral-chat-client.zip') as z:
    assert z.testzip() is None
    for n in FILES:assert z.read('ephemeral-chat-client/'+n)==(R/n).read_bytes(),n
print('PASS | local links and anchors • unique IDs • 14 themes • scope of client diff • client ZIP • structured data')
