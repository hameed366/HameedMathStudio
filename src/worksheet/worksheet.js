/* Worksheet and test builder: questions with answers, several versions, student and teacher copies,
   free drawings and pictures, import from Word and PDF, export to PDF and Word (with editable equations). */
import {mathLayout,MED,FONT,AR} from '../core/engine.js';
import {thumb,eqPng} from '../core/render.js';
import {toOMML} from '../core/omml.js';
import {store} from '../core/store.js';
import {t} from '../i18n.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const DPR=Math.min(3,window.devicePixelRatio||1);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let api={};const toast=(...a)=>api.toast(...a),saveFile=(...a)=>api.saveFile(...a);
const COLORS=['#111111','#1d3fa8','#c62828','#1b7f3a'];
const num=n=>ws.dir!=='ltr'&&ws.dig!=='w'?String(n).replace(/[0-9]/g,d=>AR[d]):String(n);
export function getWs(){return ws;}
export function setWs(w){ws=w;if(!ws.dir)ws.dir='rtl';hist=[];fut=[];fillHeader();renderWs();}
export function canUndo(){return hist.length>0;}export function canRedo(){return fut.length>0;}
/* ---------- worksheet state + undo ---------- */
export const SAMPLE=()=>({dir:'rtl',word:'omml',wordAr:'omml',school:'',subject:'الرياضيات',grade:'',title:'ورقة عمل',versions:2,lines:3,shuffle:true,key:true,sample:true,items:[
 {id:1,q:'أوجد ناتج:',tex:'\\frac{٣}{٤} + \\frac{١}{٢}',ans:'\\frac{٣}{٤} + \\frac{٢}{٤} = \\frac{٥}{٤} = \\frac{١}{٤}{١}',rtl:true,dig:'h'},
 {id:2,q:'حل المعادلة:',tex:'٣س + ٥ = ٢٠',ans:'٣س = ١٥ \\Rightarrow س = ٥',rtl:true,dig:'h'},
 {id:3,q:'أوجد قيمة المقدار:',tex:'\\sqrt{٤٩} + ٢^{٣}',ans:'٧ + ٨ = ١٥',rtl:true,dig:'h'},
 {id:4,q:'أوجد مساحة دائرة طول نصف قطرها ٧ سم (استخدم π ≈ ٣٫١٤).',tex:'',ans:'م = \\pi نق^{٢} = ٣٫١٤ \\times ٧^{٢} = ١٥٣٫٨٦\\ \\text{سم}^{٢}',rtl:true,dig:'h'},
 {id:5,q:'أوجد قيمة المقدار عندما س = ٢:',tex:'\\left(س + ١\\right)^{٢} − ٤',ans:'\\left(٢ + ١\\right)^{٢} − ٤ = ٩ − ٤ = ٥',rtl:true,dig:'h'}]});
let ws=SAMPLE(),hist=[],fut=[],view={v:0,teacher:false};
export let editId=null;export function setEditId(v){editId=v;renderItems();}
const saveWs=()=>{store.set('hms-ws',ws);api.onWsChange&&api.onWsChange(ws);};
export function change(fn){hist.push(JSON.stringify(ws));if(hist.length>100)hist.shift();fut=[];fn();ws.sample=false;saveWs();renderWs();}
export function wsUndo(){if(!hist.length)return;fut.push(JSON.stringify(ws));ws=JSON.parse(hist.pop());saveWs();fillHeader();renderWs();}
export function wsRedo(){if(!fut.length)return;hist.push(JSON.stringify(ws));ws=JSON.parse(fut.pop());saveWs();fillHeader();renderWs();}
export const nextId=()=>ws.items.reduce((m,i)=>Math.max(m,i.id||0),0)+1;

