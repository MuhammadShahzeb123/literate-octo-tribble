import sys, re, pathlib
from html.parser import HTMLParser
class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.skip=0; s.out=[]
    def handle_starttag(s,t,a):
        if t in ('script','style','svg','noscript'): s.skip+=1
        elif t=='li': s.out.append('\n- ')
        elif t in ('p','div','h1','h2','h3','h4','tr','pre','br','section'): s.out.append('\n')
        elif t in ('td','th'): s.out.append(' | ')
    def handle_endtag(s,t):
        if t in ('script','style','svg','noscript') and s.skip: s.skip-=1
    def handle_data(s,d):
        if not s.skip: s.out.append(d)
src,dst=map(pathlib.Path,sys.argv[1:3])
files=sorted(src.glob('*.html'))
if not files: sys.exit('no html files found in '+str(src))
for f in files:
    p=P(); p.feed(f.read_text('utf-8','replace'))
    t=re.sub(r'\n\s*\n+','\n',''.join(p.out)).strip()
    o=dst/(f.stem+'.txt'); o.write_text(t,'utf-8')
    print(o,len(t),'chars',t.count('\n')+1,'lines')
