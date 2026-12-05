"""Edge cases: the app must stay up and keep the teacher's work.
Usage: python3 tests/edge_playwright.py [path/to/index.html]"""
import asyncio, os, sys, json, time
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
APP = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'dist-single', 'index.html')
URL = 'file://' + os.path.abspath(APP)
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
results = []
def ok(name, cond, info=''):
    results.append((name, bool(cond), str(info))); print(('PASS ' if cond else 'FAIL ') + name + (' — ' + str(info) if info else ''), flush=True)

async def fresh(b, **kw):
    ctx = await b.new_context(viewport={'width': 1300, 'height': 900}, accept_downloads=True, **kw); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.route('https://fonts.**/**', lambda r: r.abort())
    return ctx, pg, errs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        # 1. damaged saved data must not stop the app from starting
        ctx, pg, errs = await fresh(b)
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        await pg.evaluate("""()=>{for(const k of ['hms-ui','hms-eq','hms-opt','hms-doc','hms-ws','hms-exam','hms-geo','hms-plot','hms-solids','hms-stats','hms-recent','hms-favs','hms-userglyphs'])localStorage.setItem(k,'{damaged');}""")
        await pg.reload(); await pg.wait_for_timeout(1800)
        ok('starts with damaged saved settings', await pg.is_visible('#sheet') and not errs, errs[:2])
        for v in ['doc', 'ws', 'geo', 'plot', 'solid', 'stats', 'exam']:
            await pg.evaluate(f"window.__hms.setView('{v}')"); await pg.wait_for_timeout(250)
        ok('every section opens with damaged settings', not errs, errs[:2]); await ctx.close()
        # 2. settings of the wrong shape (valid JSON, wrong type)
        ctx, pg, errs = await fresh(b)
        await pg.goto(URL); await pg.wait_for_timeout(1000)
        await pg.evaluate("""()=>{localStorage.setItem('hms-ui','[1,2]');localStorage.setItem('hms-eq','"text"');localStorage.setItem('hms-exam','{"sections":"no"}');localStorage.setItem('hms-solids','{"kind":"x","p":null}');localStorage.setItem('hms-stats','{"mode":"values","freq":5}');}""")
        await pg.reload(); await pg.wait_for_timeout(1500)
        for v in ['solid', 'stats', 'exam', 'eq']:
            await pg.evaluate(f"window.__hms.setView('{v}')"); await pg.wait_for_timeout(300)
        ok('starts with settings of the wrong shape', not errs, errs[:3]); await ctx.close()
        # 3. very long equation
        ctx, pg, errs = await fresh(b)
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        t0 = time.time()
        await pg.evaluate(r"""()=>{const h=window.__hms;h.eq().fx=Array.from({length:400},(_,i)=>'\\frac{'+i+'}{x^{2}+'+i+'}').join(' + ');h.ed.draw();}"""); await pg.wait_for_timeout(300)
        ok('400-term equation renders quickly', not errs and time.time() - t0 < 4, f'{time.time()-t0:.2f}s {errs[:1]}')
        # 4. empty, zero, negative and huge values in the labs
        await pg.evaluate("window.__hms.setView('solid')"); await pg.wait_for_timeout(300)
        for val in ['', '0', '-5', '1e9', 'abc', '٠']:
            await pg.fill('[data-p=a]', val); await pg.wait_for_timeout(80)
        st = await pg.evaluate("window.__hms.SO.getSolids().p.a")
        ok('solids reject empty/zero/negative/text sizes and keep a valid one', isinstance(st, (int, float)) and st > 0 and not errs, f'{st} {errs[:1]}')
        await pg.evaluate("window.__hms.setView('stats')"); await pg.wait_for_timeout(300)
        for val in ['', '   ', 'abc', '٥', '1e308 1e308', '-3 -3 -3']:
            await pg.fill('#stVals', val); await pg.wait_for_timeout(120)
        ok('statistics with empty, text, single and extreme data', not errs, errs[:2])
        await pg.evaluate("window.__hms.setView('plot')"); await pg.wait_for_timeout(300)
        r = await pg.evaluate("""()=>{const P=window.__hms.PL,s=P.getPlot();s.rows=[{id:'a',src:'1/x',show:true,color:'#c00'},{id:'b',src:'sqrt(-1-x^2)',show:true,color:'#00c'},{id:'c',src:'log(0)',show:true,color:'#0a0'},{id:'d',src:'constructor(1)',show:true,color:'#0a0'},{id:'e',src:'x^1000000',show:true,color:'#0a0'}];P.setPlot(s);P.draw();return true;}""")
        await pg.wait_for_timeout(600)
        ok('graphs: division by zero, undefined values, unsafe names, huge powers', r and not errs, errs[:2])
        await ctx.close()
        # 5. rapid repeated clicks and language switching keep the work
        ctx, pg, errs = await fresh(b)
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        await pg.evaluate(r"""()=>{const h=window.__hms;h.eq().fx='\\sqrt{٢} + ٣';h.ed.draw();}""")
        for i in range(30):
            await pg.click(f"#viewSeg [data-v={['eq','doc','geo','plot','solid','stats','exam'][i%7]}]", timeout=3000)
        for i in range(16):
            await pg.click(f"#langSeg [data-v={'en' if i%2==0 else 'ar'}]")
        for i in range(10):
            await pg.click(f"#ctxSeg [data-v={'0' if i%2==0 else '1'}]") if await pg.is_visible('#ctxSeg') else None
        await pg.evaluate("window.__hms.setView('eq')"); await pg.wait_for_timeout(300)
        fx = await pg.evaluate("window.__hms.eq().fx")
        ok('rapid section, language and symbol switching keep the equation', not errs and '\\sqrt' in fx, f'{fx} {errs[:1]}')
        # 6. reload in the middle of work restores it
        await pg.evaluate(r"""()=>{const h=window.__hms;h.eq().fx='\\frac{س}{٢}';h.ed.draw();h.ed.setValue&&h.ed.setValue('\\frac{س}{٢}');}"""); await pg.wait_for_timeout(1200)
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok('equation restored after reload', '\\frac' in (await pg.evaluate("window.__hms.eq().fx")), await pg.evaluate("window.__hms.eq().fx"))
        await ctx.close()
        # 7. no network at all
        ctx, pg, errs = await fresh(b, offline=True)
        await pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        for v in ['doc', 'geo', 'plot', 'solid', 'stats', 'exam', 'eq']:
            await pg.evaluate(f"window.__hms.setView('{v}')"); await pg.wait_for_timeout(200)
        fonts = await pg.evaluate("Promise.all(['Amiri','IBM Plex Sans Arabic'].map(f=>document.fonts.load('20px \"'+f+'\"','ا').then(r=>r.length>0)))")
        ok('works fully offline, built-in fonts included', not errs and all(fonts), f'{fonts} {errs[:1]}')
        await ctx.close()
        # 8. storage full: the teacher is told, nothing crashes
        ctx, pg, errs = await fresh(b)
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        await pg.evaluate("""()=>{const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('hms-')){const e=new Error('quota');e.name='QuotaExceededError';throw e;}return orig.call(this,k,v);};}""")
        await pg.evaluate(r"""()=>{const h=window.__hms;h.eq().fx='x';h.ed.insert&&h.ed.insert('1');h.run('saveProject');}"""); await pg.wait_for_timeout(1500)
        toast = await pg.evaluate("[...document.querySelectorAll('.toast,#toast')].map(t=>t.textContent).join(' ')")
        ok('storage full: warning shown, no crash', not errs and ('تعذّر الحفظ' in toast or 'Could not save' in toast), f'{toast[:80]} {errs[:1]}')
        await ctx.close()
        # 9. damaged files are refused politely
        ctx, pg, errs = await fresh(b)
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        bad = {'bad.docx': b'PK\x03\x04garbage', 'bad.json': b'{not json', 'bad.png': b'\x89PNG\r\n\x1a\nxx', 'bad.csv': b'\x00\x01\x02', 'bad.pdf': b'%PDF-1.4 broken'}
        for n, data in bad.items(): open(os.path.join(OUT, n), 'wb').write(data)
        await pg.set_input_files('#fileEq', os.path.join(OUT, 'bad.png')); await pg.wait_for_timeout(500)
        await pg.set_input_files('#fileProj', os.path.join(OUT, 'bad.json')); await pg.wait_for_timeout(500)
        await pg.set_input_files('#fileDocx', os.path.join(OUT, 'bad.docx')); await pg.wait_for_timeout(800)
        await pg.evaluate("window.__hms.setView('exam')"); await pg.wait_for_timeout(500)
        for n in ['bad.csv', 'bad.json', 'bad.docx']:
            await pg.set_input_files('#bankFile', os.path.join(OUT, n)); await pg.wait_for_timeout(600)
            await pg.evaluate("document.querySelectorAll('.sdov').forEach(e=>e.remove())")
        ok('damaged PNG, JSON, DOCX, CSV are refused without a crash', not errs, errs[:2])
        await ctx.close()
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f'\n{len(results)-len(failed)}/{len(results)} passed')
    json.dump([{'test': n, 'pass': p, 'info': i} for n, p, i in results], open(os.path.join(OUT, 'edge.json'), 'w'), ensure_ascii=False, indent=1)
    sys.exit(1 if failed else 0)
asyncio.run(main())