export function renderItems(){const E=$('#items');let n=0;const qs=ws.items.filter(i=>i.type!=='break'&&!i.full).length;
  $('#wsCount').textContent=`${num(qs)} ${t('items')}`;$('#sampleNote').classList.toggle('hidden',!ws.sample);
  if(!ws.items.length){E.innerHTML=`<p class="empty">${t('empty')}</p>`;return;}
  E.innerHTML=ws.items.map((it,i)=>{const bt=`<div class="b"><button data-up="${i}" title="${t('up')}">↑</button><button data-dn="${i}" title="${t('down')}">↓</button>${it.type==='break'||it.type==='img'?'':`<button data-ed="${it.id}" title="${t('edit')}">✎</button>`}${(it.type==='img'||it.type==='draw')&&!it.full?`<button data-al="${i}" title="${t('figPlace')}" aria-label="${t('figPlace')}">${{c:'↔',e:'⇤'}[it.al]||'⇥'}</button><button data-sc="${i}" title="${t('figSize')}" aria-label="${t('figSize')}">${num(it.sc||100)}${ws.dir==='ltr'?'%':'٪'}</button>`:''}<button data-rm="${i}" title="${t('del')}">✕</button></div>`,hd=`<span class="hd" data-ix="${i}" title="⇅">⋮⋮</span>`;
    if(it.type==='break')return `<div class="row br">${hd}<span>${t('pageBreak')}</span>${bt}</div>`;
    const nn=it.full?'▣':num(++n);
    return `<div class="row${it.id===editId?' ed':''}">${hd}<span class="n">${nn}</span><div class="c">${it.q?`<span dir="auto">${esc(it.q)}</span>`:''}${it.tex||it.type==='draw'||it.type==='img'?`<canvas data-th="${i}"></canvas>`:''}</div>${bt}</div>`;}).join('');
  $$('#items canvas[data-th]').forEach(c=>{const it=ws.items[+c.dataset.th];if(it.type==='draw'||it.type==='img')figThumb(c,it);else thumb(c,it.tex,it.rtl,{fs:17,maxW:320,dig:it.dig});});
  // picture position (right → centre → left) and size (100 → 75 → 50 → 125 %), one tap each
  $$('#items [data-al]').forEach(b=>b.onclick=()=>{const it=ws.items[+b.dataset.al];change(()=>{it.al={s:'c',c:'e',e:'s'}[it.al||'s'];});});
  $$('#items [data-sc]').forEach(b=>b.onclick=()=>{const it=ws.items[+b.dataset.sc];change(()=>{it.sc={100:75,75:50,50:125,125:100}[it.sc||100]||100;});});
  $$('#items [data-up]').forEach(b=>b.onclick=()=>{const i=+b.dataset.up;if(i>0)change(()=>{const a=ws.items;[a[i-1],a[i]]=[a[i],a[i-1]];});});
  $$('#items [data-dn]').forEach(b=>b.onclick=()=>{const i=+b.dataset.dn;if(i<ws.items.length-1)change(()=>{const a=ws.items;[a[i+1],a[i]]=[a[i],a[i+1]];});});
  $$('#items [data-ed]').forEach(b=>b.onclick=()=>{const it=ws.items.find(i=>i.id===+b.dataset.ed);if(it&&it.type==='draw')openDraw(it);else api.editItem(it);});
  $$('#items [data-rm]').forEach(b=>b.onclick=()=>{const i=+b.dataset.rm;if(ws.items[i].id===editId)api.endEdit();change(()=>ws.items.splice(i,1));});
  dragWire();}

/* ---------- figures: free drawings and pictures on the worksheet ---------- */
const IMGS=new Map();
function getImg(src){let im=IMGS.get(src);if(!im){im=new Image();im.onload=()=>{clearTimeout(getImg.t);getImg.t=setTimeout(()=>{renderPages();renderItems();},60);};im.src=src;IMGS.set(src,im);}return im.complete&&im.naturalWidth?im:null;}
const loadAll=()=>Promise.all(ws.items.filter(i=>i.type==='img').map(i=>new Promise(r=>{const im=IMGS.get(i.src)||(getImg(i.src),IMGS.get(i.src));if(im.complete)r();else{im.addEventListener('load',r,{once:true});im.addEventListener('error',r,{once:true});}})));
function figSize(it,cw,ind){const full=it.type==='img'&&it.full;let w=full?cw:Math.min(cw-ind,(it.type==='draw'?520:Math.max(120,(it.w||400)*.75))*(it.sc||100)/100);let h=w*(it.h||200)/(it.w||400);const mh=PH-MG*2-230;if(h>mh){w*=mh/h;h=mh;}return {w,h,full};}
function drawFig(x,it,X,Y,w,h){x.save();
  if(it.type==='img'){const im=getImg(it.src);if(im)x.drawImage(im,X,Y,w,h);else{x.strokeStyle='#c4cad8';x.strokeRect(X,Y,w,h);}x.restore();return;}
  const k=w/it.w;x.translate(X,Y);x.scale(k,k);x.beginPath();x.rect(0,0,it.w,it.h);x.clip();
  if(it.grid){x.strokeStyle='#dfe5f1';x.lineWidth=1/k;for(let gx=0;gx<=it.w;gx+=25){x.beginPath();x.moveTo(gx,0);x.lineTo(gx,it.h);x.stroke();}for(let gy=0;gy<=it.h;gy+=25){x.beginPath();x.moveTo(0,gy);x.lineTo(it.w,gy);x.stroke();}}
  strokesOn(x,it.strokes);x.restore();}
