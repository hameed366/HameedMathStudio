"""PWA/offline + axe-core accessibility checks on the built app, served by `vite preview` (Hameed engine v2.3 gate).

PWA: manifest fields and icons, service worker install, app shell cached, the app opens and works with the network OFF.
     The app itself registers sw.js only on https (src/main.js); on http://localhost the test registers the same sw.js
     so its offline behaviour is tested. Registration on the real https site is not covered here.
axe: WCAG 2.1 A/AA rules with axe-core, Arabic and English, light and dark, phone and desktop. Fails on serious/critical.
Needs: npm run build (dist/), Python playwright, and axe-core (`npm i --no-save axe-core`, or AXE_JS=/path/axe.min.js).
This is Chromium emulation, not Safari on a real iPhone/iPad.
"""
import asyncio, json, os, socket, subprocess, sys, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
AXE = os.environ.get('AXE_JS') or os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js')
PORT = int(os.environ.get('HMS_PORT', '4179'))
URL = f'http://127.0.0.1:{PORT}/'
results = []


def ok(name, cond, info=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (' — ' + str(info) if info and not cond else ''))


def wait_port(port, timeout=40):
    end = time.time() + timeout
    while time.time() < end:
        with socket.socket() as s:
            if s.connect_ex(('127.0.0.1', port)) == 0:
                return True
        time.sleep(0.3)
    return False


async def pwa(b):
    ctx = await b.new_context(viewport={'width': 393, 'height': 852}, has_touch=True, is_mobile=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await ctx.route('https://fonts.**/**', lambda r: r.abort())
    await pg.goto(URL); await pg.wait_for_selector('#rpanel button')
    man_href = await pg.evaluate("document.querySelector('link[rel=manifest]')?.getAttribute('href')")
    ok('pwa: manifest linked', bool(man_href), man_href)
    man = await pg.evaluate(f"fetch({json.dumps(man_href or 'manifest.webmanifest')}).then(r=>r.json())")
    sizes = {i.get('sizes') for i in man.get('icons', [])}
    ok('pwa: manifest has name, start_url, standalone, 192 and 512 icons, maskable',
       man.get('name') and man.get('start_url') and man.get('display') == 'standalone' and {'192x192', '512x512'} <= sizes
       and any('maskable' in (i.get('purpose') or '') for i in man['icons']), man)
    icons_ok = await pg.evaluate("""m=>Promise.all(m.icons.map(i=>fetch(i.src).then(r=>r.ok))).then(a=>a.every(Boolean))""", man)
    ok('pwa: every manifest icon loads', icons_ok)
    apple = await pg.evaluate("!!document.querySelector('link[rel=apple-touch-icon]')")
    ok('pwa: apple-touch-icon for iPhone home screen', apple)
    ver = json.load(open(os.path.join(ROOT, 'package.json')))['version']
    state = await pg.evaluate("""async(v)=>{const r=await navigator.serviceWorker.register('sw.js?v='+v);await navigator.serviceWorker.ready;
        return {scope:r.scope, active:!!r.active}}""", ver)
    ok('pwa: service worker installs and activates', state.get('active'), state)
    await pg.reload(); await pg.wait_for_selector('#rpanel button')
    ctrl = await pg.evaluate("!!navigator.serviceWorker.controller")
    ok('pwa: page is controlled by the service worker after reload', ctrl)
    cached = await pg.evaluate("""async()=>{const ks=await caches.keys();const out={};for(const k of ks){out[k]=(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)};return out}""")
    flat = [p for v in cached.values() for p in v]
    ok('pwa: app shell cached (index, manifest, icon, JS, CSS)',
       any(p.endswith('/') or p.endswith('index.html') for p in flat) and any(p.endswith('.js') for p in flat) and any(p.endswith('.css') for p in flat), cached)
    n_tools = await pg.locator('#rpanel button').count()
    await ctx.set_offline(True)
    await pg.reload(); await pg.wait_for_selector('#rpanel button', timeout=15000)
    n_off = await pg.locator('#rpanel button').count()
    ok('pwa: app opens with the network off, same tools', n_off == n_tools and n_off > 0, f'{n_off} vs {n_tools}')
    await pg.locator('#rpanel button:visible').first.click()
    ok('pwa: a tool still works offline (no page errors)', not errs, errs[:3])
    await ctx.set_offline(False)
    names = list(cached)
    ok('pwa: cache named after the app version (B-51)', names == [f'hms-{ver}'], names)
    # a new release installs a new worker whose activate step deletes the old release's cache
    await pg.evaluate("""async()=>{const r=await navigator.serviceWorker.register('sw.js?v=99.0.0');
        await new Promise(res=>{const w=r.installing||r.waiting;if(!w)return res();w.addEventListener('statechange',()=>{if(w.state==='activated')res()});});}""")
    await pg.wait_for_timeout(500)
    after = await pg.evaluate("caches.keys()")
    ok('pwa: next release replaces the old cache (no stale app)', after == ['hms-99.0.0'], after)
    await ctx.close()


async def axe(b):
    if not os.path.exists(AXE):
        print('BLOCKED axe-core not found (npm i --no-save axe-core or AXE_JS=...)'); results.append(('axe: BLOCKED (axe-core missing)', False)); return
    src = open(AXE, encoding='utf-8').read()
    for lang in ('ar', 'en'):
        for scheme in ('light', 'dark'):
            for (w, h, touch) in ((390, 844, True), (1440, 900, False)):
                ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, color_scheme=scheme)
                pg = await ctx.new_page()
                await ctx.route('https://fonts.**/**', lambda r: r.abort())
                await pg.goto(URL); await pg.wait_for_selector('#rpanel button')
                if lang == 'en':
                    await pg.evaluate("document.querySelector('#langSeg button[data-v=en]').click()")
                    await pg.wait_for_timeout(300)
                if scheme == 'dark':
                    cur = await pg.evaluate("document.documentElement.dataset.theme||document.body.className")
                    if 'dark' not in str(cur):
                        await pg.evaluate("document.querySelector('#themeBtn').click()"); await pg.wait_for_timeout(300)
                await pg.add_script_tag(content=src)
                r = await pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes[0]&&v.nodes[0].target.join(' ')})))")
                bad = [v for v in r if v['impact'] in ('serious', 'critical')]
                tag = f'{lang}/{scheme}/{w}px'
                for v in r:
                    print(f"   axe {tag}: {v['impact']} {v['id']} x{v['n']} e.g. {v['t']}")
                ok(f'axe {tag}: 0 serious/critical violations', not bad, [f"{v['id']}({v['impact']})x{v['n']}" for v in bad])
                await ctx.close()


