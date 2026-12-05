"""Click-through of every visible control in every section, at desktop and phone sizes, in Arabic and English,
light and dark. Fails on any uncaught page error; lists controls that changed nothing (to be reviewed).
Usage: python3 tests/crawl_playwright.py [path/to/index.html]"""
import asyncio, os, sys, json, hashlib
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'dist-single', 'index.html')
URL = 'file://' + os.path.abspath(APP)
CHROME = os.environ.get('CHROME_PATH') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
VIEWS = os.environ.get('CRAWL_VIEWS', 'eq,doc,ws,geo,plot,solid,stats,exam').split(',')
# controls that delete data, reset, open a system file picker, or copy a project (each copy adds a row to click: the list grows without end) are not clicked blindly
SKIP = ('[data-del]', '[data-dup]', '[data-sdel]', '[data-qrem]', '[data-tdel]', '[data-delch]', '[data-delp]', '[data-rdel]', '#xNew', '#qImp', '#impF',
        '[data-a="clear"]', '[data-cmd="newDoc"]', '[data-cmd="clearAll"]')
SKIP_TEXT = ('حذف', 'Delete', 'مسح', 'Clear', 'جديد', 'New', 'استيراد', 'Import', 'فتح', 'Open', 'طباعة', 'Print', '🗑')

async def snapshot(pg):
    return await pg.evaluate("""()=>{const v=document.querySelector('.view:not(.hidden)');const a=document.querySelector('#app');
      return (a?a.className:'')+'|'+(v?v.innerHTML.length+':'+[...v.querySelectorAll('canvas')].map(c=>c.width+'x'+c.height).join(','):'')+'|'+document.querySelectorAll('#ov:not(.hidden),.sdov,.eqov,.spop,.pop:not(.hidden)').length+'|'+document.body.innerHTML.length}""")

async def close_overlays(pg):
    for _ in range(3):
        n = await pg.evaluate("document.querySelectorAll('.sdov,.eqov,.spop,#ov:not(.hidden),#pop:not(.hidden)').length")
        if not n: return
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(80)
        await pg.evaluate("""()=>{document.querySelectorAll('.sdov,.eqov,.spop').forEach(e=>e.remove());const o=document.querySelector('#ov');if(o&&!o.classList.contains('hidden'))o.click();
          const p=document.querySelector('#pop');if(p)p.classList.add('hidden');}""")

async def run(b, vp, lang, theme, report):
    ctx = await b.new_context(viewport=vp, accept_downloads=True, has_touch=vp['width'] < 800)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
    pg.on('filechooser', lambda f: None)
    await pg.route('https://fonts.**/**', lambda r: r.abort())
    await pg.goto(URL); await pg.wait_for_timeout(1200)
    await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1200)
    await pg.evaluate(f"document.querySelector('#langSeg [data-v={lang}]').click()")
    if theme == 'dark': await pg.evaluate("window.__hms.run('theme')")
    tag = f"{vp['width']}x{vp['height']}/{lang}/{theme}"
    for v in VIEWS:
        await pg.evaluate(f"window.__hms.setView('{v}')"); await pg.wait_for_timeout(500)
        if v == 'exam': await pg.evaluate("document.querySelector('#qSamples')&&document.querySelector('#qSamples').click()"); await pg.wait_for_timeout(300)
        sel = 'button:visible, select:visible, [role=tab]:visible, input[type=checkbox]:visible'
        # mark which controls to try: all unique ones, but only 6 from any group of many look-alike siblings (keys, templates)
        idx = await pg.evaluate('''(sel)=>{const els=[...document.querySelectorAll(sel.replace(/:visible/g,''))].filter(e=>e.offsetParent!==null);const per=new Map();const keep=[];
          els.forEach((e,i)=>{const p=e.parentElement;const sib=p?p.children.length:0;if(sib>12){const k=per.get(p)||0;if(k>=6)return;per.set(p,k+1);}keep.push(i);});return [els.length,keep];}''', sel)
        n, keep = idx; clicked = 0; dead = []
        for i in keep:
            loc = pg.locator(sel).nth(i)
            try:
                ok = await asyncio.wait_for(one(pg, loc, sel, i, v, tag, errs, report, dead), 15); clicked += bool(ok)
                if os.environ.get('CRAWL_VERBOSE') and ok and clicked % 10 == 0: print(f'  {v} {clicked}', flush=True)
            except asyncio.TimeoutError:
                report['errors'].append({'where': f'{tag}/{v}', 'control': 'item %d' % i, 'error': 'page did not respond within 15 s (hang)'})
                print(f'{tag}/{v}: HANG at item {i}', flush=True); break
        print(f'{tag}/{v}: {clicked} clicked of {n}', flush=True)
        report['clicked'] += clicked; report['views'].append({'where': f'{tag}/{v}', 'controls': n, 'clicked': clicked, 'no_visible_change': dead})
        width = await pg.evaluate("document.documentElement.scrollWidth")
        if width > vp['width'] + 2: report['errors'].append({'where': f'{tag}/{v}', 'control': '-', 'error': f'horizontal overflow {width}px > {vp["width"]}px'})
    await ctx.close()