function strokesOn(x,strokes){x.lineCap='round';x.lineJoin='round';for(const s of strokes||[]){x.strokeStyle=s.tool==='erase'?'#ffffff':s.c;x.lineWidth=s.tool==='erase'?s.w*4:s.w;x.beginPath();const p=s.pts;if(!p.length)continue;
    if(s.tool==='circle'&&p.length>1){const r=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]);x.arc(p[0][0],p[0][1],r,0,Math.PI*2);}
    else{x.moveTo(p[0][0],p[0][1]);if(p.length===1)x.lineTo(p[0][0]+.1,p[0][1]);for(let i=1;i<p.length;i++)x.lineTo(p[i][0],p[i][1]);}x.stroke();}}
export function figCanvas(it,scale=2){const w=it.type==='img'?Math.min(1400,it.w):it.w,h=w*it.h/it.w,c=document.createElement('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);drawFig(x,it,0,0,c.width,c.height);return c;}
function figThumb(cv,it){const W=Math.min(180,it.w),H=W*it.h/it.w;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);cv.style.width=W+'px';cv.style.height=H+'px';const x=cv.getContext('2d');x.scale(DPR,DPR);x.fillStyle='#fff';x.fillRect(0,0,W,H);drawFig(x,it,0,0,W,H);}

/* free drawing pad */
const PAD={w:800,h:400,strokes:[],tool:'pen',c:'#111111',lw:4,cur:null,edit:null};
export function openDrawFor(init,cb){openDraw(init?{id:null,...init}:null);PAD.cb=cb;}
export function openDraw(it){PAD.cb=null;PAD.edit=it?it.id:null;PAD.strokes=it?JSON.parse(JSON.stringify(it.strokes)):[];$('#dq').value=it?it.q||'':'';$('#dGrid').checked=it?!!it.grid:true;
  $('#drawOv').classList.remove('hidden');setTimeout(padDraw,30);}
function padDraw(){const c=$('#padC'),r=c.getBoundingClientRect();if(!r.width)return;c.width=Math.round(r.width*DPR);c.height=Math.round(r.height*DPR);const x=c.getContext('2d'),k=r.width/PAD.w*DPR;x.scale(k,k);
  x.fillStyle='#fff';x.fillRect(0,0,PAD.w,PAD.h);if($('#dGrid').checked){x.strokeStyle='#e3e8f3';x.lineWidth=1;for(let gx=0;gx<=PAD.w;gx+=25){x.beginPath();x.moveTo(gx,0);x.lineTo(gx,PAD.h);x.stroke();}for(let gy=0;gy<=PAD.h;gy+=25){x.beginPath();x.moveTo(0,gy);x.lineTo(PAD.w,gy);x.stroke();}}
  strokesOn(x,PAD.cur?PAD.strokes.concat([PAD.cur]):PAD.strokes);}
export function padWire(){const c=$('#padC');const pt=e=>{const r=c.getBoundingClientRect();return [Math.round((e.clientX-r.left)/r.width*PAD.w*10)/10,Math.round((e.clientY-r.top)/r.height*PAD.h*10)/10];};
  c.addEventListener('pointerdown',e=>{e.preventDefault();c.setPointerCapture(e.pointerId);PAD.cur={tool:PAD.tool,c:PAD.c,w:PAD.lw,pts:[pt(e)]};padDraw();});
  c.addEventListener('pointermove',e=>{if(!PAD.cur)return;const p=pt(e);if(PAD.cur.tool==='line'||PAD.cur.tool==='circle')PAD.cur.pts[1]=p;else PAD.cur.pts.push(p);padDraw();});
  const end=()=>{if(PAD.cur){PAD.strokes.push(PAD.cur);PAD.cur=null;padDraw();}};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
  $('#dCol').innerHTML=COLORS.map(cl=>`<button data-c="${cl}" style="background:${cl}" class="${cl===PAD.c?'on':''}" aria-label="${cl}"></button>`).join('');
  $$('#dCol button').forEach(b=>b.onclick=()=>{PAD.c=b.dataset.c;$$('#dCol button').forEach(x=>x.classList.toggle('on',x===b));});
  $$('#dTool button').forEach(b=>{b.classList.toggle('on',b.dataset.v===PAD.tool);b.onclick=()=>{PAD.tool=b.dataset.v;$$('#dTool button').forEach(x=>x.classList.toggle('on',x===b));};});
  $$('#dW button').forEach(b=>{b.classList.toggle('on',+b.dataset.v===PAD.lw);b.onclick=()=>{PAD.lw=+b.dataset.v;$$('#dW button').forEach(x=>x.classList.toggle('on',x===b));};});
  $('#dGrid').onchange=padDraw;$('#dUndo').onclick=()=>{PAD.strokes.pop();padDraw();};$('#dClear').onclick=()=>{PAD.strokes=[];padDraw();};
  $('#dCancel').onclick=()=>$('#drawOv').classList.add('hidden');
  $('#dSave').onclick=()=>{if(!PAD.strokes.length){$('#drawOv').classList.add('hidden');return;}const data={type:'draw',q:$('#dq').value.trim(),strokes:PAD.strokes,w:PAD.w,h:PAD.h,grid:$('#dGrid').checked};
    if(PAD.cb){const cb=PAD.cb;PAD.cb=null;$('#drawOv').classList.add('hidden');cb(data);return;}
    change(()=>{const it=PAD.edit!=null&&ws.items.find(i=>i.id===PAD.edit);if(it)Object.assign(it,data);else ws.items.push({id:nextId(),...data});});$('#drawOv').classList.add('hidden');};
  new ResizeObserver(()=>{if(!$('#drawOv').classList.contains('hidden'))padDraw();}).observe(c);}

/* pictures and imports */
export function addPicture(file){const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,1400/im.naturalWidth),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);const src=c.toDataURL('image/jpeg',.88);
    change(()=>ws.items.push({id:nextId(),type:'img',q:'',src,w:c.width,h:c.height}));};im.src=r.result;};r.readAsDataURL(file);}
