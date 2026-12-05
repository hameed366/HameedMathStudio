/* Math document editor: real pages (size, orientation, margins), headers and footers with page numbers,
   rich text, equations inline or on their own line that stay editable, tables, pictures, free drawings,
   text boxes, columns, page breaks, a watermark, find and replace, print preview, PDF and Word. */
import {eqCanvas} from '../core/render.js';
import {figCanvas,openDrawFor} from '../worksheet/worksheet.js';
import {store} from '../core/store.js';
import {t} from '../i18n.js';
import {AR} from '../core/engine.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const PAPERS={A4:[210,297],A5:[148,210],B5:[176,250],Letter:[215.9,279.4],Legal:[215.9,355.6]};
const MM=96/25.4;
let api={},doc=null,savedRange=null,selObj=null,saveT=null;
export const DEFAULT_SETUP={paper:'A4',orient:'p',mt:20,mb:20,mr:18,ml:18,header:'',footer:'{page}',pnum:true,watermark:'',dir:'rtl',dig:'h',font:'IBM Plex Sans Arabic',size:16};
const SAMPLE_DOC=()=>({setup:{...DEFAULT_SETUP,header:'مذكرة الرياضيات'},html:`<h1>الوحدة الأولى: المعادلات</h1><p>المعادلة من الدرجة الأولى في متغير واحد هي جملة رياضية تحتوي على علامة التساوي، مثل <span class="meq" data-tex="٢س + ٣ = ٧" data-rtl="1" data-dig="h" data-mode="inline"></span>.</p><h2>قانون</h2><p class="eqline"><span class="meq" data-tex="س = \\frac{− ب \\pm \\sqrt{ب^{٢} − ٤ أ جـ}}{٢ أ}" data-rtl="1" data-dig="h" data-mode="block"></span></p><h2>تدريب</h2><ol><li>حل المعادلة: <span class="meq" data-tex="٣س − ٥ = ١٠" data-rtl="1" data-dig="h" data-mode="inline"></span></li><li>أوجد قيمة <span class="meq" data-tex="\\sqrt{٤٩} + ٢^{٣}" data-rtl="1" data-dig="h" data-mode="inline"></span></li></ol><table class="dt"><tbody><tr><th>س</th><th>١</th><th>٢</th><th>٣</th></tr><tr><td>ص</td><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>`,sample:true});
export function getDoc(){syncHtml();return doc;}
export function setDoc(d){doc=d&&d.html!=null?{...d,setup:{...DEFAULT_SETUP,...(d.setup||{})}}:SAMPLE_DOC();doc.html=sanitize(doc.html);mountBody();}
const body=()=>$('#docBody');
/* ---------- safety: anything loaded or pasted becomes plain document markup ---------- */
export function sanitize(html){const tpl=document.createElement('template');tpl.innerHTML=String(html||'');
  tpl.content.querySelectorAll('script,style,iframe,object,embed,link,meta,form,input,button,textarea,select').forEach(n=>n.remove());
  tpl.content.querySelectorAll('*').forEach(el=>{for(const a of [...el.attributes]){const n=a.name.toLowerCase(),v=a.value.trim().toLowerCase();
    if(n.startsWith('on')||((n==='href'||n==='src'||n==='xlink:href')&&(v.startsWith('javascript:')||(v.startsWith('data:')&&!v.startsWith('data:image/')))))el.removeAttribute(a.name);}});
  return tpl.innerHTML;}
/* ---------- equations inside the document ---------- */
export function eqHTML(tex,rtl,dig,mode){return `<span class="meq" contenteditable="false" data-tex="${esc(tex)}" data-rtl="${rtl?1:0}" data-dig="${dig||'h'}" data-mode="${mode||'inline'}"></span>`;}
function renderEq(span){const tex=span.dataset.tex||'',rtl=span.dataset.rtl==='1',dig=span.dataset.dig||'h',pt=+(span.dataset.pt||0)||(doc.setup.size*0.75*(span.dataset.mode==='block'?1.15:1));
  span.setAttribute('contenteditable','false');span.title=tex;
  try{const c=eqCanvas({tex,rtl,dig},{pt,dpi:192,color:'#111111'}),k=96/192,im=document.createElement('img');
    im.src=c.toDataURL('image/png');im.alt=tex;im.draggable=false;im.style.width=Math.round(c.width*k)+'px';im.style.verticalAlign=(-Math.round((c.hms.d+c.hms.pad)*k))+'px';
    span.replaceChildren(im);}catch(e){span.textContent=tex;}}