# one control: click it (or choose its last option), note errors and whether anything changed. Returns quietly when skipped.
async def one(pg, loc, sel, i, v, tag, errs, report, dead):
            try:
                if not await loc.is_visible() or not await loc.is_enabled(): return False
                desc = await loc.evaluate("e=>(e.id?'#'+e.id:'')+(e.dataset.v?'[v='+e.dataset.v+']':'')+(e.dataset.k?'[k='+e.dataset.k+']':'')+(e.dataset.q?'[q='+e.dataset.q+']':'')+(e.dataset.cmd?'[cmd='+e.dataset.cmd+']':'')+' '+(e.getAttribute('aria-label')||e.title||e.textContent||'').trim().slice(0,30)")
                skip = await loc.evaluate("(e,s)=>s.some(q=>e.matches(q))", list(SKIP))
                if skip or any(t in desc for t in SKIP_TEXT): return False
                tagname = await loc.evaluate("e=>e.tagName")
                before = await snapshot(pg); e0 = len(errs)
                if tagname == 'SELECT':
                    opts = await loc.evaluate("e=>[...e.options].map(o=>o.value)")
                    if len(opts) > 1: await loc.select_option(opts[-1])
                else:
                    await loc.click(timeout=1500)
                await pg.wait_for_timeout(60)
                after = await snapshot(pg)
                if len(errs) > e0: report['errors'].append({'where': f'{tag}/{v}', 'control': desc, 'error': errs[-1]})
                if before == after and tagname != 'SELECT': dead.append(desc)
                await close_overlays(pg)
                cur = await pg.evaluate("window.__hms&&document.querySelector('#viewSeg .on')?document.querySelector('#viewSeg .on').dataset.v:''")
                if cur != v: await pg.evaluate(f"window.__hms.setView('{v}')"); await pg.wait_for_timeout(250)
                return True
            except Exception as ex:
                if 'Timeout' not in str(ex): report['errors'].append({'where': f'{tag}/{v}', 'control': 'item %d' % i, 'error': str(ex)[:160]})
            return False

async def main():
    report = {'errors': [], 'views': [], 'clicked': 0}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        combos = [({'width': 1440, 'height': 900}, 'ar', 'light'), ({'width': 390, 'height': 844}, 'ar', 'light'), ({'width': 1440, 'height': 900}, 'en', 'dark'), ({'width': 834, 'height': 1112}, 'en', 'light')]
        if os.environ.get('CRAWL_QUICK'): combos = combos[:2]
        for vp, lang, theme in combos: await run(b, vp, lang, theme, report)
        await b.close()
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
    json.dump(report, open(os.path.join(HERE, 'out', 'crawl.json'), 'w'), ensure_ascii=False, indent=1)
    print(f"clicked {report['clicked']} controls in {len(report['views'])} section/size combinations; errors: {len(report['errors'])}")
    for e in report['errors'][:40]: print('ERROR', e['where'], e['control'], '→', e['error'][:200])
    sys.exit(1 if report['errors'] else 0)

asyncio.run(main())