// pdf.js (legacy build for older iPads) runs its worker on the main thread, so it also works offline from one file
async function pdfjs(){const lib=await import('pdfjs-dist/legacy/build/pdf.mjs');if(!globalThis.pdfjsWorker){const w=await import('pdfjs-dist/legacy/build/pdf.worker.mjs');globalThis.pdfjsWorker=w;}return lib;}
export let impFile=null;export function setImpFile(f){impFile=f;}
export async function importDocx(f){const JSZip=(await import('jszip')).default;const z=await JSZip.loadAsync(f),xml=await z.file('word/document.xml').async('string'),d=new DOMParser().parseFromString(xml,'application/xml');
  const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',ps=[...d.getElementsByTagNameNS(W,'p')].map(p=>[...p.getElementsByTagNameNS(W,'t')].map(x=>x.textContent).join('').trim()).filter(Boolean);
  if(!ps.length)throw 0;change(()=>{let id=nextId();for(const q of ps)ws.items.push({id:id++,q,tex:'',ans:'',rtl:pr(),dig:'h'});});toast(`${t('tImp')}: ${num(ps.length)}`);}
export async function importPdf(mode){const f=impFile;$('#impOv').classList.add('hidden');if(!f)return;toast(t('tLoading'),6000);
  const lib=await pdfjs(),doc=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,enableXfa:false}).promise   /* a PDF never runs code */,add=[];
  for(let n=1;n<=Math.min(doc.numPages,40);n++){const pg=await doc.getPage(n);
    if(mode==='pages'){const vp=pg.getViewport({scale:1.6}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
      await pg.render({canvasContext:x,viewport:vp}).promise;if(add.length)add.push({type:'break'});add.push({type:'img',full:true,q:'',src:c.toDataURL('image/jpeg',.85),w:c.width,h:c.height});}
    else{const tc=await pg.getTextContent(),rows=new Map();for(const it of tc.items){if(!it.str.trim())continue;const y=Math.round(it.transform[5]/4);if(!rows.has(y))rows.set(y,[]);rows.get(y).push(it);}
      [...rows.keys()].sort((a,b)=>b-a).forEach(y=>{const r=rows.get(y).sort((a,b)=>pr()?b.transform[4]-a.transform[4]:a.transform[4]-b.transform[4]);const q=r.map(i=>i.str).join(' ').replace(/\s+/g,' ').trim();if(q)add.push({q,tex:'',ans:'',rtl:pr(),dig:'h'});});}}
  if(!add.length){toast(t('tImpFail'));return;}change(()=>{let id=nextId();for(const it of add)ws.items.push({id:id++,...it});});toast(`${t('tImp')}: ${num(add.filter(i=>i.type!=='break').length)}`);}

/* reordering by dragging the handle */
export function dragWire(){$$('#items .hd').forEach(h=>h.addEventListener('pointerdown',e=>{e.preventDefault();const rows=$$('#items .row'),from=+h.dataset.ix,row=rows[from];h.setPointerCapture(e.pointerId);row.classList.add('drag');let to=from;
  const mv=ev=>{rows.forEach(r=>r.classList.remove('over','overb'));to=from;for(let i=0;i<rows.length;i++){const rc=rows[i].getBoundingClientRect();if(ev.clientY<rc.top+rc.height/2){to=i;break;}to=i+1;}
    const tgt=rows[Math.min(to,rows.length-1)];if(tgt&&to!==from&&to!==from+1)tgt.classList.add(to>=rows.length?'overb':'over');};
  const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up);rows.forEach(r=>r.classList.remove('over','overb','drag'));
    if(to!==from&&to!==from+1)change(()=>{const [it]=ws.items.splice(from,1);ws.items.splice(to>from?to-1:to,0,it);});};
  h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up);}));}

