/* Hameed Math Studio Pro — application shell */
import {installErrorLog,runDiagnostics,reportText,backup,repair,errorLog,VERSION} from './core/diagnostics.js';
installErrorLog();   // record uncaught errors from the very start
import './fonts.css';
import './styles.css';
import {SYM_TABS,CONSTS,GREEK_TEX,MED,convertDir,setFonts} from './core/engine.js';
import {thumb,eqPng,eqJpg,eqSvg,readPng,readSvg} from './core/render.js';
import {toMathML,mathmlToLatex} from './core/mathml.js';
import {toOMML} from './core/omml.js';
import {envAt,envOp,matrixTex,convertDigits} from './core/tex-tools.js';
import {store,idb} from './core/store.js';
import {t,lang,setLang,apply,addStrings} from './i18n.js';
import {ic} from './ui/icons.js';
import {createEditor} from './editor/visual-editor.js';
import {GAL,RIBBON,LAWS,NAMES,DEFAULT_SHORTCUTS,KEYS} from './editor/catalog.js';
import {WS_HTML} from './worksheet/ws-view.js';
import * as W from './worksheet/worksheet.js';
import * as D from './doc/document.js';
import {docToDocx,docxToHtml} from './doc/docx.js';
import * as GEO from './lab/geo.js';
import * as PL from './lab/plot.js';
import * as SO from './lab/solids.js';
import * as SL from './lab/statlab.js';
import * as SX from './studio/studio.js';
import {mathLayout} from './core/engine.js';
import {median} from './math/stats.js';
import {parse as exprParse,compile as exprCompile} from './math/expr.js';
import {zeros as fZeros} from './math/analysis.js';
import {STR2} from './strings2.js';
addStrings(STR2);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- state ---------- */
const SAMPLE_EQ={fx:'\\frac{س + ١}{٢} = \\sqrt{١٦} + ٣^{٢}',fa:'',fq:'حل المعادلة:',rtl:true,dig:'h'};
let eq=Object.assign({},SAMPLE_EQ,store.get('hms-eq',{}));
let opt=Object.assign({pt:16,dpi:300,bg:'clear',color:'#111111'},store.get('hms-opt',{}));
Object.assign(MED.form,opt.forms||{});   // Arabic symbol shapes chosen by the teacher
let ui=Object.assign({view:'eq',rtab:'basic',side:'lib',showL:true,showR:true,kb:true,kbTab:'h',zoom:1,theme:'light',accent:'#c9a227',arFont:'Amiri',qat:['undo','redo','copyImg','exPng','exDocx','addWs']},store.get('hms-ui',{}));
let shortcuts=store.get('hms-shortcuts',null)||DEFAULT_SHORTCUTS.map(s=>[...s]);
let recent=store.get('hms-recent',[]),favs=store.get('hms-favs',[]),lib=store.get('hms-lib',[]),eqHistory=store.get('hms-eqhist',[]);
let labTarget=null,docTarget=null,editId=null,projectId=store.get('hms-proj',null),saveTimer=null,saveState='saved';
const saveEq=()=>{store.set('hms-eq',eq);queueProjectSave();},saveUi=()=>store.set('hms-ui',ui),saveOpt=()=>store.set('hms-opt',opt);

/* ---------- small helpers ---------- */
let toastT;function toast(m,ms=2400){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('show'),ms);}
let dlP=null;const dlCap=()=>dlP||(dlP=(window.claude&&window.claude.use?window.claude.use('downloads'):Promise.resolve(null)).catch(()=>null));
async function saveFile(name,blob){try{const d=await dlCap();if(d){await d.save({filename:name,data:blob});return;}}catch(e){if(e&&/declin|cancel|abort/i.test(String(e.code||e.message||e)))return;}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);}catch(e){toast(t('tFail'));}}
const copyText=async(s,msg)=>{try{await navigator.clipboard.writeText(s);toast(msg||t('tTex'));}catch(e){toast(t('tFail'));}};
const cur=()=>({tex:(ed.fid==='fa'?eq.fa:eq.fx).trim(),rtl:eq.rtl,dig:eq.dig});
const need=()=>{const c=cur();if(!c.tex){toast(t('tWrite'));return null;}return c;};
const fileBase=()=>'equation';

/* ---------- editor ---------- */
const ed=createEditor({canvas:$('#pv'),kb:$('#kb'),sheet:$('#sheet'),
  get:f=>eq[f]||'',set:(f,v)=>{eq[f]=v;},rtl:()=>eq.rtl,dig:()=>eq.dig,color:()=>opt.color,zoom:()=>ui.zoom,t,dirUI:()=>lang==='ar'?'rtl':'ltr',
  shortcuts:()=>shortcuts,onChange:()=>{saveEq();syncCode();renderProps(true);},onCaret:(c,n)=>status({c,n}),onSubmit:()=>addOrUpdate(),
  onPasteImage:f=>openEqFile(f),onPasteMathML:s=>importFormula(s),onSuggest:w=>suggestFor(w),onFocus:()=>{target='ve';}});
let target='ve';
function insertTex(tex,plain,label){if(ui.view==='doc'){startDocEq();}if(typeof tex==='function')tex=tex(eq.rtl);if(!tex.includes('|')&&/^\\begin\{[a-zA-Z]+\}/.test(tex))tex=tex.replace(/^(\\begin\{[a-zA-Z]+\})/,'$1|');
  if(target==='fq'){const F=$('#fq'),a=F.selectionStart??F.value.length;F.value=F.value.slice(0,a)+(plain||tex.replace('|',''))+F.value.slice(F.selectionEnd??a);eq.fq=F.value;saveEq();return;}
  ed.insert(tex);ed.focus();pushRecent(tex,label);}
function pushRecent(tex,label){recent=[{tex,label:label||''}].concat(recent.filter(r=>r.tex!==tex)).slice(0,30);store.set('hms-recent',recent);if(ui.kbTab==='recent')renderKb();}
function setDir(r,convert=true){if(r===eq.rtl)return;eq.rtl=r;
  // the keyboard follows: numbers and letters tabs switch to the matching set
  const swap={h:'w',w:'h',ar:'en',en:'ar'};if(swap[ui.kbTab]&&((r&&['w','en'].includes(ui.kbTab))||(!r&&['h','ar'].includes(ui.kbTab))))ui.kbTab=swap[ui.kbTab];if(convert){eq.fx=convertDir(eq.fx,r);eq.fa=convertDir(eq.fa,r);}if(!r)eq.dig='w';else if(eq.dig==='w'&&convert)eq.dig='h';saveEq();ed.reset();refreshAll();}
function setDig(d,convert){eq.dig=d;if(convert){eq.fx=convertDigits(eq.fx,d);eq.fa=convertDigits(eq.fa,d);ed.reset();}saveEq();refreshAll();}

/* ---------- commands: menus, ribbon and quick access share them ---------- */
const CMD={
  newProject:{ic:'newFile',run:()=>newProject()},openProject:{ic:'open',run:()=>$('#fileProj').click()},saveProject:{ic:'save',sc:'Ctrl+S',run:()=>exportProject()},
  importLatex:{ic:'fileIn',run:()=>importDialog()},importImg:{ic:'image',run:()=>$('#fileEq').click()},
  undo:{ic:'undo',sc:'Ctrl+Z',run:()=>ui.view==='ws'?W.wsUndo():ui.view==='doc'?D.cmd('undo'):ui.view==='geo'?GEO.undo():ed.undo()},redo:{ic:'redo',sc:'Ctrl+Y',run:()=>ui.view==='ws'?W.wsRedo():ui.view==='doc'?D.cmd('redo'):ui.view==='geo'?GEO.redo():ed.redo()},
  copyImg:{ic:'copy',run:()=>copyImage()},copyTex:{ic:'code',run:()=>{const c=need();if(c)copyText(ed.selection()||c.tex);}},copyMathML:{ic:'copyI',run:()=>{const c=need();if(c)copyText(toMathML(c.tex,c),t('tMathML'));}},
  paste:{ic:'paste',run:async()=>{try{const s=await navigator.clipboard.readText();if(s){ed.focus();s.trim().startsWith('<math')?importFormula(s):ed.insert(s);}}catch(e){toast(t('tPasteHint'));}}},
  selectAll:{ic:'grid',sc:'Ctrl+A',run:()=>{ed.focus();ed.selectAll();}},clearEq:{ic:'eraser',run:()=>clearFields()},
  zoomIn:{ic:'zoomIn',sc:'Ctrl+=',run:()=>setZoom(ui.zoom+.1)},zoomOut:{ic:'zoomOut',sc:'Ctrl+-',run:()=>setZoom(ui.zoom-.1)},zoomReset:{ic:'search',sc:'Ctrl+0',run:()=>setZoom(1)},
  fullscreen:{ic:'max',sc:'F11',run:()=>toggleFull()},focusMode:{ic:'focus',run:()=>{$('#app').classList.toggle('focus');ed.draw();}},
  toggleLeft:{ic:'panelL',run:()=>togglePanel('L')},toggleRight:{ic:'panelR',run:()=>togglePanel('R')},toggleKb:{ic:'keyboard',run:()=>{ui.kb=!ui.kb;saveUi();renderKb();}},
  theme:{ic:'moon',run:()=>{ui.theme=ui.theme==='dark'?'light':'dark';saveUi();applyTheme();}},
  settings:{ic:'settings',run:()=>settingsDialog()},diagnostics:{ic:'shield',run:()=>diagDialog()},shortcuts:{ic:'command',run:()=>shortcutsDialog()},keysHelp:{ic:'keyboard',run:()=>keysDialog()},about:{ic:'info',run:()=>aboutDialog()},
  exPng:{ic:'image',run:async()=>{const c=need();if(c)saveFile(fileBase()+'.png',(await eqPng(c,opt)).blob);}},
  exJpg:{ic:'image',run:async()=>{const c=need();if(c)saveFile(fileBase()+'.jpg',(await eqJpg(c,opt)).blob);}},
  exSvg:{ic:'pen',run:()=>{const c=need();if(c)saveFile(fileBase()+'.svg',new Blob([eqSvg(c,opt)],{type:'image/svg+xml'}));}},
  exTex:{ic:'code',run:()=>{const c=need();if(c)saveFile(fileBase()+'.tex',new Blob([c.tex],{type:'text/plain'}));}},
  exMathML:{ic:'code',run:()=>{const c=need();if(c)saveFile(fileBase()+'.mml',new Blob([toMathML(c.tex,c)],{type:'application/mathml+xml'}));}},
  exDocx:{ic:'text',run:()=>exportEqDocx()},
  exHtml:{ic:'text',run:()=>{const c=need();if(c)saveFile(fileBase()+'.html',new Blob([`<!DOCTYPE html><html lang="${c.rtl?'ar':'en'}" dir="${c.rtl?'rtl':'ltr'}"><meta charset="utf-8"><title>Equation</title><body style="font-size:28px">${toMathML(c.tex,c)}${eqSvg(c,{...opt,pt:20})}</body></html>`],{type:'text/html'}));}},
  exJson:{ic:'fileDown',run:()=>{const c=need();if(c)saveFile(fileBase()+'.json',new Blob([JSON.stringify({app:'hameed-math-studio',type:'equation',...c,answer:eq.fa,question:eq.fq},null,1)],{type:'application/json'}));}},
  addWs:{ic:'listPlus',sc:'Ctrl+Enter',run:()=>addOrUpdate()},
  openGeo:{ic:'pen',run:()=>setView('geo')},openPlot:{ic:'func',run:()=>setView('plot')},openSolid:{ic:'cube',run:()=>setView('solid')},openStats:{ic:'chart',run:()=>setView('stats')},openExam:{ic:'sheet',run:()=>setView('exam')},plotFromEq:{ic:'func',run:()=>{const c=need();if(c){setView('plot');PL.addFromTex(c.tex);}}},
  docPreview:{ic:'book',run:()=>{setView('doc');D.openPreview();}},docPdf:{ic:'fileDown',run:()=>docPdf()},docDocx:{ic:'text',run:()=>docDocx()},docPrint:{ic:'printer',run:()=>docPrint()},
  docImport:{ic:'fileIn',run:()=>$('#fileDocx').click()},docHtml:{ic:'code',run:()=>docHtml()},pageSetup:{ic:'settings',run:()=>pageSetupDialog()},find:{ic:'search',sc:'Ctrl+F',run:()=>findDialog()},
  docEqInline:{ic:'sigma',run:()=>startDocEq()},docTable:{ic:'grid3',run:()=>tableDialog()},docImage:{ic:'image',run:()=>$('#fileDocImg').click()},docDraw:{ic:'pen',run:()=>D.insertDrawing()},libSave:{ic:'star',run:()=>saveToLib()},
  customMatrix:{ic:'grid3',run:()=>matrixDialog()},
  dirAr:{ic:'alignR',run:()=>setDir(true)},dirEn:{ic:'alignL',run:()=>setDir(false)},digH:{ic:'hash',run:()=>setDig('h',true)},digP:{ic:'hash',run:()=>setDig('p',true)},digW:{ic:'hash',run:()=>setDig('w',true)}};
const MENUS=[['mFile',['newProject','openProject','saveProject','-','importLatex','importImg','docImport','-','docPreview','docPrint','docPdf','docDocx','docHtml','pageSetup','-','exPng','exJpg','exSvg','exDocx','exTex','exMathML','exHtml','exJson']],
  ['mEdit',['undo','redo','-','copyImg','copyTex','copyMathML','paste','-','selectAll','clearEq','find','-','libSave']],
  ['mView',['zoomIn','zoomOut','zoomReset','-','fullscreen','focusMode','toggleLeft','toggleRight','toggleKb','-','theme']],
  ['mInsert',['docEqInline','docTable','docImage','docDraw','-','openGeo','openPlot','openSolid','openStats','openExam','plotFromEq','-','customMatrix','addWs','-','dirAr','dirEn','digH','digP','digW']],
  ['mTools',['settings','diagnostics','shortcuts','keysHelp']],['mHelp',['keysHelp','diagnostics','about']]];
function run(id){const c=CMD[id];if(c)c.run();}
function popMenu(anchor,items){const p=$('#pop');p.innerHTML=items.map(id=>id==='-'?'<hr>':`<button data-c="${id}">${ic(CMD[id].ic,16)}<span>${t(id)}</span>${CMD[id].sc?`<kbd>${CMD[id].sc}</kbd>`:''}</button>`).join('');
  p.classList.remove('hidden');const r=anchor.getBoundingClientRect(),W=p.offsetWidth,H=p.offsetHeight;
  let x=lang==='ar'?r.right-W:r.left;x=Math.max(6,Math.min(innerWidth-W-6,x));let y=r.bottom+4;if(y+H>innerHeight-6)y=Math.max(6,innerHeight-H-6);p.style.left=x+'px';p.style.top=y+'px';
  p.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{closePop();run(b.dataset.c);});}
const closePop=()=>{closeMore();$('#pop').classList.add('hidden');$$('.menubar>button').forEach(b=>b.classList.remove('on'));$$('.gal').forEach(g=>g.remove());};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#pop,.gal,.menubar>button,.rbtn,#menuBtn,.mpop,.mmore'))closePop();});
function renderMenus(){$('#menubar').innerHTML=MENUS.map(([k],i)=>`<button data-m="${i}" role="menuitem">${t(k)}</button>`).join('');
  $$('#menubar>button').forEach(b=>b.onclick=()=>{const was=b.classList.contains('on');closePop();if(was)return;b.classList.add('on');popMenu(b,MENUS[+b.dataset.m][1]);});
  $('#menuBtn').innerHTML=ic('menu');$('#menuBtn').onclick=e=>popMenu(e.currentTarget,MENUS.flatMap(m=>m[1].concat('-')).slice(0,-1));
  morePop('hmQatPop','q').replaceChildren();$('#qat').innerHTML=ui.qat.filter(id=>CMD[id]).map((id,i)=>`<button data-c="${id}" data-qi="${i}" data-tt="${id}" ${CMD[id].sc?`data-sc="${CMD[id].sc}"`:''}>${ic(CMD[id].ic)}<span class="ql">${esc(t(id))}</span></button>`).join('');
  $$('#qat [data-c]').forEach(b=>b.onclick=()=>run(b.dataset.c));
  apply($('#qat'));fitSoon(fitHeader);}// QAT is rebuilt after the global apply() in refreshAll, so name its buttons here

/* ---------- adaptive toolbar | شريط أدوات متكيّف (B-48) ----------
   Ribbon groups and quick-access buttons are listed most-used first. When there is not enough room, the trailing ones
   move into a «المزيد» popover. The same DOM nodes move, so every handler, symbol, gallery and shortcut keeps working:
   nothing is removed, and putting them back is just moving them again. The popover never takes focus on pointer use,
   so the caret and the equation stay exactly where they were. */