export function renderAllEq(root=body()){root.querySelectorAll('.meq').forEach(renderEq);root.querySelectorAll('img.ddraw').forEach(im=>{im.draggable=true;});}
export function insertEquation(eq,mode){restoreRange();const h=eqHTML(eq.tex,eq.rtl,eq.dig,mode);
  if(mode==='block')exec('insertHTML',`<p class="eqline">${h}</p><p><br></p>`);else exec('insertHTML',h+'&#8203;');renderAllEq();changed();}
export function appendHtml(html){syncHtml();doc.html=(doc.html.trim()?doc.html+'<div class="pb" contenteditable="false"></div>':'')+sanitize(html);mountBody();changed();}
export function updateLab(img,src,state){if(!img||!img.isConnected)return false;img.src=src;img.dataset.state=JSON.stringify(state);changed();return true;}
export function updateEquation(span,eq){if(!span||!span.isConnected)return insertEquation(eq,'inline');span.dataset.tex=eq.tex;span.dataset.rtl=eq.rtl?'1':'0';span.dataset.dig=eq.dig;renderEq(span);changed();}
/* ---------- selection helpers ---------- */
function inBody(n){const b=body();return b&&n&&(n===b||b.contains(n));}
function saveRange(){const s=getSelection();if(s.rangeCount&&inBody(s.anchorNode))savedRange=s.getRangeAt(0).cloneRange();}
export function restoreRange(){const b=body(),keep=savedRange;b.focus({preventScroll:true});if(keep&&inBody(keep.startContainer)){const s=getSelection();s.removeAllRanges();s.addRange(keep);savedRange=keep;}
  else{const r=document.createRange();r.selectNodeContents(b);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);}}
function exec(cmd,arg){try{document.execCommand('styleWithCSS',false,true);}catch(e){}return document.execCommand(cmd,false,arg);}
function curBlock(){const s=getSelection();let n=s.anchorNode;if(!inBody(n))n=savedRange&&savedRange.startContainer;while(n&&n!==body()&&!(n.nodeType===1&&/^(P|H1|H2|H3|H4|LI|BLOCKQUOTE|DIV|TD|TH)$/.test(n.tagName)))n=n.parentNode;return n&&n!==body()?n:null;}
function closestEl(sel){const s=getSelection();let n=s.anchorNode;if(!inBody(n)&&savedRange)n=savedRange.startContainer;if(n&&n.nodeType===3)n=n.parentNode;return n&&n.closest?n.closest(sel):null;}
/* ---------- commands used by the ribbon ---------- */
export function cmd(name,arg){if(name!=='find')restoreRange();const b=curBlock();
  switch(name){
    case 'bold':case 'italic':case 'underline':case 'strikeThrough':case 'superscript':case 'subscript':case 'insertOrderedList':case 'insertUnorderedList':case 'indent':case 'outdent':case 'removeFormat':case 'undo':case 'redo':case 'selectAll':case 'cut':case 'copy':exec(name);break;
    case 'align':exec({right:'justifyRight',center:'justifyCenter',left:'justifyLeft',justify:'justifyFull'}[arg]);break;
    case 'block':exec('formatBlock',arg);break;
    case 'color':exec('foreColor',arg);break;
    case 'highlight':exec('hiliteColor',arg);break;
    case 'font':exec('fontName',arg);break;
    case 'size':{exec('fontSize','7');body().querySelectorAll('font[size="7"],span[style*="xxx-large"]').forEach(f=>{const s=document.createElement('span');s.style.fontSize=arg+'pt';s.innerHTML=f.innerHTML;f.replaceWith(s);});break;}
    case 'dir':if(b){const blk=b.closest('li')?b.closest('ol,ul'):b;blk.setAttribute('dir',arg);blk.style.textAlign='';}break;
    case 'spacing':if(b)b.style.lineHeight=arg;break;
    case 'table':{const [r,c]=arg;const row=i=>`<tr>${Array.from({length:c},()=>i===0?'<th><br></th>':'<td><br></td>').join('')}</tr>`;exec('insertHTML',`<table class="dt"><tbody>${Array.from({length:r},(_,i)=>row(i)).join('')}</tbody></table><p><br></p>`);break;}
    case 'tableOp':tableOp(arg);break;
    case 'image':exec('insertHTML',`<img class="dimg" src="${arg.src}" style="width:${arg.w||50}%" alt="">`);break;
    case 'drawing':exec('insertHTML',`<img class="dimg ddraw" src="${arg.src}" data-draw="${esc(JSON.stringify(arg.data))}" style="width:60%" alt="">`);break;
    case 'labimg':exec('insertHTML',`<img class="dimg dlab" data-lab="${arg.kind}" data-state="${esc(JSON.stringify(arg.state))}" src="${arg.src}" style="width:${arg.w||80}%;display:block;margin:6px auto" alt="">`);break;
    case 'textbox':exec('insertHTML',`<div class="tbox" style="width:45%"><p>${esc(t('tboxText'))}</p></div><p><br></p>`);break;
    case 'columns':exec('insertHTML',`<div class="cols" style="column-count:${arg}"><p>${esc(t('colsText'))}</p></div><p><br></p>`);break;
    case 'pagebreak':exec('insertHTML','<div class="pb" contenteditable="false"></div><p><br></p>');break;
    case 'hr':exec('insertHTML','<hr><p><br></p>');break;
    case 'link':break;}
  renderAllEq();changed();}