export const TPLS=[['tplWs',{lines:3,versions:1}],['tplQuiz',{lines:4,versions:2,shuffle:true,key:true}],['tplHw',{lines:3,versions:1}],['tplRev',{lines:2,versions:1}],['tplKey',{lines:0,versions:1,key:true}]];

/* ---------- page layout (A4, 794 × 1123) ---------- */
const PW=794,PH=1123,MG=52;
const pr=()=>ws.dir!=='ltr';const VL=()=>pr()?['أ','ب','ج','د']:['A','B','C','D'];
function seeded(s){return ()=>{s|=0;s=s+0x6D2B79F5|0;let r=Math.imul(s^s>>>15,1|s);r=r+Math.imul(r^r>>>7,61|r)^r;return ((r^r>>>14)>>>0)/4294967296;};}
function orderFor(v){let list=ws.items.slice();if(v>0&&ws.shuffle){list=list.filter(i=>i.type!=='break');const R=seeded(v*7919+list.length*31);for(let i=list.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[list[i],list[j]]=[list[j],list[i]];}}return list;}
function wrapText(x,s,w){const out=[];for(const para of String(s).split('\n')){let line='';for(const word of para.split(/\s+/)){const tr=line?line+' '+word:word;if(x.measureText(tr).width>w&&line){out.push(line);line=word;}else line=tr;}out.push(line);}return out;}
const QF=()=>`500 17px ${FONT}`,HF=b=>`${b?700:500} ${b?22:15}px ${FONT}`;
function blocks(x,v,teacher){const list=orderFor(v),cw=PW-MG*2,ind=34,out=[];let n=0;
  for(const it of list){if(it.type==='break'){out.push({br:true});continue;}const b={it,n:it.full?0:++n,h:0};x.font=QF();
    b.lines=it.q?wrapText(x,it.q,cw-ind):[];b.h+=b.lines.length*27;
    if(it.type==='draw'||it.type==='img'){b.fig=figSize(it,cw,ind);b.h+=b.fig.h+12;if(it.full){b.h+=4;out.push(b);continue;}}
    MED.dig=it.dig||'h';if(it.tex){b.L=mathLayout(it.tex,23,x,it.rtl);b.h+=b.L.a+b.L.d+14;}
    if(teacher&&it.ans){b.A=mathLayout(it.ans,19,x,it.rtl);b.h+=b.A.a+b.A.d+18;}
    else if(!teacher)b.h+=ws.lines*30;
    b.h=Math.max(b.h,28)+20;out.push(b);}
  return out;}
function pagesFor(v,teacher){const x=document.createElement('canvas').getContext('2d'),pages=[[]];let y=MG+150;
  for(const b of blocks(x,v,teacher)){if(b.br){if(pages[pages.length-1].length){pages.push([]);y=MG+36;}continue;}
    if(y+b.h>PH-MG-24&&pages[pages.length-1].length){pages.push([]);y=MG+36;}b.y=y;pages[pages.length-1].push(b);y+=b.h;}
  return pages;}