const MODK=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent)?'⌘':'Ctrl';
const fitSoon=fn=>{cancelAnimationFrame(fn._r);fn._r=requestAnimationFrame(()=>fn());};
let moreOpen=null,moreBack=null;
function morePop(id,kind){let p=document.getElementById(id);if(p)return p;
  p=document.createElement('div');p.id=id;p.className='mpop '+kind+' hidden';p.setAttribute('role','group');document.body.appendChild(p);
  p.addEventListener('pointerdown',e=>{if(!e.target.closest('select,input,textarea,label'))e.preventDefault();});// keep caret / text selection
  p.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMore(true);return;}
    if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key)&&e.target.matches('button')){const bs=[...p.querySelectorAll('button:not([disabled])')],i=bs.indexOf(e.target);
      const fwd=e.key==='ArrowDown'||(e.key==='ArrowLeft'&&lang==='ar')||(e.key==='ArrowRight'&&lang!=='ar');
      const j=e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(fwd?1:-1)+bs.length)%bs.length;e.preventDefault();bs[j].focus();}});
  // a tool used from the popover closes it (gallery openers close it themselves through closePop)
  p.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.matches('[data-gal],[data-sym],[data-laws]'))return;setTimeout(()=>closeMore(false),0);});
  p.addEventListener('focusout',e=>{if(moreOpen===p&&e.relatedTarget&&!p.contains(e.relatedTarget)&&!e.relatedTarget.closest('.mmore,.gal,#dlg'))closeMore(false);});
  return p;}
function moreBtn(id,pop,cls,names){const b=document.createElement('button');b.type='button';b.id=id;b.className='mmore '+cls;
  b.setAttribute('aria-haspopup','true');b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',pop.id);
  b.title=`${t('more')}: ${names.join('، ')}`+(cls==='rbtn'?` (${MODK}+.)`:'');b.setAttribute('aria-label',`${t('more')}: ${names.join(lang==='ar'?'، ':', ')}`);
  b.innerHTML=`${ic('more',cls==='rbtn'?22:18)}<span>${esc(t('more'))}</span>`;pop.setAttribute('aria-label',t('moreOf'));
  b.addEventListener('pointerdown',e=>e.preventDefault());
  b.onclick=e=>{if(moreOpen===pop){closeMore(true);return;}openMore(b,pop,e.detail===0);};return b;}
function openMore(btn,pop,kbd){closePop();moreBack=document.activeElement;pop.classList.remove('hidden');moreOpen=pop;btn.setAttribute('aria-expanded','true');
  const r=btn.getBoundingClientRect(),W=pop.offsetWidth,H=pop.offsetHeight;let x=lang==='ar'?r.right-W:r.left;x=Math.max(6,Math.min(innerWidth-W-6,x));
  let y=r.bottom+4;if(y+H>innerHeight-6)y=Math.max(6,r.top-H-4);pop.style.left=x+'px';pop.style.top=y+'px';
  if(kbd){const f=pop.querySelector('button,select,input');f&&f.focus();}}
function closeMore(toBtn){if(!moreOpen)return;const p=moreOpen;moreOpen=null;p.classList.add('hidden');
  const b=document.querySelector(`[aria-controls="${p.id}"]`);if(b){b.setAttribute('aria-expanded','false');if(toBtn)b.focus();}
  else if(toBtn&&moreBack&&moreBack.isConnected)moreBack.focus({preventScroll:true});}
function fitRibbon(){const P=$('#rpanel');if(!P)return;const M=morePop('hmRibPop','r');if(moreOpen===M)closeMore(false);
  P.querySelector('.rmore-g')?.remove();
  const all=[...P.querySelectorAll(':scope>.rgroup[data-gi]'),...M.querySelectorAll('.rgroup[data-gi]')].sort((a,b)=>a.dataset.gi-b.dataset.gi);
  all.forEach(g=>P.appendChild(g));P._w=P.clientWidth;
  if(!P.clientWidth||P.scrollWidth<=P.clientWidth+1)return;
  const wrap=document.createElement('div');wrap.className='rgroup rmore-g';wrap.innerHTML='<div class="gbody"></div><div class="glabel" aria-hidden="true">&nbsp;</div>';P.appendChild(wrap);
  const mb=moreBtn('hmRibMore',M,'rbtn',[]);wrap.querySelector('.gbody').appendChild(mb);// reserve the button's room first
  for(let i=all.length-1;i>0&&P.scrollWidth>P.clientWidth+1;i--)M.prepend(all[i]);
  const names=[...M.querySelectorAll('.rgroup')].map(g=>g.getAttribute('aria-label'));
  if(!names.length){wrap.remove();return;}
  mb.replaceWith(moreBtn('hmRibMore',M,'rbtn',names));}
function fitHeader(){const T=$('.titlebar'),Q=$('#qat');if(!T||!Q)return;const M=morePop('hmQatPop','q');if(moreOpen===M)closeMore(false);
  T.classList.remove('compact');$('#hmQatMore')?.remove();
  [...Q.querySelectorAll(':scope>[data-qi]'),...M.querySelectorAll('[data-qi]')].sort((a,b)=>a.dataset.qi-b.dataset.qi).forEach(b=>Q.appendChild(b));
  if(innerWidth<=760||T.scrollWidth<=T.clientWidth+1)return;// phones: the menu button already holds every command
  T.classList.add('compact');// 1) the six menus fold into the menu button (all items, same order)
  if(T.scrollWidth<=T.clientWidth+1)return;
  const bs=[...Q.querySelectorAll(':scope>[data-qi]')],mb=moreBtn('hmQatMore',M,'qbtn',[]);Q.appendChild(mb);// reserve the button's room first
  for(let i=bs.length-1;i>=0&&T.scrollWidth>T.clientWidth+1;i--)M.prepend(bs[i]);// 2) trailing quick-access buttons go to «المزيد»
  const names=[...M.querySelectorAll('[data-qi]')].map(b=>t(b.dataset.c));if(!names.length){mb.remove();return;}
  mb.replaceWith(moreBtn('hmQatMore',M,'qbtn',names));}
addEventListener('resize',()=>{applyRibFold();fitSoon(fitHeader);const P=$('#rpanel');if(P&&P.clientWidth!==P._w)fitSoon(fitRibbon);});
document.fonts&&document.fonts.ready.then(()=>{fitSoon(fitHeader);fitSoon(fitRibbon);});
// the ribbon can be hidden (lab views) and shown again at a new width
new ResizeObserver(()=>{const P=$('#rpanel');if(P&&P.clientWidth!==P._w)fitSoon(fitRibbon);}).observe(document.getElementById('rpanel'));

/* ---------- ribbon ---------- */
function galItems(key){return GAL[key].map(([tex,ar,en])=>({tex,label:lang==='ar'?ar:en}));}
function symItems(tabName){const tab=SYM_TABS.find(s=>s[0]===tabName);if(!tab)return [];
  if(tabName==='الثوابت')return CONSTS.map(c=>({tex:c[2],label:c[1],plain:c[3]}));
  return tab[1].filter(it=>it[1]!=='@chem').map(it=>({tex:it[1]!=null?it[1]:'\\'+GREEK_TEX[it[0]]+' ',label:it[0],plain:it[2]}));}
function lawItems(){return LAWS.map(l=>({tex:eq.rtl?l[2]:l[3],label:lang==='ar'?l[0]:l[1]}));}
function openGallery(anchor,title,items,extra){const r=anchor.getBoundingClientRect();closePop();/* measure first: the anchor may sit in the «المزيد» popover that closePop hides */const g=document.createElement('div');g.className='gal';
  g.innerHTML=`<h4>${esc(title)}</h4><div class="galg">${items.map((it,i)=>`<button data-g="${i}" title="${esc(it.label)}"><canvas></canvas><span>${esc(it.label)}</span></button>`).join('')}</div>${extra?`<div class="acts" style="margin-top:8px">${extra}</div>`:''}`;
  document.body.appendChild(g);g.querySelectorAll('[data-g]').forEach(b=>{const it=items[+b.dataset.g],tex=typeof it.tex==='function'?it.tex(eq.rtl):it.tex;
    thumb(b.querySelector('canvas'),tex,eq.rtl,{fs:18,maxW:150,minW:60,minH:34,dig:eq.dig,ph:true});b.onclick=()=>{closePop();insertTex(it.tex,it.plain,it.label);};});
  g.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{closePop();run(b.dataset.c);});
  const W=g.offsetWidth,H=g.offsetHeight;let x=lang==='ar'?r.right-W:r.left;x=Math.max(6,Math.min(innerWidth-W-6,x));let y=r.bottom+4;if(y+H>innerHeight-6)y=Math.max(6,r.top-H-4);
  g.style.left=x+'px';g.style.top=y+'px';}
const rb=(id,label,thumbTex,attrs='')=>`<button class="rbtn" ${attrs} data-tt-text="${esc(label)}" title="${esc(label)}">${thumbTex!=null?`<canvas data-th="${esc(thumbTex)}"></canvas>`:''}<span>${esc(label)}</span>${attrs.includes('data-gal')||attrs.includes('data-sym')||attrs.includes('data-laws')?`<span class="dd">${ic('chev',12)}</span>`:''}</button>`;
const cb=(id,big=true)=>`<button class="rbtn${big?'':' sm'}" data-c="${id}" title="${esc(t(id))}${CMD[id].sc?` (${CMD[id].sc})`:''}">${ic(CMD[id].ic,big?22:16)}<span>${esc(t(id))}</span></button>`;
/* the ribbon can fold to its tabs so the equation gets the screen (B-57: on a phone held sideways the editing area was not visible at all).
   ui.ribMin: true/false is the teacher's choice; unset = folded only on short screens (height ≤ 500 px). A tab tap always unfolds it. */
const ribFolded=()=>ui.ribMin!=null?ui.ribMin:innerHeight<=500;
function applyRibFold(){const f=ribFolded(),sh=$('.shell');if(sh)sh.classList.toggle('ribmin',f);const b=$('#ribTog');if(b){b.setAttribute('aria-expanded',String(!f));const l=t(f?'ribShow':'ribHide');b.title=l;b.setAttribute('aria-label',l);b.classList.toggle('flip',!f);}}
function renderRibbon(){$('#rtabs').innerHTML=RIBBON.map(r=>`<button data-r="${r.id}" class="${r.id===ui.rtab?'on':''}" role="tab">${lang==='ar'?r.ar:r.en}</button>`).join('');$('#ribTog').innerHTML=ic('chev',18);   // the fold button sits beside the tab list, not in it (a tab list holds only tabs)
  $$('#rtabs [data-r]').forEach(b=>b.onclick=()=>{ui.rtab=b.dataset.r;if(ribFolded())ui.ribMin=false;saveUi();renderRibbon();});
  $('#ribTog').onclick=()=>{ui.ribMin=!ribFolded();saveUi();applyRibFold();fitSoon(fitRibbon);};applyRibFold();
  const R=RIBBON.find(r=>r.id===ui.rtab)||RIBBON[0];let h='';
  let gi=0;const grp=(label,body)=>`<div class="rgroup" data-gi="${gi++}" role="group" aria-label="${esc(label)}"><div class="gbody">${body}</div><div class="glabel">${esc(label)}</div></div>`;
  if(R.id==='home'){
    h+=grp(t('clipboardG'),`${cb('copyImg')}<div class="rcol">${cb('copyTex',false)}${cb('copyMathML',false)}${cb('paste',false)}</div>`);
    h+=grp(t('historyG'),`${cb('undo')}${cb('redo')}`);
    h+=grp(t('dirG'),`<button class="rbtn${eq.rtl?' on':''}" data-c="dirAr"><canvas data-th="س^{٢} + \\sqrt{ص}" data-rtl="1"></canvas><span>${t('dirAr')}</span></button><button class="rbtn${!eq.rtl?' on':''}" data-c="dirEn"><canvas data-th="x^{2} + \\sqrt{y}" data-rtl="0"></canvas><span>${t('dirEn')}</span></button>`);
    h+=grp(t('digG'),`<div class="rcol">${cb('digH',false)}${cb('digP',false)}${cb('digW',false)}</div>`);
    h+=grp(t('wsG'),`${cb('addWs')}${cb('libSave')}`);
    h+=grp(t('optsG'),`${cb('toggleKb')}${cb('settings')}`);}
  else if(R.id==='doc'){const bb=(c,label,icn,extra='')=>`<button class="rbtn sm" data-d="${c}" title="${esc(label)}" ${extra}>${icn}<span>${esc(label)}</span></button>`;
    const tb=(c,label,glyph,arg='')=>`<button class="rbtn sm" data-d="${c}" data-a="${arg}" title="${esc(label)}"><b style="font:600 15px Georgia,serif;min-width:16px">${glyph}</b></button>`;
    h+=grp(t('fontG'),`<div class="rcol"><select class="rsel" id="dFont">${DOC_FONTS().map(f=>`<option>${f}</option>`).join('')}</select><select class="rsel" id="dSize">${[9,10,11,12,13,14,16,18,20,24,28,32,40].map(n=>`<option ${n===12?'selected':''}>${n}</option>`).join('')}</select>
      <div style="display:flex;gap:2px">${tb('bold',t('bold'),'B')}${tb('italic',t('italic'),'<i>I</i>')}${tb('underline',t('underline'),'<u>U</u>')}${tb('strikeThrough',t('strike'),'<s>S</s>')}${tb('superscript',t('sup'),'x²')}${tb('subscript',t('sub'),'x₂')}
      <label class="rbtn sm colorbtn" title="${t('textColor')}"><b style="color:#c62828">A</b><input type="color" id="dColor" value="#c62828"></label><label class="rbtn sm colorbtn" title="${t('highlight')}"><b style="background:#ffe680;padding:0 3px">ab</b><input type="color" id="dHl" value="#ffe680"></label>${tb('removeFormat',t('clearFmt'),'⌫')}</div></div>`);
    h+=grp(t('paraG'),`<div class="rcol"><select class="rsel" id="dBlock"><option value="p">${t('stNormal')}</option><option value="h1">${t('stH1')}</option><option value="h2">${t('stH2')}</option><option value="h3">${t('stH3')}</option><option value="blockquote">${t('stNote')}</option></select>
      <div style="display:flex;gap:2px">${tb('align',t('alRight'),'⇥','right')}${tb('align',t('alCenter'),'≡','center')}${tb('align',t('alLeft'),'⇤','left')}${tb('align',t('alJust'),'☰','justify')}${tb('insertOrderedList',t('olist'),'١.')}${tb('insertUnorderedList',t('ulist'),'•')}</div>
      <div style="display:flex;gap:2px">${tb('dir',t('pRtl'),'ع←','rtl')}${tb('dir',t('pLtr'),'→A','ltr')}${tb('indent',t('indent'),'⇲')}${tb('outdent',t('outdent'),'⇱')}<select class="rsel" id="dLh" title="${t('lineSp')}"><option value="">↕</option><option>1</option><option>1.3</option><option>1.6</option><option>2</option></select></div></div>`);
    h+=grp(t('insertG'),`${cb('docEqInline')}${cb('docTable')}<div class="rcol">${bb('img',t('docImage'),ic('image',15))}${bb('draw',t('docDraw'),ic('pen',15))}${bb('textbox',t('tbox'),ic('type',15))}</div><div class="rcol">${bb('cols2',t('cols2'),ic('cols',15))}${bb('pagebreak',t('pagebreak'),ic('fileDown',15))}${bb('hr',t('hline'),'—')}</div>`);
    h+=grp(t('pageG'),`${cb('pageSetup')}${cb('find')}`);
    h+=grp(t('fileG'),`${cb('docPreview')}<div class="rcol">${cb('docPdf',false)}${cb('docDocx',false)}${cb('docPrint',false)}</div><div class="rcol">${cb('docImport',false)}${cb('docHtml',false)}</div>`);}
  else if(R.groups){for(const [key,ar,en] of R.groups){const items=GAL[key];const first=typeof items[0][0]==='function'?items[0][0](eq.rtl):items[0][0];
      const small=items.slice(1,4).map(([tx,a,e],i)=>`<button class="rbtn sm" data-q="${key}:${i+1}" title="${esc(lang==='ar'?a:e)}"><canvas data-th="${esc(typeof tx==='function'?tx(eq.rtl):tx)}" data-sm="1"></canvas></button>`).join('');
      h+=grp(lang==='ar'?ar:en,`${rb(key,lang==='ar'?ar:en,first,`data-gal="${key}"`)}<div class="rcol">${small}</div>${key==='matrix'?cb('customMatrix'):''}`);}}
  else if(R.id==='symbols'){const tabs=[['يوناني','αβγ'],['علاقات وأسهم','\\Rightarrow '],['مجموعات ومنطق','\\cup '],['دوال وتفاضل','\\int '],['هندسة','\\angle '],['فيزياء','\\lambda '],['كيمياء','\\rightleftharpoons '],['العناصر','\\text{Fe}'],['الثوابت','\\hbar ']];
    h+=grp(t('symbols'),tabs.map(([n,s])=>rb(n,lang==='ar'?n:STR2.tabEn[n],s,`data-sym="${esc(n)}"`)).join(''));
    h+=grp(t('formulas'),rb('laws',t('formulas'),eq.rtl?'م = \\pi نق^{٢}':'A = \\pi r^{2}','data-laws="1"'));}
  else if(R.id==='export'){h+=grp(t('imageG'),`${cb('exPng')}${cb('exJpg')}${cb('exSvg')}${cb('copyImg')}`);h+=grp(t('wordG'),`${cb('exDocx')}${cb('copyMathML')}`);
    h+=grp(t('dataG'),`${cb('exTex')}${cb('exMathML')}${cb('exHtml')}${cb('exJson')}`);}
  closeMore();morePop('hmRibPop','r').replaceChildren();$('#rpanel').innerHTML=h;// groups parked in «المزيد» belong to the old panel
  $$('#rpanel canvas[data-th]').forEach(c=>{const r=c.dataset.rtl!=null?c.dataset.rtl==='1':eq.rtl;thumb(c,c.dataset.th,r,{fs:c.dataset.sm?15:21,maxW:c.dataset.sm?64:92,maxH:c.dataset.sm?24:44,minW:c.dataset.sm?34:50,minH:c.dataset.sm?24:36,dig:r?eq.dig:'w',bg:'',color:getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()||'#111',ph:true,pad:3});});
  $$('#rpanel [data-c]').forEach(b=>b.onclick=()=>run(b.dataset.c));
  if(R.id==='doc'){$$('#rpanel button').forEach(b=>b.addEventListener('pointerdown',e=>e.preventDefault()));
    $$('#rpanel [data-d]').forEach(b=>b.onclick=()=>{const c=b.dataset.d,a=b.dataset.a;ensureDoc();
      if(c==='img')return $('#fileDocImg').click();if(c==='draw')return D.insertDrawing();if(c==='cols2')return D.cmd('columns',2);D.cmd(c,a||undefined);});
    const sel=(id,fn)=>{const el=$('#'+id);if(el)el.onchange=e=>{ensureDoc();fn(e.target.value);};};
    sel('dFont',v=>D.cmd('font',v));sel('dSize',v=>D.cmd('size',v));sel('dBlock',v=>D.cmd('block',v));sel('dLh',v=>v&&D.cmd('spacing',v));
    $('#dColor').oninput=e=>{ensureDoc();D.cmd('color',e.target.value);};$('#dHl').oninput=e=>{ensureDoc();D.cmd('highlight',e.target.value);};}
  $$('#rpanel [data-gal]').forEach(b=>b.onclick=()=>{const k=b.dataset.gal,g=RIBBON.find(r=>r.groups&&r.groups.some(x=>x[0]===k)).groups.find(x=>x[0]===k);openGallery(b,lang==='ar'?g[1]:g[2],galItems(k),k==='matrix'?`<button class="btn sm" data-c="customMatrix">${t('customMatrix')}</button>`:'');});
  $$('#rpanel [data-q]').forEach(b=>b.onclick=()=>{const [k,i]=b.dataset.q.split(':'),it=GAL[k][+i];insertTex(it[0],null,lang==='ar'?it[1]:it[2]);});
  $$('#rpanel [data-sym]').forEach(b=>b.onclick=()=>openGallery(b,b.textContent.trim(),symItems(b.dataset.sym)));
  $$('#rpanel [data-laws]').forEach(b=>b.onclick=()=>openGallery(b,t('formulas'),lawItems()));
  fitRibbon();}

