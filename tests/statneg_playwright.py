"""Negative numbers in the statistics lab (Hameed, final approval of v2.3.0).
Arabic: Hindi digits, sign on the right (٣−). English: Western digits, sign on the left (-3).
The stored numbers and every calculation stay the same. Covers typing, paste, delete, language switch,
project export/import, PNG/SVG export and every chart.
Usage: python3 tests/statneg_playwright.py [path/to/index.html]"""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
APP = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'dist-single', 'index.html')
URL = 'file://' + os.path.abspath(APP)
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
results = []
def ok(name, cond, info=''):
    results.append((name, bool(cond), str(info))); print(('PASS ' if cond else 'FAIL ') + name + (' — ' + str(info) if info else ''), flush=True)

# Where does the minus sign sit on screen? Lay the field's text out with the field's own direction and font,
# and compare the x of the sign with the x of the digits.
SIDE = """(sel)=>{const el=document.querySelector(sel),cs=getComputedStyle(el),s=document.createElement('span');
 s.style.cssText=`position:absolute;top:-999px;white-space:pre;font:${cs.font};direction:${cs.direction};unicode-bidi:isolate`;
 s.textContent=el.value;document.body.appendChild(s);const t=s.firstChild,r=document.createRange(),xs=[];
 for(let i=0;i<t.length;i++){r.setStart(t,i);r.setEnd(t,i+1);xs.push([t.data[i],r.getBoundingClientRect().left]);}s.remove();
 const sign=xs.find(([c])=>'-−–'.includes(c)),dg=xs.filter(([c])=>/[0-9٠-٩]/.test(c)).map(([,x])=>x);
 if(!sign)return 'none';return sign[1]>Math.max(...dg)?'right':sign[1]<Math.min(...dg)?'left':'middle';}"""

