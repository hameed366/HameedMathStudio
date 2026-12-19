"""Equation editor behaviour (project rule 21) | سلوك محرر المعادلات.

Cursor movement inside fractions, roots and exponents, moving between nested templates, deleting without breaking the
structure, undo/redo, selection, copy/paste, and switching the symbol context (Arabic ↔ Latin) without changing the
mathematics. Chromium emulation, not a real device.
"""
import asyncio, os, sys
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = 'file://' + (os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'dist-single', 'index.html'))
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
results = []
def ok(name, cond, info=''):
    results.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name + (' — ' + str(info) if info and not cond else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'])
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://fonts.**/**', lambda r: r.abort())
        await pg.goto(F); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1200)
        val = lambda: pg.evaluate('window.__hms.eq().fx')
        setv = lambda t: pg.evaluate('t=>{window.__hms.ed.setValue(t);window.__hms.ed.focus();}', t)
        key = pg.keyboard.press
        async def typ(s):
            for ch in s: await pg.keyboard.type(ch)
        # Latin context so typed letters stay x
        await pg.click('#ctxSeg [data-v="0"]'); await pg.wait_for_timeout(200)
        await pg.click('#clearBtn'); await pg.click('#sheet')
        # 1. fraction: type numerator, move down into the denominator, then out to the right
        await typ('1/'); await typ('2'); await key('ArrowRight'); await typ('+x')
        ok('fraction: typing after leaving the denominator stays outside', await val() == '\\frac{1}{2}+x', await val())
        # 2. root and exponent nested in a fraction, Tab moves between the slots
        await setv(''); await typ('sqrt '); await typ('x^2'); await key('ArrowRight'); await key('ArrowRight'); await typ('+1')
        ok('root with exponent: cursor leaves the exponent then the root', await val() == '\\sqrt{x^{2}}+1', await val())
        # 3. backspace inside an empty denominator does not break the fraction into stray braces
        await setv(''); await typ('3/'); await key('Backspace')
        v = await val(); ok('backspace in an empty denominator keeps a valid structure', v.count('{') == v.count('}'), v)
        # 4. undo / redo walk the operations back and forward
        await setv(''); await typ('2x+1'); await key('Control+z')
        u = await val(); await key('Control+y'); r = await val()
        ok('undo removes the last step, redo brings it back', u != '2x+1' and r == '2x+1', (u, r))
        # 5. select all + delete empties the equation; undo restores it
        await key('Control+a'); await key('Backspace'); e = await val(); await key('Control+z')
        ok('select all + delete, then undo', e == '' and await val() == '2x+1', (e, await val()))
        # 6. Shift+Arrow selection and typing over it
        await setv('a+b'); await key('End'); await key('Shift+ArrowLeft'); await typ('c')
        ok('Shift+Arrow selects, typing replaces', await val() == 'a+c', await val())
        # 7. copy and paste LaTeX inside the editor
        await setv('\\frac{1}{2}'); await key('Control+a'); await key('Control+c'); await key('End'); await typ('+'); await key('Control+v'); await pg.wait_for_timeout(300)
        ok('copy/paste a fraction', await val() == '\\frac{1}{2}+\\frac{1}{2}', await val())
        # 8. context switch Arabic ↔ Latin keeps the mathematics (B-55)
        # the Arabic form must itself be valid: LaTeX names intact (\\begin{pmatrix}, not \\begin{pمأtriس}), Kuwaiti names د′ and جا
        for tex, arabic in [('\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}', '\\begin{pmatrix}١&٢\\\\٣&٤\\end{pmatrix}'),
                            ('\\begin{cases}x+y=5\\\\x-y=1\\end{cases}', '\\begin{cases}س+ص=٥\\\\س-ص=١\\end{cases}'),
                            ('\\left|x-3\\right|<5', '\\left|س-٣\\right|<٥'), ("f'(x)=\\sin^{2}x", "د'(س)=\\text{جا}^{٢}س")]:
            await setv(tex); await pg.click('#ctxSeg [data-v="1"]'); await pg.wait_for_timeout(150); a = await val()
            await pg.click('#ctxSeg [data-v="0"]'); await pg.wait_for_timeout(150)
            ok('context switch: Arabic form and round trip of ' + tex, a == arabic and await val() == tex, (a, await val()))
        # 9. deep nesting: a fraction inside a root inside an exponent renders and exports
        await setv('e^{\\sqrt{\\frac{1}{x}}}'); await pg.wait_for_timeout(200)
        ok('deep nesting kept as typed', await val() == 'e^{\\sqrt{\\frac{1}{x}}}', await val())
        # 10. B-57: a phone held sideways (734×343) folds the ribbon so the equation is on screen; the fold button unfolds it
        m = await (await b.new_context(viewport={'width': 734, 'height': 343}, has_touch=True, is_mobile=True)).new_page()
        await m.route('https://fonts.**/**', lambda r: r.abort()); await m.goto(F); await m.wait_for_timeout(1200)
        top = await m.evaluate("document.querySelector('#sheet').getBoundingClientRect().top")
        ok('sideways phone: ribbon folded, equation area on screen', await m.evaluate("!document.querySelector('#rpanel').offsetParent") and top < 343 - 40, top)
        await m.tap('#ribTog'); await m.wait_for_timeout(200)
        ok('fold button unfolds the ribbon and says so', await m.evaluate("!!document.querySelector('#rpanel').offsetParent&&document.querySelector('#ribTog').getAttribute('aria-expanded')==='true'"))
        await m.tap('#ribTog'); await m.tap('#rtabs [data-r="algebra"]'); await m.wait_for_timeout(200)
        ok('tapping a ribbon tab unfolds it', await m.evaluate("!!document.querySelector('#rpanel').offsetParent"))
        ok('no page errors', not errs, errs[:3])
        await b.close()
    n = sum(1 for _, c in results if c); print(f'{n}/{len(results)} passed'); sys.exit(0 if n == len(results) else 1)
asyncio.run(main())