/* ---------- on-screen keyboard ---------- */
let kbEditFav=false;
const KB_TABS_ALL=[['h','kH'],['w','kW'],['ar','kAr'],['en','kEn'],['gr','kGr'],['sym','kSym'],['tpl','kTpl'],['ufont','kUFont'],['recent','kbRecent'],['fav','kbFav']];
let KB_TABS=KB_TABS_ALL;
const userGlyphKeys=()=>{const ug=store.get('hms-userglyphs',{}),names=Object.keys(ug);if(!names.includes(ui.ufont))ui.ufont=names.find(n=>/root|جذور|symbol|رموز/i.test(n))||names[0];const f=ui.ufont;return (ug[f]||[]).map(c=>({tex:`\\fglyph{${f}}{${c.toString(16).toUpperCase()}} `,label:f+' U+'+c.toString(16).toUpperCase()}));};
function allSymbols(){const out=[];for(const k in GAL)for(const [tex,ar,en] of GAL[k])out.push({tex,label:ar+' '+en});
  for(const tb of SYM_TABS){if(!tb[1])continue;for(const it of tb[1]){if(it[1]==='@chem')continue;const tex=it[1]!=null?it[1]:'\\'+GREEK_TEX[it[0]]+' ';out.push({tex,label:it[0]+' '+(NAMES[it[0]]||'')+' '+(GREEK_TEX[it[0]]||'')+' '+tb[0]});}}
  for(const c of CONSTS)out.push({tex:c[2],label:c[0]+' '+c[1]});for(const l of LAWS)out.push({tex:eq.rtl?l[2]:l[3],label:l[0]+' '+l[1]});return out;}
function renderKb(){KB_TABS=Object.keys(store.get('hms-userglyphs',{})).length?KB_TABS_ALL:KB_TABS_ALL.filter(k=>k[0]!=='ufont');if(ui.kbTab==='ufont'&&KB_TABS!==KB_TABS_ALL)ui.kbTab=eq.rtl?'h':'w';const K=$('#mkb');K.classList.toggle('hidden',!ui.kb);$('#kbBtn').classList.toggle('on',ui.kb);if(!ui.kb)return;
  const q=($('#kbq')&&$('#kbq').value)||'';
  K.innerHTML=`<div class="mkb-top"><div class="mkb-tabs">${KB_TABS.map(([k,l])=>`<button data-k="${k}" class="${k===ui.kbTab&&!q?'on':''}">${t(l)}</button>`).join('')}</div>
    <input id="kbq" type="search" dir="auto" value="${esc(q)}" placeholder="${esc(t('kbSearch'))}" aria-label="${esc(t('search'))}"><button class="ib${kbEditFav?' on':''}" id="kbFavBtn" title="${esc(t('kbFavEdit'))}">${ic('star',16)}</button></div>
    <div class="mkb-keys" id="mkbKeys"></div>`;
  let keys;if(q.trim()){const w=q.trim().toLowerCase();keys=allSymbols().filter(s=>(s.label+' '+s.tex).toLowerCase().includes(w)).slice(0,60);}
  else if(ui.kbTab==='recent')keys=recent.map(r=>({tex:r.tex,label:r.label}));
  else if(ui.kbTab==='fav')keys=favs.map(f=>({tex:f,label:''}));
  else if(ui.kbTab==='ufont')keys=userGlyphKeys();
  else keys=(KEYS[ui.kbTab]||[]).map(k=>({tex:k.length===1&&/[α-ωΑ-Ω]/.test(k)?'\\'+GREEK_TEX[k]+' ':k,label:k}));
  const box=$('#mkbKeys');
  if(ui.kbTab==='ufont'&&!q.trim()){const ch=document.createElement('div');ch.className='ufchips';ch.innerHTML=Object.keys(store.get('hms-userglyphs',{})).map(f=>`<button data-uf="${esc(f)}" class="${f===ui.ufont?'on':''}" style="font-family:'${esc(f)}',inherit">${esc(f)}</button>`).join('');box.before(ch);
    ch.querySelectorAll('[data-uf]').forEach(b=>b.onclick=()=>{ui.ufont=b.dataset.uf;saveUi();renderKb();});}
  box.innerHTML=keys.length?keys.map((k,i)=>`<button data-x="${i}" class="${favs.includes(k.tex)?'fav':''}" title="${esc(k.label||k.tex)}"><canvas></canvas></button>`).join(''):`<p class="empty">${t(ui.kbTab==='fav'?'kbFavEmpty':'libEmpty')}</p>`;
  box.querySelectorAll('[data-x]').forEach(b=>{const k=keys[+b.dataset.x];thumb(b.querySelector('canvas'),typeof k.tex==='function'?k.tex(eq.rtl):k.tex,eq.rtl,{fs:17,maxW:110,maxH:40,minW:30,minH:26,dig:ui.kbTab==='w'?'w':eq.dig,bg:'',ph:true,pad:2});
    b.addEventListener('pointerdown',e=>e.preventDefault());
    b.onclick=()=>{if(kbEditFav){favs=favs.includes(k.tex)?favs.filter(f=>f!==k.tex):favs.concat(k.tex);store.set('hms-favs',favs);b.classList.toggle('fav');return;}insertTex(k.tex,null,k.label);};});
  $$('#mkb [data-k]').forEach(b=>b.onclick=()=>{ui.kbTab=b.dataset.k;saveUi();$('#kbq').value='';renderKb();});
  $('#kbq').oninput=()=>{const pos=$('#kbq').selectionStart;renderKb();const n=$('#kbq');n.focus();try{n.setSelectionRange(pos,pos);}catch(e){}};
  $('#kbFavBtn').onclick=()=>{kbEditFav=!kbEditFav;K.classList.toggle('editfav',kbEditFav);renderKb();if(kbEditFav)toast(t('kbFavEdit'),3000);};
  K.classList.toggle('editfav',kbEditFav);}
// suggestions while typing letters in the equation
function suggestFor(w){const S=$('#suggest');if(!w||w.length<2){S.classList.add('hidden');return;}const lw=w.toLowerCase();
  const hits=[];for(const [trig,tex] of shortcuts)if(trig.toLowerCase().startsWith(lw)&&hits.length<6)hits.push({tex,label:trig});
  for(const s of allSymbols()){if(hits.length>=8)break;if(s.label.toLowerCase().split(/\s+/).some(x=>x.startsWith(lw))&&!hits.some(h=>h.tex===s.tex))hits.push({tex:s.tex,label:s.label.split(' ')[0]});}
  if(!hits.length){S.classList.add('hidden');return;}
  S.innerHTML=`<span>${t('suggest')}</span>`+hits.map((h,i)=>`<button data-s="${i}"><canvas></canvas><small>${esc(h.label)}</small></button>`).join('');S.classList.remove('hidden');
  S.querySelectorAll('[data-s]').forEach(b=>{const h=hits[+b.dataset.s];thumb(b.querySelector('canvas'),typeof h.tex==='function'?h.tex(eq.rtl):h.tex,eq.rtl,{fs:14,maxW:70,minW:22,minH:20,dig:eq.dig,bg:'',ph:true,pad:2});
    b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=()=>{ed.replaceWord(typeof h.tex==='function'?h.tex(eq.rtl):h.tex);S.classList.add('hidden');ed.focus();};});}

/* ---------- side panel: library, recent equations, projects ---------- */
function renderSide(){$$('#sideTabs button').forEach(b=>{b.classList.toggle('on',b.dataset.v===ui.side);b.onclick=()=>{ui.side=b.dataset.v;saveUi();renderSide();};});
  const B=$('#sideBody');
  if(ui.side==='lib'||ui.side==='recent'){const list=ui.side==='lib'?lib:eqHistory;
    B.innerHTML=(ui.side==='lib'?`<button class="btn sm" id="libAdd">${ic('star',16)}${t('libSave')}</button><input class="lsearch" id="libQ" type="search" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" style="border:1px solid var(--line);background:var(--soft);border-radius:9px;padding:6px 10px;font-size:16px">`:'')+
      (list.length?list.map((e,i)=>`<div class="libw" data-w="${i}"><button class="libi" data-i2="${i}" title="${esc(e.tex)}"><canvas></canvas></button><button class="x" data-d="${i}" aria-label="${esc(t('remove'))}">${ic('x',14)}</button></div>`).join(''):`<p class="empty">${t('libEmpty')}</p>`);
    B.querySelectorAll('[data-i2]').forEach(b=>{const e=list[+b.dataset.i2];thumb(b.querySelector('canvas'),e.tex,e.rtl,{fs:17,maxW:220,dig:e.dig,minW:200});
      b.onclick=()=>{if(!!e.rtl!==eq.rtl)setDir(!!e.rtl,false);if(e.dig)eq.dig=e.dig;ed.focus();ed.insert(e.tex);};});
    B.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{list.splice(+b.dataset.d,1);store.set(ui.side==='lib'?'hms-lib':'hms-eqhist',list);renderSide();});
    if($('#libAdd'))$('#libAdd').onclick=()=>saveToLib();
    if($('#libQ'))$('#libQ').oninput=e=>{const q=e.target.value.toLowerCase();B.querySelectorAll('.libw').forEach(w=>{const it=list[+w.dataset.w];w.classList.toggle('hidden',!!q&&!it.tex.toLowerCase().includes(q));});};}
  else projectsPanel(B);}
function saveToLib(){const c=need();if(!c)return;lib=[{...c}].concat(lib.filter(e=>!(e.tex===c.tex&&!!e.rtl===c.rtl))).slice(0,500);store.set('hms-lib',lib);toast(t('tSaved'));if(ui.side==='lib')renderSide();}
function rememberEq(){const c=cur();if(!c.tex)return;eqHistory=[{...c}].concat(eqHistory.filter(e=>e.tex!==c.tex)).slice(0,60);store.set('hms-eqhist',eqHistory);}
async function projectsPanel(B){const list=(await idb.all('projects')).sort((a,b)=>b.updated-a.updated);
  B.innerHTML=`<div class="acts"><button class="btn sm" id="pNew">${ic('plus',16)}${t('projNew')}</button><button class="btn sm" id="pOpen">${ic('open',16)}${t('openProject')}</button></div>`+
    (list.length?list.map(p=>`<div class="proj${p.id===projectId?' on':''}" data-p="${p.id}"><b data-open="${p.id}" title="${esc(p.name)}">${esc(p.name)}</b><small>${new Date(p.updated).toLocaleDateString(lang==='ar'?'ar-KW':'en-GB')}</small><button data-ren="${p.id}" title="${t('projRename')}">${ic('pencil',15)}</button><button data-dup="${p.id}" title="${t('projDup')}">${ic('copy',15)}</button><button data-del="${p.id}" title="${t('projDel')}">${ic('trash',15)}</button></div>`).join(''):`<p class="empty">${t('noProjects')}</p>`);
  $('#pNew').onclick=()=>newProject();$('#pOpen').onclick=()=>$('#fileProj').click();
  B.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{openProject(b.dataset.open);if(narrow())closeSides();});
  B.querySelectorAll('[data-ren]').forEach(b=>b.onclick=()=>renameDialog(b.dataset.ren));
  B.querySelectorAll('[data-dup]').forEach(b=>b.onclick=async()=>{const p=await idb.get('projects',b.dataset.dup);if(!p)return;await idb.put('projects',{...p,id:uid(),name:p.name+' ('+t('projDup')+')',updated:Date.now()});renderSide();});
  B.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>confirmDialog(t('projDelQ'),async()=>{await idb.del('projects',b.dataset.del);if(projectId===b.dataset.del){projectId=null;store.set('hms-proj',null);}renderSide();}));}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const snapshot=()=>({eq:{...eq},ws:W.getWs(),doc:D.getDoc(),geo:GEO.getGeo(),plot:PL.getPlot(),solid:SO.getSolids(),stats:SL.getStats(),exam:SX.getExam()});
function queueProjectSave(){saveState='pending';status();clearTimeout(saveTimer);saveTimer=setTimeout(saveProjectNow,800);}
async function saveProjectNow(){if(!projectId){projectId=uid();store.set('hms-proj',projectId);}
  const old=await idb.get('projects',projectId),name=old?old.name:(W.getWs().title||t('projUntitled'));
  const ok=await idb.put('projects',{id:projectId,name,updated:Date.now(),...snapshot(),app:'hameed-math-studio',v:1});saveState=ok?'saved':'local';status();if(ui.side==='proj')renderSide();}
async function newProject(){await saveProjectNow();projectId=uid();store.set('hms-proj',projectId);eq={...SAMPLE_EQ,fx:'',fq:''};W.setWs({...W.SAMPLE(),sample:false,items:[],title:''});D.setDoc({html:'<p><br></p>'});
  await idb.put('projects',{id:projectId,name:t('projUntitled'),updated:Date.now(),...snapshot()});ed.reset();refreshAll();renderSide();}
