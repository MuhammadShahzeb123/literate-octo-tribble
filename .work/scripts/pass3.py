import re,shutil
from pathlib import Path
from urllib.parse import quote
S=Path('/tmp/claude-1000/s/578094216156/scratchpad'); L=S/'luc/package/icons'
def inner(n):
    s=(L/f'{n}.svg').read_text(); s=re.search(r'<svg[^>]*>(.*)</svg>',s,re.S).group(1)
    return re.sub(r'\s+',' ',s).strip().replace(' />','/>')
def edit(f,pairs):
    p=Path(f); s=p.read_text()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:90]); s=s.replace(a,b)
    p.write_text(s)
# ---- fonts: Inter replaces Manrope; the owner's original Manrope file goes back untouched
shutil.copy('.work/original/fonts/manrope.woff2','fonts/manrope.woff2'); Path('fonts/manrope-LICENSE.txt').unlink()
shutil.copy(S/'inter/package/files/inter-latin-wght-normal.woff2','fonts/inter.woff2'); shutil.copy(S/'inter/package/LICENSE','fonts/inter-LICENSE.txt')
# ---- markup
names='lock key-round link shield-check trash-2 globe laptop monitor terminal smartphone download user-round-x hash message-square eye-off users qr-code memory-stick refresh-cw sun moon pencil eye radio-tower history copy'.split()
sprite='<svg class="icon-sprite" aria-hidden="true" width="0" height="0">'+''.join(f'<symbol id="i-{n}" viewBox="0 0 24 24">{inner(n)}</symbol>' for n in names)+'</svg>'
ic=lambda n:f'<svg class="icon" aria-hidden="true"><use href="#i-{n}"/></svg>'
s=Path('index.html').read_text()
def r(a,b,c=1):
    global s
    assert s.count(a)==c,(s.count(a),a[:90]); s=s.replace(a,b)
r('<body>\n','<body>\n'+sprite+'\n')
r('./fonts/manrope.woff2','./fonts/inter.woff2')
r('<span class="mode-seg mode-seg-slate">Dark</span>\n        <span class="mode-sep" aria-hidden="true">|</span>\n        <span class="mode-seg mode-seg-light">Light</span>',
  '<span class="mode-seg mode-seg-light">'+ic('sun')+'</span>\n        <span class="mode-seg mode-seg-slate">'+ic('moon')+'</span>')
for t,i in (('Account','user-round-x'),('Cipher','lock'),('Safety code','hash'),('Chat history','history')): r(f'<dt>{t}</dt>',f'<dt>{ic(i)}{t}</dt>')
r('<label class="wire-label" for="wireInput">You type</label>','<label class="wire-label" for="wireInput"><span>'+ic('pencil')+'You type</span></label>')
r('<span>On the network</span>','<span>'+ic('radio-tower')+'On the network</span>')
r('<span class="wire-label">They read</span>','<span class="wire-label"><span>'+ic('eye')+'They read</span></span>')
r('<div class="instrument-cap"><span class="instrument-name">Demo room</span><span class="instrument-index">Sample messages</span></div>','')
r('<div class="room-tools"><span class="room-mode">End-to-end encrypted</span></div>','')
r('<small>Try the chat and its 14 themes</small>','<small>14 themes</small>')
s,n=re.subn(r'\n              <div class="vault-hud">.*?</svg>\n              </div>\n','',s,flags=re.S); assert n==1
for t,i in (('Open a room','key-round'),('Invite the other person','link'),('Compare your safety codes','shield-check'),('End the room','trash-2')):
    s,n=re.subn(r'(class="chapter-hit"[^>]*>)'+t,lambda m:m.group(1)+ic(i)+t,s); assert n==1,t
for t,i in (('web','globe'),('macos','laptop'),('windows','monitor'),('linux','terminal'),('mobile','smartphone')):
    s,n=re.subn(r'(id="tab-'+t+r'"[^>]*>)',lambda m:m.group(1)+ic(i),s); assert n==1