function tableOp(op){const cell=closestEl('td,th');if(!cell)return;const tr=cell.parentNode,tb=tr.parentNode,table=cell.closest('table'),ci=[...tr.children].indexOf(cell);
  const blank=tag=>{const e=document.createElement(tag);e.innerHTML='<br>';return e;};
  if(op==='rowBelow'||op==='rowAbove'){const nr=document.createElement('tr');[...tr.children].forEach(()=>nr.appendChild(blank('td')));op==='rowBelow'?tr.after(nr):tr.before(nr);}
  else if(op==='colAfter'||op==='colBefore'){table.querySelectorAll('tr').forEach(r=>{const ref=r.children[ci];if(!ref)return;const n=blank(ref.tagName.toLowerCase());op==='colAfter'?ref.after(n):ref.before(n);});}
  else if(op==='delRow'){if(tb.children.length>1)tr.remove();else table.remove();}
  else if(op==='delCol'){const n=tr.children.length;table.querySelectorAll('tr').forEach(r=>{if(n>1&&r.children[ci])r.children[ci].remove();});if(n<=1)table.remove();}
  else if(op==='delTable')table.remove();
  else if(op==='header'){const first=table.querySelector('tr');[...first.children].forEach(c=>{const n=document.createElement(c.tagName==='TH'?'td':'th');n.innerHTML=c.innerHTML;c.replaceWith(n);});}}
/* move a picture/drawing/text box one line up (-1) or down (1): it is first given its own line, then that line swaps with its neighbour */
function moveObj(el,dir){const B=body();let line=el;while(line.parentElement&&line.parentElement!==B)line=line.parentElement;if(line.parentElement!==B)return;
  if(line===el){const w=document.createElement('p');el.before(w);w.appendChild(el);line=w;} // a picture straight in the page body gets a line of its own
  const alone=[...line.childNodes].every(n=>n===el||(n.nodeType===3&&!n.textContent.trim())||n.nodeName==='BR');
  // sharing a line with text: taking it onto its own line just above or below that text is already one step
  if(!alone){const np=document.createElement('p');np.appendChild(el);if(dir<0)line.before(np);else line.after(np);el.scrollIntoView({block:'nearest'});return;}
  const nb=dir<0?line.previousElementSibling:line.nextElementSibling;if(nb){if(dir<0)nb.before(line);else nb.after(line);}
  el.scrollIntoView({block:'nearest'});}