function drawPage(c,page,pi,total,v,teacher,sc){c.width=Math.round(PW*sc);c.height=Math.round(PH*sc);const x=c.getContext('2d');x.scale(sc,sc);x.fillStyle='#fff';x.fillRect(0,0,PW,PH);
  const R=pr(),dir=R?'rtl':'ltr',right=PW-MG,left=MG,ink='#141a2b';x.direction=dir;x.textBaseline='alphabetic';
  const txt=(s,X,Y,al,font,col)=>{x.direction=dir;x.font=font;x.fillStyle=col||ink;x.textAlign=al;x.fillText(s,X,Y);};
  const start=R?right:left,end=R?left:right,sA=R?'right':'left',eA=R?'left':'right',vl=ws.versions>1?`${t('version')} ${VL()[v]}`:'';
  if(pi===0){x.strokeStyle='#9aa3b8';x.lineWidth=1.2;x.beginPath();x.roundRect?x.roundRect(left,MG,right-left,128,12):x.rect(left,MG,right-left,128);x.stroke();
    txt(ws.school||'',start+(R?-14:14),MG+30,sA,HF(0));txt([ws.subject,ws.grade].filter(Boolean).join(' — '),end+(R?14:-14),MG+30,eA,HF(0));
    txt(ws.title||'',PW/2,MG+66,'center',HF(1));
    if(teacher){txt(t('teacherCopy'),end+(R?14:-14),MG+66,eA,`600 14px ${FONT}`,'#c62828');}
    txt(`${t('name')}: ........................................   ${t('cls')}: ............`,start+(R?-14:14),MG+108,sA,HF(0));
    if(vl){x.fillStyle='#1d3fa8';const bw=96;const bx=R?left+12:right-12-bw;x.beginPath();x.roundRect?x.roundRect(bx,MG+88,bw,28,8):x.rect(bx,MG+88,bw,28);x.fill();txt(vl,bx+bw/2,MG+108,'center',`600 15px ${FONT}`,'#fff');}}
  else{txt([ws.title,vl,teacher?t('teacherCopy'):''].filter(Boolean).join(' · '),start,MG+12,sA,`500 13px ${FONT}`,'#6b7387');}
  for(const b of page){let y=b.y;const it=b.it,ind=34,nx=start;
    MED.dig=it.dig||'h';if(b.L)b.L=mathLayout(it.tex,23,x,it.rtl);if(b.A)b.A=mathLayout(it.ans,19,x,it.rtl);
    if(b.n)txt(`${num(b.n)})`,nx,y+20,sA,`700 17px ${FONT}`,'#1d3fa8');
    let ty=y+20;for(const ln of b.lines){txt(ln,start+(R?-ind:ind),ty,sA,QF());ty+=27;}let cy=y+b.lines.length*27;
    if(b.L){const X=R?start-ind-b.L.w:start+ind;x.fillStyle=ink;x.strokeStyle=ink;cy+=6+b.L.a;b.L.draw(X,cy);cy+=b.L.d+8;}
    if(b.fig){cy+=6;const aL=R?left:left+ind,aR=R?right-ind:right,fw=b.fig.w;const X=b.fig.full?left:it.al==='c'?(aL+aR-fw)/2:it.al==='e'?(R?aL:aR-fw):(R?aR-fw:aL);drawFig(x,it,X,cy,b.fig.w,b.fig.h);cy+=b.fig.h+4;if(b.fig.full)continue;}
    if(b.A){cy+=6;x.font=`600 15px ${FONT}`;const lw=x.measureText(t('sol')).width+10;txt(t('sol'),start+(R?-ind:ind),cy+b.A.a*.35,sA,`600 15px ${FONT}`,'#1b7f3a');
      const X=R?start-ind-lw-b.A.w:start+ind+lw;x.fillStyle='#1d3fa8';x.strokeStyle='#1d3fa8';cy+=b.A.a;b.A.draw(X,cy);}
    else if(!teacher&&ws.lines){x.strokeStyle='#c4cad8';x.lineWidth=1;x.setLineDash([2,4]);for(let k=0;k<ws.lines;k++){const ly=cy+24+k*30;x.beginPath();x.moveTo(left+(R?0:ind),ly);x.lineTo(right-(R?ind:0),ly);x.stroke();}x.setLineDash([]);}}
  txt(`${t('page')} ${num(pi+1)} / ${num(total)}`,PW/2,PH-26,'center',`13px ${FONT}`,'#8a93a8');}
export function renderPages(){const P=$('#pages');view.v=Math.min(view.v,ws.versions-1);const pages=pagesFor(view.v,view.teacher),W=P.clientWidth-24||600,sc=Math.min(2.2,W/PW*DPR);
  P.innerHTML=pages.map(()=>'<canvas></canvas>').join('');$$('#pages canvas').forEach((c,i)=>drawPage(c,pages[i],i,pages.length,view.v,view.teacher,sc));}
export function renderSegs(){$('#vSeg').innerHTML=Array.from({length:ws.versions},(_,i)=>`<button data-v="${i}" class="${i===view.v?'on':''}">${t('version')} ${VL()[i]}</button>`).join('');
  $$('#vSeg button').forEach(b=>b.onclick=()=>{view.v=+b.dataset.v;renderSegs();renderPages();});
  $$('#tSeg button').forEach(b=>{b.classList.toggle('on',(b.dataset.v==='t')===view.teacher);b.onclick=()=>{view.teacher=b.dataset.v==='t';renderSegs();renderPages();};});
  $('#verSeg').innerHTML=[1,2,3,4].map(n=>`<button data-v="${n}" class="${n===ws.versions?'on':''}">${num(n)}</button>`).join('');
  $$('#verSeg button').forEach(b=>b.onclick=()=>change(()=>{ws.versions=+b.dataset.v;}));
  $('#lineSeg').innerHTML=[0,1,2,3,4,6].map(n=>`<button data-v="${n}" class="${n===ws.lines?'on':''}">${num(n)}</button>`).join('');
  $$('#lineSeg button').forEach(b=>b.onclick=()=>change(()=>{ws.lines=+b.dataset.v;}));
  $('#optShuf').checked=!!ws.shuffle;$('#optKey').checked=!!ws.key;$('#wsUndoB').disabled=!hist.length;$('#wsRedoB').disabled=!fut.length;}