s=re.sub(r'(<div class="panel-actions">\s*)<a class="btn btn-primary"',r'\1<a class="btn btn-secondary"',s)
s=re.sub(r'(<div class="panel-actions">\s*<a [^>]*>[^<]*</a>\s*)<a class="btn btn-secondary"',r'\1<a class="btn btn-ghost"',s)
s=re.sub(r'(<a class="btn[^>]*download>)(Download ZIP)',lambda m:m.group(1)+ic('download')+m.group(2),s)
r('<h3>Updates in the browser</h3>','<h3>'+ic('refresh-cw')+'Browser updates</h3>'); r('<h3>Updates on desktop</h3>','<h3>'+ic('laptop')+'Desktop updates</h3>')
r('<h3>Web browser</h3>','<h3>Browser</h3>'); r('<h3>Use a mobile browser</h3>','<h3>Mobile</h3>')
r('data-cipher-heading>How a room works<','data-cipher-heading>How it works<'); r('Four steps, from new keys to no room.','Four steps, from new keys to a closed room.')
r('data-cipher-heading>Group rooms, in preview<','data-cipher-heading>Group rooms<'); r('For 3 to 16 people, by request. Public rooms are one-to-one.','In preview, for 3 to 16 people. Public rooms are one-to-one.')
r("data-cipher-heading>What it protects, and what it can't<",'data-cipher-heading>Privacy<')
for t,i in (('Direct connections','users'),('Invite only','qr-code'),('One shared code','hash'),('Keys in memory','memory-stick')): r(f'<h3>{t}</h3>',f'<h3>{ic(i)}{t}</h3>')
for t,i in (('Messages','message-square'),('Safety code','shield-check'),('Ending the room','trash-2'),('Hide the room','eye-off')): r(f'<th scope="row">{t}</th>',f'<th scope="row">{ic(i)}{t}</th>')
r('<a class="btn btn-primary" href="https://nexuslink.gg/contact/"','<a class="btn btn-secondary" href="https://nexuslink.gg/contact/"')
r('class="btn btn-primary" id="runBenchBtn"','class="btn btn-secondary" id="runBenchBtn"'); r('>Run the test<','>Run test<')
r('<summary>Technical specification</summary>','<summary>Specification</summary>')
r('<a class="btn btn-primary btn-sm" href="./app.html">Open a room</a>\n      <button class="nav-toggle"','<a class="btn btn-secondary btn-sm" href="./app.html">Open a room</a>\n      <button class="nav-toggle"')
# two code strips instead of five: after the hero, and before the footer
strips=re.findall(r'\n  <canvas class="px-scroll-bridge"[^>]*></canvas>\n',s); assert len(strips)==5
for x in strips[1:4]: s=s.replace(x,'\n',1)
r('data-from="bg" data-to="bg-alt" data-accent="mint"','data-from="bg" data-to="bg" data-accent="mint"')
s=s.replace('section section-alt','section')
Path('index.html').write_text(s)
# ---- tokens
c=Path('styles.css').read_text()
a=c.index(':root {\n  color-scheme: dark;'); b=c.index('[hidden] {\n  display: none !important;')
root=c[a:b]; keep=root[root.index('  --rb-radius: 6px;'):root.index('/* Light mode (opt-in) */')].replace('--rb-radius: 6px','--rb-radius: 8px').replace('calc(var(--rb-radius) + 8px)','calc(var(--rb-radius) + 4px)').replace('calc(var(--rb-radius) + 12px)','calc(var(--rb-radius) + 4px)').replace('"Manrope", "Manrope Fallback"','"Inter"').replace('--bar: 60px','--bar: 56px').replace('--rb-r-xl: calc(var(--rb-radius) + 4px)','--rb-r-xl: var(--rb-radius)')
dark=''':root {
  color-scheme: dark;
  /* Neutral near-black. Yellow is for the one primary action and for ciphertext, nothing else. */
  --surface-well: #0b0c0e; --bg: #0b0c0e; --bg-alt: #0b0c0e; --surface: #121316; --surface-2: #1a1b1f; --surface-3: #222328;
  --footer-bg: #0b0c0e; --tab-active-bg: #222328;
  --line: rgba(255, 255, 255, 0.075); --line-strong: rgba(255, 255, 255, 0.13);
  --ink: #f2f3f5; --ink-dim: #aeb1b8; --ink-muted: #8b8f97;
  --accent: #f0c033; --accent-hover: #f8cf52; --accent-fg: #17130a; --accent-ink: #e6bd45; --accent-soft: rgba(240, 192, 51, 0.09); --accent-border: rgba(240, 192, 51, 0.34);
  --sand: #aeb1b8; --sand-ink: #d6d8dc; --code-ink: #d6d8dc;
  --ok: #4cc38a; --ok-soft: rgba(76, 195, 138, 0.12);
  --burn: #e5636b; --burn-soft: rgba(229, 99, 107, 0.12); --burn-ink: #f0868d;
  --amber: #d9a441; --amber-soft: rgba(217, 164, 65, 0.12); --amber-ink: #e6bd7a;
  --topbar-bg: rgba(11, 12, 14, 0.92); --nav-mobile-bg: #121316; --dock-bg: #121316; --dock-bg-open: #121316;
  --row-hover: rgba(255, 255, 255, 0.03); --panic-on-bg: #1a1b1f; --panic-btn-bg: #1a1b1f;
  --sas-bg: #121316; --sas-border: rgba(76, 195, 138, 0.35);
  --lift-2: 0 8px 24px rgba(0, 0, 0, 0.4); --lift-frame: 0 0 0 0 transparent;
  --mesh-bg: transparent; --mesh-border: transparent; --mesh-chord: #5c6068; --mesh-packet-a: #f0c033; --mesh-packet-b: #f0c033;
  --mesh-node-bg: #1a1b1f; --mesh-node-stroke: #3a3c43; --mesh-text: #f2f3f5; --mesh-subtext: #aeb1b8;
  --sheen: none; --sheen-frame: none; --edge: 0 0 0 0 transparent; --lift-1: 0 0 0 0 transparent; --sink: 0 0 0 0 transparent;
  --btn-primary-border: transparent; --btn-primary-shadow: 0 0 0 0 transparent; --btn-primary-shadow-hover: 0 0 0 0 transparent;

'''
light='''/* Light mode (opt-in) */
html[data-site-theme="light"] {
  color-scheme: light;
  --surface-well: #f6f6f7; --bg: #fbfbfc; --bg-alt: #fbfbfc; --surface: #ffffff; --surface-2: #f1f1f3; --surface-3: #e8e8eb;
  --footer-bg: #fbfbfc; --tab-active-bg: #ececef;
  --line: rgba(0, 0, 0, 0.08); --line-strong: rgba(0, 0, 0, 0.15);
  --ink: #16171a; --ink-dim: #4a4d55; --ink-muted: #666a73;
  --accent: #f0c033; --accent-hover: #e6b422; --accent-fg: #17130a; --accent-ink: #7a5a00; --accent-soft: rgba(240, 192, 51, 0.16); --accent-border: rgba(122, 90, 0, 0.34);
  --sand: #4a4d55; --sand-ink: #33353b; --code-ink: #24262b;
  --ok: #12784d; --ok-soft: rgba(18, 120, 77, 0.10);
  --burn: #c2343f; --burn-soft: rgba(194, 52, 63, 0.08); --burn-ink: #a92a35;
  --amber: #8a5a0a; --amber-soft: rgba(138, 90, 10, 0.10); --amber-ink: #754b07;
  --topbar-bg: rgba(251, 251, 252, 0.94); --nav-mobile-bg: #ffffff; --dock-bg: #ffffff; --dock-bg-open: #ffffff;
  --row-hover: rgba(0, 0, 0, 0.025); --panic-on-bg: #f1f1f3; --panic-btn-bg: #ffffff;
  --sas-bg: #ffffff; --sas-border: rgba(18, 120, 77, 0.35);
  --lift-2: 0 8px 24px rgba(0, 0, 0, 0.10);
  --mesh-chord: #9a9da5; --mesh-packet-a: #7a5a00; --mesh-packet-b: #7a5a00; --mesh-node-bg: #ffffff; --mesh-node-stroke: #cfd1d6; --mesh-text: #16171a; --mesh-subtext: #4a4d55;
}

'''
c=c[:a]+dark+keep+light+c[b:]
# only faces the site uses
f0=c.index('@font-face {'); f1=c.index('@font-face {\n  font-family: "IBM Plex Mono";')
c=c[:f0]+'@font-face {\n  font-family: "Inter";\n  src: url("./fonts/inter.woff2") format("woff2");\n  font-weight: 100 900;\n  font-style: normal;\n  font-display: swap;\n}\n\n'+c[f1:]
c=c.replace('--sim-tray: #1a1f27','--sim-tray: #121316').replace('rgba(26, 31, 39, 0.94)','rgba(26, 27, 31, 0.94)').replace('rgba(36, 43, 53, 0.94)','rgba(34, 35, 40, 0.94)').replace('--sim-accent: #f5c82e','--sim-accent: #f0c033').replace('--sim-accent-hover: #ffd95a','--sim-accent-hover: #f8cf52').replace('rgba(42, 37, 20, 0.94)','rgba(44, 45, 51, 0.94)').replace('  border-color: rgba(245, 200, 46, 0.40);\n','  border-color: transparent;\n').replace('#0a0c10 50%, #f5c82e 50%','#0b0c0e 50%, #f0c033 50%')
Path('styles.css').write_text(c)
# ---- canvas drawing
j=Path('app.js').read_text()
def q(a,b,n=1):
    global j
    assert j.count(a)==n,(j.count(a),a[:90]); j=j.replace(a,b)
