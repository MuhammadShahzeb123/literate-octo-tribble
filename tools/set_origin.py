#!/usr/bin/env python3
"""Configure the public marketing site origin for a new domain; no publishing or network I/O."""
import argparse,json,re,sys
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('origin',help='https://chat.example.com (the actual launch origin)')
parser.add_argument('--write',action='store_true',help='apply changes; default is a dry run')
args=parser.parse_args()
url=urlsplit(args.origin)
if url.scheme!='https' or not url.hostname or url.username or url.password or url.query or url.fragment or url.path not in ('','/') or not re.fullmatch(r'[A-Za-z0-9.-]+(?::[0-9]+)?',url.netloc):
    sys.exit('Pass a bare HTTPS origin with no path, credentials, query or fragment.')
origin=f'https://{url.netloc}'
path=ROOT/'index.html';html=path.read_text()
m=re.search(r'<meta property="og:url" content="(https://[^/"]+)/?"',html)
if not m:sys.exit('Cannot locate the existing Open Graph URL.')
old=m.group(1)
for file in [path,ROOT/'index.md',ROOT/'llms.txt',ROOT/'llms-full.txt']:
    content=file.read_text();n=content.count(old+'/')
    print(('UPDATE ' if args.write else 'DRY RUN ')+file.name+': '+str(n)+' occurrence(s)')
    if args.write: file.write_text(content.replace(old+'/',origin+'/'))
print('Existing chat code, its update URLs, and relay endpoints are never changed.')