export function tableAtCaret(){return !!closestEl('td,th');}
/* ---------- selected objects (equation, picture, drawing, text box) ---------- */
function selectObj(el){$$('#docBody .osel').forEach(x=>x.classList.remove('osel'));selObj=el;if(el)el.classList.add('osel');api.onSelect&&api.onSelect(el);}
export function selected(){return selObj&&selObj.isConnected?selObj:null;}
export function objOp(op,v){const el=selected();if(!el)return;
  if(op==='width'){el.style.width=v+'%';}
  else if(op==='float'){el.style.float=v==='none'?'':v;el.style.display=v==='center'?'block':'';el.style.margin=v==='center'?'6px auto':v==='none'?'':'4px 8px';if(v==='center')el.style.float='';}
  else if(op==='delete'){el.remove();selectObj(null);}
  else if(op==='move')moveObj(el,v);
  else if(op==='mode'&&el.classList.contains('meq')){el.dataset.mode=v;const p=el.closest('p');if(v==='block'){const np=document.createElement('p');np.className='eqline';el.replaceWith(np);np.appendChild(el);}else if(p&&p.classList.contains('eqline'))p.classList.remove('eqline');renderEq(el);}
  else if(op==='pt'&&el.classList.contains('meq')){el.dataset.pt=v;renderEq(el);}
  changed();api.onSelect&&api.onSelect(el);}
/* ---------- page view ---------- */
export function pageSize(s=doc.setup){let [w,h]=PAPERS[s.paper]||PAPERS.A4;if(s.orient==='l')[w,h]=[h,w];return {w,h,W:w*MM,H:h*MM};}
export function applySetup(){const s=doc.setup,{W,H}=pageSize(),P=$('#docPage');if(!P)return;
  P.style.width=W+'px';P.style.minHeight=H+'px';P.style.padding=`${s.mt*MM}px ${s.mr*MM}px ${s.mb*MM}px ${s.ml*MM}px`;
  const content=H-(s.mt+s.mb)*MM;P.style.setProperty('--pageH',H+'px');P.style.setProperty('--cont',content+'px');P.style.setProperty('--mt',s.mt*MM+'px');
  const b=body();b.setAttribute('dir',s.dir);b.dataset.dig=s.dir==='rtl'?s.dig:'w';b.style.fontFamily=`"${s.font}","IBM Plex Sans Arabic",Tahoma,sans-serif`;b.style.fontSize=s.size+'px';
  $('#docHdr').textContent=fill(s.header,1,1);$('#docFtr').textContent=s.pnum?fill(s.footer,1,'…'):'';
  $('#docWm').textContent=s.watermark||'';$('#docWm').classList.toggle('hidden',!s.watermark);
  zoom();}
export function zoom(){const P=$('#docPage');if(!P)return;const z=api.zoom?api.zoom():1;P.style.transform=`scale(${z})`;P.style.transformOrigin=doc.setup.dir==='rtl'?'top right':'top left';
  const {H}=pageSize();$('#docScroll').style.setProperty('--zh',(Math.max(H,P.offsetHeight)*z+40)+'px');}