q('mint: "245, 200, 46"','mint: "240, 192, 51"'); q('ok: "47, 201, 138"','ok: "76, 195, 138"'); q('sand: "197, 204, 214"','sand: "174, 177, 184"'); q('burn: "240, 82, 95"','burn: "229, 99, 107"')
q('vaultBg: "#0e1116"','vaultBg: "#121316"'); q('vaultCard: "rgba(26, 31, 39, 0.96)"','vaultCard: "rgba(26, 27, 31, 0.96)"'); q('vaultPrism: "#1a1f27"','vaultPrism: "#1a1b1f"'); q('vaultRelay: "rgba(19, 23, 29, 0.96)"','vaultRelay: "rgba(26, 27, 31, 0.96)"'); q('vaultBg: "#f4f5f7"','vaultBg: "#ffffff"')
q('ctx.fillStyle = "#0e1116";','ctx.fillStyle = "#121316";'); q('rgba(245, 200, 46, 0.09)','rgba(240, 192, 51, 0.04)'); q('rgba(14, 17, 22, 0)','rgba(18, 19, 22, 0)')
q('"#0a0c10"','"#0b0c0e"',2); q('"#0e1116"','"#0b0c0e"',2) if j.count('"#0e1116"')==2 else None
q('const DISPLAY = "Manrope, sans-serif";','const DISPLAY = "Inter, sans-serif";')
m0=j.index('      const mist = ctx.createRadialGradient(g.cx, g.cy, 10'); m1=j.index('      ctx.fillStyle = P.dotGrid;',m0); j=j[:m0]+j[m1:]
q('      ctx.strokeStyle = rgba(rgb, a * 0.18);\n      ctx.lineWidth = width * 5;\n      ctx.stroke();\n',''); q('    // Wide soft pass under a crisp pass reads as glow without shadowBlur cost.\n','')
q('      ctx.fillStyle = rgba(rgb, a * 0.22);\n      ctx.beginPath();\n      ctx.arc(x, y, r * 3, 0, TAU);\n      ctx.fill();\n','')
q('P.vaultCard, rgba(P.mint, 0.32 + fill * 0.42)','P.vaultCard, rgba(P.sand, 0.2)'); q('on ? rgba(P.mint, 0.94) : rgba(P.sand, isSlateMode() ? 0.28 : 0.42)','on ? rgba(P.ink, 0.85) : rgba(P.sand, isSlateMode() ? 0.28 : 0.42)')
q('g.small ? 10 : 13, rgba(P.mint, 0.65 + fill * 0.35)','g.small ? 11 : 13, rgba(P.dim, 0.9)')
q('g.small ? "PEER A" : "PEER A RAM"','"You"'); q('g.small ? "PEER B" : "PEER B RAM"','"Them"'); q('label("PEER A"','label("You"'); q('label("PEER B"','label("Them"')
q('g.small ? 10 : 12, rgba(P.ink, 0.94), "left")','12, rgba(P.ink, 0.94), "left", "500 12px " + DISPLAY)')
q('label("Curve25519", g.cx, g.vy + g.vh + (g.small ? 12 : 18), g.small ? 10 : 13, rgba(P.ink, 0.94));','label("New keys", g.cx, g.vy + g.vh + 20, 13, rgba(P.dim, 1), "center", "500 13px " + DISPLAY);')
q('label("DIRECT WEBRTC P2P", g.cx, g.vy + g.vh + (g.small ? 12 : 18), small, rgba(P.mint, 0.96));','label("Direct connection", g.cx, g.vy + g.vh + 20, 13, rgba(P.dim, 1), "center", "500 13px " + DISPLAY);')
q('const small = g.small ? 10 : 12;','const small = g.small ? 11 : 12;'); q('label("IV + TAG + CT", g.cx, y + r + (g.small ? 13 : 18), small, rgba(P.ink, 0.92));','label("Encrypted", g.cx, y + r + (g.small ? 13 : 18), small, rgba(P.ink, 0.92), "center", "500 " + small + "px " + DISPLAY);')
q('label("PLAIN", x, y + 0.5, g.small ? 10 : 13, P.vaultPlainInk);','label("Hello", x, y + 0.5, 12, P.vaultPlainInk, "center", "500 12px " + DISPLAY);')
q('"BLIND RELAY"','"Relay"'); q('"PURGED" : "TTL " + ttl + "s"','"Deleted" : ttl + "s left"'); q('"MATCHED" : "COMPARING"','"Match" : "Comparing"'); q('rgba(q >= 1 ? P.ok : P.amber, 1), "center", "700 "','rgba(q >= 1 ? P.ok : P.dim, 1), "center", "500 "')
q('halo.addColorStop(0, rgba(P.mint, lock * 0.09));','halo.addColorStop(0, rgba(P.ok, lock * 0.03));'); q('halo.addColorStop(0.62, rgba(P.mint, lock * (0.20 + Math.sin(t * 0.003) * 0.04)));','halo.addColorStop(0.62, rgba(P.ok, lock * 0.07));'); q('halo.addColorStop(1, rgba(P.mint, 0));','halo.addColorStop(1, rgba(P.ok, 0));')
q('drawDial(g.cx - off, cy, R, free * (3.2 + t * 0.0002), P.mint,','drawDial(g.cx - off, cy, R, free * (3.2 + t * 0.0002), lock >= 1 ? P.ok : P.ink,'); q('glowStroke(P.mint, (1 - pulse) * 0.8, 1.4);','glowStroke(P.ok, (1 - pulse) * 0.5, 1.2);')
q('drawDial(g.cx, g.cy, g.dialSmall, 0, P.mint, 1);','drawDial(g.cx, g.cy, g.dialSmall, 0, P.ok, 1);')
q('const size = g.small ? 28 : 48;','const size = g.small ? 24 : 34;'); q('"ROOM ENDED"','"Room ended"'); q('"800 " + size','"600 " + size'); q('label("CHAT CLOSED", 0, size * 0.62, size * 0.42, rgba(P.mint, 1));','label("Chat closed", 0, size * 0.62, 14, rgba(P.dim, 1), "center", "400 14px " + DISPLAY);')
d0=j.index('    function drawDiskLane(t) {'); d1=j.index('    function drawPeer(x, name',d0); j=j[:d0]+j[d1:]; q('      drawDiskLane(t);\n','')
q('const vh = H * 0.5;','const vh = H * 0.54;')
q('rgba(pal.mint, 0.07 + near * 0.4) : rgba(pal.dim, 0.07)','rgba(pal.mint, 0.05 + near * 0.35) : rgba(pal.dim, 0.05)')
Path('app.js').write_text(j)
# ---- icon masks for CSS (chevron on site, buttons in the client)
def uri(n): return "url(\"data:image/svg+xml,"+quote("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'>"+inner(n).replace('"',"'")+"</svg>",safe="/:=' ,.")+"\")"
Path('.work/uris.txt').write_text('\n'.join(f'{n}\t{uri(n)}' for n in 'chevron-down copy lock trash-2 plus link qr-code send mic paperclip flame eye-off refresh-cw check x log-in arrow-left-right'.split()))