async def dl(pg, click):
    async with pg.expect_download() as d:
        await click()
    return await (await d.value).path()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 900}, accept_downloads=True, permissions=['clipboard-read', 'clipboard-write'])
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://fonts.**/**', lambda r: r.abort())
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        await pg.evaluate("window.__hms.setView('stats')"); await pg.wait_for_timeout(400)
        S = lambda e: pg.evaluate(f"window.__hms.SL.getStats().{e}")
        cell = '[data-rows=freq] [data-c="0,0"]'

        # ---- Arabic ----
        await pg.click('#stLang [data-v=ar]'); await pg.click('#stMode [data-v=freq]'); await pg.wait_for_timeout(200)
        await pg.fill(cell, '-3'); await pg.press(cell, 'Tab'); await pg.wait_for_timeout(150)
        ok('ar: typed -3 is stored as the number -3', await S('freq[0][0]') == -3)
        ok('ar: the cell shows Hindi digits (−٣)', await pg.input_value(cell) == '−٣', await pg.input_value(cell))
        ok('ar: the cell is RTL and the sign is on the right', await pg.get_attribute(cell, 'dir') == 'rtl' and await pg.evaluate(SIDE, cell) == 'right', await pg.evaluate(SIDE, cell))
        await pg.fill(cell, '٤−'); await pg.press(cell, 'Tab'); await pg.wait_for_timeout(150)
        ok('ar: ٤− (sign written after) is read as -4', await S('freq[0][0]') == -4 and await pg.input_value(cell) == '−٤', await pg.input_value(cell))
        await pg.fill(cell, '-٢٫٥'); await pg.press(cell, 'Tab'); await pg.wait_for_timeout(150)
        ok('ar: decimals with ٫ (−٢٫٥)', await S('freq[0][0]') == -2.5 and await pg.input_value(cell) == '−٢٫٥', await pg.input_value(cell))
        # paste from the clipboard (Western text pasted into the Arabic table)
        await pg.evaluate("navigator.clipboard.writeText('-7')")
        await pg.click(cell); await pg.keyboard.press('Control+A'); await pg.keyboard.press('Control+V'); await pg.wait_for_timeout(200)
        ok('ar: pasted -7 is stored as -7 and shown as −٧', await S('freq[0][0]') == -7 and await pg.input_value(cell) == '−٧', await pg.input_value(cell))
        # delete: an empty cell is marked and the last valid number is kept
        await pg.click(cell); await pg.keyboard.press('Control+A'); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(150)
        ok('ar: deleting the number marks the cell and keeps -7', await S('freq[0][0]') == -7 and 'bad' in (await pg.get_attribute(cell, 'class') or ''))
        await pg.keyboard.type('-3'); await pg.press(cell, 'Tab'); await pg.wait_for_timeout(150)
        ok('ar: typing again after delete', await S('freq[0][0]') == -3 and await pg.input_value(cell) == '−٣')
        d = await pg.evaluate("window.__hms.SL.info().data.d")
        ok('ar: frequency-table statistics use -3 (min, range)', d['min'] == -3 and d['range'] == 5 - (-3), d)
        # grouped classes with negative boundaries
        await pg.click('#stMode [data-v=grouped]'); await pg.wait_for_timeout(200)
        g = '[data-rows=grouped] [data-c="0,0"]'
        await pg.fill(g, '-10'); await pg.press(g, 'Tab'); await pg.wait_for_timeout(150)
        ok('ar: grouped class from −١٠', await S('grouped[0][0]') == -10 and await pg.input_value(g) == '−١٠' and await pg.evaluate(SIDE, g) == 'right')
        # free text: values pasted in Western writing are rewritten in Hindi digits, sign on the right
        await pg.click('#stMode [data-v=values]'); await pg.wait_for_timeout(200)
        await pg.evaluate("navigator.clipboard.writeText('3 -2 5 -2.5')")
        await pg.click('#stVals'); await pg.keyboard.press('Control+A'); await pg.keyboard.press('Control+V'); await pg.wait_for_timeout(250)
        ok('ar: pasted values rewritten as ٣ −٢ ٥ −٢٫٥', await pg.input_value('#stVals') == '٣ −٢ ٥ −٢٫٥', await pg.input_value('#stVals'))
        ok('ar: values field is RTL', await pg.get_attribute('#stVals', 'dir') == 'rtl')
        a = await pg.evaluate("window.__hms.SL.info().data.a")
        ok('ar: parsed values unchanged [3,-2,5,-2.5]', a == [3, -2, 5, -2.5], a)
        await pg.fill('#stVals', '٣ ٢− ٥'); await pg.press('#stVals', 'Tab'); await pg.wait_for_timeout(150)
        ok('ar: typed ٢− (sign after) is read and tidied on leaving the field', await pg.evaluate("window.__hms.SL.info().data.a") == [3, -2, 5] and await pg.input_value('#stVals') == '٣ −٢ ٥', await pg.input_value('#stVals'))
        charts = await pg.evaluate("[...document.querySelectorAll('#stChart [data-v]')].map(b=>b.dataset.v)")
        for c in charts:
            await pg.click(f'#stChart [data-v={c}]'); await pg.wait_for_timeout(150)
        await pg.click('#stChart [data-v=bar]'); await pg.wait_for_timeout(300)
        await pg.locator('.lcanvas:visible').screenshot(path=os.path.join(OUT, 'statneg-ar-bar.png'))
        ok('ar: every values chart draws with negative data', not errs, errs[:2])
        svg = open(await dl(pg, lambda: pg.click('#stSvg')), encoding='utf8').read()
        ok('ar: SVG export writes ٢− (sign on the right, Hindi digits)', '٢−' in svg and '−2' not in svg)
        png = open(await dl(pg, lambda: pg.click('#stPng')), 'rb').read(8)
        ok('ar: PNG export', png.startswith(b'\x89PNG'))
        # pairs (x y) with negatives
        await pg.click('#stMode [data-v=pairs]'); await pg.wait_for_timeout(200)
        await pg.fill('#stPairs', '-1 2\n0 3\n1 5\n2 6'); await pg.press('#stPairs', 'Tab'); await pg.wait_for_timeout(200)
        ok('ar: pairs rewritten (−١ ٢) and regression unchanged', await pg.input_value('#stPairs') == '−١ ٢\n٠ ٣\n١ ٥\n٢ ٦' and abs(await pg.evaluate("window.__hms.SL.info().data.reg.b") - 1.4) < 1e-9, await pg.input_value('#stPairs'))
        await pg.click('#stMode [data-v=freq]'); await pg.wait_for_timeout(200)
        await pg.locator('#statSide').screenshot(path=os.path.join(OUT, 'statneg-ar-side.png'))

        # ---- English ----
        await pg.click('#stLang [data-v=en]'); await pg.wait_for_timeout(200)
        ok('en: the same number shows as -3, LTR, sign on the left', await pg.input_value(cell) == '-3' and await pg.get_attribute(cell, 'dir') == 'ltr' and await pg.evaluate(SIDE, cell) == 'left', await pg.input_value(cell))
        ok('en: stored number unchanged by the language switch', await S('freq[0][0]') == -3)
        await pg.fill(cell, '٣−'); await pg.press(cell, 'Tab'); await pg.wait_for_timeout(150)
        ok('en: Arabic-written ٣− is read as -3 and shown in Western digits', await S('freq[0][0]') == -3 and await pg.input_value(cell) == '-3')
        await pg.click('#stMode [data-v=values]'); await pg.wait_for_timeout(200)
        ok('en: values shown in Western digits, sign on the left', await pg.input_value('#stVals') == '3 -2 5' and await pg.get_attribute('#stVals', 'dir') == 'ltr', await pg.input_value('#stVals'))
        await pg.click('#stChart [data-v=bar]'); await pg.wait_for_timeout(300)
        await pg.locator('.lcanvas:visible').screenshot(path=os.path.join(OUT, 'statneg-en-bar.png'))
        svg = open(await dl(pg, lambda: pg.click('#stSvg')), encoding='utf8').read()
        ok('en: SVG export writes −2 (sign on the left, Western digits)', '−2' in svg and '٢' not in svg)
        await pg.click('#stMode [data-v=freq]'); await pg.wait_for_timeout(200)
        await pg.locator('#statSide').screenshot(path=os.path.join(OUT, 'statneg-en-side.png'))

        # ---- project export and import keep the numbers ----
        path = await dl(pg, lambda: pg.keyboard.press('Control+S'))
        proj = json.load(open(path, encoding='utf8'))
        tr = str.maketrans('٠١٢٣٤٥٦٧٨٩٫−', '0123456789.-')
        vals = [float(x) for x in proj['stats']['values'].translate(tr).split()]
        ok('export: table cells are stored as numbers; the values text reads the same numbers', proj['stats']['freq'][0][0] == -3 and isinstance(proj['stats']['freq'][0][0], int) and vals == [3, -2, 5], f"{proj['stats']['freq'][0]} {proj['stats']['values']!r}")
        await pg.fill(cell, '9'); await pg.press(cell, 'Tab')
        await pg.click('#stLang [data-v=ar]'); await pg.wait_for_timeout(150)
        await pg.set_input_files('#fileProj', path); await pg.wait_for_timeout(800)
        await pg.evaluate("window.__hms.setView('stats')"); await pg.wait_for_timeout(300)
        lang_ar = await S('ar')
        ok('import: -3 is back', await S('freq[0][0]') == -3)
        ok('import: the cell shows it in the language of the saved lab', await pg.input_value(cell) == ('−٣' if lang_ar else '-3'), f'{await pg.input_value(cell)} ar={lang_ar}')
        ok('no script errors', not errs, errs[:2])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passed')
    sys.exit(1 if bad else 0)

asyncio.run(main())
