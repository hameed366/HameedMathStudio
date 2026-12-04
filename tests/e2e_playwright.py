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

        # ---------- document editor ----------
        await pg.click('#viewSeg [data-v=doc]');await pg.wait_for_timeout(500)
        ok('document shows sample equations',await pg.locator('#docBody .meq img').count()>=4)
        await pg.evaluate("""()=>{const b=document.querySelector('#docBody');b.focus();const r=document.createRange();r.selectNodeContents(b);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);}""")
        await pg.keyboard.press('Enter');await pg.keyboard.type('فقرة جديدة للاختبار')
        await pg.keyboard.down('Shift');
        for _ in range(4): await pg.keyboard.press('ArrowLeft' if False else 'Home')
        await pg.keyboard.up('Shift')
        await pg.click('#rpanel [data-d=bold]');ok('bold applied',await pg.locator('#docBody b, #docBody strong, #docBody span[style*="bold"], #docBody span[style*="700"]').count()>=1)
        await pg.keyboard.press('End');await pg.keyboard.press('Enter')
        await pg.evaluate("window.__hms.run('docTable')");await pg.click('#mp span[data-r="2"][data-c="3"]');await pg.wait_for_timeout(200)
        ok('table inserted',await pg.locator('#docBody table').count()==2)
        await pg.locator('#docBody table').nth(1).locator('td').first.click();await pg.wait_for_timeout(200)
        ok('table tools appear',await pg.locator('[data-to=colAfter]').count()==1)
        await pg.click('[data-to=colAfter]');ok('table column added',await pg.locator('#docBody table').nth(1).locator('tr').first.locator('th,td').count()==4)
        # equation into the document
        await pg.locator('#docBody p').last.click();await pg.keyboard.press('End')
        await pg.evaluate("window.__hms.run('docEqInline')");await pg.wait_for_timeout(300)
        for k in ['1','/','2']: await pg.keyboard.type(k)
        await pg.click('#docInline');await pg.wait_for_timeout(400)
        n=await pg.locator('#docBody .meq').count();ok('equation sent to document',n==5,n)
        await pg.locator('#docBody .meq').nth(0).dblclick();await pg.wait_for_timeout(300)
        ok('double-click opens the equation for editing',(await pg.evaluate("window.__hms.eq().fx"))=='٢س + ٣ = ٧')
        await pg.click('#sheet');await pg.keyboard.press('End');await pg.keyboard.type('0');await pg.click('#docInline');await pg.wait_for_timeout(300)
        ok('equation updated in place',(await pg.locator('#docBody .meq').nth(0).get_attribute('data-tex'))=='٢س + ٣ = ٧0')
        # objects
        await pg.evaluate("window.__hms.D.cmd('pagebreak')");await pg.evaluate("window.__hms.D.cmd('textbox')");await pg.evaluate("window.__hms.D.cmd('columns',2)")
        ok('page break, text box and columns',await pg.locator('#docBody .pb').count()==1 and await pg.locator('#docBody .tbox').count()==1 and await pg.locator('#docBody .cols').count()==1)
        await pg.set_input_files('#fileDocImg',os.path.join(OUT,'equation.png'));await pg.wait_for_timeout(600)
        ok('picture inserted',await pg.locator('#docBody img.dimg').count()==1)
        await pg.locator('#docBody img.dimg').click();await pg.wait_for_timeout(200);ok('picture properties',await pg.locator('#oW').count()==1)
        await pg.fill('#oW','30');await pg.dispatch_event('#oW','input');ok('picture resized',(await pg.locator('#docBody img.dimg').get_attribute('style')).find('30%')>=0)
        # find and replace
        await pg.evaluate("window.__hms.run('find')");await pg.fill('#fq1','تدريب');await pg.fill('#fq2','تمارين');await pg.click('#fa');await pg.wait_for_timeout(200)
        ok('replace all',(await pg.inner_text('#docBody')).find('تمارين')>=0);await pg.click('#ov',position={'x':5,'y':5})
        # page setup
        await pg.evaluate("window.__hms.run('pageSetup')");await pg.select_option('#ps_orient','l');await pg.fill('#ps_watermark','نسخة المعلم');await pg.click('#ok');await pg.wait_for_timeout(300)
        w=await pg.evaluate("document.querySelector('#docPage').getBoundingClientRect().width");ok('landscape page',w>1000,w)
        await pg.evaluate("window.__hms.run('pageSetup')");await pg.select_option('#ps_orient','p');await pg.click('#ok')
        # preview, PDF, Word
        await pg.evaluate("window.__hms.run('docPreview')");await pg.wait_for_timeout(800)
        n=await pg.locator('#prevPages .ppage').count();ok('print preview pages',n>=2,n);await pg.screenshot(path=os.path.join(OUT,'preview.png'))
        await pg.click('#prevClose')
        path=await dl(pg,lambda:pg.evaluate("window.__hms.run('docPdf')"));ok('document PDF',os.path.getsize(path)>30000,os.path.getsize(path))
        path=await dl(pg,lambda:pg.evaluate("window.__hms.run('docDocx')"))
        zx=zipfile.ZipFile(path);dx=zx.read('word/document.xml').decode()
        ok('document Word: editable equations',dx.count('<m:oMath')>=5,dx.count('<m:oMath'))
        ok('document Word: tables, page break, header/footer, picture','<w:tbl>' in dx and 'w:type="page"' in dx and 'word/footer1.xml' in zx.namelist() and any(n.startswith('word/media/') for n in zx.namelist()))
        await pg.screenshot(path=os.path.join(OUT,'document.png'))
        # import the exported Word file back
        await pg.evaluate("window.__hms.D.setDoc({html:'<p><br></p>'})")
        await pg.set_input_files('#fileDocx',path);await pg.wait_for_timeout(800)
        n=await pg.locator('#docBody .meq').count();ok('Word import keeps equations editable',n>=5,n)
        ok('Word import keeps tables',await pg.locator('#docBody table').count()>=2)
        await pg.click('#viewSeg [data-v=eq]')

        # ---------- geometry lab ----------
        await pg.click('#viewSeg [data-v=geo]');await pg.wait_for_timeout(500)
        G=lambda js:pg.evaluate(js)
        ok('sample triangle labels keep off the lines',(await G("window.__hms.GEO.crossings()"))==0,await G("window.__hms.GEO.crossings()"))
        await G("window.__hms.GEO.clearAll()")
        box=await pg.locator('#geoC').bounding_box();cx,cy=box['x']+box['width']/2,box['y']+box['height']/2
        await pg.click('#geoTools [data-t=segment]');await pg.mouse.click(cx-150,cy+60);await pg.mouse.click(cx+150,cy+60)
        ok('segment tool makes 2 points and a segment',(await G("window.__hms.GEO.getG().objs.map(o=>o.type).join(',')"))=='point,point,segment')
        await pg.click('#geoTools [data-t=polygon]');await pg.mouse.click(cx-100,cy-40);await pg.mouse.click(cx+60,cy-120);await pg.mouse.click(cx+120,cy-20);await pg.mouse.click(cx-100,cy-40)
        ok('polygon tool closes the shape',(await G("window.__hms.GEO.getG().objs.filter(o=>o.type==='polygon').length"))==1)
        await pg.click('#geoTools [data-t=mid]');await pg.mouse.click(cx-150,cy+60);await pg.mouse.click(cx+150,cy+60)
        mid0=await G("(()=>{const g=window.__hms.GEO.getG();const m=g.objs.find(o=>o.type==='mid');return m.id})()")
        await pg.click('#geoTools [data-t=select]');await pg.mouse.move(cx+150,cy+60);await pg.mouse.down();await pg.mouse.move(cx+250,cy+160,steps=6);await pg.mouse.up()
        moved=await G("window.__hms.GEO.getG().objs.find(o=>o.type==='point'&&o.x>2).x")
        ok('dragging a vertex moves it (and what depends on it)',moved>4,moved)
        # exact shapes
        await G("window.__hms.GEO.clearAll()");await pg.click('#gShapes');await pg.select_option('#sk','right');await pg.fill('#sf_a','4');await pg.fill('#sf_b','3');await pg.click('#ok');await pg.wait_for_timeout(300)
        hyp=await G("(()=>{const g=window.__hms.GEO.getG();const s=g.objs.filter(o=>o.type==='segment');window.__hms.GEO.select([s[1].id]);return window.__hms.GEO.info().len})()")
        ok('right triangle 3-4 drawn true: hypotenuse 5',abs(hyp-5)<1e-9,hyp)
        ang=await G("(()=>{const g=window.__hms.GEO.getG();const a=g.objs.filter(o=>o.type==='angle');window.__hms.GEO.select([a[0].id]);return window.__hms.GEO.info().deg})()")
        ok('its right angle measures 90°',abs(ang-90)<1e-9,ang)
        ok('shape labels keep off the lines',(await G("window.__hms.GEO.crossings()"))==0,await G("window.__hms.GEO.crossings()"))
        await pg.screenshot(path=os.path.join(OUT,'geo-right.png'))
        await pg.click('#gShapes');await pg.select_option('#sk','sss');await pg.fill('#sf_a','1');await pg.fill('#sf_b','1');await pg.fill('#sf_c','5');await pg.click('#ok');await pg.wait_for_timeout(200)
        ok('impossible measures are refused',(await G("window.__hms.GEO.getG().objs.filter(o=>o.type==='polygon').length"))==1)
        # coordinates + transformations
        await G("window.__hms.GEO.clearAll()");await pg.click('#gPts');await pg.fill('#cpt','أ(١، ٢) ب(٥، ٢) جـ(٣، ٥)');await pg.click('#ok');await pg.wait_for_timeout(300)
        ok('points by coordinates in the coordinate plane',(await G("window.__hms.GEO.getG().coord"))==True and (await G("window.__hms.GEO.getG().objs.filter(o=>o.type==='point').length"))==3)
        await G("(()=>{const g=window.__hms.GEO.getG();window.__hms.GEO.select([g.objs.find(o=>o.type==='polygon').id])})()")
        await pg.click('#gTf');await pg.select_option('#tk','reflect');await pg.select_option('#tax','x');await pg.click('#ok');await pg.wait_for_timeout(300)
        img=await G("(()=>{const g=window.__hms.GEO.getG();const t=g.objs.filter(o=>o.type==='tpoint');return t.map(o=>o.label).join(',')})()")
        ok('reflection makes primed image points',img.count("′")==3,img)
        await G("(()=>{const g=window.__hms.GEO.getG();const p=g.objs.filter(o=>o.type==='point');window.__hms.GEO.select([p[0].id,p[1].id])})()");await pg.wait_for_timeout(200)
        txt=await pg.inner_text('#sideR');ok('distance and midpoint of two points',('٤' in txt) and ('٣' in txt),txt[:80])
        await pg.click('#gTf');await pg.select_option('#tk','rotate');await pg.click('#ok');await pg.wait_for_timeout(200)
        ok('rotation of two points',(await G("window.__hms.GEO.getG().objs.filter(o=>o.type==='tpoint').length"))==5)
        await pg.screenshot(path=os.path.join(OUT,'geo-coord.png'))
        path=await dl(pg,lambda:pg.click('#gPng'));ok('geometry PNG',os.path.getsize(path)>5000)
        path=await dl(pg,lambda:pg.click('#gSvg'));ok('geometry SVG (vector)','<path' in open(path,encoding='utf8').read())
        await pg.click('#gDoc');await pg.wait_for_timeout(400);ok('figure inserted into the document',await pg.locator('#docBody img.dlab').count()==1)
        await pg.locator('#docBody img.dlab').dblclick();await pg.wait_for_timeout(400)
        ok('double-click reopens the figure in the lab',(await G("window.__hms.GEO.getG().objs.filter(o=>o.type==='tpoint').length"))==5 and await pg.is_visible('#geoView'))
        # ---------- graph lab ----------
        await pg.click('#viewSeg [data-v=plot]');await pg.wait_for_timeout(500)
        await pg.locator('#plotList [data-in="0"]').click();await pg.wait_for_timeout(300)
        ana=await pg.inner_text('#plotAna');ok('zeros of x²−4 found (±2)','٢−' in ana and '(٠ ،٢)' in ana,ana[:120])
        ok('minimum found at (0, −4)','٤−' in ana,'')
        await pg.fill('#anaA','0');await pg.dispatch_event('#anaA','change');await pg.fill('#anaB','2');await pg.dispatch_event('#anaB','change');await pg.wait_for_timeout(300)
        ana=await pg.inner_text('#plotAna');ok('area from 0 to 2 = −16/3','٥٫٣٣٣٣−' in ana,ana[-80:])
        await pg.fill('#anaTan','1');await pg.dispatch_event('#anaTan','change');await pg.wait_for_timeout(300);ok('tangent at x=1 is y = 2x − 5','ص = ٢س − ٥' in await pg.inner_text('#plotAna'),(await pg.inner_text('#plotAna'))[-120:])
        for i,src in enumerate(['س^٢ + ص^٢ = ٩','ص < س − ١','(٣ جتا t، ٢ جا t)','r = ٢ جتا(٣θ)','ص = أ س^٢']):
            await pg.locator(f'#plotList [data-in="{2+i}"]').fill(src);await pg.wait_for_timeout(150)
        bad=await pg.locator('#plotList .erow.bad').count();ok('implicit, inequality, parametric, polar and slider inputs understood',bad==0,bad)
        ok('slider created for أ',await pg.locator('#plotSliders [data-s="أ"]').count()==1)
        await pg.locator('#plotList [data-in="1"]').click();await pg.click('#anaTable');ok('table of values',await pg.locator('#tvt tr').count()>=8);await pg.click('#ov',position={'x':5,'y':5})
        await pg.screenshot(path=os.path.join(OUT,'plot.png'))
        path=await dl(pg,lambda:pg.click('#pSvg'));ok('graph SVG','<path' in open(path,encoding='utf8').read())
        await pg.click('#pDoc');await pg.wait_for_timeout(400);ok('graph inserted into the document',await pg.locator('#docBody img.dlab').count()==2)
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
