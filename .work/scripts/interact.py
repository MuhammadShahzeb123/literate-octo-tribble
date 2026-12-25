# drives real interactions; args: port scenario
import sys,json,time,base64,subprocess,urllib.request,tempfile,websocket
port,sc=int(sys.argv[1]),sys.argv[2]; B='http://127.0.0.1:8099/'
p=subprocess.Popen(['/usr/bin/chromium','--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--remote-allow-origins=*',f'--remote-debugging-port={port}',f'--user-data-dir={tempfile.mkdtemp()}','about:blank'],stdout=-3,stderr=-3)
try:
    for _ in range(80):
        try: tabs=json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json')); t=next(t for t in tabs if t['type']=='page'); break
        except Exception: time.sleep(.2)
    class S:
        def __init__(s,url): s.ws=websocket.create_connection(url,timeout=8); s.n=0; s.err=[]
        def c(s,m,**k):
            s.n+=1; s.ws.send(json.dumps(dict(id=s.n,method=m,params=k)))
            while 1:
                r=json.loads(s.ws.recv())
                if r.get('method')=='Runtime.exceptionThrown': s.err.append(str(r['params'])[:300])
                if r.get('id')==s.n: return r.get('result',r)
        def e(s,js): 
            r=s.c('Runtime.evaluate',expression=js,returnByValue=True,awaitPromise=True); return r['result'].get('value',r.get('exceptionDetails'))
        def open(s,url,w,h,reduce=False):
            s.c('Page.enable');s.c('Runtime.enable'); s.c('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=w<900)
            if reduce: s.c('Emulation.setEmulatedMedia',features=[dict(name='prefers-reduced-motion',value='reduce')])
            s.c('Page.navigate',url=url); time.sleep(1.8)
        def shot(s,n): s.c('Page.bringToFront'); time.sleep(.2); open(f'.work/shots/{n}.png','wb').write(base64.b64decode(s.c('Page.captureScreenshot',format='png')['data']))
        def until(s,js,sec=15):
            for _ in range(sec*5):
                if s.e(js): return True
                time.sleep(.2)
            return False
    a=S(t['webSocketDebuggerUrl'])
    if sc=='wire':
        a.open(B+'index.html',390,844)
        st="document.getElementById('wire').dataset.wireState"; c="document.getElementById('wireCipher').textContent"
        c1=a.e(c); print('state',a.e(st)); time.sleep(5); print('new ciphertext on replay',a.e(c)!=c1)
        a.e("wireInput.value='hello';wireInput.dispatchEvent(new Event('input'))"); print('typed delivered', a.until("wirePeer.textContent=='hello'"))
        a.e('wireBurnBtn.click()'); time.sleep(.5); print('burned',a.e(st),repr(a.e('wirePeer.textContent')),a.e('wireStatus.textContent')); a.shot('i-burned')
        a.e('wireBurnBtn.click()'); print('new key',a.until(st+"=='delivered'"))
        a.e("studioShortcut.click()"); time.sleep(.8); a.shot('i-demo')
        a.e("document.getElementById('lifecycleStage').scrollIntoView({block:'center',behavior:'instant'})"); time.sleep(.5)
        for i in (1,2,3):
            a.e(f"document.querySelector('.vault-tab[data-stage-pick=\"{i}\"]').click()"); time.sleep(1.8); a.shot(f'i-vault{i}')
        a.e("dockToggle.click()"); time.sleep(.7); a.shot('i-dock'); a.e("dockToggle.click()")
        a.e("navToggle.click()"); time.sleep(.4); a.shot('i-nav'); a.e("navToggle.click()")
        a.e("runBenchBtn.click()"); time.sleep(1.5); print('bench',a.e("['benchKey','benchAes','benchDisk','benchTime'].map(i=>document.getElementById(i).textContent).join(' | ')"))
    if sc=='misc':
        a.open(B+'index.html',390,844,True); print('reduced',a.e("wire.dataset.wireState"))
        a.e("siteThemeToggle.click()"); time.sleep(.6); a.shot('i-light0')
        a.e("scrollTo({top:document.getElementById('security').offsetTop-60,behavior:'instant'})"); time.sleep(.6); a.shot('i-light1')
    if sc=='widths':
        for w in (320,360,430,768,901,1024): 
            a.open(B+'index.html',w,800); print(w,'overflow',a.e("document.documentElement.scrollWidth-innerWidth"), 'small targets',a.e("[...document.querySelectorAll('main button,main summary,.topbar button,.chapter-dock button,.btn')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44&&!e.closest('.chapter-card')).map(e=>e.className+':'+Math.round(e.getBoundingClientRect().height)).join(',')"))
            if w in (320,768): a.shot(f'i-w{w}')
        for w in (320,768): a.open(B+'app.html',w,800); print('app',w,a.e("document.documentElement.scrollWidth-innerWidth"))
    if sc=='room': # two real peers over WebRTC
        a.open(B+'app.html',390,844)
        u=a.c('Target.createTarget',url='about:blank')['targetId']
        b=S(f'ws://127.0.0.1:{port}/devtools/page/{u}'); b.open(B+'app.html',1440,900)
        a.e("createInviteBtn.click()"); print('invite',a.until("offerOut.value.length>50",20))
        inv=a.e('offerOut.value'); a.shot('r-invite')
        b.e("document.querySelector('[data-role=join]').click()"); time.sleep(.6); b.shot('r-join')
        b.e(f"offerIn.value={json.dumps(inv)};offerIn.dispatchEvent(new Event('input',{{bubbles:true}}));replyBtn.click()"); print('reply',b.until("answerOut.value.length>50",20), b.e('joinState.textContent'))
        a.e(f"answerIn.value={json.dumps(b.e('answerOut.value'))};answerIn.dispatchEvent(new Event('input',{{bubbles:true}}));connectBtn.click()")
        print('verify stage',a.until("!stageVerify.hidden",20),b.until("!stageVerify.hidden",5), a.e('hostState.textContent')); time.sleep(.8)
        print('codes equal',a.e('sasGrid.textContent')==b.e('sasGrid.textContent'),a.e('sasGrid.textContent')); a.shot('r-verify')
        a.e('sasMatch.click()'); b.e('sasMatch.click()'); print('live',a.until("!stageLive.hidden&&!chatInput.disabled"),b.until("!stageLive.hidden&&!chatInput.disabled"))
        for x,y,m in ((a,b,'Can you read this?'),(b,a,'Yes. Codes match.')):
            x.e(f"chatInput.value={json.dumps(m)};chatInput.dispatchEvent(new Event('input',{{bubbles:true}}));chatSend.click()"); print('delivered',y.until(f"chatLog.textContent.includes({json.dumps(m)})"))
        time.sleep(.5); a.shot('r-live'); b.shot('r-live-desk')
        a.e("btnDrawer.click()"); time.sleep(.5); a.shot('r-drawer'); a.e("document.getElementById('scrim').click()"); time.sleep(.3); a.e("btnTheme.click()"); time.sleep(.4); a.shot('r-theme')
        print('errors b',b.err)
    print(sc,'errors',a.err)
finally: p.terminate(); p.wait(15)