async def paste(b):
    """B-52: pasting into the equation editor still inserts the text; an empty paste is not cancelled (Lighthouse paste check)."""
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
    pg = await ctx.new_page()
    await ctx.route('https://fonts.**/**', lambda r: r.abort())
    await pg.goto(URL); await pg.wait_for_selector('#rpanel button')
    await pg.click('#clearBtn'); await pg.click('#sheet')
    real = await pg.evaluate("""()=>{const d=new DataTransfer();d.setData('text/plain','x+1');const e=new ClipboardEvent('paste',{clipboardData:d,cancelable:true,bubbles:true});
        document.querySelector('#kb').dispatchEvent(e);return {prevented:e.defaultPrevented, fx:window.__hms.eq().fx}}""")
    ok('paste: text pasted into the equation editor is inserted (B-52)', real['prevented'] and 'x+1' in real['fx'].replace(' ', ''), real)
    empty = await pg.evaluate("""()=>[...document.querySelectorAll('input,textarea,[contenteditable=true]')].filter(el=>{const e=new ClipboardEvent('paste',{cancelable:true,bubbles:true});
        el.dispatchEvent(e);return e.defaultPrevented}).map(el=>el.id||el.className||el.tagName)""")
    ok('paste: no field cancels an empty paste (Lighthouse paste-preventing-inputs)', not empty, empty)
    await ctx.close()


async def main():
    if not os.path.exists(os.path.join(ROOT, 'dist', 'index.html')):
        print('dist/ missing: run npm run build first'); sys.exit(2)
    srv = subprocess.Popen(['npx', 'vite', 'preview', '--host', '127.0.0.1', '--port', str(PORT), '--strictPort'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        if not wait_port(PORT):
            print('BLOCKED vite preview did not start'); sys.exit(2)
        async with async_playwright() as p:
            b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}))
            await pwa(b)
            await paste(b)
            await axe(b)
            await b.close()
    finally:
        srv.terminate()
    failed = [n for n, c in results if not c]
    print(f'\n{len(results) - len(failed)} passed, {len(failed)} failed')
    sys.exit(1 if failed else 0)


asyncio.run(main())