const dnum=(n,s=doc.setup)=>s.dir==='rtl'&&s.dig==='h'?String(n).replace(/[0-9]/g,d=>AR[d]):String(n);
function fill(tpl,page,pages,s=doc.setup){const d=new Date();return String(tpl||'').replace(/\{page\}/g,dnum(page,s)).replace(/\{pages\}/g,dnum(pages,s)).replace(/\{date\}/g,dnum(d.toLocaleDateString(s.dir==='rtl'?'ar-KW-u-nu-latn':'en-GB'),s)).replace(/\{title\}/g,doc.title||'');}
function mountBody(){const b=body();if(!b)return;b.innerHTML=doc.html||'<p><br></p>';renderAllEq();applySetup();}
function syncHtml(){const b=body();if(!b||!doc)return;const c=b.cloneNode(true);c.querySelectorAll('.meq').forEach(s=>s.replaceChildren());c.querySelectorAll('.osel').forEach(x=>x.classList.remove('osel'));doc.html=c.innerHTML;}
function changed(){clearTimeout(saveT);saveT=setTimeout(()=>{syncHtml();doc.sample=false;store.set('hms-doc',doc);api.onChange&&api.onChange(doc);},400);api.onStats&&api.onStats(stats());}
export function stats(){const b=body();if(!b)return {words:0,pages:1};const words=(b.innerText||'').trim().split(/\s+/).filter(Boolean).length;const {H}=pageSize(),s=doc.setup,cont=H-(s.mt+s.mb)*MM;return {words,pages:Math.max(1,Math.ceil(b.scrollHeight/cont))};}
/* ---------- find and replace ---------- */
function textNodes(){const w=document.createTreeWalker(body(),NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentNode.closest('.meq')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});const out=[];let n;while((n=w.nextNode()))out.push(n);return out;}
export function find(q,from){if(!q)return false;const ns=textNodes();let start=0,startNode=null;const s=getSelection();
  if(from&&s.rangeCount&&inBody(s.anchorNode)){startNode=s.focusNode;start=s.focusOffset;}
  let passed=!startNode;for(let round=0;round<2;round++){for(const n of ns){if(!passed){if(n===startNode)passed=true;else continue;}
      const i=n.data.toLowerCase().indexOf(q.toLowerCase(),n===startNode?start:0);if(i>=0){const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+q.length);s.removeAllRanges();s.addRange(r);
        (n.parentNode.scrollIntoView&&n.parentNode.scrollIntoView({block:'center'}));savedRange=r.cloneRange();return true;}}startNode=null;passed=true;}
  return false;}
