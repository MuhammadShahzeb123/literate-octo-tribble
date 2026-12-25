import re
from pathlib import Path
def edit(f, pairs):
    p=Path(f); s=p.read_text()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:80]); s=s.replace(a,b)
    p.write_text(s)

s=Path('index.html').read_text()
# stats move below both hero columns
m=re.search(r'\n        <dl class="hero-stats".*?</dl>',s,re.S); stats=m.group(0); s=s.replace(stats,'',1)
anchor='\n    <div class="container studio-frame">'
assert s.count(anchor)==1
s=s.replace(anchor,'\n    <div class="container">'+stats+'\n    </div>\n'+anchor)
# privacy tables: name each cell so rows can stack on phones
def label(t):
    heads=re.findall(r'<th scope="col"[^>]*>(.*?)</th>',t)
    def row(r):
        i=iter(heads[1:])
        return re.sub(r'<td(?=[ >])',lambda _:f'<td data-label="{next(i)}"',r.group(0))
    return re.sub(r'<tr>.*?</tr>',row,t,flags=re.S)
s=re.sub(r'<table class="compare-table">.*?</table>',lambda m:label(m.group(0)),s,flags=re.S)
# FAQ, page and structured data together
faq={
"Chrome, Brave and Edge are the main browsers tested on desktop and mobile. Other browsers need WebCrypto and WebRTC support. The desktop launchers use a separate Chromium profile with extensions disabled.":
"Chrome, Brave or Edge. Other browsers need WebCrypto and WebRTC.",
"The relay passes encrypted setup information between browsers. It holds that information in memory for up to two minutes; it does not receive your message text.":
"Encrypted setup data, held in memory for up to two minutes. It does not receive your messages.",
"Call them, or use another channel you already trust. Compare all 60 digits of the safety code before you share anything sensitive. If the codes differ, stop and start a new room.":
"Call them and compare all 60 digits of the safety code. If the codes differ, stop and open a new room.",
"No. Ephemeral keeps messages in the tab’s memory instead of saving a chat history. Ending the room cannot erase screenshots, copied messages or records made by your device.":
"No. Messages stay in the tab's memory. Ending the room cannot erase screenshots, copied text or records your device makes.",
"The browser app checks when you choose Check for Updates. Desktop launchers check when they start and verify the downloaded file with SHA-256. Use EPHEMERAL_OFFLINE=1 to skip that launcher check.":
"In the browser, when you choose Check for Updates. Desktop launchers check at start and verify the file with SHA-256."}
for a,b in faq.items():
    assert s.count(a)==2,a[:40]; s=s.replace(a,b)
    for f in ('index.md','llms-full.txt'): 
        t=Path(f).read_text(); assert t.count(a)==1; Path(f).write_text(t.replace(a,b))
# alternate section backgrounds, and make each bridge join the two it sits between
s=s.replace('<section class="section section-alt" id="platforms"','<section class="section" id="platforms"').replace('<section class="section" id="sovereign"','<section class="section section-alt" id="sovereign"').replace('<section class="section section-alt" id="security"','<section class="section" id="security"')
want=iter([('bg','bg-alt','mint'),('bg-alt','bg','mint'),('bg','bg-alt','mint'),('bg-alt','bg','mint'),('bg','footer','crimson')])
s,n=re.subn(r'data-from="[^"]*" data-to="[^"]*" data-accent="[^"]*"',lambda _:'data-from="%s" data-to="%s" data-accent="%s"'%next(want),s); assert n==5
lock='<svg class="wire-lock" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path class="wire-shackle" d="M8 11V7.5a4 4 0 0 1 8 0V11"/><rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M12 14.8v2.2"/></svg>'
for a,b in [
 ('<h2 class="wire-title" id="wireTitle">Encrypt a message</h2>',lock+'<h2 class="wire-title" id="wireTitle">Encrypt a message</h2>'),
 ('<span class="wire-local">Runs in this tab</span>','<span class="wire-local">Runs only in this tab</span>'),
 ('<p class="footer-signature">Built and maintained by <a href="https://nexuslink.gg/" rel="noopener">Nexus Link</a>, a private engineering team in Gozo, Malta. Founders:','<p class="footer-signature">Built by <a href="https://nexuslink.gg/" rel="noopener">Nexus Link</a> in Gozo, Malta. Founders:'),
 ('<button type="button" class="dock-toggle" id="dockToggle"','<a class="btn btn-primary dock-cta" href="./app.html">Open a room</a>\n    <button type="button" class="dock-toggle" id="dockToggle"'),
]:
    assert s.count(a)==1,a; s=s.replace(a,b)
Path('index.html').write_text(s)

