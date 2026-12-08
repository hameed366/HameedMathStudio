"""Regression tests for the adaptive toolbar (B-48) | اختبارات انحدار لشريط الأدوات المتكيّف.

Runs the built app (dist-single/index.html) in Chromium at phone, iPad (portrait, landscape, Split View) and desktop
sizes. Checks: nothing removed (every tool is either on the bar or in «المزيد»), 44x44 touch targets, no overflow,
re-fit on rotation, keyboard (Ctrl+. / arrows / Escape), screen-reader names in Arabic and English, and that a tool
used from «المزيد» inserts at the caret and leaves the rest of the equation untouched.
This is browser emulation (Chromium), not Safari/WebKit on a real iPhone or iPad.
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = 'file://' + (os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'dist-single', 'index.html'))
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
results = []


def ok(name, cond, info=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (' — ' + str(info) if info and not cond else ''))


SIZES = [  # name, w, h, touch
    ('phone-320', 320, 640, True), ('iphone-393', 393, 852, True), ('ipad-portrait', 820, 1180, True),
    ('ipad-landscape', 1180, 820, True), ('split-1/3', 320, 1180, True), ('split-1/2', 590, 820, True),
    ('split-2/3', 780, 820, True), ('laptop-1024', 1024, 768, False), ('desktop-1440', 1440, 900, False)]

TOOLS = """(()=>{const q=r=>r?[...r.querySelectorAll('button,select,input')].filter(e=>!e.closest('.mmore')).map(e=>e.dataset.c||e.dataset.q||e.dataset.gal||e.dataset.sym||e.dataset.laws||e.dataset.d+':'+(e.dataset.a||'')||e.id||e.title):[];
  return q(document.querySelector('#rpanel')).concat(q(document.querySelector('#hmRibPop'))).sort().join('|')})()"""
QAT = "[...document.querySelectorAll('#qat [data-qi], #hmQatPop [data-qi]')].map(b=>b.dataset.c).sort().join('|')"
SMALL = """(()=>{const vis=e=>e.offsetParent!==null&&e.getClientRects().length;return [...document.querySelectorAll('.titlebar button,#rpanel button,#rpanel select,#rtabs button')].filter(vis)
  .map(b=>{const r=b.getBoundingClientRect();return [b.getAttribute('aria-label')||b.title||b.textContent.trim().slice(0,12),Math.round(r.width),Math.round(r.height)]}).filter(x=>x[1]<44||x[2]<44)})()"""
OVER = """(()=>{const T=document.querySelector('.titlebar'),P=document.querySelector('#rpanel');return {page:document.documentElement.scrollWidth-innerWidth,header:T.scrollWidth-T.clientWidth,ribbon:P.scrollWidth-P.clientWidth}})()"""


async def page(b, w, h, touch, lang_en=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2)
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.route('https://fonts.**/**', lambda r: r.abort())
    await pg.goto(F); await pg.wait_for_timeout(900)
    await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1200)
    return ctx, pg


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        # reference: every tool of every tab on a wide desktop (nothing in «المزيد»)
        ctx, pg = await page(b, 1920, 1000, False)
        tabs = await pg.evaluate("[...document.querySelectorAll('#rtabs [data-r]')].map(b=>b.dataset.r)")
        ref = {}
        for tb in tabs:
            await pg.click(f'#rtabs [data-r="{tb}"]'); await pg.wait_for_timeout(150)
            ref[tb] = await pg.evaluate(TOOLS)
        ref_qat = await pg.evaluate(QAT)
        await pg.click('#rtabs [data-r="basic"]'); await pg.wait_for_timeout(150)
        ok('desktop 1920: «المزيد» not shown when everything fits', await pg.locator('#hmRibMore').count() == 0 and await pg.locator('#hmQatMore').count() == 0)
        await ctx.close()

        for name, w, h, touch in SIZES:
            ctx, pg = await page(b, w, h, touch)
            o = await pg.evaluate(OVER)
            ok(f'{name}: no sideways scroll, header and toolbar fit', o['page'] <= 0 and o['header'] <= 1 and o['ribbon'] <= 1, o)
            missing = []
            for tb in tabs:
                await pg.click(f'#rtabs [data-r="{tb}"]'); await pg.wait_for_timeout(150)
                if await pg.evaluate(TOOLS) != ref[tb]: missing.append(tb)
                if touch:
                    sm = await pg.evaluate(SMALL)
                    if sm: missing.append(f'{tb}: small {sm[:2]}')
            ok(f'{name}: every tool of all {len(tabs)} tabs is on the bar or in «المزيد»' + (' and all targets ≥44×44' if touch else ''), not missing, missing)
            ok(f'{name}: quick-access buttons all kept', await pg.evaluate(QAT) == ref_qat)
            # regression: the first version used id="qMore", which already belongs to the question bank's «more» button and removed it
            ok(f'{name}: question bank «more» button (#qMore) untouched', await pg.locator('#qMore').count() == 1)
            ok(f'{name}: no script errors', not pg.errs, pg.errs[:2])
            await ctx.close()

        # iPad portrait: menus fold into the menu button with every item
        ctx, pg = await page(b, 820, 1180, True)
        ok('iPad portrait: menu bar folds into the menu button', await pg.evaluate("document.querySelector('.titlebar').classList.contains('compact')") and await pg.is_visible('#menuBtn'))
        await pg.tap('#menuBtn'); await pg.wait_for_timeout(200)
        n_menu = await pg.locator('#pop button').count()
        ok('iPad portrait: menu button lists all menu commands', n_menu > 40, n_menu)
        await pg.keyboard.press('Escape'); await pg.mouse.click(400, 900)
        # rotation re-fits the toolbar
        await pg.click('#rtabs [data-r="basic"]'); await pg.wait_for_timeout(150)
        before = await pg.locator('#hmRibPop .rgroup').count()
        await pg.set_viewport_size({'width': 1180, 'height': 820}); await pg.wait_for_timeout(400)
        after = await pg.locator('#hmRibPop .rgroup').count()
        o = await pg.evaluate(OVER)
        ok('rotation to landscape re-fits: fewer groups in «المزيد», nothing overflows', after < before and o['ribbon'] <= 1 and o['header'] <= 1, (before, after, o))
        await pg.set_viewport_size({'width': 590, 'height': 820}); await pg.wait_for_timeout(400)
        o = await pg.evaluate(OVER)
        ok('Split View 1/2 after rotation: still fits', o['ribbon'] <= 1 and o['header'] <= 1 and o['page'] <= 0, o)
        await ctx.close()

        # caret and equation preserved when a tool is used from «المزيد»
        async def caret_case(via_more):
            ctx, pg = await page(b, 393, 852, True)
            await pg.click('#rtabs [data-r="basic"]'); await pg.wait_for_timeout(150)
            await pg.click('#clearBtn'); await pg.click('#sheet')
            for k in ['1', '+', '2', '+', '3']: await pg.keyboard.type(k)
            await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight')  # RTL: two steps back, between "2" and "+3"
            if via_more:
                await pg.tap('#hmRibMore'); await pg.wait_for_timeout(200)
                vis = await pg.is_visible('#hmRibPop')
                q = await pg.evaluate("(()=>{const b=document.querySelector('#hmRibPop [data-q^=\"root:\"]');return b&&b.dataset.q})()")
                await pg.tap(f'#hmRibPop [data-q="{q}"]'); await pg.wait_for_timeout(200)
                closed = not await pg.is_visible('#hmRibPop')
                focus = await pg.evaluate("document.activeElement&&document.activeElement.id")
            else:
                q = await pg.evaluate("(()=>{const b=document.querySelector('#hmRibPop [data-q^=\"root:\"]');return b&&b.dataset.q})()")
                k, i = q.split(':')
                await pg.evaluate(f"(()=>{{const it=window.__hms._audit.GAL['{k}'][{i}];window.__hms.ed.insert(typeof it[0]==='function'?it[0](true):it[0]);}})()")
                vis = closed = True; focus = 'kb'
            await pg.keyboard.type('5')  # typing continues at the caret inside the new template
            v = await pg.evaluate('window.__hms.eq().fx'); errs = pg.errs
            await ctx.close()
            return v, vis, closed, focus, errs
        v1, vis, closed, focus, errs = await caret_case(True)
        v2, *_ = await caret_case(False)
        ok('«المزيد» opens on tap', vis)
        ok('tool from «المزيد» inserts at the caret, equation otherwise intact (same result as direct insert)', v1 == v2 and '1' in v1 and '3' in v1 and '5' in v1, (v1, v2))
        ok('«المزيد» closes after use and the editor keeps focus for typing', closed and focus == 'kb', (closed, focus))
        ok('no script errors in the caret test', not errs, errs[:2])

        # keyboard + screen reader names (Arabic, then English)
        ctx, pg = await page(b, 820, 1180, False)
        await pg.click('#rtabs [data-r="basic"]'); await pg.wait_for_timeout(150)
        await pg.click('#sheet')
        lab = await pg.get_attribute('#hmRibMore', 'aria-label')
        hidden = await pg.evaluate("[...document.querySelectorAll('#hmRibPop .rgroup')].map(g=>g.getAttribute('aria-label'))")
        ok('Arabic name: «المزيد» lists the hidden groups', lab.startswith('المزيد:') and hidden and all(h in lab for h in hidden) and await pg.get_attribute('#hmRibMore', 'aria-haspopup') == 'true', (lab, hidden))
        await pg.keyboard.press('Control+Period'); await pg.wait_for_timeout(200)
        ok('Ctrl+. opens «المزيد» and moves focus into it', await pg.is_visible('#hmRibPop') and await pg.evaluate("document.querySelector('#hmRibPop').contains(document.activeElement)") and await pg.get_attribute('#hmRibMore', 'aria-expanded') == 'true')
        f1 = await pg.evaluate('document.activeElement.outerHTML.slice(0,80)')
        await pg.keyboard.press('ArrowDown'); f2 = await pg.evaluate('document.activeElement.outerHTML.slice(0,80)')
        ok('arrow keys move between tools in «المزيد»', f1 != f2 and await pg.evaluate("document.querySelector('#hmRibPop').contains(document.activeElement)"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        ok('Escape closes «المزيد» and returns focus to its button', not await pg.is_visible('#hmRibPop') and await pg.evaluate("document.activeElement.id") == 'hmRibMore' and await pg.get_attribute('#hmRibMore', 'aria-expanded') == 'false')
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150)
        for _ in range(12):  # arrow to the first tool that inserts directly
            if await pg.evaluate("!!document.activeElement.dataset.q"): break
            await pg.keyboard.press('ArrowDown')
        before = await pg.evaluate('window.__hms.eq().fx')
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
        after = await pg.evaluate('window.__hms.eq().fx')
        ok('Enter on the button opens «المزيد», Enter on a tool uses it', after != before, (before, after))
        await pg.click('#langSeg [data-v=en]'); await pg.wait_for_timeout(300)
        lab = await pg.get_attribute('#hmRibMore', 'aria-label')
        txt = (await pg.inner_text('#hmRibMore')).strip()
        hidden = await pg.evaluate("[...document.querySelectorAll('#hmRibPop .rgroup')].map(g=>g.getAttribute('aria-label'))")
        ok('English name: "More" with English group names', lab.startswith('More:') and hidden and all(h in lab for h in hidden) and all(not any('\u0600' <= c <= '\u06ff' for c in h) for h in hidden) and txt == 'More', (lab, txt, hidden))
        ok('no script errors (keyboard/language)', not pg.errs, pg.errs[:2])
        await ctx.close()

        # document tab: a text selection survives opening «المزيد» by pointer
        ctx, pg = await page(b, 820, 1180, True)
        await pg.evaluate("window.__hms.D.setDoc({html:'<p>سطر للتجربة</p>'})"); await pg.evaluate("window.__hms.setView('doc')"); await pg.wait_for_timeout(600)
        await pg.evaluate("(()=>{const p=document.querySelector('#docBody p');const r=document.createRange();r.selectNodeContents(p);const s=getSelection();s.removeAllRanges();s.addRange(r);})()")
        has_more = await pg.locator('#hmRibMore').count() > 0
        if has_more:
            await pg.tap('#hmRibMore'); await pg.wait_for_timeout(200)
        sel = await pg.evaluate("getSelection().toString()")
        ok('document: selected text is kept when «المزيد» opens', (not has_more) or sel == 'سطر للتجربة', (has_more, sel))
        await ctx.close()
        await b.close()
    n = sum(1 for _, c in results if c)
    print(f'\n{n}/{len(results)} passed')
    sys.exit(0 if n == len(results) else 1)

asyncio.run(main())