export function renderWs(){renderItems();renderSegs();renderPages();try{syncWsControls();}catch(e){}}
export function fillHeader(){$('#hSchool').value=ws.school||'';$('#hSubject').value=ws.subject||'';$('#hGrade').value=ws.grade||'';$('#hTitle').value=ws.title||'';}

/* ---------- export ---------- */
function copies(){const out=[];for(let v=0;v<ws.versions;v++)out.push({v,teacher:false});if(ws.key)for(let v=0;v<ws.versions;v++)out.push({v,teacher:true});return out;}
export const fname=ext=>(ws.title||t('wsT')).replace(/[\\/:*?"<>|#&']/g,' ').trim()+'.'+ext;
export async function exportPdf(){const J=(await import('jspdf')).jsPDF;toast(t('tDl'));await loadAll();await new Promise(r=>setTimeout(r,30));
  const doc=new J({unit:'mm',format:'a4',compress:true});let first=true;const c=document.createElement('canvas');
  for(const cp of copies()){const pages=pagesFor(cp.v,cp.teacher);pages.forEach((pg,i)=>{drawPage(c,pg,i,pages.length,cp.v,cp.teacher,2.2);if(!first)doc.addPage();first=false;doc.addImage(c.toDataURL('image/jpeg',.93),'JPEG',0,0,210,297);});}
  await saveFile(fname('pdf'),doc.output('blob'));}
export async function exportDocx(){toast(t('tDl'));const JSZip=(await import('jszip')).default;const zip=new JSZip(),rels=[],R=pr();let img=0,body='';
  const X=s=>esc(s);
  const run=(s,o={})=>`<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${o.b?'<w:b/><w:bCs/>':''}${o.c?`<w:color w:val="${o.c}"/>`:''}<w:sz w:val="${o.sz||28}"/><w:szCs w:val="${o.sz||28}"/>${R?'<w:rtl/>':''}</w:rPr><w:t xml:space="preserve">${X(s)}</w:t></w:r>`;
  const para=(runs,o={})=>`<w:p><w:pPr>${o.pb?'<w:pageBreakBefore/>':''}${R?'<w:bidi/>':''}<w:spacing w:before="${o.bf||0}" w:after="${o.af??100}"/><w:jc w:val="${o.jc||(R?'right':'left')}"/>${o.ind?`<w:ind w:${R?'right':'left'}="${o.ind}"/>`:''}</w:pPr>${runs}</w:p>`;
  const useOmml=it=>ws.word!=='image'&&!(it.rtl&&ws.wordAr==='image');
  const eqPara=async(tex,it,color,ind)=>useOmml(it)?`<w:p><w:pPr>${R?'<w:bidi/>':''}<w:spacing w:after="100"/><w:jc w:val="${it.rtl?'right':'left'}"/></w:pPr>${toOMML(tex,{rtl:it.rtl,dig:it.dig,visual:true,para:false})}</w:p>`:para(await pic(tex,it,color),{ind});
  const pic=async(tex,it,color)=>{const p=await eqPng({tex,rtl:it.rtl,dig:it.dig},{pt:14,bg:'clear',color,dpi:300});img++;const id='rIdI'+img;rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/eq${img}.png"/>`);
    zip.file(`word/media/eq${img}.png`,p.blob);const cx=Math.round(p.w*914400/p.dpi),cy=Math.round(p.h*914400/p.dpi);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${img}" name="eq${img}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${img}" name="eq${img}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;};
  const figPic=async it=>{const c=figCanvas(it,it.type==='img'?1:2),blob=await new Promise(r=>c.toBlob(r,'image/png'));img++;const id='rIdI'+img;
    rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/eq${img}.png"/>`);zip.file(`word/media/eq${img}.png`,blob);
    const maxW=it.full?9906:it.type==='draw'?7000:8000,cxT=Math.min(maxW,it.w*15*(it.sc||100)/100),cx=cxT*635,cy=Math.round(cx*it.h/it.w);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${img}" name="fig${img}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${img}" name="fig${img}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;};
  await loadAll();let firstCopy=true;
  for(const cp of copies()){const vl=ws.versions>1?`${t('version')} ${VL()[cp.v]}`:'';
    body+=para(run([ws.school,ws.subject,ws.grade].filter(Boolean).join(' — '),{sz:24}),{pb:!firstCopy});firstCopy=false;
    body+=para(run(ws.title||'',{b:true,sz:34}),{jc:'center',af:60});
    if(vl||cp.teacher)body+=para(run([vl,cp.teacher?t('teacherCopy'):''].filter(Boolean).join(' — '),{b:true,c:cp.teacher?'C62828':'1D3FA8',sz:26}),{jc:'center'});
    if(!cp.teacher)body+=para(run(`${t('name')}: ........................................   ${t('cls')}: ............`,{sz:26}),{af:240});
    let n=0;
    for(const it of orderFor(cp.v)){if(it.type==='break'){body+=para('',{pb:true});continue;}n++;
      if(it.full)n--;else body+=para(run(`${num(n)}) `,{b:true,c:'1D3FA8'})+run(it.q||''),{bf:160});
      if(it.tex)body+=await eqPara(it.tex,it,'#111111',500);
      if(it.type==='draw'||it.type==='img')body+=para(await figPic(it),it.full?{ind:0}:it.al==='c'?{jc:'center'}:it.al==='e'?{jc:R?'left':'right'}:{ind:500});
      if(cp.teacher&&it.ans){body+=para(run(t('sol'),{b:true,c:'1B7F3A'}),{ind:500,af:40});body+=await eqPara(it.ans,it,'#1D3FA8',500);}
      else if(!cp.teacher)for(let k=0;k<ws.lines;k++)body+=para(run('.'.repeat(110),{c:'9AA3B8',sz:22}),{ind:500,af:120});}}
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body>${body}<w:sectPr>${R?'<w:bidi/>':''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/_rels/document.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
  zip.file('word/document.xml',doc);
  await saveFile(fname('docx'),await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));}

export function initWorksheet(a){api=a;const saved=store.get('hms-ws',null);ws=saved&&Array.isArray(saved.items)?saved:SAMPLE();if(!ws.dir)ws.dir='rtl';padWire();fillHeader();}
// buttons of the worksheet view
export function wireWorksheet(){
  $('#addDraw').onclick=()=>openDraw(null);
  $('#addImg').onclick=()=>$('#filePic').click();$('#filePic').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)addPicture(f);};
  $('#impBtn').onclick=()=>$('#fileImp').click();
  $('#fileImp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
    if(/\.docx$/i.test(f.name)){try{await importDocx(f);}catch(x){toast(t('tImpFail'));}return;}impFile=f;$('#impOv').classList.remove('hidden');};
  $('#impText').onclick=()=>importPdf('text').catch(()=>toast(t('tImpFail')));$('#impPages').onclick=()=>importPdf('pages').catch(()=>toast(t('tImpFail')));
  $('#impCancel').onclick=()=>$('#impOv').classList.add('hidden');
  $('#tplSel').onchange=e=>{const p=TPLS[+e.target.value];if(!p)return;change(()=>{Object.assign(ws,p[1]);ws.title=t(p[0]);});fillHeader();if(p[0]==='tplKey'){view.teacher=true;renderSegs();renderPages();}e.target.value='';};
  $('#addBreak').onclick=()=>change(()=>ws.items.push({id:nextId(),type:'break'}));
  [['hSchool','school'],['hSubject','subject'],['hGrade','grade'],['hTitle','title']].forEach(([id,k])=>{let tm;
    $('#'+id).addEventListener('input',e=>{ws[k]=e.target.value;saveWs();clearTimeout(tm);tm=setTimeout(renderPages,250);});
    $('#'+id).addEventListener('focus',()=>{hist.push(JSON.stringify(ws));fut=[];});});
  $('#optShuf').onchange=e=>change(()=>{ws.shuffle=e.target.checked;});$('#optKey').onchange=e=>change(()=>{ws.key=e.target.checked;});
  $('#exPdf').onclick=()=>exportPdf().catch(()=>toast(t('tFail')));$('#exDocx').onclick=()=>exportDocx().catch(()=>toast(t('tFail')));
  $('#wsUndoB').onclick=wsUndo;$('#wsRedoB').onclick=wsRedo;
  $('#clrWs').onclick=()=>{change(()=>{ws={...SAMPLE(),school:ws.school,subject:ws.subject,grade:ws.grade,title:ws.title,dir:ws.dir,versions:1,sample:false,items:[]};});api.endEdit&&api.endEdit();toast(t('tNew'),3000);};
  $$('.ov').forEach(o=>o.addEventListener('click',e=>{if(e.target===o&&o.id!=='ov')o.classList.add('hidden');}));
  const segWire=(id,key)=>{$$(`#${id} button`).forEach(b=>b.onclick=()=>change(()=>{ws[key]=b.dataset.v;}));};
  segWire('pdSeg','dir');segWire('wmSeg','word');segWire('waSeg','wordAr');}
export function syncWsControls(){const on=(id,v)=>$$(`#${id} button`).forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  on('pdSeg',ws.dir||'rtl');on('wmSeg',ws.word||'omml');on('waSeg',ws.wordAr||'omml');
  $('#tplSel').innerHTML=`<option value="">${t('tplNone')}</option>`+TPLS.map((p,i)=>`<option value="${i}">${t(p[0])}</option>`).join('');}
