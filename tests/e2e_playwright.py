"""End-to-end check of the built app (dist-single/index.html) with Playwright + Chrome.
Run: python3 tests/e2e_playwright.py   (needs: pip install playwright; a Chrome/Chromium binary)"""
import asyncio,os,sys,json,zipfile,re
from playwright.async_api import async_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F='file://'+os.path.join(ROOT,'dist-single','index.html')
OUT=os.path.join(ROOT,'tests','out');os.makedirs(OUT,exist_ok=True)
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
results=[]
def ok(name,cond,info=''):results.append((name,bool(cond),info));print(('PASS ' if cond else 'FAIL ')+name+(' — '+str(info) if info else ''))
async def dl(pg,click):
    async with pg.expect_download(timeout=20000) as d: await click()
    v=await d.value;path=os.path.join(OUT,v.suggested_filename);await v.save_as(path);return path
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
        await ctx.grant_permissions(['clipboard-read','clipboard-write'])
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('https://fonts.**/**',lambda r:r.abort())
        await pg.goto(F);await pg.wait_for_timeout(1200)
        await pg.evaluate('localStorage.clear()');await pg.reload();await pg.wait_for_timeout(1200)
        val=lambda:pg.evaluate('window.__hms.eq().fx')
        # typing
        await pg.click('#clearBtn');await pg.click('#sheet')
        for k in ['3','/','4']: await pg.keyboard.type(k)
        ok('slash makes a fraction from the number before it',(await val())=='\\frac{3}{4}',await val())
        await pg.keyboard.press('ArrowLeft');await pg.keyboard.type('+');await pg.keyboard.type('س');await pg.keyboard.type('^');await pg.keyboard.type('2')
        ok('power typed with ^',(await val()).endswith('س^{2}'),await val())
        await pg.keyboard.press('ArrowLeft');await pg.keyboard.type('(');await pg.keyboard.type('5')
        ok('( opens stretchy brackets',r'\left(5\right)' in (await val()),await val())
        await pg.keyboard.press('Backspace');await pg.keyboard.press('Backspace')
        ok('backspace at start of brackets removes them',r'\left(' not in (await val()),await val())
        # shortcut + space
        await pg.keyboard.type('sqrt ');ok('typing shortcut "sqrt"+Space',r'\sqrt{}' in (await val()) and 'sqrt}' not in (await val()),await val())
        await pg.keyboard.type('9');await pg.keyboard.press('Tab')
        # ribbon gallery
        await pg.click('#rtabs [data-r=algebra]');await pg.click('#rpanel [data-gal=matrix]');await pg.wait_for_timeout(300)
        await pg.click('.gal [data-g="0"]');v=await val();ok('matrix from gallery',r'\begin{pmatrix}' in v,v)
        await pg.keyboard.type('1');await pg.keyboard.press('Tab');await pg.keyboard.type('2')
        await pg.wait_for_timeout(200);ok('matrix row/column tools appear',await pg.locator('[data-op=colAfter]').count()==1)
        await pg.click('[data-op=colAfter]');v=await val();ok('add column',v.count('&')==4,v)
        await pg.click('[data-op=rowBelow]');v=await val();ok('add row',v.count(r'\\')==2,v)
        await pg.screenshot(path=os.path.join(OUT,'matrix.png'))
        # calculus gallery + limits rendering
        await pg.click('#clearBtn');await pg.click('#rtabs [data-r=calc]');await pg.click('#rpanel [data-gal=integral]');await pg.click('.gal [data-g="1"]')
        ok('definite integral template',r'\int_{' in (await val()),await val())
        # keyboard search
        await pg.click('#clearBtn');await pg.fill('#kbq','جذر');await pg.wait_for_timeout(300)
        n=await pg.locator('#mkbKeys button').count();ok('symbol search finds roots',n>0,n)
        await pg.locator('#mkbKeys button').first.click();ok('insert from search',r'\sqrt' in (await val()),await val())
        # import LaTeX and MathML
        await pg.evaluate("window.__hms.run('importLatex')");await pg.fill('#imp',r'\frac{a}{b}+\sqrt[3]{x}');await pg.click('#go')
        ok('import LaTeX',(await val())==r'\frac{a}{b}+\sqrt[3]{x}',await val())
        await pg.evaluate("window.__hms.run('importLatex')");await pg.fill('#imp','<math dir="rtl"><mfrac><mn>١</mn><mn>٢</mn></mfrac><mo>+</mo><msup><mi>س</mi><mn>٢</mn></msup></math>');await pg.click('#go')
        ok('import MathML',r'\frac{١}{٢}' in (await val()) and 'س' in (await val()),await val())
        # exports
        for cmd,ext in [('exPng','.png'),('exJpg','.jpg'),('exSvg','.svg'),('exTex','.tex'),('exMathML','.mml'),('exHtml','.html'),('exJson','.json'),('exDocx','.docx')]:
            path=await dl(pg,lambda c=cmd:pg.evaluate(f"window.__hms.run('{c}')"));ok('export '+ext,path.endswith(ext) and os.path.getsize(path)>10,os.path.getsize(path))
        z=zipfile.ZipFile(os.path.join(OUT,'equation.docx'));doc=z.read('word/document.xml').decode();ok('Word file has editable equation (OMML)','<m:oMath>' in doc and '<m:f>' in doc)
        png=open(os.path.join(OUT,'equation.png'),'rb').read();ok('PNG carries the formula and 300 dpi',b'arabic-math-eq' in png and b'pHYs' in png)
        # reopen exported PNG and SVG
        await pg.click('#clearBtn');await pg.set_input_files('#fileEq',os.path.join(OUT,'equation.png'));await pg.wait_for_timeout(300)
        ok('reopen PNG equation',r'\frac{١}{٢}' in (await val()),await val())
        await pg.click('#clearBtn');await pg.set_input_files('#fileEq',os.path.join(OUT,'equation.svg'));await pg.wait_for_timeout(300)
        ok('reopen SVG equation',r'\frac{١}{٢}' in (await val()),await val())
        # direction & digits
        await pg.click('#pDir [data-v="0"]');v=await val();ok('switch to Latin converts letters',('x' in v) and 'س' not in v,v)
        await pg.click('#pDir [data-v="1"]');await pg.click('#pDig [data-v=w]');v=await val();ok('convert digits to 0-9','1' in v and '١' not in v,v)
        await pg.click('#pDig [data-v=h]')
        # worksheet
        await pg.fill('#fq','احسب:');await pg.click('#addBtn');await pg.click('#viewSeg [data-v=ws]');await pg.wait_for_timeout(500)
        n=await pg.locator('#items .row').count();ok('question added to worksheet',n==6,n)
        path=await dl(pg,lambda:pg.click('#exPdf'));ok('worksheet PDF',os.path.getsize(path)>20000,os.path.getsize(path))
        path=await dl(pg,lambda:pg.click('#exDocx'));d2=zipfile.ZipFile(path).read('word/document.xml').decode();ok('worksheet Word with editable equations',d2.count('<m:oMath>')>=6,d2.count('<m:oMath>'))
        await pg.screenshot(path=os.path.join(OUT,'worksheet.png'))
        await pg.click('#viewSeg [data-v=eq]')
        # library, projects
        await pg.click('#sheet');await pg.keyboard.type('7')
        await pg.evaluate("window.__hms.run('libSave')");ok('saved to library',await pg.locator('#sideBody .libi').count()>=1)
        await pg.click('#sideTabs [data-v=proj]');await pg.wait_for_timeout(1500);ok('project autosaved',await pg.locator('.proj').count()>=1)
        # language + theme
        await pg.click('#langSeg [data-v=en]');await pg.wait_for_timeout(200);ok('English interface',(await pg.evaluate('document.documentElement.dir'))=='ltr' and 'File' in await pg.inner_text('#menubar'))
        await pg.evaluate("window.__hms.run('theme')");await pg.wait_for_timeout(200);await pg.screenshot(path=os.path.join(OUT,'dark-en.png'))
        await pg.evaluate("window.__hms.run('theme')");await pg.click('#langSeg [data-v=ar]')
        # menus open
        await pg.click('#menubar [data-m="0"]');ok('File menu opens',await pg.locator('#pop button').count()>8);await pg.keyboard.press('Escape');await pg.mouse.click(700,500)
        # dialogs
        for c in ['settings','shortcuts','keysHelp','about','customMatrix']:
            await pg.evaluate(f"window.__hms.run('{c}')");await pg.wait_for_timeout(150);ok('dialog '+c,await pg.is_visible('#dlg'));await pg.click('#ov',position={'x':5,'y':5})
        # mobile
        m=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True)
        m.on('pageerror',lambda e:errs.append('M '+str(e)));await m.route('https://fonts.**/**',lambda r:r.abort())
        await m.goto(F);await m.wait_for_timeout(1200);w=await m.evaluate('document.documentElement.scrollWidth');ok('phone: no sideways scroll',w<=391,w)
        await m.screenshot(path=os.path.join(OUT,'phone.png'))
        ok('no script errors',not errs,errs[:3])
        await b.close()
    failed=[r for r in results if not r[1]]
    print(f'\n{len(results)-len(failed)}/{len(results)} passed')
    json.dump([{'test':n,'pass':p,'info':str(i)} for n,p,i in results],open(os.path.join(OUT,'results.json'),'w'),ensure_ascii=False,indent=1)
    sys.exit(1 if failed else 0)
asyncio.run(main())
