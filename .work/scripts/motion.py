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
    st="+document.getElementById('lifecycleStage').dataset.stage"
    top="document.getElementById('lifecycleCanvas').getBoundingClientRect().top"
    def flick(d,speed=6000):
        # raw touch swipe: d<0 moves the page down
        a.c('Page.bringToFront'); y0=700 if d<0 else 120; n=6
        a.c('Input.dispatchTouchEvent',type='touchStart',touchPoints=[dict(x=370,y=y0)])
        for i in range(1,n+1): a.c('Input.dispatchTouchEvent',type='touchMove',touchPoints=[dict(x=370,y=y0+d*i/n)]); time.sleep(.012)
        r=a.c('Input.dispatchTouchEvent',type='touchEnd',touchPoints=[]); time.sleep(.1)
        if 'error' in r: print(r)
    def goto():
        for _ in range(14):
            d=round(a.e(top)-120)
            if abs(d)<60: break
            flick(-max(-560,min(560,d)))
            time.sleep(.15)
        print('canvas top',round(a.e(top)))
    def watch(sec):
        t0=time.time(); out=[]
        while time.time()-t0<sec:
            v=a.e(st)
            if not out or out[-1][0]!=v: out.append((v,round(time.time()-t0,1)))
            time.sleep(.1)
        return out
    if sc=='play':
        a.open(B+'index.html',390,844); a.c('Emulation.setTouchEmulationEnabled',enabled=True,maxTouchPoints=5)
        print('stage before view',a.e(st)); goto(); print('play',watch(21)); a.shot('m-end')
        print('left'); flick(600); flick(600); time.sleep(.5); goto(); print('replay after leaving',a.e(st))
    if sc=='tap':
        a.open(B+'index.html',390,844); a.c('Emulation.setTouchEmulationEnabled',enabled=True,maxTouchPoints=5)
        goto(); time.sleep(6.5); print('mid',a.e(st))
        flick(600); flick(600); time.sleep(6); print('paused off screen',a.e(st)); goto(); time.sleep(.3); print('resumes',a.e(st)); a.shot('m-mid')
        a.e("document.querySelector('[data-stage-pick=\"2\"]').click()"); time.sleep(3.6); print('tapped',a.e(st)); a.shot('m-tap'); flick(-150); flick(150); time.sleep(4); print('stays',a.e(st))
    if sc=='other':
        a.open(B+'index.html',1440,900); r=[]
        for f in (0,.3,.6,.99):
            a.e(f"(()=>{{const t=document.getElementById('lifecycleTrack'),s=document.getElementById('lifecycleSticky');scrollTo({{top:t.getBoundingClientRect().top+scrollY-74+{f}*(t.offsetHeight-s.offsetHeight),behavior:'instant'}})}})()"); time.sleep(.4); r.append(a.e(st))
        print('desktop by scroll',r)
        a.open(B+'index.html',844,390); a.e("document.getElementById('lifecycleCanvas').scrollIntoView({block:'center',behavior:'instant'})"); print('landscape',watch(6.5))
        a.open(B+'index.html',390,844,True); a.e("document.getElementById('lifecycleStage').scrollIntoView({block:'center',behavior:'instant'})"); print('reduced',watch(6)); a.e("document.querySelector('[data-stage-pick=\"3\"]').click()"); time.sleep(.3); print('reduced tap',a.e(st))
    print('errors',a.err)
finally: p.terminate(); p.wait(15)
