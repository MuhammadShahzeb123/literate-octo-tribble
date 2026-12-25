import sys, json, time, base64, subprocess, urllib.request, tempfile
import websocket
base, prefix = sys.argv[1:3]
pages = sys.argv[3].split(',') if len(sys.argv) > 3 else ['index', 'app']
slices = int(sys.argv[4]) if len(sys.argv) > 4 else 1
only = sys.argv[5] if len(sys.argv) > 5 else ''
PORT = int(sys.argv[6]) if len(sys.argv) > 6 else 9333
prof = tempfile.mkdtemp()
proc = subprocess.Popen(['/usr/bin/chromium', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-allow-origins=*', f'--remote-debugging-port={PORT}', f'--user-data-dir={prof}', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(60):
        try:
            tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/json'))
            tab = next(t for t in tabs if t['type'] == 'page')
            break
        except Exception:
            time.sleep(0.25)
    else:
        sys.exit('chromium did not start')
    ws = websocket.create_connection(tab['webSocketDebuggerUrl'], timeout=30)
    n = 0
    errs = []
    def note(m):
        k = m.get('method')
        if k == 'Runtime.exceptionThrown':
            errs.append(m['params']['exceptionDetails'].get('exception', {}).get('description', 'exception')[:300])
        elif k == 'Log.entryAdded' and m['params']['entry']['level'] == 'error':
            errs.append(m['params']['entry']['text'][:300])
    def cmd(method, **params):
        global n
        n += 1
        mine = n
        ws.send(json.dumps({'id': mine, 'method': method, 'params': params}))
        while True:
            m = json.loads(ws.recv())
            if m.get('id') == mine:
                if 'error' in m:
                    sys.exit(method + ' ' + str(m['error']))
                return m['result']
            note(m)
    def ev(js):
        return cmd('Runtime.evaluate', expression=js, returnByValue=True)['result'].get('value')
    for d in ('Page', 'Runtime', 'Log'):
        cmd(d + '.enable')
    for name, w, h, mob in (('mobile', 390, 844, True), ('desktop', 1440, 900, False)):
        if only and only != name: continue
        cmd('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=mob)
        cmd('Emulation.setTouchEmulationEnabled', enabled=mob)
        for page in pages:
            errs.clear()
            cmd('Page.navigate', url=f'{base}/{page}.html')
            time.sleep(1.6)
            info = ev('({scrollW:document.documentElement.scrollWidth,clientW:document.documentElement.clientWidth,height:document.documentElement.scrollHeight})')
            for i in range(slices):
                if i:
                    y = int((info['height'] - h) * i / (slices - 1))
                    ev(f'window.scrollTo({{top:{y},behavior:"instant"}})')
                    time.sleep(0.7)
                shot = cmd('Page.captureScreenshot', format='png')['data']
                out = f'.work/shots/{prefix}-{page}-{name}-{i}.png'
                open(out, 'wb').write(base64.b64decode(shot))
            print(page, name, info, 'errors:', errs)
finally:
    proc.terminate()
    proc.wait(timeout=15)