export function replace(q,w){const s=getSelection();if(s.rangeCount&&s.toString().toLowerCase()===q.toLowerCase()&&inBody(s.anchorNode)){exec('insertText',w);changed();}return find(q,true);}
export function replaceAll(q,w){if(!q)return 0;let n=0;for(const tn of textNodes()){const re=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');const v=tn.data.replace(re,()=>{n++;return w;});if(v!==tn.data)tn.data=v;}changed();return n;}
/* ---------- pagination for preview, print and PDF ---------- */
function pageShell(s,no,total){const {W,H}=pageSize(s),pg=document.createElement('div');pg.className='ppage';pg.style.width=W+'px';pg.style.height=H+'px';
  pg.innerHTML=`${s.watermark?`<div class="pwm">${esc(s.watermark)}</div>`:''}<div class="phdr" style="top:${s.mt*MM*0.35}px;left:${s.ml*MM}px;right:${s.mr*MM}px">${esc(fill(s.header,no,total,s))}</div>
    <div class="pc" dir="${s.dir}" data-dig="${s.dir==='rtl'?s.dig:'w'}" style="top:${s.mt*MM}px;left:${s.ml*MM}px;right:${s.mr*MM}px;height:${H-(s.mt+s.mb)*MM}px;font-family:'${s.font}','IBM Plex Sans Arabic',Tahoma,sans-serif;font-size:${s.size}px"></div>
    <div class="pftr" style="bottom:${s.mb*MM*0.35}px;left:${s.ml*MM}px;right:${s.mr*MM}px">${s.pnum?esc(fill(s.footer,no,total,s)):''}</div>`;return pg;}
function splitByWords(blk,pc,lim){// move as much of a long paragraph as fits; returns the remainder or null
  const words=(blk.textContent||'').split(/(\s+)/);if(blk.querySelector('img,.meq,table')||words.length<4)return null;
  let lo=1,hi=words.length,best=0;const probe=blk.cloneNode(false);pc.appendChild(probe);
  while(lo<=hi){const mid=(lo+hi)>>1;probe.textContent=words.slice(0,mid).join('');if(pc.scrollHeight<=lim){best=mid;lo=mid+1;}else hi=mid-1;}
  probe.remove();if(!best)return null;const a=blk.cloneNode(false);a.textContent=words.slice(0,best).join('');const b=blk.cloneNode(false);b.textContent=words.slice(best).join('').replace(/^\s+/,'');return [a,b];}
export function paginate(d){if(!d){syncHtml();d=doc;}const s={...DEFAULT_SETUP,...d.setup},host=document.createElement('div');host.className='phost';document.body.appendChild(host);
  const src=document.createElement('div');src.innerHTML=d.html;renderAllEq(src);
  // list numbers are written into the page so every renderer (preview, PDF) shows them
  src.querySelectorAll('ol,ul').forEach(list=>{let n=+list.getAttribute('start')||1;list.style.listStyle='none';list.style.paddingInlineStart='0.4em';list.querySelectorAll(':scope>li').forEach(li=>{const m=document.createElement('span');m.className='lm';m.textContent=list.tagName==='OL'?dnum(n++)+'. ':'• ';li.prepend(m);});});
  const pages=[];let cur=null,pc=null,lim=0;const newPage=()=>{cur=pageShell(s,pages.length+1,0);host.appendChild(cur);pages.push(cur);pc=cur.querySelector('.pc');lim=pc.clientHeight;};newPage();
  const queue=[...src.childNodes].map(n=>{if(n.nodeType===3){if(!n.data.trim())return null;const p=document.createElement('p');p.textContent=n.data;return p;}return n;}).filter(Boolean);
  while(queue.length){const b=queue.shift();if(b.classList&&b.classList.contains('pb')){if(pc.childNodes.length)newPage();continue;}
    pc.appendChild(b);if(pc.scrollHeight<=lim+1)continue;
    if(b.classList&&b.classList.contains('qk')){if(pc.childNodes.length>1){b.remove();newPage();pc.appendChild(b);}continue;}
    if(b.tagName==='TABLE'){b.remove();const rows=[...b.querySelectorAll('tr')],head=rows[0]&&rows[0].querySelector('th')?rows[0]:null;let t2=b.cloneNode(false),tb=document.createElement('tbody');t2.appendChild(tb);pc.appendChild(t2);
      for(const r of rows){tb.appendChild(r);if(pc.scrollHeight>lim+1&&tb.children.length>1){r.remove();newPage();t2=b.cloneNode(false);tb=document.createElement('tbody');t2.appendChild(tb);pc.appendChild(t2);if(head&&r!==head)tb.appendChild(head.cloneNode(true));tb.appendChild(r);}}continue;}
    b.remove();const parts=splitByWords(b,pc,lim);if(parts){pc.appendChild(parts[0]);newPage();queue.unshift(parts[1]);continue;}
    if(pc.childNodes.length){newPage();}pc.appendChild(b);}
  pages.forEach((pg,i)=>{pg.querySelector('.phdr').textContent=fill(s.header,i+1,pages.length,s);pg.querySelector('.pftr').textContent=s.pnum?fill(s.footer,i+1,pages.length,s):'';});
  return {pages,host};}
export function openPreview(){const {pages,host}=paginate(),P=$('#prevPages');P.replaceChildren();const z=Math.min(1,(P.clientWidth||innerWidth-40)/(pages[0].offsetWidth+30));
  pages.forEach(pg=>{const w=document.createElement('div');w.className='pwrap';w.style.width=pg.offsetWidth*z+'px';w.style.height=pg.offsetHeight*z+'px';pg.style.transform=`scale(${z})`;w.appendChild(pg);P.appendChild(w);});host.remove();
  $('#prevCount').textContent=`${dnum(pages.length)} ${t('pagesW')}`;$('#docPrev').classList.remove('hidden');}
export async function exportPdf(d){const {pages,host}=paginate(d);host.style.cssText='position:fixed;left:0;top:0;z-index:-100;visibility:visible';const {jsPDF}=await import('jspdf'),h2c=(await import('html2canvas')).default,s=d?{...DEFAULT_SETUP,...d.setup}:doc.setup,{w,h}=pageSize(s);
  const pdf=new jsPDF({unit:'mm',format:[w,h],orientation:s.orient==='l'?'landscape':'portrait',compress:true});
  try{for(let i=0;i<pages.length;i++){const c=await h2c(pages[i],{scale:2,backgroundColor:'#ffffff',logging:false});if(i)pdf.addPage([w,h],s.orient==='l'?'landscape':'portrait');pdf.addImage(c.toDataURL('image/jpeg',.93),'JPEG',0,0,w,h);}}
  finally{host.remove();}
  return pdf.output('blob');}
export function print(d){const {pages,host}=paginate(d),{w,h}=pageSize(d?{...DEFAULT_SETUP,...d.setup}:doc.setup);let root=$('#printRoot');if(!root){root=document.createElement('div');root.id='printRoot';document.body.appendChild(root);}
  root.replaceChildren(...pages);host.remove();let st=$('#printPage');if(!st){st=document.createElement('style');st.id='printPage';document.head.appendChild(st);}st.textContent=`@page{size:${w}mm ${h}mm;margin:0}`;
  try{window.print();return true;}catch(e){return false;}}
/* ---------- wiring ---------- */
export function initDoc(a){api=a;const saved=store.get('hms-doc',null);doc=saved&&saved.html!=null?{...saved,setup:{...DEFAULT_SETUP,...saved.setup}}:SAMPLE_DOC();doc.html=sanitize(doc.html);}
export function wireDoc(){const b=body();mountBody();
  ['keyup','mouseup','touchend'].forEach(ev=>b.addEventListener(ev,()=>{saveRange();api.onCaret&&api.onCaret();}));
  document.addEventListener('selectionchange',()=>{if(inBody(getSelection().anchorNode))saveRange();});
  b.addEventListener('input',changed);
  b.addEventListener('paste',e=>{const html=e.clipboardData.getData('text/html');if(html){e.preventDefault();exec('insertHTML',sanitize(html));renderAllEq();changed();}});
  b.addEventListener('click',e=>{const o=e.target.closest('.meq,img.dimg,.tbox');if(o&&inBody(o)){selectObj(o);}else selectObj(null);});
  b.addEventListener('dblclick',e=>{const q=e.target.closest('.meq');if(q){api.editEquation&&api.editEquation(q);return;}
    const lb=e.target.closest('img.dlab');if(lb){api.editLab&&api.editLab(lb);return;}
    const d=e.target.closest('img.ddraw');if(d){let data=null;try{data=JSON.parse(d.dataset.draw);}catch(x){}openDrawFor(data,nd=>{const c=figCanvas(nd,2);d.src=c.toDataURL('image/png');d.dataset.draw=JSON.stringify(nd);changed();});}});
  b.addEventListener('keydown',e=>{if((e.key==='Backspace'||e.key==='Delete')&&selected()&&!selected().classList.contains('tbox')){e.preventDefault();objOp('delete');}});
  $('#prevClose').onclick=()=>$('#docPrev').classList.add('hidden');
  $('#docHdr').onclick=()=>api.pageSetup&&api.pageSetup();$('#docFtr').onclick=()=>api.pageSetup&&api.pageSetup();}
export function insertDrawing(){openDrawFor(null,data=>{const c=figCanvas(data,2);cmd('drawing',{src:c.toDataURL('image/png'),data});});}
export function insertPicture(file){const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,1600/im.naturalWidth),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);cmd('image',{src:c.toDataURL('image/jpeg',.88),w:50});};im.src=r.result;};r.readAsDataURL(file);}
export const DOC_HTML=`<div class="docwrap">
  <div class="docnote" id="docNote"></div>
  <div class="docscroll" id="docScroll"><div class="docpage" id="docPage"><div class="dwm hidden" id="docWm"></div><div class="dhdr" id="docHdr" title=""></div>
    <div class="docbody" id="docBody" contenteditable="true" spellcheck="true" aria-label="Document"></div><div class="dftr" id="docFtr"></div></div></div>
  <div class="docprev hidden" id="docPrev"><div class="prevbar"><b data-i="preview">معاينة الطباعة</b><small id="prevCount"></small><span style="flex:1"></span>
    <button class="btn sm" id="prevPrint" data-i="print">طباعة</button><button class="btn sm pri" id="prevPdf">PDF</button><button class="btn sm" id="prevDocx">Word</button><button class="btn sm ghost" id="prevClose" data-i="close">إغلاق</button></div><div class="prevpages" id="prevPages"></div></div>
</div>`;