async function openProject(id){await saveProjectNow();const p=await idb.get('projects',id);if(!p)return;loadSnapshot(p);projectId=id;store.set('hms-proj',id);renderSide();}
function loadSnapshot(p){if(p.eq)eq=Object.assign({},SAMPLE_EQ,p.eq);if(p.ws&&Array.isArray(p.ws.items))W.setWs(p.ws);D.setDoc(p.doc||{html:'<p><br></p>'});if(p.geo)GEO.setGeo(p.geo);if(p.plot)PL.setPlot(p.plot);if(p.solid)SO.setSolids(p.solid);if(p.stats)SL.setStats(p.stats);if(p.exam)SX.setExam(p.exam);store.set('hms-eq',eq);ed.reset();refreshAll();}
function exportProject(){saveFile((W.getWs().title||'project').replace(/[\\/:*?"<>|#&']/g,' ').trim()+'.hms.json',new Blob([JSON.stringify({app:'hameed-math-studio',v:1,...snapshot()},null,1)],{type:'application/json'}));}

/* ---------- properties panel ---------- */
function renderProps(light){if(ui.view==='doc'){if(!light)renderDocProps();return;}if(ui.view==='geo'){renderGeoProps();return;}if(ui.view==='plot'){renderPlotProps();return;}if(ui.view==='solid'||ui.view==='stats'||ui.view==='exam'){renderLabProps(ui.view);return;}const P=$('#sideR'),E=envAt(ed.fid==='fa'?eq.fa:eq.fx,ed.caret);
  if(light&&P.dataset.env===String(!!E)){syncCode();return;}P.dataset.env=String(!!E);
  const seg=(id,opts,val)=>`<span class="seg" id="${id}">${opts.map(([v,k])=>`<button data-v="${v}" class="${String(val)===String(v)?'on':''}">${t(k)}</button>`).join('')}</span>`;
  P.innerHTML=`<h2 style="margin:0;font-size:15px;display:flex;gap:6px;align-items:center">${ic('settings',16)}${t('props')}</h2>
  <div class="pcard"><h3>${t('direction')}</h3>${seg('pDir',[['1','dirAr'],['0','dirEn']],eq.rtl?'1':'0')}</div>
  <div class="pcard"><h3>${t('digits')}</h3>${seg('pDig',[['h','digH'],['p','digP'],['w','digW']],eq.dig)}<label class="chk" style="min-height:30px"><input type="checkbox" id="pDigConv" checked><span style="font-size:12.5px">${t('convertDigits')}</span></label></div>
  ${E?`<div class="pcard"><h3>${ic('grid3',15)}${t('matrixOps')}</h3><div class="acts">${['rowAbove','rowBelow','colBefore','colAfter','delRow','delCol'].map(o=>`<button class="btn sm" data-op="${o}">${t(o)}</button>`).join('')}</div></div>`:''}
  <div class="pcard"><h3>${t('size')}</h3><select id="pPt" aria-label="${esc(t('size'))}" class="fld" style="border:1px solid var(--line);background:var(--soft);border-radius:9px;padding:6px;font-size:15px">${[10,11,12,14,16,18,20,24,28,32,40,48].map(n=>`<option ${n===opt.pt?'selected':''}>${n}</option>`).join('')}</select></div>
  <div class="pcard"><h3>${t('color')}</h3><div class="swatches" id="pCol">${['#111111','#0f2347','#1d3fa8','#c62828','#1b7f3a','#7a4f01'].map(c=>`<button data-c="${c}" style="background:${c}" class="${c===opt.color?'on':''}" aria-label="${c}"></button>`).join('')}<input type="color" id="pColC" aria-label="${esc(t('color'))}" value="${opt.color}" style="width:34px;height:30px;border:0;background:none;padding:0"></div></div>
  <div class="pcard"><h3>${t('bg')}</h3>${seg('pBg',[['clear','clearBg'],['white','white']],opt.bg)}</div>
  <div class="pcard"><h3>${t('dpi')}</h3>${seg('pDpi',[[150,'d150'],[300,'d300'],[600,'d600']],opt.dpi)}</div>
  <div class="pcard"><h3>${ic('code',15)}${t('code')}</h3><textarea class="tex" id="cfx" rows="3" spellcheck="false" aria-label="LaTeX">${esc(eq.fx)}</textarea><textarea class="tex" id="cfa" rows="2" spellcheck="false" aria-label="LaTeX answer" placeholder="${esc(t('fAns'))}">${esc(eq.fa)}</textarea></div>
  <div class="pcard"><h3>${t('mathmlPrev')}</h3><div class="mmlprev" id="mml" dir="${eq.rtl?'rtl':'ltr'}"></div><p class="note">${t('mmlNote')}</p></div>`;
  P.querySelectorAll('#pDir button').forEach(b=>b.onclick=()=>setDir(b.dataset.v==='1'));
  P.querySelectorAll('#pDig button').forEach(b=>b.onclick=()=>setDig(b.dataset.v,$('#pDigConv').checked));
  P.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{const tex=ed.fid==='fa'?eq.fa:eq.fx,r=envOp(tex,ed.caret,b.dataset.op);if(r){ed.setValue(r.tex);ed.setCaret(r.caret);renderProps();}});
  $('#pPt').onchange=e=>{opt.pt=+e.target.value;saveOpt();};
  P.querySelectorAll('#pCol [data-c]').forEach(b=>b.onclick=()=>{opt.color=b.dataset.c;saveOpt();renderProps();ed.draw();});$('#pColC').oninput=e=>{opt.color=e.target.value;saveOpt();ed.draw();};
  P.querySelectorAll('#pBg button').forEach(b=>b.onclick=()=>{opt.bg=b.dataset.v;saveOpt();renderProps();});
  P.querySelectorAll('#pDpi button').forEach(b=>b.onclick=()=>{opt.dpi=+b.dataset.v;saveOpt();renderProps();});
  const codeIn=(id,f)=>{$('#'+id).oninput=e=>{eq[f]=e.target.value;saveEq();ed.setField(f);ed.refresh();syncMML();};$('#'+id).onfocus=()=>{target='code';};};codeIn('cfx','fx');codeIn('cfa','fa');
  syncMML();}
/* floating bar for the selected picture/drawing/equation in the document — on phones and tablets the properties panel is hidden (bug B-40) */
function objBar(){let B=$('#objBar');const o=ui.view==='doc'&&narrow()?D.selected():null;if(!o){if(B)B.remove();return;}
  if(!B){B=document.createElement('div');B.id='objBar';B.className='objbar';document.body.appendChild(B);}
  const isEq=o.classList.contains('meq'),isLab=o.classList.contains('dlab'),b=(a,label,inner)=>`<button data-ob="${a}" title="${esc(label)}" aria-label="${esc(label)}">${inner}</button>`;
  B.innerHTML=(isEq?b('edit',t('edit'),ic('pencil',18)):
    b('right',t('alRight'),'⇥')+b('center',t('alCenter'),'↔')+b('left',t('alLeft'),'⇤')+b('smaller',t('objSmaller'),'−')+b('bigger',t('objBigger'),'+')+(isLab?b('lab',t('objEditLab'),ic('pencil',18)):''))+
    b('up',t('objUp'),ic('up',18))+b('down',t('objDown'),ic('down',18))+b('del',t('remove'),ic('trash',18));
  B.querySelectorAll('[data-ob]').forEach(x=>x.onclick=e=>{e.preventDefault();const a=x.dataset.ob,w=parseFloat(o.style.width)||50;
    if(a==='edit')editDocEq(o);else if(a==='lab')editLab(o);else if(a==='del')D.objOp('delete');else if(a==='up')D.objOp('move',-1);else if(a==='down')D.objOp('move',1);
    else if(a==='smaller')D.objOp('width',Math.max(10,w-10));else if(a==='bigger')D.objOp('width',Math.min(100,w+10));else D.objOp('float',a);});}
function renderDocProps(){objBar();const P=$('#sideR'),o=D.selected(),s=D.getDoc().setup,st=D.stats();P.dataset.env='doc';
  let h=`<h2 style="margin:0;font-size:15px;display:flex;gap:6px;align-items:center">${ic('settings',16)}${t('props')}</h2>`;
  if(o){const isEq=o.classList.contains('meq');h+=`<div class="pcard"><h3>${t(isEq?'objEq':o.classList.contains('tbox')?'tbox':'objImg')}</h3>`;
    if(isEq)h+=`<div class="acts"><button class="btn sm pri" id="oEdit">${ic('pencil',15)}${t('edit')}</button></div><span class="seg" id="oMode"><button data-v="inline" class="${o.dataset.mode!=='block'?'on':''}">${t('inlineM')}</button><button data-v="block" class="${o.dataset.mode==='block'?'on':''}">${t('blockM')}</button></span>
      <label class="fld">${t('size')}<select id="oPt">${['',10,11,12,14,16,18,20,24,28,32].map(n=>`<option value="${n}" ${String(o.dataset.pt||'')===String(n)?'selected':''}>${n||t('auto')}</option>`).join('')}</select></label>`;
    else h+=`<label class="fld">${t('width')} <input type="range" id="oW" min="10" max="100" value="${parseFloat(o.style.width)||50}"></label><span class="seg" id="oF"><button data-v="right">${t('alRight')}</button><button data-v="center">${t('alCenter')}</button><button data-v="left">${t('alLeft')}</button><button data-v="none">${t('inlineM')}</button></span>`;
    h+=`<button class="btn sm dng" id="oDel">${ic('trash',15)}${t('remove')}</button></div>`;}
  if(D.tableAtCaret())h+=`<div class="pcard"><h3>${ic('grid3',15)}${t('tableG')}</h3><div class="acts">${['rowAbove','rowBelow','colBefore','colAfter','delRow','delCol','header','delTable'].map(x=>`<button class="btn sm" data-to="${x}">${t('t_'+x)}</button>`).join('')}</div></div>`;
  h+=`<div class="pcard"><h3>${t('pageG')}</h3><p class="note">${s.paper} · ${t(s.orient==='l'?'landscape':'portrait')} · ${t('margins')} ${s.mt}/${s.mr}/${s.mb}/${s.ml} mm</p><button class="btn sm" id="oSetup">${ic('settings',15)}${t('pageSetup')}</button></div>
    <div class="pcard"><h3>${t('statsG')}</h3><p class="note">${t('words')}: ${st.words} · ${t('pagesW')}: ≈${st.pages}</p></div>
    <div class="pcard"><h3>${t('wordEqG')}</h3><p class="note">${t('wordEqHint')}</p></div>`;
  P.innerHTML=h;const g=id=>P.querySelector('#'+id);
  if(g('oEdit'))g('oEdit').onclick=()=>editDocEq(o);if(g('oDel'))g('oDel').onclick=()=>{D.objOp('delete');renderDocProps();};
  P.querySelectorAll('#oMode button').forEach(b=>b.onclick=()=>D.objOp('mode',b.dataset.v));if(g('oPt'))g('oPt').onchange=e=>D.objOp('pt',e.target.value);
  if(g('oW'))g('oW').oninput=e=>D.objOp('width',e.target.value);P.querySelectorAll('#oF button').forEach(b=>b.onclick=()=>D.objOp('float',b.dataset.v));
  P.querySelectorAll('[data-to]').forEach(b=>{b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=()=>{D.cmd('tableOp',b.dataset.to);renderDocProps();};});
  g('oSetup').onclick=()=>pageSetupDialog();}
function renderGeoProps(){const P=$('#sideR'),sel=GEO.selection(),inf=GEO.info(),G=GEO.getG();P.dataset.env='geo';
  let h=`<h2 style="margin:0;font-size:15px;display:flex;gap:6px;align-items:center">${ic('settings',16)}${t('props')}</h2>`;
  const row=(k,v)=>`<div class="anarow" style="grid-template-columns:110px 1fr"><b>${k}</b><span dir="ltr" class="mn">${v}</span></div>`;
  if(inf.dist!=null)h+=`<div class="pcard"><h3>${esc(inf.names.join(' ، '))}</h3>${row(t('distW'),GEO.fmt(inf.dist,3))}${row(t('midW'),GEO.fmtP(inf.mid[0],inf.mid[1]))}${row(t('slopeW'),isFinite(inf.slope)?GEO.fmt(inf.slope,3):t('undefW'))}</div>`;
  if(inf.pt)h+=`<div class="pcard"><h3>${t('coordsW')}</h3><p class="note" style="font-size:15px"><span dir="ltr" class="mn">${GEO.fmtP(inf.pt[0],inf.pt[1])}</span></p></div>`;
  if(inf.len!=null)h+=`<div class="pcard">${row(t('lengthW'),GEO.fmt(inf.len,3))}</div>`;if(inf.deg!=null)h+=`<div class="pcard">${row(t('angleW'),GEO.fmt(inf.deg,2)+'°')}</div>`;
  if(inf.area!=null)h+=`<div class="pcard">${inf.r!=null?row(t('radiusW'),GEO.fmt(inf.r,3)):''}${row(t('areaW'),GEO.fmt(inf.area,3))}${row(t('perW'),GEO.fmt(inf.per,3))}</div>`;
  if(sel.length){const o=sel[0],ty=o.type,isP=['point','mid','foot','inter','tpoint','ppoint'].includes(ty);
    h+=`<div class="pcard"><h3>${t('styleW')}</h3><div class="swatches" id="gCol">${['#14203a','#0f2347','#1d3fa8','#c62828','#1b7f3a','#7a4f01','#c9a227'].map(c=>`<button data-c="${c}" style="background:${c}" class="${c===o.color?'on':''}"></button>`).join('')}</div>
      ${!isP&&ty!=='text'?`<label class="fld">${t('widthW')}<input type="range" id="gW" min="1" max="6" step=".5" value="${o.w||2}"></label><label class="chk" style="min-height:30px"><input type="checkbox" id="gDash" ${o.dash?'checked':''}>${t('dashW')}</label>`:''}
      ${['polygon','sector'].includes(ty)||['circle','circleR','compass'].includes(ty)?`<label class="fld">${t('fillW')}<span class="swatches" id="gFill">${['none','#c9a227','#1d3fa8','#c62828','#1b7f3a','#7b1fa2'].map(c=>`<button data-c="${c}" style="background:${c==='none'?'#fff':c}" class="${(o.fill||'none')===c?'on':''}">${c==='none'?'∅':''}</button>`).join('')}</span></label><label class="fld">${t('opacityW')}<input type="range" id="gOp" min="0" max="1" step=".05" value="${o.op??.12}"></label>`:''}
      ${ty==='segment'?`<label class="fld">${t('ticksW')}<span class="seg" id="gTicks">${[0,1,2,3].map(n=>`<button data-v="${n}" class="${(o.ticks||0)===n?'on':''}">${n?'|'.repeat(n):'—'}</button>`).join('')}</span></label><label class="fld">${t('arrowsW')}<span class="seg" id="gArrows">${[0,1,2].map(n=>`<button data-v="${n}" class="${(o.arrows||0)===n?'on':''}">${n?'›'.repeat(n):'—'}</button>`).join('')}</span></label><label class="chk" style="min-height:30px"><input type="checkbox" id="gLen" ${o.showLen?'checked':''}>${t('showLenW')}</label><label class="fld">${t('lenTextW')}<input id="gLenT" dir="auto" value="${esc(o.lenText||'')}" placeholder="${esc(t('autoW'))}"></label>`:''}
      ${ty==='angle'?`<label class="fld">${t('arcsW')}<span class="seg" id="gMarks">${[1,2,3].map(n=>`<button data-v="${n}" class="${(o.marks||1)===n?'on':''}">${n}</button>`).join('')}</span></label><label class="chk" style="min-height:30px"><input type="checkbox" id="gVal" ${o.showVal?'checked':''}>${t('showValW')}</label>`:''}
      ${isP?`<label class="fld">${t('labelW')}<input id="gLab" dir="auto" value="${esc(o.label||'')}"></label><div class="acts"><label class="chk" style="min-height:30px"><input type="checkbox" id="gHideL" ${o.hideLabel?'checked':''}>${t('hideLabelW')}</label><button class="btn sm" id="gResetL">${t('resetLabelW')}</button></div>`:''}
      <div class="acts"><button class="btn sm" id="gFront">${t('frontW')}</button><button class="btn sm" id="gBack">${t('backW')}</button>${sel.length>1?`<button class="btn sm" id="gGroup">${t('groupW')}</button>`:''}${o.g?`<button class="btn sm" id="gUngroup">${t('ungroupW')}</button>`:''}<button class="btn sm dng" id="gDel">${ic('trash',15)}${t('remove')}</button></div></div>`;}
  else h+=`<div class="pcard"><p class="note">${t('geoNoSel')}</p></div>`;
  h+=`<div class="pcard"><h3>${t('figOpts')}</h3><label class="fld">${t('namesW')}<span class="seg" id="gAr"><button data-v="1" class="${G.ar!==false?'on':''}">أ ب جـ ٣</button><button data-v="0" class="${G.ar===false?'on':''}">A B C 3</button></span></label>
    <label class="fld">${t('unitW')}<select id="gUnit">${['سم','م','mm',''].map(u=>`<option value="${u}" ${G.unit===u?'selected':''}>${u||t('noneW')}</option>`).join('')}</select></label>
    ${G.coord?`<label class="chk" style="min-height:30px"><input type="checkbox" id="gShowC" ${G.showCoords?'checked':''}>${t('showCoordsW')}</label><button class="btn sm" id="gRange">${t('rangeW')}</button>`:''}<button class="btn sm dng" id="gClear">${t('clearFig')}</button></div>`;
  P.innerHTML=h;const g=id=>P.querySelector('#'+id),on=(id,ev,fn)=>{const e=g(id);if(e)e[ev]=fn;};
  P.querySelectorAll('#gCol [data-c]').forEach(b=>b.onclick=()=>{GEO.styleSel('color',b.dataset.c);renderGeoProps();});
  on('gW','onchange',e=>GEO.styleSel('w',+e.target.value));on('gDash','onchange',e=>GEO.styleSel('dash',e.target.checked));
  P.querySelectorAll('#gFill [data-c]').forEach(b=>b.onclick=()=>{GEO.styleSel('fill',b.dataset.c);renderGeoProps();});on('gOp','onchange',e=>GEO.styleSel('op',+e.target.value));
  P.querySelectorAll('#gTicks button').forEach(b=>b.onclick=()=>{GEO.styleSel('ticks',+b.dataset.v);renderGeoProps();});P.querySelectorAll('#gArrows button').forEach(b=>b.onclick=()=>{GEO.styleSel('arrows',+b.dataset.v);renderGeoProps();});
  on('gLen','onchange',e=>GEO.styleSel('showLen',e.target.checked));on('gLenT','onchange',e=>GEO.styleSel('lenText',e.target.value));
  P.querySelectorAll('#gMarks button').forEach(b=>b.onclick=()=>{GEO.styleSel('marks',+b.dataset.v);renderGeoProps();});on('gVal','onchange',e=>GEO.styleSel('showVal',e.target.checked));
  on('gLab','onchange',e=>GEO.styleSel('label',e.target.value));on('gHideL','onchange',e=>GEO.styleSel('hideLabel',e.target.checked));on('gResetL','onclick',()=>GEO.styleSel('resetLabel'));
  on('gFront','onclick',()=>GEO.styleSel('front'));on('gBack','onclick',()=>GEO.styleSel('back'));on('gGroup','onclick',()=>{GEO.styleSel('group');renderGeoProps();});on('gUngroup','onclick',()=>{GEO.styleSel('ungroup');renderGeoProps();});
  on('gDel','onclick',()=>{GEO.styleSel('delete');renderGeoProps();});
  P.querySelectorAll('#gAr button').forEach(b=>b.onclick=()=>{GEO.setOpt('ar',b.dataset.v==='1');renderGeoProps();});on('gUnit','onchange',e=>GEO.setOpt('unit',e.target.value));
  on('gShowC','onchange',e=>GEO.setOpt('showCoords',e.target.checked));on('gRange','onclick',()=>rangeDialog());on('gClear','onclick',()=>confirmDialog(t('clearFigQ'),()=>{GEO.clearAll();renderGeoProps();}));}
function renderPlotProps(){const P=$('#sideR');P.dataset.env='plot';P.innerHTML=`<h2 style="margin:0;font-size:15px;display:flex;gap:6px;align-items:center">${ic('func',16)}${t('tabPlot')}</h2><div class="pcard"><p class="note">${t('plotSideHint')}</p></div>
  <div class="pcard"><button class="btn sm" id="pFromEq">${ic('sigma',15)}${t('plotFromEq')}</button><button class="btn sm" id="pPins">${t('clearPins')}</button></div>`;
  $('#pFromEq').onclick=()=>{const c=cur();if(c.tex)PL.addFromTex(c.tex);else toast(t('tWrite'));};$('#pPins').onclick=()=>PL.clearPins();}
// figures travel to the document (and come back for editing) and to the worksheet
function syncLabBtns(){['gDoc','pDoc','sDoc','stDoc'].forEach(id=>{const b=$('#'+id);if(b)b.textContent=t(labTarget&&labTarget.img&&labTarget.img.isConnected?'docUpdate':'toDoc');});}
const LABS={geo:()=>[GEO,GEO.getGeo,GEO.setGeo],plot:()=>[PL,PL.getPlot,PL.setPlot],solid:()=>[SO,SO.getSolids,SO.setSolids],stats:()=>[SL,SL.getStats,SL.setStats]};
// a lab canvas that is not on screen has no size: its picture would be empty, so nothing is sent
const emptyFig=c=>{if(c&&c.width&&c.height)return false;toast(t('figEmptyCanvas'));return true;};
function labToDoc(kind){const [L,get]=LABS[kind](),c=L.toCanvas(2);if(emptyFig(c))return;const src=c.toDataURL('image/png'),state=get();
  if(labTarget&&labTarget.img&&labTarget.img.isConnected&&labTarget.kind===kind){D.updateLab(labTarget.img,src,state);labTarget=null;setView('doc');toast(t('docSentFig'));return;}
  labTarget=null;setView('doc');D.cmd('labimg',{kind,state,src,w:80});toast(t('docSentFig'));}
function labToWs(kind){const L=LABS[kind]()[0],c=L.toCanvas(2);if(emptyFig(c))return;W.change(()=>W.getWs().items.push({id:W.nextId(),type:'img',q:'',src:c.toDataURL('image/png'),w:c.width/2,h:c.height/2,al:'c'}));toast(t('tAdded'));}
function editLab(img){let st=null;try{st=JSON.parse(img.dataset.state);}catch(e){}if(!st)return;const kind=img.dataset.lab;labTarget={img,kind};if(!LABS[kind])return;LABS[kind]()[2](st);setView(kind);}
// the worked solution (law, substitution, result) goes to the document as equations
function stepsToDoc(kind){const L=kind==='solid'?SO:SL,list=L.resultTex();if(!list.length){toast(t('tWrite'));return;}const rtl=(kind==='solid'?SO.getSolids():SL.getStats()).ar??(lang==='ar');setView('doc');for(const tex of list)D.insertEquation({tex,rtl,dig:rtl?'h':'w'},'block');toast(t('docSent'));}
function renderLabProps(v){const P=$('#sideR');P.dataset.env=v;P.innerHTML=`<h2 style="margin:0;font-size:15px;display:flex;gap:6px;align-items:center">${ic(v==='solid'?'cube':v==='exam'?'sheet':'chart',16)}${t(v==='solid'?'tabSolid':v==='exam'?'tabExam':'tabStats')}</h2><div class="pcard"><p class="note">${t(v==='solid'?'solidSideHint':v==='exam'?'examSideHint':'statSideHint')}</p></div>`;}
function promptDialog(title,val,cb){dialog(`<h3>${esc(title)}</h3><label class="fld"><input id="pv1" dir="auto" value="${esc(val)}" inputmode="decimal"></label><div class="acts"><button class="btn pri" id="ok">${t('ok')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,
  (Dl,close)=>{const go=()=>{const v=Dl.querySelector('#pv1').value;close();cb(v);};Dl.querySelector('#ok').onclick=go;Dl.querySelector('#pv1').onkeydown=e=>{if(e.key==='Enter')go();};});}
const SHAPES=[['sss',['a','b','c'],[5,4,3]],['sas',['b','A','c'],[4,60,5]],['asa',['A','c','B'],[50,6,70]],['right',['a','b'],[4,3]],['equi',['a'],[4]],['iso',['leg','base'],[5,6]],
  ['square',['a'],[4]],['rect',['w','h'],[6,3.5]],['para',['a','b','A'],[6,3.5,60]],['rhombus',['a','A'],[4,60]],['trap',['b1','b2','h'],[7,4,3]],['reg',['n','a'],[6,3]],['circleR',['r'],[3]]];
function shapesDialog(){let cur=SHAPES[0];const fields=()=>cur[1].map((k,i)=>`<label class="fld">${t('f_'+k)}<input id="sf_${k}" inputmode="decimal" value="${cur[2][i]}"></label>`).join('');
  dialog(`<h3>${t('shapesM')}</h3><label class="fld">${t('shapeKind')}<select id="sk">${SHAPES.map(s=>`<option value="${s[0]}">${t('sh_'+s[0])}</option>`).join('')}</select></label><div class="grid2" id="sfs">${fields()}</div>
    <label class="chk"><input type="checkbox" id="sAng" checked>${t('showAngles')}</label><p class="note">${t('shapesNote')}</p><div class="acts"><button class="btn pri" id="ok">${t('insert')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(Dl,close)=>{
      Dl.querySelector('#sk').onchange=e=>{cur=SHAPES.find(s=>s[0]===e.target.value);Dl.querySelector('#sfs').innerHTML=fields();apply(Dl);};
      Dl.querySelector('#ok').onclick=()=>{const v={showAng:Dl.querySelector('#sAng').checked};for(const k of cur[1]){const n=parseFloat(String(Dl.querySelector('#sf_'+k).value).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫','.'));if(!(n>0)){toast(t('badMeasures'));return;}v[k]=n;}close();GEO.buildShape(cur[0],v);renderGeoProps();};});}
function transformDialog(){if(!GEO.selection().length){toast(t('selectFirst'));return;}const lines=GEO.getG().objs.filter(o=>['segment','line','ray'].includes(o.type));
  dialog(`<h3>${t('transformsM')}</h3><label class="fld">${t('tfKind')}<select id="tk"><option value="reflect">${t('tf_reflect')}</option><option value="translate">${t('tf_translate')}</option><option value="rotate">${t('tf_rotate')}</option><option value="dilate">${t('tf_dilate')}</option></select></label>
    <div id="tfo"></div><div class="acts"><button class="btn pri" id="ok">${t('apply')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(Dl,close)=>{
      const pts=GEO.getG().objs.filter(o=>['point','mid','foot','inter','tpoint','ppoint'].includes(o.type));const ptOpts=`<option value="">${t('originW')}</option>`+pts.map(o=>`<option value="${o.id}">${esc(o.label||o.id)}</option>`).join('');
      const opts={reflect:`<label class="fld">${t('mirrorW')}<select id="tax"><option value="x">${t('axX')}</option><option value="y">${t('axY')}</option><option value="yx">${t('axYX')}</option><option value="y-x">${t('axYmX')}</option>${lines.map(l=>`<option value="L:${l.id}">${t('lineW')} ${esc(((GEO.getG().objs.find(o=>o.id===l.a)||{}).label||'')+((GEO.getG().objs.find(o=>o.id===l.b)||{}).label||''))}</option>`).join('')}</select></label>`,
        translate:`<div class="grid2"><label class="fld">${t('dxW')}<input id="tdx" value="3" inputmode="decimal"></label><label class="fld">${t('dyW')}<input id="tdy" value="2" inputmode="decimal"></label></div>`,
        rotate:`<div class="grid2"><label class="fld">${t('angDegW')}<select id="tdeg"><option>90</option><option>180</option><option>270</option><option>-90</option><option>60</option><option>45</option><option>30</option></select></label><label class="fld">${t('centerW')}<select id="tc">${ptOpts}</select></label></div><p class="note">${t('rotNote')}</p>`,
        dilate:`<div class="grid2"><label class="fld">${t('factorW')}<input id="tf" value="2" inputmode="decimal"></label><label class="fld">${t('centerW')}<select id="tc">${ptOpts}</select></label></div>`};
      const upd=()=>{Dl.querySelector('#tfo').innerHTML=opts[Dl.querySelector('#tk').value];};upd();Dl.querySelector('#tk').onchange=upd;
      const num=id=>parseFloat(String(Dl.querySelector('#'+id).value).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫','.').replace('−','-'));
      Dl.querySelector('#ok').onclick=()=>{const k=Dl.querySelector('#tk').value;let tf={k};
        if(k==='reflect'){const v=Dl.querySelector('#tax').value;if(v.startsWith('L:'))tf.line=v.slice(2);else tf.axis=v;}
        if(k==='translate'){tf.dx=num('tdx');tf.dy=num('tdy');}if(k==='rotate'){tf.deg=num('tdeg');tf.c=Dl.querySelector('#tc').value||null;}if(k==='dilate'){tf.f=num('tf');tf.c=Dl.querySelector('#tc').value||null;}
        close();GEO.transform(tf);renderGeoProps();};});}
function coordPtsDialog(){dialog(`<h3>${t('coordPts')}</h3><label class="fld">${t('coordPtsHint')}<textarea id="cpt" rows="3" dir="rtl" style="font-size:16px">أ(١، ٢) ب(٥، ٢) جـ(٣، ٥)</textarea></label><label class="chk"><input type="checkbox" id="cpc" checked>${t('connectW')}</label>
  <div class="acts"><button class="btn pri" id="ok">${t('insert')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(Dl,close)=>{Dl.querySelector('#ok').onclick=()=>{if(!GEO.getG().coord){GEO.setOpt('coord',true);$('#gCoord').classList.add('pri');}const n=GEO.addCoordPoints(Dl.querySelector('#cpt').value,Dl.querySelector('#cpc').checked);close();if(!n)toast(t('tBadInput'));};});}
function rangeDialog(){dialog(`<h3>${t('rangeW')}</h3><div class="grid2">${[['x0',-8],['x1',8],['y0',-6],['y1',6]].map(([k,v])=>`<label class="fld">${t('r_'+k)}<input id="rg_${k}" value="${v}" inputmode="decimal"></label>`).join('')}</div>
  <div class="grid2"><label class="fld">${t('xNameW')}<input id="rg_xn" value="${esc(GEO.getG().xName||'')}" placeholder="${GEO.getG().ar!==false?'س':'x'}"></label><label class="fld">${t('yNameW')}<input id="rg_yn" value="${esc(GEO.getG().yName||'')}" placeholder="${GEO.getG().ar!==false?'ص':'y'}"></label></div>
  <div class="acts"><button class="btn pri" id="ok">${t('apply')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(Dl,close)=>{Dl.querySelector('#ok').onclick=()=>{const v=k=>parseFloat(Dl.querySelector('#rg_'+k).value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('−','-'));
    GEO.setOpt('xName',Dl.querySelector('#rg_xn').value.trim());GEO.setOpt('yName',Dl.querySelector('#rg_yn').value.trim());const x0=v('x0'),x1=v('x1'),y0=v('y0'),y1=v('y1');if(x1>x0&&y1>y0)GEO.setRange(x0,x1,y0,y1);close();};});}
function valueTableDialog(f,o){let x0=-3,st=1,n=7;const tbl=()=>`<table><thead><tr><th>${o.ar?'س':'x'}</th><th>${o.ar?'ص':'y'}</th></tr></thead><tbody>${Array.from({length:n},(_,i)=>{const x=x0+i*st,y=f(x);return `<tr><td>${o.fmt(x,3)}</td><td>${o.fmt(y,4)}</td></tr>`;}).join('')}</tbody></table>`;
  dialog(`<h3>${t('tableValues')}</h3><div class="grid2"><label class="fld">${t('fromW')}<input id="tv0" value="${x0}" inputmode="decimal"></label><label class="fld">${t('stepW')}<input id="tvs" value="${st}" inputmode="decimal"></label><label class="fld">${t('countW')}<input id="tvn" value="${n}" type="number" min="1" max="60"></label></div><div id="tvt">${tbl()}</div>
    <div class="acts"><button class="btn" id="tvc">${t('copyW')}</button><button class="btn ghost" data-close>${t('close')}</button></div>`,(Dl)=>{const re=()=>{x0=parseFloat(Dl.querySelector('#tv0').value)||0;st=parseFloat(Dl.querySelector('#tvs').value)||1;n=Math.max(1,Math.min(60,+Dl.querySelector('#tvn').value||7));Dl.querySelector('#tvt').innerHTML=tbl();};
      ['tv0','tvs','tvn'].forEach(id=>Dl.querySelector('#'+id).oninput=re);Dl.querySelector('#tvc').onclick=()=>copyText(Array.from({length:n},(_,i)=>{const x=x0+i*st;return `${x}\t${f(x)}`;}).join('\n'));});}
function syncCode(){const a=$('#cfx'),b=$('#cfa');if(a&&document.activeElement!==a)a.value=eq.fx;if(b&&document.activeElement!==b)b.value=eq.fa;syncMML();}
let mmlT;function syncMML(){clearTimeout(mmlT);mmlT=setTimeout(()=>{const m=$('#mml');if(!m)return;const c=cur();try{m.innerHTML=c.tex?toMathML(c.tex,{...c,display:false}):'';}catch(e){m.textContent='';}},200);}

/* ---------- status bar ---------- */
let lastCaret={c:0,n:0};
function status(o){if(o)lastCaret=o;if(['geo','plot','ws','solid','stats','exam'].includes(ui.view)){const vi={geo:['pen','tabGeo'],plot:['func','tabPlot'],ws:['sheet','tabWs'],solid:['cube','tabSolid'],stats:['chart','tabStats'],exam:['sheet','tabExam']}[ui.view];$('#status').innerHTML=`<span>${ic(vi[0],13)}</span><span>${t(vi[1])}</span><span>${saveState==='saved'?t('saved'):t('saving')}</span>`;return;}
  if(ui.view==='doc'){const s=D.stats();$('#status').innerHTML=`<span>${ic('text',13)}</span><span>${t('tabDoc')}</span><span>${t('words')}: ${s.words}</span><span>${t('pagesW')}: ≈${s.pages}</span><span>${saveState==='saved'?t('saved'):t('saving')}</span><span class="sp"></span><button id="zOut">−</button><input type="range" id="zR" min="50" max="250" step="10" value="${Math.round(ui.zoom*100)}"><button id="zIn">+</button><span>${Math.round(ui.zoom*100)}٪</span>`;$('#zR').oninput=e=>setZoom(+e.target.value/100);$('#zIn').onclick=()=>setZoom(ui.zoom+.1);$('#zOut').onclick=()=>setZoom(ui.zoom-.1);return;}
  $('#status').innerHTML=`<span>${ic('sigma',13)}</span><span>${eq.rtl?t('dirAr'):t('dirEn')}</span><span class="hide-sm">${t('digits')}: ${eq.dig==='h'?'٠١٢':eq.dig==='p'?'۰۱۲':'012'}</span>
  <span class="hide-sm">${t('caretAt')}: ${lastCaret.c}/${lastCaret.n}</span><span>${saveState==='saved'?t('saved'):saveState==='pending'?t('saving'):t('savedLocal')}</span>
  <span class="sp"></span><button id="zOut" title="${t('zoomOut')}">−</button><input type="range" id="zR" min="50" max="250" step="10" value="${Math.round(ui.zoom*100)}" aria-label="${t('zoom')}"><button id="zIn" title="${t('zoomIn')}">+</button><span>${Math.round(ui.zoom*100)}٪</span>`;
  $('#zR').oninput=e=>setZoom(+e.target.value/100);$('#zIn').onclick=()=>setZoom(ui.zoom+.1);$('#zOut').onclick=()=>setZoom(ui.zoom-.1);}
function setZoom(z){ui.zoom=Math.max(.5,Math.min(2.5,Math.round(z*10)/10));saveUi();ed.draw();D.zoom();status();}

/* ---------- panels, theme, full screen ---------- */
const narrow=()=>innerWidth<=1100;
function togglePanel(s){const app=$('#app');if(narrow()){app.classList.toggle('show'+s);app.classList.remove(s==='L'?'showR':'showL');}else{ui['show'+s]=!ui['show'+s];saveUi();applyPanels();}}
// phone and tablet: tapping outside the panel, the ✕ button or Escape closes it
function closeSides(){$('#app').classList.remove('showL','showR');}
$('#sideBk').addEventListener('click',closeSides);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&narrow()&&$('#app').matches('.showL,.showR'))closeSides();});
function applyPanels(){const app=$('#app');app.classList.toggle('noL',!ui.showL);app.classList.toggle('noR',!ui.showR);setTimeout(()=>ed.draw(),30);}
function applyTheme(){document.documentElement.dataset.theme=ui.theme;document.documentElement.style.setProperty('--gold',ui.accent);$('#themeBtn').innerHTML=ic(ui.theme==='dark'?'sun':'moon');
  setFonts(`"${ui.numFont||'IBM Plex Sans Arabic'}","IBM Plex Sans Arabic",Tahoma,sans-serif`,`"${ui.arFont}","Amiri","Times New Roman",serif`,`"${ui.latFont||'Times New Roman'}","Times New Roman",Times,serif`);renderRibbon();}
function toggleFull(){try{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen();}catch(e){toast(t('tFail'));}}

/* ---------- worksheet bridge ---------- */
function addOrUpdate(){const q=$('#fq').value.trim(),tex=eq.fx.trim(),ans=eq.fa.trim();if(!q&&!tex){toast(t('tWrite'));return;}rememberEq();
  if(editId!=null){W.change(()=>{const it=W.getWs().items.find(i=>i.id===editId);if(it)Object.assign(it,{q,tex,ans,rtl:eq.rtl,dig:eq.dig});});toast(t('tUpd'));endEdit(true);}
  else{W.change(()=>W.getWs().items.push({id:W.nextId(),q,tex,ans,rtl:eq.rtl,dig:eq.dig}));toast(t('tAdded'));clearFields();}}
function editItem(it){editId=it.id;W.setEditId(it.id);eq.fq=it.q||'';eq.fx=it.tex||'';eq.fa=it.ans||'';eq.rtl=!!it.rtl;eq.dig=it.dig||(it.rtl?'h':'w');$('#fq').value=eq.fq;saveEq();ed.reset();setView('eq');refreshAll();ed.focus();}
function endEdit(clear){editId=null;W.setEditId(null);if(clear)clearFields();setAddLabel();}
function clearFields(){eq.fq='';eq.fx='';eq.fa='';$('#fq').value='';saveEq();ed.reset();syncCode();setAddLabel();}
function setAddLabel(){$('#addBtn').innerHTML=ic(editId!=null?'check':'listPlus',17)+t(editId!=null?'updWs':'addWs');$('#cancelEdit').classList.toggle('hidden',editId==null);}
function setView(v){ui.view=v;const ob=$('#objBar');if(ob&&v!=='doc')ob.remove();saveUi();$('#app').classList.toggle('labmode',['geo','plot','solid','stats','exam'].includes(v));$('#app').classList.toggle('examview',v==='exam');setTimeout(()=>{const b=document.querySelector(`#viewSeg [data-v="${v}"]`);if(b)b.scrollIntoView({inline:'nearest',block:'nearest'});},0);$$('#viewSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));$('#eqView').classList.toggle('hidden',v!=='eq');$('#wsView').classList.toggle('hidden',v!=='ws');$('#docView').classList.toggle('hidden',v!=='doc');$('#geoView').classList.toggle('hidden',v!=='geo');$('#plotView').classList.toggle('hidden',v!=='plot');$('#solidView').classList.toggle('hidden',v!=='solid');$('#statsView').classList.toggle('hidden',v!=='stats');$('#examView').classList.toggle('hidden',v!=='exam');
  if(v==='doc'&&ui.rtab!=='doc'){ui.prevTab=ui.rtab;ui.rtab='doc';renderRibbon();}else if(v!=='doc'&&ui.rtab==='doc'){ui.rtab=ui.prevTab&&ui.prevTab!=='doc'?ui.prevTab:'basic';renderRibbon();}
  if(v==='ws')W.renderWs();else if(v==='doc'){D.applySetup();}else if(v==='geo'){GEO.draw();}else if(v==='plot'){PL.draw();}else if(v==='solid'){SO.draw();}else if(v==='stats'){SL.draw();}else if(v==='exam'){SX.refresh();}else ed.draw();syncLabBtns();syncDocBtns();renderProps();status();}
function ensureDoc(){if(ui.view!=='doc')setView('doc');}
// equations travel between the equation editor and the document
function syncDocBtns(){const edit=docTarget&&docTarget.span;$('#docInline').innerHTML=ic('sigma',16)+t(edit?'docUpdate':'docInsInline');$('#docBlock').classList.toggle('hidden',!!edit);$('#docBlock').innerHTML=ic('alignR',16)+t('docInsBlock');}
function startDocEq(){docTarget={span:null};eq.fx='';eq.fa='';ed.reset();setView('eq');ed.setField('fx');ed.focus();toast(t('docEqHint'),3200);}
function editDocEq(span){docTarget={span};eq.fx=span.dataset.tex||'';eq.rtl=span.dataset.rtl==='1';eq.dig=span.dataset.dig||(eq.rtl?'h':'w');eq.fa='';ed.reset();setView('eq');refreshAll();ed.setField('fx');ed.focus();}
function sendToDoc(mode){if(!eq.fx.trim()){toast(t('tWrite'));return;}const q={tex:eq.fx.trim(),rtl:eq.rtl,dig:eq.dig};setView('doc');
  if(docTarget&&docTarget.span)D.updateEquation(docTarget.span,q);else D.insertEquation(q,mode);docTarget=null;syncDocBtns();rememberEq();toast(t('docSent'));}
async function docPdf(){toast(t('tDl'));try{saveFile(docName('pdf'),await D.exportPdf());}catch(e){console.error(e);toast(t('tFail'));}}
async function docDocx(){toast(t('tDl'));try{const d=D.getDoc();saveFile(docName('docx'),await docToDocx({...d,wordEq:W.getWs().word,wordAr:W.getWs().wordAr},$('#docBody')));}catch(e){console.error(e);toast(t('tFail'));}}
function docPrint(){if(!D.print())toast(t('printFallback'),4000);}
function docHtml(){const b=$('#docBody').cloneNode(true);b.querySelectorAll('.meq').forEach(s=>{const m=toMathML(s.dataset.tex||'',{rtl:s.dataset.rtl==='1',dig:s.dataset.dig,display:s.dataset.mode==='block'});const img=s.querySelector('img');s.innerHTML=m;if(img){img.className='fallback';}});
  const d=D.getDoc();saveFile(docName('html'),new Blob([`<!DOCTYPE html><html lang="${d.setup.dir==='rtl'?'ar':'en'}" dir="${d.setup.dir}"><head><meta charset="utf-8"><title>${esc(docName(''))}</title><style>body{font-family:"${d.setup.font}",Tahoma,sans-serif;max-width:800px;margin:auto;padding:24px;line-height:1.7}table{border-collapse:collapse}td,th{border:1px solid #999;padding:6px}img{max-width:100%}.pb{page-break-after:always}</style></head><body>${b.innerHTML}</body></html>`],{type:'text/html'}));}
const docName=ext=>{const h=$('#docBody h1');return ((h&&h.textContent.trim())||'document').replace(/[\\/:*?"<>|#&']/g,' ').slice(0,60).trim()+(ext?'.'+ext:'');};

/* ---------- import and export ---------- */
async function copyImage(){const c=need();if(!c)return;const p=eqPng(c,opt).then(r=>r.blob);
  try{if(!window.ClipboardItem||!navigator.clipboard.write)throw 0;await navigator.clipboard.write([new ClipboardItem({'image/png':p})]);toast(t('tCopied'));rememberEq();}catch(e){saveFile(fileBase()+'.png',await p);}}
async function openEqFile(f){let d=null;if(/svg/.test(f.type)||/\.svg$/i.test(f.name))d=readSvg(await f.text());else d=await readPng(f);
  if(!d||typeof d.tex!=='string'){toast(t('tNoEq'),3000);return;}eq.rtl=!!d.rtl;eq.dig=d.dig||(d.rtl?'h':'w');ed.setValue(d.tex);refreshAll();toast(t('tOpened'));}
function importFormula(src){src=String(src).trim();try{if(src.startsWith('<')){const r=mathmlToLatex(src);eq.rtl=r.rtl;if(!r.rtl)eq.dig='w';ed.setValue(r.tex);}
    else ed.setValue(src.replace(/^\$+|\$+$/g,'').replace(/^\\\[|\\\]$/g,'').trim());refreshAll();toast(t('tImported'));return true;}catch(e){toast(t('tBadInput'));return false;}}
async function exportEqDocx(){const c=need();if(!c)return;toast(t('tDl'));const JSZip=(await import('jszip')).default,zip=new JSZip(),R=c.rtl;
  const omml=toOMML(c.tex,{rtl:R,dig:c.dig,visual:true});let body=`<w:p><w:pPr>${R?'<w:bidi/>':''}<w:jc w:val="${R?'right':'left'}"/></w:pPr>${omml}</w:p>`;
  if(eq.fa.trim())body+=`<w:p><w:pPr>${R?'<w:bidi/>':''}</w:pPr><w:r><w:rPr><w:b/>${R?'<w:rtl/>':''}</w:rPr><w:t xml:space="preserve">${esc(t('sol'))}</w:t></w:r></w:p><w:p><w:pPr>${R?'<w:bidi/>':''}<w:jc w:val="${R?'right':'left'}"/></w:pPr>${toOMML(eq.fa,{rtl:R,dig:c.dig,visual:true})}</w:p>`;
  zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body>${body}<w:sectPr>${R?'<w:bidi/>':''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  saveFile(fileBase()+'.docx',await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));rememberEq();}

/* ---------- dialogs ---------- */
function dialog(html,wire){const O=$('#ov'),D=$('#dlg');D.innerHTML=html;O.classList.remove('hidden');apply(D);const close=()=>O.classList.add('hidden');
  D.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);O.onclick=e=>{if(e.target===O)close();};wire&&wire(D,close);const f=D.querySelector('input,textarea,select,button');if(f)setTimeout(()=>f.focus(),30);}
function confirmDialog(msg,yes){dialog(`<h3>${esc(msg)}</h3><div class="acts"><button class="btn dng" id="yes">${t('remove')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(D,close)=>{D.querySelector('#yes').onclick=()=>{close();yes();};});}
function renameDialog(id){idb.get('projects',id).then(p=>{if(!p)return;dialog(`<h3>${t('projRename')}</h3><label class="fld"><input id="rn" dir="auto" value="${esc(p.name)}"></label><div class="acts"><button class="btn pri" id="ok">${t('save')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,
  (D,close)=>{D.querySelector('#ok').onclick=async()=>{p.name=D.querySelector('#rn').value.trim()||p.name;await idb.put('projects',p);close();renderSide();};});});}
function importDialog(){dialog(`<h3>${t('importT')}</h3><textarea class="tex" id="imp" rows="7" placeholder="${esc(t('importPh'))}"></textarea><p class="note">${t('importNote')}</p>
  <div class="acts"><button class="btn pri" id="go">${t('importBtn')}</button><button class="btn ghost" data-close>${t('close')}</button></div>`,(D,close)=>{D.querySelector('#go').onclick=()=>{if(importFormula(D.querySelector('#imp').value))close();};});}
function matrixDialog(){let r=2,c=2;dialog(`<h3>${t('matrixT')}</h3><div class="mpick" id="mp">${Array.from({length:64},(_,i)=>`<span data-r="${Math.floor(i/8)+1}" data-c="${i%8+1}"></span>`).join('')}</div>
  <div class="acts"><label class="fld" style="flex-direction:row;align-items:center;gap:6px">${t('rows')} <input id="mr" type="number" min="1" max="12" value="2" style="width:70px"></label><label class="fld" style="flex-direction:row;align-items:center;gap:6px">${t('cols')} <input id="mc" type="number" min="1" max="12" value="2" style="width:70px"></label>
  <label class="fld" style="flex-direction:row;align-items:center;gap:6px">${t('mType')} <select id="mt" style="width:auto"><option value="pmatrix">( )</option><option value="bmatrix">[ ]</option><option value="vmatrix">| | ${t('det')}</option><option value="Bmatrix">{ }</option><option value="matrix">${t('noBrackets')}</option></select></label></div>
  <div class="acts"><button class="btn pri" id="go">${t('insert')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(D,close)=>{
    const paint=()=>D.querySelectorAll('#mp span').forEach(s=>s.classList.toggle('on',+s.dataset.r<=r&&+s.dataset.c<=c));paint();
    D.querySelectorAll('#mp span').forEach(s=>{s.onpointerenter=()=>{r=+s.dataset.r;c=+s.dataset.c;D.querySelector('#mr').value=r;D.querySelector('#mc').value=c;paint();};s.onclick=()=>D.querySelector('#go').click();});
    D.querySelector('#mr').oninput=e=>{r=Math.max(1,Math.min(12,+e.target.value||1));paint();};D.querySelector('#mc').oninput=e=>{c=Math.max(1,Math.min(12,+e.target.value||1));paint();};
    D.querySelector('#go').onclick=()=>{close();const tex=matrixTex(D.querySelector('#mt').value,r,c);insertTex(tex,null,'matrix');};});}
function pageSetupDialog(){const s={...D.getDoc().setup};
  dialog(`<h3>${t('pageSetup')}</h3><div class="grid2">
    <label class="fld">${t('paper')}<select id="ps_paper">${Object.keys(D.PAPERS).map(k=>`<option ${k===s.paper?'selected':''}>${k}</option>`).join('')}</select></label>
    <label class="fld">${t('orient')}<select id="ps_orient"><option value="p" ${s.orient==='p'?'selected':''}>${t('portrait')}</option><option value="l" ${s.orient==='l'?'selected':''}>${t('landscape')}</option></select></label>
    <label class="fld">${t('docDir')}<select id="ps_dir"><option value="rtl" ${s.dir==='rtl'?'selected':''}>${t('dirAr')}</option><option value="ltr" ${s.dir==='ltr'?'selected':''}>${t('dirEn')}</option></select></label>
    <label class="fld">${t('digits')}<select id="ps_dig"><option value="h" ${s.dig==='h'?'selected':''}>${t('digH')}</option><option value="w" ${s.dig==='w'?'selected':''}>${t('digW')}</option></select></label>
    ${['mt','mb','mr','ml'].map(k=>`<label class="fld">${t('m_'+k)} (mm)<input type="number" id="ps_${k}" min="0" max="60" value="${s[k]}"></label>`).join('')}
    <label class="fld">${t('docFont')}<select id="ps_font">${DOC_FONTS().map(f=>`<option ${f===s.font?'selected':''}>${f}</option>`).join('')}</select></label>
    <label class="fld">${t('docSize')} (px)<input type="number" id="ps_size" min="10" max="28" value="${s.size}"></label></div>
    <label class="fld">${t('header')}<input id="ps_header" dir="auto" value="${esc(s.header)}"></label>
    <label class="fld">${t('footer')}<input id="ps_footer" dir="auto" value="${esc(s.footer)}"></label><p class="note">${t('hfTokens')}</p>
    <label class="chk"><input type="checkbox" id="ps_pnum" ${s.pnum?'checked':''}>${t('pnum')}</label>
    <label class="fld">${t('watermark')}<input id="ps_watermark" dir="auto" value="${esc(s.watermark)}" placeholder="${esc(t('wmPh'))}"></label>
    <div class="acts"><button class="btn pri" id="ok">${t('save')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(Dl,close)=>{
      Dl.querySelector('#ok').onclick=()=>{const v=id=>Dl.querySelector('#ps_'+id);const ns={paper:v('paper').value,orient:v('orient').value,dir:v('dir').value,dig:v('dig').value,font:v('font').value,size:+v('size').value||16,header:v('header').value,footer:v('footer').value,pnum:v('pnum').checked,watermark:v('watermark').value};
        for(const k of ['mt','mb','mr','ml'])ns[k]=Math.max(0,Math.min(60,+v(k).value||0));const d=D.getDoc();d.setup={...d.setup,...ns};D.setDoc(d);store.set('hms-doc',D.getDoc());queueProjectSave();close();renderDocProps();};});}
function findDialog(){ensureDoc();dialog(`<h3>${t('find')}</h3><label class="fld">${t('findW')}<input id="fq1" dir="auto"></label><label class="fld">${t('replW')}<input id="fq2" dir="auto"></label><p class="note" id="fres"></p>
  <div class="acts"><button class="btn pri" id="fn">${t('findNext')}</button><button class="btn" id="fr">${t('replace')}</button><button class="btn" id="fa">${t('replaceAll')}</button><button class="btn ghost" data-close>${t('close')}</button></div>`,(Dl)=>{
    const q=()=>Dl.querySelector('#fq1').value,w=()=>Dl.querySelector('#fq2').value,res=m=>Dl.querySelector('#fres').textContent=m;
    Dl.querySelector('#fn').onclick=()=>res(D.find(q(),true)?'':t('notFound'));Dl.querySelector('#fr').onclick=()=>res(D.replace(q(),w())?'':t('notFound'));
    Dl.querySelector('#fa').onclick=()=>res(`${t('replacedN')}: ${D.replaceAll(q(),w())}`);});}
function tableDialog(){ensureDoc();let r=3,c=3;dialog(`<h3>${t('docTable')}</h3><div class="mpick" id="mp">${Array.from({length:64},(_,i)=>`<span data-r="${Math.floor(i/8)+1}" data-c="${i%8+1}"></span>`).join('')}</div><p class="note" id="tsz">3 × 3</p>
  <div class="acts"><button class="btn pri" id="go">${t('insert')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(Dl,close)=>{
    const paint=()=>{Dl.querySelectorAll('#mp span').forEach(s=>s.classList.toggle('on',+s.dataset.r<=r&&+s.dataset.c<=c));Dl.querySelector('#tsz').textContent=`${r} × ${c}`;};paint();
    Dl.querySelectorAll('#mp span').forEach(s=>{s.onpointerenter=()=>{r=+s.dataset.r;c=+s.dataset.c;paint();};s.onclick=()=>{r=+s.dataset.r;c=+s.dataset.c;Dl.querySelector('#go').click();};});
    Dl.querySelector('#go').onclick=()=>{close();D.cmd('table',[r,c]);};});}
function shortcutsDialog(){const rows=()=>shortcuts.map((s,i)=>`<tr><td><input data-a="${i}" value="${esc(s[0])}" dir="auto"></td><td><input data-b="${i}" value="${esc(s[1])}" dir="ltr"></td><td><button class="ib" data-del="${i}">${ic('trash',15)}</button></td></tr>`).join('');
  dialog(`<h3>${t('scTitle')}</h3><p class="note">${t('scHint')}</p><table><thead><tr><th>${t('scTrigger')}</th><th>${t('scTex')}</th><th></th></tr></thead><tbody id="scb">${rows()}</tbody></table>
  <div class="acts"><button class="btn" id="scAdd">${ic('plus',16)}${t('add')}</button><button class="btn" id="scReset">${t('scReset')}</button><button class="btn pri" id="scSave">${t('save')}</button><button class="btn ghost" data-close>${t('cancel')}</button></div>`,(D,close)=>{
    let tmp=shortcuts.map(s=>[...s]);const draw=()=>{D.querySelector('#scb').innerHTML=tmp.map((s,i)=>`<tr><td><input data-a="${i}" value="${esc(s[0])}" dir="auto"></td><td><input data-b="${i}" value="${esc(s[1])}" dir="ltr"></td><td><button class="ib" data-del="${i}">${ic('trash',15)}</button></td></tr>`).join('');
      D.querySelectorAll('[data-a]').forEach(x=>x.oninput=()=>{tmp[+x.dataset.a][0]=x.value;});D.querySelectorAll('[data-b]').forEach(x=>x.oninput=()=>{tmp[+x.dataset.b][1]=x.value;});D.querySelectorAll('[data-del]').forEach(x=>x.onclick=()=>{tmp.splice(+x.dataset.del,1);draw();});};draw();
    D.querySelector('#scAdd').onclick=()=>{tmp.push(['','']);draw();};D.querySelector('#scReset').onclick=()=>{tmp=DEFAULT_SHORTCUTS.map(s=>[...s]);draw();};
    D.querySelector('#scSave').onclick=()=>{shortcuts=tmp.filter(s=>s[0].trim().length>=2&&s[1].trim());store.set('hms-shortcuts',shortcuts);close();};});}
function keysDialog(){const L=[['Ctrl+Enter','addWs'],['/','kFrac'],['^','kPow'],['_','kSub'],['(','kParen'],['*','kTimes'],['Tab','kTab'],['↑ ↓','kVert'],['Shift + ← →','kSel'],['Enter','kLine'],['Ctrl+Z / Ctrl+Y','undo'],['Ctrl+A','selectAll'],['Ctrl+C / Ctrl+V','kClip'],['Ctrl+S','saveProject'],['Ctrl+= / Ctrl+-','zoom'],['F11','fullscreen']];
  dialog(`<h3>${t('keysTitle')}</h3><table>${L.map(([k,v])=>`<tr><td><kbd style="font:13px ui-monospace,monospace">${k}</kbd></td><td>${t(v)}</td></tr>`).join('')}</table><div class="acts"><button class="btn" id="toSc">${t('scTitle')}</button><button class="btn ghost" data-close>${t('close')}</button></div>`,(D,close)=>{D.querySelector('#toSc').onclick=()=>{close();shortcutsDialog();};});}
// the Arabic shapes that differ between textbooks: [setting, label, sample]
// [setting, label, preview (or one per choice), labels of the two choices]
const FORMS=[['rel','formRel','٣ < ٥ ، س \\ge ٢'],['arr','formArr','أ \\Rightarrow ب'],['int','formInt','\\int س \\,دس'],['root','formRoot','\\sqrt{٢} + \\sqrt[٣]{٨}'],
  ['trig','formTrig',on=>on?'\\text{جا}^{٢}س + \\text{جتا}^{٢}س = ١':'\\sin^{٢}س + \\cos^{٢}س = ١',['formTrigAr','formTrigLat']]];
// built-in fonts (open licence, work offline) plus the teacher's own fonts added on this device
const USER_FONTS=()=>store.get('hms-userfonts',[]);
const DOC_FONTS=()=>['IBM Plex Sans Arabic','Readex Pro','Amiri','Noto Naskh Arabic','Scheherazade New','Arial','Times New Roman'].concat(USER_FONTS());
function settingsDialog(){const fonts=['Amiri','IBM Plex Sans Arabic','Readex Pro','Noto Naskh Arabic','Scheherazade New'].concat(USER_FONTS()),
  latFonts=['Times New Roman','Arapey','Cambria Math'].concat(USER_FONTS()),numFonts=['IBM Plex Sans Arabic','Readex Pro','Amiri','Times New Roman'].concat(USER_FONTS());
  const fsel=(id,list,cur)=>`<select id="${id}" class="fld" style="border:1px solid var(--line);background:var(--soft);border-radius:9px;padding:6px;font-size:15px">${[...new Set(list)].map(f=>`<option ${f===cur?'selected':''} style="font-family:'${esc(f)}'">${esc(f)}</option>`).join('')}</select>`;
  dialog(`<h3>${t('setTitle')}</h3>
  <div class="pcard"><h3>${t('accent')}</h3><div class="swatches" id="acc">${['#c9a227','#d4a017','#b8860b','#2f80ed','#1b7f3a','#c0392b'].map(c=>`<button data-c="${c}" style="background:${c}" class="${c===ui.accent?'on':''}" aria-label="${c}"></button>`).join('')}<input type="color" id="accC" value="${ui.accent}" style="width:34px;height:30px;border:0;background:none;padding:0"></div></div>
  <div class="pcard"><h3>${t('fontsTitle')}</h3><div class="fontgrid">
     <label class="fld">${t('arFont')}${fsel('arF',fonts,ui.arFont)}</label>
     <label class="fld">${t('latFont')}${fsel('latF',latFonts,ui.latFont||'Times New Roman')}</label>
     <label class="fld">${t('numFont')}${fsel('numF',numFonts,ui.numFont||'IBM Plex Sans Arabic')}</label></div>
     <canvas id="fontPrev"></canvas>
     <div class="acts"><button class="btn sm" id="impF">${ic('upload',16)}${t('importFont')}</button>${USER_FONTS().length?`<span class="note">${t('myFonts')}: ${USER_FONTS().map(esc).join('، ')}</span>`:''}</div><p class="note">${t('fontNote')}</p></div>
  <div class="pcard"><h3>${t('formsTitle')}</h3><p class="note">${t('formsNote')}</p><div class="forms">${FORMS.map(([k,lab,,labs])=>`<div class="formrow"><span>${t(lab)}</span>
     <div class="seg sm" data-form="${k}"><button data-v="1" class="${MED.form[k]?'on':''}">${t(labs?labs[0]:'formMir')}</button><button data-v="0" class="${MED.form[k]?'':'on'}">${t(labs?labs[1]:'formAsIs')}</button></div><canvas data-fprev="${k}"></canvas></div>`).join('')}</div></div>
  <div class="pcard"><h3>${t('qat')}</h3><p class="note">${t('qatHint')}</p><div class="acts">${Object.keys(CMD).map(id=>`<label class="chk" style="min-height:30px;font-size:13px"><input type="checkbox" data-q="${id}" ${ui.qat.includes(id)?'checked':''}>${t(id)}</label>`).join('')}</div></div>
  <div class="acts"><button class="btn pri" data-close>${t('ok')}</button></div>`,(D)=>{
    D.querySelectorAll('#acc [data-c]').forEach(b=>b.onclick=()=>{ui.accent=b.dataset.c;saveUi();applyTheme();D.querySelectorAll('#acc [data-c]').forEach(x=>x.classList.toggle('on',x===b));});
    D.querySelector('#accC').oninput=e=>{ui.accent=e.target.value;saveUi();applyTheme();};
    const fp=()=>{const c=D.querySelector('#fontPrev');if(c)thumb(c,eq.rtl?'ص = ٢س^{٢} + \\frac{٣}{٤} − \\sqrt{٥}':'y = 2x^{2} + \\frac{3}{4} − \\sqrt{5}',eq.rtl,{fs:26,maxW:420,minW:200,minH:60,dig:eq.dig,bg:'#ffffff'});};
    const setF=(k,v)=>{ui[k]=v;saveUi();applyTheme();ed.draw();W.renderPages();renderRibbon();renderKb();document.fonts.ready.then(fp);};
    D.querySelector('#arF').onchange=e=>setF('arFont',e.target.value);D.querySelector('#latF').onchange=e=>setF('latFont',e.target.value);D.querySelector('#numF').onchange=e=>setF('numFont',e.target.value);document.fonts.ready.then(fp);
    D.querySelector('#impF').onclick=()=>$('#fileFont').click();
    const fprev=()=>FORMS.forEach(([k,,tex])=>thumb(D.querySelector(`[data-fprev="${k}"]`),typeof tex==='function'?tex(MED.form[k]):tex,true,{fs:20,maxW:150,minW:60,minH:34,dig:'h',bg:'#ffffff',pad:4}));fprev();
    D.querySelectorAll('[data-form]').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{MED.form[g.dataset.form]=b.dataset.v==='1';opt.forms={...MED.form};delete opt.forms._arr;store.set('hms-opt',opt);
      g.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));fprev();ed.draw();renderRibbon();renderKb();W.renderPages&&W.renderPages();}));
    D.querySelectorAll('[data-q]').forEach(x=>x.onchange=()=>{ui.qat=Object.keys(CMD).filter(id=>D.querySelector(`[data-q="${id}"]`).checked);saveUi();renderMenus();apply($('#qat'));});});}
// System Diagnostics | تشخيص النظام
function diagDialog(){let results=[];const icon={pass:'✓',warn:'!',fail:'✕'},G={browser:'diagBrowser',storage:'diagStorage',data:'diagData',libraries:'diagLibs',engine:'diagEngine',export:'diagExport',labs:'diagLabs',fonts:'diagFonts',errors:'diagErrors',app:'diagApp'};
  dialog(`<h3>${t('diagnostics')}</h3><p class="note">${t('diagNote')} · v${VERSION}</p>
   <div class="acts"><button class="btn pri" id="dgRun">${t('diagRun')}</button><button class="btn" id="dgRep" disabled>${t('diagReport')}</button><button class="btn" id="dgBak">${t('diagBackup')}</button><button class="btn" id="dgFix">${t('diagRepair')}</button></div>
   <div id="dgSum" class="dgsum"></div><div id="dgList" class="dglist"><p class="note">${errorLog().length?t('diagErrLog')+': '+errorLog().length:''}</p></div><div class="acts"><button class="btn ghost" data-close>${t('close')}</button></div>`,(D)=>{
    const show=rs=>{const groups={};rs.forEach(r=>(groups[r.group]=groups[r.group]||[]).push(r));const c={pass:0,warn:0,fail:0};rs.forEach(r=>c[r.status]++);
      D.querySelector('#dgSum').innerHTML=`<span class="dg pass">✓ ${c.pass}</span><span class="dg warn">! ${c.warn}</span><span class="dg fail">✕ ${c.fail}</span>`;
      D.querySelector('#dgList').innerHTML=Object.entries(groups).map(([g,list])=>`<h4>${t(G[g]||g)}</h4>${list.map(r=>`<div class="dgrow ${r.status}"><span class="dgi">${icon[r.status]}</span><span><b>${esc(r.name)}</b>${r.detail?`<small dir="auto">${esc(r.detail)}</small>`:''}</span></div>`).join('')}`).join('');};
    D.querySelector('#dgRun').onclick=async e=>{e.target.disabled=true;e.target.textContent=t('diagRunning');
      results=await runDiagnostics({layout:(tx,fs,c,r)=>mathLayout(tx,fs,c,r),docx:()=>{const host=document.createElement('div');host.innerHTML='<p>اختبار <span class="meq" data-tex="\\frac{1}{2}" data-rtl="1" data-dig="h"></span></p>';return docToDocx({setup:D_SETUP(),html:host.innerHTML,wordEq:'omml'},host);},
        cubeVolume:a=>SO.computeSteps('cube',{a,b:1,c:1,n:3,np:4,h:1,r:1,h2:1},true)[0].val,median,zeros:(src,a,b)=>{const f=exprCompile(exprParse(src));return fZeros(x=>f({x}),a,b);}},show);
      show(results);e.target.disabled=false;e.target.textContent=t('diagRun');D.querySelector('#dgRep').disabled=false;};
    D.querySelector('#dgRep').onclick=()=>saveFile('diagnostics.txt',new Blob([reportText(results)],{type:'text/plain'}));
    D.querySelector('#dgBak').onclick=async()=>saveFile('hms-backup.json',new Blob([JSON.stringify(await backup())],{type:'application/json'}));
    D.querySelector('#dgFix').onclick=async()=>{if(!confirm(t('diagRepairAsk')))return;saveFile('hms-backup-before-repair.json',new Blob([JSON.stringify(await backup())],{type:'application/json'}));
      let done;try{done=await repair();}catch(e){done=[t('tFail')+': '+(e&&e.message||e)];}D.querySelector('#dgList').innerHTML=`<h4>${t('diagRepaired')}</h4>${done.length?done.map(x=>`<div class="dgrow pass"><span class="dgi">✓</span><span>${esc(x)}</span></div>`).join(''):`<p class="note">${t('diagNothing')}</p>`}`;};});}
const D_SETUP=()=>{try{return D.getDoc().setup;}catch(e){return {};}};
let saveWarnAt=0;addEventListener('hms-save-failed',()=>{if(Date.now()-saveWarnAt<60000)return;saveWarnAt=Date.now();toast(t('saveFailed'),8000);});
function aboutDialog(){dialog(`<h3 style="display:flex;align-items:center;gap:10px"><span class="logo" style="width:44px;height:44px"></span>${t('app')}</h3><p style="margin:0">${t('aboutBody')}</p><p class="note">${t('by')} · v1.0 (${t('phase1')})</p>
  <p style="margin:0"><b>${t('contact')}:</b> aboabd366@gmail.com</p><div class="acts"><button class="btn" id="cm">${t('copyMail')}</button><button class="btn ghost" data-close>${t('close')}</button></div>`,(D)=>{D.querySelector('#cm').onclick=()=>copyText('aboabd366@gmail.com',t('tMail'));});}
async function loadUserFonts(){for(const f of await idb.all('fonts')){try{const ff=new FontFace(f.name,f.data);await ff.load();document.fonts.add(ff);}catch(e){}}}

/* ---------- refresh everything after language / direction / project changes ---------- */
function syncWhich(){const w=$('#which');const s=ed.fid==='fa'?t('ansHint'):'';w.textContent=s;w.classList.toggle('hidden',!s);}
function refreshAll(){syncWhich();syncDocBtns();apply();renderMenus();renderRibbon();renderKb();renderSide();renderProps();setAddLabel();status();
  $$('#langSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===lang));$$('#ctxSeg button').forEach(b=>b.classList.toggle('on',(b.dataset.v==='1')===eq.rtl));const cs=$('#ctxSeg');if(cs){cs.title=t('ctxSym');cs.setAttribute('aria-label',t('ctxSym'));}$$('#fSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===ed.fid));
  $('#fq').value=eq.fq||'';['tglL','tglR','focusBtn','fullBtn','vUndo','vRedo','kbBtn'].forEach(id=>{const m={tglL:'panelL',tglR:'panelR',focusBtn:'focus',fullBtn:'max',vUndo:'undo',vRedo:'redo',kbBtn:'keyboard'};$('#'+id).innerHTML=ic(m[id]);});
  $('#kbBtn').classList.toggle('on',ui.kb);ed.draw();if(ui.view==='ws')W.renderWs();
  const icm={gTrash:'trash',gUndo:'undo',gRedo:'redo',gZin:'zoomIn',gZout:'zoomOut',gHome:'focus',pZin:'zoomIn',pZout:'zoomOut',pHome:'focus',sHome:'focus'};for(const [id,n] of Object.entries(icm)){const b=$('#'+id);if(b)b.innerHTML=ic(n);}
  // geometry: one visible delete button (the properties panel with «حذف» and «مسح الرسم» is hidden on phones)
  const gt=$('#gTrash');if(gt){gt.title=t('geoTrash');gt.setAttribute('aria-label',t('geoTrash'));gt.onclick=()=>{if(GEO.selection().length){GEO.styleSel('delete');renderGeoProps();}else if(GEO.getG().objs.length)confirmDialog(t('clearFigQ'),()=>{GEO.clearAll();renderGeoProps();});else toast(t('geoEmpty'));};}
  $$('#geoTools [data-t]').forEach(b=>{const tl=GEO.TOOL_LIST.find(x=>x[0]===b.dataset.t);if(tl){b.title=t(tl[1]);b.querySelector('span').textContent=t(tl[1]);}});
  if($('#plotHelp'))$('#plotHelp').innerHTML=t('plotHelp');syncLabBtns();SO.renderSide();SO.hint();SL.renderSide();if(ui.view==='exam')SX.refresh();if(ui.view==='geo')GEO.draw();if(ui.view==='plot')PL.draw();if(ui.view==='solid')SO.draw();if(ui.view==='stats')SL.draw();}

/* ---------- start ---------- */
$('#wsView').innerHTML=WS_HTML;
W.initWorksheet({toast,saveFile,editItem,endEdit:()=>endEdit(false),onWsChange:()=>queueProjectSave()});W.wireWorksheet();
$('#docView').innerHTML=D.DOC_HTML;D.initDoc({zoom:()=>ui.zoom,onChange:()=>queueProjectSave(),onStats:()=>{if(ui.view==='doc')status();},onSelect:()=>renderDocProps(),onCaret:()=>{if(ui.view==='doc')renderDocProps();},editEquation:s=>editDocEq(s),editLab:img=>editLab(img),pageSetup:()=>pageSetupDialog()});D.wireDoc();
$('#geoView').innerHTML=GEO.GEO_HTML();GEO.initGeo({toast,prompt:promptDialog,onChange:()=>queueProjectSave(),onSelect:()=>{if(ui.view==='geo')renderGeoProps();}});GEO.wireGeo();
$('#gShapes').onclick=shapesDialog;$('#gTf').onclick=transformDialog;$('#gPts').onclick=coordPtsDialog;$('#gDoc').onclick=()=>labToDoc('geo');$('#gWs').onclick=()=>labToWs('geo');
$('#gPng').onclick=()=>GEO.toCanvas(3).toBlob(b=>saveFile('geometry.png',b));$('#gSvg').onclick=()=>saveFile('geometry.svg',new Blob([GEO.toSvg()],{type:'image/svg+xml'}));
$('#plotView').innerHTML=PL.PLOT_HTML;PL.initPlot({onChange:()=>queueProjectSave(),tableDialog:valueTableDialog});PL.wirePlot();
$('#pDoc').onclick=()=>labToDoc('plot');$('#pPng').onclick=()=>PL.toCanvas(3).toBlob(b=>saveFile('graph.png',b));$('#pSvg').onclick=()=>saveFile('graph.svg',new Blob([PL.toSvg()],{type:'image/svg+xml'}));
$('#solidView').innerHTML=SO.SOLID_HTML;SO.initSolids({onChange:()=>queueProjectSave()});SO.wireSolids();
$('#sDoc').onclick=()=>labToDoc('solid');$('#sWs').onclick=()=>labToWs('solid');$('#sEqDoc').onclick=()=>stepsToDoc('solid');$('#sPng').onclick=()=>SO.toCanvas(3).toBlob(b=>saveFile('solid.png',b));$('#sSvg').onclick=()=>saveFile('solid.svg',new Blob([SO.toSvg()],{type:'image/svg+xml'}));
$('#statsView').innerHTML=SL.STAT_HTML;SL.initStats({onChange:()=>queueProjectSave()});SL.wireStats();
$('#stDoc').onclick=()=>labToDoc('stats');$('#stWs').onclick=()=>labToWs('stats');$('#stEqDoc').onclick=()=>stepsToDoc('stats');$('#stPng').onclick=()=>SL.toCanvas(3).toBlob(b=>saveFile('statistics.png',b));$('#stSvg').onclick=()=>saveFile('statistics.svg',new Blob([SL.toSvg()],{type:'image/svg+xml'}));
$('#examView').innerHTML=SX.STUDIO_HTML;
SX.initStudio({onChange:()=>queueProjectSave(),toast,saveFile,setView:v=>setView(v),D,docToDocx,docxToHtml,getWs:()=>W.getWs(),currentEq:()=>cur(),renderEq:el=>D.renderAllEq(el),
  labImage:k=>{try{const L=LABS[k]&&LABS[k]()[0];return L?L.toCanvas(2).toDataURL('image/png'):null;}catch(e){return null;}},
  drawFigure:cb=>W.openDrawFor(null,data=>cb(W.figCanvas(data,2).toDataURL('image/png'))),wsFigure:it=>it.type==='img'?it.src:W.figCanvas(it,2).toDataURL('image/png')}).then(()=>{SX.wireStudio();});
$('#prevPrint').onclick=()=>docPrint();$('#prevPdf').onclick=()=>docPdf();$('#prevDocx').onclick=()=>docDocx();
$('#docInline').onclick=()=>sendToDoc('inline');$('#docBlock').onclick=()=>sendToDoc('block');
$('#fileDocImg').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f){ensureDoc();D.insertPicture(f);}};
$('#fileDocx').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const r=await docxToHtml(f);const d=D.getDoc();D.setDoc({...d,html:r.html,setup:{...d.setup,...r.setup},sample:false});setView('doc');queueProjectSave();toast(t('docImported'));}catch(x){console.error(x);toast(t('tImpFail'));}};
ed.wire();
$$('#langSeg button').forEach(b=>b.onclick=()=>{setLang(b.dataset.v);refreshAll();});
// math context (Arabic or English symbols) is set here, separately from the interface language
$$('#ctxSeg button').forEach(b=>b.onclick=()=>{setDir(b.dataset.v==='1');refreshAll();});
$('#themeBtn').onclick=()=>run('theme');
$$('#viewSeg button').forEach(b=>b.onclick=()=>setView(b.dataset.v));
$$('#fSeg button').forEach(b=>b.onclick=()=>{ed.setField(b.dataset.v);syncWhich();$$('#fSeg button').forEach(x=>x.classList.toggle('on',x===b));ed.focus();renderProps();});
$('#tglL').onclick=()=>togglePanel('L');$('#tglR').onclick=()=>togglePanel('R');$('#focusBtn').onclick=()=>run('focusMode');$('#fullBtn').onclick=()=>run('fullscreen');
$('#vUndo').onclick=()=>ed.undo();$('#vRedo').onclick=()=>ed.redo();$('#kbBtn').onclick=()=>run('toggleKb');
$('#fq').addEventListener('focus',()=>{target='fq';});$('#fq').addEventListener('input',e=>{eq.fq=e.target.value;saveEq();});
$('#addBtn').onclick=addOrUpdate;$('#cancelEdit').onclick=()=>endEdit(true);$('#clearBtn').onclick=clearFields;
$('#fileEq').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openEqFile(f);};
$('#fileProj').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=JSON.parse(await f.text());if(d.type==='equation'&&d.tex!=null){eq.rtl=!!d.rtl;eq.dig=d.dig||'h';ed.setValue(d.tex);refreshAll();return;}
  if(!d.eq&&!d.ws)throw 0;projectId=uid();store.set('hms-proj',projectId);loadSnapshot(d);await saveProjectNow();toast(t('tOpened'));}catch(x){toast(t('tBadInput'));}};
// fonts from the teacher's device: several at once, named from the font itself, sorted into text fonts and symbol fonts
async function fontInfo(file,data){let name=file.name.replace(/\.[^.]+$/,''),kind='text',glyphs=[];
  try{const ot=await import('opentype.js');const f=ot.parse(data);name=(f.names.fontFamily&&(f.names.fontFamily.en||Object.values(f.names.fontFamily)[0]))||name;
    // only glyphs that draw something, each once (symbol fonts often map one glyph to two codes)
    const gim=f.tables.cmap.glyphIndexMap,seen=new Set(),cps=Object.keys(gim).map(Number).filter(c=>c>32&&!(c>=0x7f&&c<0xa0)).filter(c=>{const gi=gim[c];if(seen.has(gi))return false;let ok=false;try{const g=f.glyphs.get(gi);ok=!!(g&&g.path&&g.path.commands&&g.path.commands.length);}catch(e){}if(ok)seen.add(gi);return ok;});const arab=cps.filter(c=>c>=0x621&&c<=0x64a).length,lat=cps.filter(c=>(c>=65&&c<=90)||(c>=97&&c<=122)).length,pua=cps.filter(c=>c>=0xe000&&c<=0xf8ff);
    const symName=/symbol|math|root|zawawi|رموز|جذور|رياضي/i.test(name+' '+file.name);
    if((arab<20&&lat<20)||symName){kind='symbol';glyphs=cps.slice(0,800);}else if(pua.length>=8)glyphs=pua.slice(0,600);}catch(e){}
  // a name stored in an old Arabic code page comes out garbled: use the file name instead
  if(/[\u0080-\u00ff]/.test(name))name=file.name.replace(/\.[^.]+$/,'').replace(/^[0-9a-f]{8}-/,'').replace(/_\d+$/,'');
  return {name:name.trim(),kind,glyphs};}
$('#fileFont').onchange=async e=>{const files=[...e.target.files];e.target.value='';if(!files.length)return;const added=[];
  for(const f of files){try{const data=await f.arrayBuffer(),info=await fontInfo(f,data),ff=new FontFace(info.name,data);await ff.load();document.fonts.add(ff);
      await idb.put('fonts',{name:info.name,data,kind:info.kind});const uf=USER_FONTS();if(!uf.includes(info.name))store.set('hms-userfonts',uf.concat(info.name));
      const ug=store.get('hms-userglyphs',{});if(info.glyphs.length)ug[info.name]=info.glyphs;else delete ug[info.name];store.set('hms-userglyphs',ug);added.push(info.name+(info.kind==='symbol'?' ('+t('symFont')+')':''));}
    catch(x){toast(t('tFail')+': '+f.name);}}
  if(added.length){ed.draw();renderKb();toast(t('fontAdded')+': '+added.join('، '),5000);settingsDialog();}};
document.addEventListener('keydown',e=>{const mod=e.ctrlKey||e.metaKey;if(e.key==='F11'){e.preventDefault();toggleFull();return;}if(!mod)return;const k=e.key.toLowerCase();
  if(e.code==='Period'&&!e.shiftKey&&!e.altKey){e.preventDefault();const b=$('#hmRibMore');// Ctrl/⌘+. : open «المزيد» of the toolbar (layout-independent key code, also on Arabic keyboards)
    if(b&&b.offsetParent){if(moreOpen)closeMore(true);else openMore(b,$('#hmRibPop'),true);}else{const f=$('#rpanel button');f&&f.focus();}return;}
  if(k==='s'){e.preventDefault();exportProject();}else if(k==='f'&&ui.view==='doc'){e.preventDefault();findDialog();}else if(k==='p'&&ui.view==='doc'){e.preventDefault();docPrint();}else if(k==='='||k==='+'){e.preventDefault();setZoom(ui.zoom+.1);}else if(k==='-'){e.preventDefault();setZoom(ui.zoom-.1);}else if(k==='0'){e.preventDefault();setZoom(1);}
  else if(document.activeElement===document.body&&ui.view==='ws'&&(k==='z'||k==='y')){e.preventDefault();k==='z'?W.wsUndo():W.wsRedo();}});
const ro=new ResizeObserver(()=>{clearTimeout(ro.t);ro.t=setTimeout(()=>{ed.draw();if(ui.view==='ws')W.renderPages();if(ui.view==='geo')GEO.draw();if(ui.view==='plot')PL.draw();if(ui.view==='solid')SO.draw();if(ui.view==='stats')SL.draw();if(ui.view==='exam')SX.schedulePreview();},100);});ro.observe($('#sheet'));ro.observe($('#center'));
applyTheme();applyPanels();setView(ui.view);refreshAll();ed.reset();
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{ed.draw();renderRibbon();renderKb();if(ui.view==='ws')W.renderPages();});
loadUserFonts().then(()=>{ed.draw();renderKb();});
if(!projectId)saveProjectNow();
// offline support where the page is served on its own (GitHub Pages), not inside a sandboxed viewer
if('serviceWorker' in navigator&&location.protocol==='https:'&&!/claude/.test(location.hostname)){try{navigator.serviceWorker.register('sw.js?v='+encodeURIComponent(typeof __HMS_VERSION__!=='undefined'?__HMS_VERSION__:'dev')).catch(()=>{});}catch(e){}}
window.__hms={ed,eq:()=>eq,W,D,GEO,PL,SO,SL,SX,run,setView,_audit:{GAL,KEYS,thumb,SYM_TABS,convertDir}};