edit('app.js',[
 ('      label(q >= 1 ? "MATCHED" : "COMPARING", cx, cy + lh * 3.3, size, rgba(q >= 1 ? P.mint : P.amber, 1)','      label(q >= 1 ? "MATCHED" : "COMPARING", cx, cy + lh * 3.3, size, rgba(q >= 1 ? P.ok : P.amber, 1)'),
 ('label("60 / 60", cx, cy, 12, rgba(P.mint, 1));','label("60 / 60", cx, cy, 12, rgba(P.ok, 1));'),
 ('mist.addColorStop(0, "rgba(106, 216, 180, 0.16)");\n    mist.addColorStop(0.55, "rgba(224, 207, 169, 0.06)");\n    mist.addColorStop(1, "rgba(21, 32, 44, 0)");\n    ctx.fillStyle = "#15202c";',
  'mist.addColorStop(0, "rgba(245, 200, 46, 0.09)");\n    mist.addColorStop(1, "rgba(14, 17, 22, 0)");\n    ctx.fillStyle = "#0e1116";'),
 ('hero cipher field: still by default, reacts to the pointer'.replace('hero','Hero',1),'Hero cipher field: still, except for the pointer and a pulse each time the demo encrypts'),
 ('    let rafHero = 0;\n\n    function resizeHero','    let rafHero = 0;\n    let pulse = null;\n    const PULSE_MS = 1500;\n\n    function resizeHero'),
 ('      const rows = Math.ceil(box.h / stepY);\n      hCtx.clearRect(0','      const rows = Math.ceil(box.h / stepY);\n      const age = pulse ? (performance.now() - pulse.at) / PULSE_MS : 1;\n      if (age >= 1) pulse = null;\n      const front = age * Math.hypot(box.w, box.h) * 0.8;\n      hCtx.clearRect(0'),
 ('          const near = pointer ? smooth(1 - Math.hypot(x - pointer.x, y - pointer.y) / radius) : 0;\n          const shift = near > 0 ? Math.floor((pointer.x + pointer.y) / 14) : 0;',
  '          const hover = pointer ? smooth(1 - Math.hypot(x - pointer.x, y - pointer.y) / radius) : 0;\n          const wave = pulse ? smooth(1 - Math.abs(Math.hypot(x - pulse.x, y - pulse.y) - front) / 90) * (1 - age) : 0;\n          const near = Math.max(hover, wave);\n          const shift = (hover > 0 ? Math.floor((pointer.x + pointer.y) / 14) : 0) + (wave > 0 ? Math.floor(age * 16) : 0);'),
 ('        }\n      }\n    }\n\n    function queueHero()','        }\n      }\n      if (pulse) queueHero();\n    }\n\n    function queueHero()'),
 ('    if (!reducedMotion && heroEl) {\n','    if (!reducedMotion && heroEl) {\n      heroEl.addEventListener("wire:sealed", function (e) {\n        const from = e.target.getBoundingClientRect();\n        const rect = heroAmbient.getBoundingClientRect();\n        pulse = { at: performance.now(), x: from.left - rect.left + from.width / 2, y: from.top - rect.top + from.height / 2 };\n        queueHero();\n      });\n'),
])
edit('styles.css',[
 ('.sw-mineral-dusk { background: linear-gradient(135deg, #0c1219 50%, #6ad8b4 50%); }','.sw-mineral-dusk { background: linear-gradient(135deg, #0a0c10 50%, #f5c82e 50%); }'),
 ('  --sim-tray: #1e2c3a;','  --sim-tray: #1a1f27;'),('  --sim-ink: #f1f6f4;','  --sim-ink: #f1f3f6;'),('  --sim-ink-dim: #c6d4dc;','  --sim-ink-dim: #c5ccd6;'),
 ('  --sim-ink-muted: #a8bac5;','  --sim-ink-muted: #a3acb9;'),('  --sim-accent: #6ad8b4;','  --sim-accent: #f5c82e;'),('  --sim-accent-hover: #8be6c8;','  --sim-accent-hover: #ffd95a;'),
 ('  --sim-accent-fg: #051c14;','  --sim-accent-fg: #171205;'),('  --sim-sand: #e0cfa9;','  --sim-sand: #c5ccd6;'),('  background: rgba(18, 28, 39, 0.62);\n  color: var(--sim-ink);\n  box-shadow','  background: rgba(10, 12, 16, 0.62);\n  color: var(--sim-ink);\n  box-shadow'),
 ('  --rb-radius: 8px;','  --rb-radius: 6px;'),
 ('/* Ephemeral Chat v3 Website Stylesheet\n * Architectural Mineral Dusk design system.\n * Strict slate, sage-mint, warm sand, and vermilion palette.','/* Ephemeral Chat v3 Website Stylesheet\n * Exchange style: near-black panels, one signal yellow.\n * Green marks a verified state. Red marks something deleted or closed.'),
 ('      animation-range: entry 0% cover 34%, cover 34% cover 42%;','      animation-range: entry 0% entry 70%, entry 70% entry 90%;'),
 ('      animation-range: entry 0% cover 28%;','      animation-range: entry 0% entry 100%;'),
])
edit('wire.js',[
 ("  let debounce = 0;\n","  let debounce = 0;\n  let replays = 3;\n  let replayTimer = 0;\n"),
 ("      setState('sealing', 'Encrypting');\n","      setState('sealing', 'Encrypting');\n      root.dispatchEvent(new CustomEvent('wire:sealed', { bubbles: true }));\n"),
 ("      setState('delivered', 'Decrypted with the key');\n","      setState('delivered', 'Decrypted with the key');\n      queueReplay();\n"),
 ("  async function newKey() {","""  // Encrypts the same text again, a few times only, to show that the ciphertext never repeats.
  function queueReplay() {
    clearTimeout(replayTimer);
    if (motionQuery.matches || replays <= 0) return;
    replayTimer = setTimeout(function () {
      if (!key || document.hidden || document.activeElement === input) return;
      replays -= 1;
      seal();
    }, 3800);
  }

  async function newKey() {"""),
 ("    clearTimeout(debounce);\n    run += 1;","    clearTimeout(debounce);\n    clearTimeout(replayTimer);\n    run += 1;"),
 ("    clearTimeout(debounce);\n    debounce =","    replays = 0;\n    clearTimeout(replayTimer);\n    clearTimeout(debounce);\n    debounce ="),
])
edit('tools/build_site.py',[("'polish.js',","'polish.js','wire.js',")])
