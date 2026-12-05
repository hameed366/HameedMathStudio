/* Equation popup: the visual editor with a touch-friendly key palette, opened from any text field.
   The teacher sees the equation as it will print; no LaTeX or $ signs. */
import {createEditor} from './visual-editor.js';
import {KEYS} from './catalog.js';
import {thumb} from '../core/render.js';
import {store} from '../core/store.js';
import {lang,t as tt} from '../i18n.js';
const tx=(a,e)=>lang==='ar'?a:e;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// the keys a teacher reaches for in exam questions, Kuwaiti book symbols first
const TABS=()=>{const ar=lang==='ar';return [
  ['num',tx('أرقام','Numbers'),ar?KEYS.h:KEYS.w],
  ['tpl',tx('كسر وأس وجذر','Fractions & powers'),['\\frac{|}{}','^{|}','\\sqrt{|}','\\sqrt[|]{}','_{|}','\\left(|\\right)','\\left\\vert |\\right\\vert ','\\overline{|}',ar?'\\frac{|}{} \\frac{}{}':'|\\frac{}{}','\\left[|\\right]','\\begin{cases} | \\\\  \\end{cases}','\\binom{|}{}']],
  ['let',tx('حروف','Letters'),ar?KEYS.ar:KEYS.en],
  ['sym',tx('رموز','Symbols'),['\\pi ','\\degree ','\\angle ','\\triangle ','\\perp ','\\parallel ','\\cong ','\\sim ','\\pm ','\\ne ','\\approx ','\\le ','\\ge ','\\infty ','\\in ','\\notin ','\\subset ','\\cup ','\\cap ','\\emptyset ','\\Rightarrow ','\\therefore ','\\%','\\cdot ']],
  ['gr',tx('يونانية','Greek'),KEYS.gr]].concat(Object.keys(store.get('hms-userglyphs',{})).length?[['uf',tx('رموز خطوطي','My symbol fonts'),Object.entries(store.get('hms-userglyphs',{})).flatMap(([f,cps])=>cps.map(c=>`\\fglyph{${f}}{${c.toString(16).toUpperCase()}} `))]]:[]);};
let open_=null;
export function openEqPopup(tex,cb,{rtl=lang==='ar'}={}){if(open_)open_.close();
  const st={fx:String(tex||''),fa:''},O=document.createElement('div');O.className='eqov';
  O.innerHTML=`<div class="eqpop" role="dialog" aria-modal="true" aria-label="${tx('معادلة','Equation')}">
    <div class="eqhead"><b>${tx('اكتب المعادلة','Write the equation')}</b><span style="flex:1"></span><button class="btn sm" data-a="cancel">${tx('إلغاء','Cancel')}</button><button class="btn sm pri" data-a="ok">${tx('تم','Done')}</button></div>
    <div class="eqsheet"><canvas class="eqcv"></canvas><textarea class="eqkb" inputmode="none" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="${tx('المعادلة','Equation')}"></textarea></div>
    <div class="eqtools"><button class="ib" data-a="undo" title="${tx('تراجع','Undo')}">↶</button><button class="ib" data-a="right" aria-label="→">→</button><button class="ib" data-a="up" aria-label="${tx('الخانة السابقة','Previous box')}">↑</button><button class="ib" data-a="down" aria-label="${tx('الخانة التالية (مثل المقام)','Next box (e.g. denominator)')}">↓</button><button class="ib" data-a="left" aria-label="←">←</button><button class="ib" data-a="bs" title="${tx('حذف','Delete')}">⌫</button>
      <span style="flex:1"></span><button class="btn sm" data-a="type">${tx('لوحة الجهاز','Device keyboard')}</button></div>
    <div class="eqtabs">${TABS().map(([k,l],i)=>`<button data-t="${k}" class="${i?'':'on'}">${esc(l)}</button>`).join('')}</div>
    <div class="eqkeys"></div></div>`;
  document.body.appendChild(O);
  const cv=O.querySelector('.eqcv'),kb=O.querySelector('.eqkb'),sheet=O.querySelector('.eqsheet');
  const ed=createEditor({canvas:cv,kb,sheet,get:f=>st[f]||'',set:(f,v)=>{st[f]=v;},rtl:()=>rtl,dig:()=>rtl?'h':'w',color:()=>'#111',zoom:()=>1,t:tt,dirUI:()=>rtl?'rtl':'ltr',
    shortcuts:()=>[],onChange:()=>{},onCaret:()=>{},onSubmit:()=>finish(true),onSuggest:()=>{},onFocus:()=>{}});
  ed.wire();ed.reset&&ed.reset();
  // keys never take the focus, so the caret stays where the teacher put it and the phone keyboard stays closed
  const keysEl=O.querySelector('.eqkeys');
  const showTab=k=>{O.querySelectorAll('.eqtabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===k));const list=TABS().find(t=>t[0]===k)[2];
    keysEl.classList.toggle('calc',k==='num');keysEl.innerHTML=list.map((t,i)=>`<button class="eqkey" data-i="${i}" aria-label="${esc(t.replace('|',''))}"></button>`).join('');
    keysEl.querySelectorAll('.eqkey').forEach(b=>{const t=list[+b.dataset.i];if(/^[^\\{}^_]{1,3}$/.test(t)){b.textContent=t;b.classList.add('txt');}else{const c=document.createElement('canvas');thumb(c,({'^{|}':'{}^{}','_{|}':'{}_{}'})[t]||t,rtl,{fs:18,maxW:90,maxH:42,minW:24,minH:24,dig:rtl?'h':'w',bg:'rgba(0,0,0,0)',pad:3,ph:true});b.appendChild(c);}
      b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=()=>{ed.insert(t);ed.draw();};});};
  O.querySelectorAll('.eqtabs button').forEach(b=>{b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=()=>showTab(b.dataset.t);});showTab('num');
  const act={undo:()=>ed.undo(),left:()=>ed.move(rtl?1:-1),right:()=>ed.move(rtl?-1:1),up:()=>ed.tab(-1),down:()=>ed.tab(1),bs:()=>ed.backspace(),type:()=>{kb.blur();kb.inputMode=kb.inputMode==='none'?'text':'none';O.querySelector('[data-a=type]').classList.toggle('on',kb.inputMode==='text');setTimeout(()=>kb.focus({preventScroll:true}),30);},ok:()=>finish(true),cancel:()=>finish(false)};
  O.querySelectorAll('[data-a]').forEach(b=>{if(b.dataset.a!=='type')b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=()=>{act[b.dataset.a]();if(!['ok','cancel'].includes(b.dataset.a))ed.draw();};});
  const onKey=e=>{if(e.key==='Escape'){e.preventDefault();finish(false);}};document.addEventListener('keydown',onKey,true);
  function finish(ok){document.removeEventListener('keydown',onKey,true);O.remove();open_=null;const v=st.fx.replace(/\\caret|\\sel[AB]/g,'').trim();if(ok)cb(v);}
  open_={close:()=>finish(false)};
  requestAnimationFrame(()=>{kb.focus({preventScroll:true});ed.draw();});
  return open_;}
