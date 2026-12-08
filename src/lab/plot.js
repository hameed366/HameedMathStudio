/* Function plotter: explicit and implicit curves, inequalities with shading, parametric and polar curves, points,
   sliders, zeros, extrema, intersections, tangents, areas, asymptotes, monotony and tables of values. */
import {classify,fmtNum,fmtPoint,texToExpr,vis} from '../math/expr.js';
import * as A from '../math/analysis.js';
import {drawAxes,toS,toW} from './axes.js';
import {svgContext} from '../core/render.js';
import {store} from '../core/store.js';
import {t} from '../i18n.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS=['#c62828','#1d3fa8','#1b7f3a','#7b1fa2','#e65100','#00838f','#5d4037','#c9a227'];
let api={},S=null,sel=0,pins=[],hover=null,raf=0;
const SAMPLE=()=>({rows:[{src:'ص = س^٢ − ٤',color:COLORS[0],show:true,pts:true},{src:'ص = س + ٢',color:COLORS[1],show:true,pts:true},{src:'',color:COLORS[2],show:true,pts:true}],
  view:{cx:0,cy:1,s:40},sliders:{},grid:true,asym:true,ar:true});
const ar=()=>S.ar!==false;
const fmt=(v,dp=2)=>fmtNum(v,{ar:ar(),dp}),fmtP=(x,y)=>fmtPoint(x,y,{ar:ar(),dp:2});
// numbers are already in reading order; isolate them so the page's own direction does not reorder them again
const L=s=>`<span dir="ltr" class="mn">${esc(s)}</span>`;
export function getPlot(){return JSON.parse(JSON.stringify(S));}
export function setPlot(p){S=p&&Array.isArray(p.rows)?JSON.parse(JSON.stringify(p)):SAMPLE();if(!S.rows.length||S.rows[S.rows.length-1].src)S.rows.push(blank());renderList();draw();}
const blank=()=>({src:'',color:COLORS[(S?S.rows.length:0)%COLORS.length],show:true,pts:true});
const save=()=>{store.set('hms-plot',S);api.onChange&&api.onChange();};
// compiled rows with slider values bound
function compiled(){const out=[];for(const [i,r] of S.rows.entries()){if(!r.src||!r.src.trim())continue;const c=classify(r.src);c.row=r;c.i=i;
    for(const p of c.params||[])if(!S.sliders[p])S.sliders[p]={v:1,min:-10,max:10,step:.1};
    const env=()=>{const e={};for(const p of c.params||[])e[p]=S.sliders[p].v;return e;};
    if(c.f){const f=c.f;if(c.kind==='fx'){c.fx=x=>{const e=env();e.x=x;return f(e);};}else if(c.kind==='fy'){c.fy=y=>{const e=env();e.y=y;return f(e);};}
      else if(c.kind==='polar'){c.fr=th=>{const e=env();e['θ']=th;return f(e);};}else if(c.kind==='param'){c.fp=tt=>{const e=env();e.t=tt;return f(e);};}else if(c.kind==='point'){c.pt=f(env());}}
    if(c.F){const F=c.F;c.Fxy=(x,y)=>{const e=env();e.x=x;e.y=y;return F(e);};}
    out.push(c);}
  return out;}
/* drawing */
function curvePath(x,pts,H){let pen=false;x.beginPath();for(let i=0;i<pts.length;i++){const p=pts[i];if(!p||!isFinite(p[1])||Math.abs(p[1])>H*20){pen=false;continue;}
    const q=pts[i-1];if(pen&&q&&Math.abs(p[1]-q[1])>H*1.2){pen=false;}if(!pen){x.moveTo(p[0],p[1]);pen=true;}else x.lineTo(p[0],p[1]);}x.stroke();}
function renderTo(x,W,H,opts={}){const v=S.view,[sx,sy]=toS(v,W,H),[wx,wy]=toW(v,W,H);x.fillStyle='#fff';x.fillRect(0,0,W,H);
  drawAxes(x,v,W,H,{ar:ar(),grid:S.grid});const rows=compiled(),fx=[];
  for(const c of rows){const r=c.row;if(!r.show||c.kind==='error')continue;x.strokeStyle=r.color;x.fillStyle=r.color;x.lineWidth=2.4;x.setLineDash(c.op==='<'||c.op==='>'?[7,5]:[]);
    if(c.kind==='fx'){const pts=[];for(let X=0;X<=W;X+=1){let y;try{y=c.fx(wx(X));}catch(e){y=NaN;}pts.push([X,isFinite(y)?sy(y):NaN]);}
      if(c.op&&c.op!=='='){x.save();x.globalAlpha=.16;x.beginPath();const up=c.op==='>'||c.op==='>=';for(const p of pts){if(!isFinite(p[1]))continue;x.rect(p[0]-.5,up?0:p[1],1.6,up?p[1]:H-p[1]);}x.fill();x.restore();}
      curvePath(x,pts,H);fx.push(c);}
    else if(c.kind==='fy'){const pts=[];for(let Y=0;Y<=H;Y++){const xv=c.fy(wy(Y));pts.push([isFinite(xv)?sx(xv):NaN,Y]);}
      if(c.op&&c.op!=='='){x.save();x.globalAlpha=.16;const right=c.op==='>'||c.op==='>=';x.beginPath();for(const p of pts){if(!isFinite(p[0]))continue;x.rect(right?p[0]:0,p[1]-.5,right?W-p[0]:p[0],1.6);}x.fill();x.restore();}
      x.beginPath();let pen=false;for(const p of pts){if(!isFinite(p[0])){pen=false;continue;}if(!pen){x.moveTo(p[0],p[1]);pen=true;}else x.lineTo(p[0],p[1]);}x.stroke();}
    else if(c.kind==='polar'||c.kind==='param'){const [t0,t1]=r.range||[0,Math.PI*2],n=1500;const pts=[];for(let i=0;i<=n;i++){const tt=t0+(t1-t0)*i/n;let P;if(c.kind==='polar'){const rr=c.fr(tt);P=[rr*Math.cos(tt),rr*Math.sin(tt)];}else P=c.fp(tt);pts.push(P&&isFinite(P[0])&&isFinite(P[1])?[sx(P[0]),sy(P[1])]:null);}
      x.beginPath();let pen=false;for(const p of pts){if(!p){pen=false;continue;}if(!pen){x.moveTo(p[0],p[1]);pen=true;}else x.lineTo(p[0],p[1]);}x.stroke();}
    else if(c.kind==='implicit'){implicit(x,c,W,H,sx,sy,wx,wy);}
    else if(c.kind==='point'&&c.pt){const [px,py]=c.pt;dot(x,sx(px),sy(py),r.color);label(x,fmtP(px,py),sx(px),sy(py),r.color,W,H);}
    x.setLineDash([]);}
  // special points of the selected / all explicit rows
  const marks=[];for(const c of fx){const r=c.row;if(!r.pts)continue;const x0=wx(0),x1=wx(W);
    for(const [zx] of A.zeros(c.fx,x0,x1))marks.push({x:zx,y:0,c:r.color,k:'zero'});for(const [ex,ey,k] of A.extrema(c.fx,x0,x1))marks.push({x:ex,y:ey,c:r.color,k});
    if(S.asym){const as=A.asymptotes(c.fx,x0,x1);x.save();x.setLineDash([6,5]);x.strokeStyle=r.color;x.globalAlpha=.7;x.lineWidth=1.3;for(const ax of as.vertical){x.beginPath();x.moveTo(sx(ax),0);x.lineTo(sx(ax),H);x.stroke();}
      for(const [,hy] of as.horizontal){x.beginPath();x.moveTo(0,sy(hy));x.lineTo(W,sy(hy));x.stroke();}x.restore();}
    if(r.tan!=null&&r.tan!==''&&isFinite(+r.tan)){const x0t=+r.tan,y0=c.fx(x0t),m=A.derivative(c.fx,x0t);if(isFinite(y0)&&isFinite(m)){x.save();x.strokeStyle='#14203a';x.lineWidth=1.6;x.beginPath();x.moveTo(0,sy(y0+m*(wx(0)-x0t)));x.lineTo(W,sy(y0+m*(wx(W)-x0t)));x.stroke();x.restore();dot(x,sx(x0t),sy(y0),'#14203a');}}
    if(r.area&&r.area.length===2&&r.area.every(v=>v!==''&&isFinite(+v))){const a=+r.area[0],b=+r.area[1];x.save();x.globalAlpha=.22;x.fillStyle=r.color;x.beginPath();x.moveTo(sx(a),sy(0));
      for(let i=0;i<=300;i++){const xx=a+(b-a)*i/300,yy=c.fx(xx);x.lineTo(sx(xx),sy(isFinite(yy)?yy:0));}x.lineTo(sx(b),sy(0));x.closePath();x.fill();x.restore();}}
  for(let i=0;i<fx.length;i++)for(let j=i+1;j<fx.length;j++){if(!fx[i].row.pts||!fx[j].row.pts)continue;for(const [ix,iy] of A.intersections(fx[i].fx,fx[j].fx,wx(0),wx(W)))marks.push({x:ix,y:iy,c:'#14203a',k:'int'});}
  for(const m of marks){const X=sx(m.x),Y=sy(m.y);if(X<-5||X>W+5||Y<-5||Y>H+5)continue;x.fillStyle='#fff';x.strokeStyle=m.c;x.lineWidth=2;x.beginPath();x.arc(X,Y,4.5,0,Math.PI*2);x.fill();x.stroke();}
  for(const p of pins)label(x,fmtP(p.x,p.y),sx(p.x),sy(p.y),p.c||'#14203a',W,H);
  if(hover&&!opts.export){dot(x,sx(hover.x),sy(hover.y),hover.c);label(x,fmtP(hover.x,hover.y),sx(hover.x),sy(hover.y),hover.c,W,H);}
  return marks;}
function dot(x,X,Y,c){x.fillStyle=c;x.beginPath();x.arc(X,Y,4.5,0,Math.PI*2);x.fill();}
// a label never sits on the curve: it goes above-right (or wherever it fits) with a white backing
function label(x,s,X,Y,c,W,H){s=vis(s);x.font='600 12.5px "IBM Plex Sans Arabic",Tahoma,sans-serif';x.direction='ltr';const w=x.measureText(s).width+10,h=20;let bx=X+9,by=Y-h-8;if(bx+w>W-2)bx=X-w-9;if(by<2)by=Y+9;
  x.fillStyle='rgba(255,255,255,.94)';x.strokeStyle=c;x.lineWidth=1;x.beginPath();x.rect(bx,by,w,h);x.fill();x.stroke();x.fillStyle='#14203a';x.textAlign='left';x.textBaseline='middle';x.fillText(s,bx+5,by+h/2+.5);}
function implicit(x,c,W,H,sx,sy,wx,wy){const cell=5,nx=Math.ceil(W/cell)+1,ny=Math.ceil(H/cell)+1,F=new Float64Array(nx*ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let v;try{v=c.Fxy(wx(i*cell),wy(j*cell));}catch(e){v=NaN;}F[j*nx+i]=v;}
  const op=c.op;if(op!=='='){x.save();x.globalAlpha=.16;x.beginPath();for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const v=F[j*nx+i];if(!isFinite(v))continue;const inside=op==='<'||op==='<='?v<0:op==='>'||op==='>='?v>0:v!==0;if(inside)x.rect(i*cell,j*cell,cell+.4,cell+.4);}x.fill();x.restore();}
  x.beginPath();const lerp=(a,b)=>a/(a-b);
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=F[j*nx+i],b=F[j*nx+i+1],cc=F[(j+1)*nx+i+1],d=F[(j+1)*nx+i];if(![a,b,cc,d].every(isFinite))continue;
    const code=(a>0?8:0)|(b>0?4:0)|(cc>0?2:0)|(d>0?1:0);if(code===0||code===15)continue;const X=i*cell,Y=j*cell;
    const top=[X+cell*lerp(a,b),Y],right=[X+cell,Y+cell*lerp(b,cc)],bot=[X+cell*lerp(d,cc),Y+cell],left=[X,Y+cell*lerp(a,d)];
    const segs={1:[[left,bot]],2:[[bot,right]],3:[[left,right]],4:[[top,right]],5:[[left,top],[bot,right]],6:[[top,bot]],7:[[left,top]],8:[[left,top]],9:[[top,bot]],10:[[top,right],[left,bot]],11:[[top,right]],12:[[left,right]],13:[[bot,right]],14:[[left,bot]]}[code]||[];
    for(const [p,q] of segs){if(Math.abs(Math.max(Math.abs(a),Math.abs(b),Math.abs(cc),Math.abs(d)))>1e6)continue;x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);}}
  x.stroke();}
export function draw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const cv=$('#plotC');if(!cv||!cv.clientWidth)return;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(3,devicePixelRatio||1);
  cv.width=Math.round(W*d);cv.height=Math.round(H*d);const x=cv.getContext('2d');x.scale(d,d);renderTo(x,W,H);renderAnalysis();});}
/* analysis panel for the selected row */
const iv=(a,b)=>ar()?`]${fmt(b)} ،${fmt(a)}[`:`(${fmt(a)}, ${fmt(b)})`;
function renderAnalysis(){const P=$('#plotAna');if(!P)return;const cv=$('#plotC'),W=cv.clientWidth,H=cv.clientHeight,[wx]=toW(S.view,W,H),x0=wx(0),x1=wx(W);
  const r=S.rows[sel];if(!r||!r.src.trim()){P.innerHTML=`<p class="note">${t('plotPick')}</p>`;return;}
  const c=compiled().find(k=>k.i===sel);if(!c||c.kind==='error'){P.innerHTML=`<p class="note" style="color:#c0392b">${t('plotErr')}${c&&c.msg?' — '+esc(c.msg):''}</p>`;return;}
  if(c.kind!=='fx'){P.innerHTML=`<p class="note">${t('plotKind_'+c.kind)}</p>`;return;}
  const z=A.zeros(c.fx,x0,x1),e=A.extrema(c.fx,x0,x1),as=A.asymptotes(c.fx,x0,x1),mo=A.monotony(c.fx,x0,x1),y0=c.fx(0);
  const li=a=>a.length?a.join(' · '):'—';const F=(v,dp)=>L(fmt(v,dp)),FP=(x,y)=>L(fmtP(x,y));
  let area='';if(r.area&&r.area.every(v=>v!==''&&isFinite(+v)))area=fmt(A.integral(c.fx,+r.area[0],+r.area[1]),4);
  let tan='';if(r.tan!==''&&r.tan!=null&&isFinite(+r.tan)){const a=+r.tan,m=A.derivative(c.fx,a),b=c.fx(a)-m*a;tan=ar()?`ص = ${L(fmt(m,3))}س ${b<0?'−':'+'} ${L(fmt(Math.abs(b),3))}`:`y = ${L(fmt(m,3))}x ${b<0?'−':'+'} ${L(fmt(Math.abs(b),3))}`;}
  P.innerHTML=`<div class="anarow"><b>${t('zerosW')}</b><span>${li(z.map(p=>FP(p[0],0)))}</span></div>
   <div class="anarow"><b>${t('yInt')}</b><span>${isFinite(y0)?FP(0,y0):'—'}</span></div>
   <div class="anarow"><b>${t('extremaW')}</b><span>${li(e.map(p=>`${t(p[2]==='max'?'maxW':'minW')} ${FP(p[0],p[1])}`))}</span></div>
   <div class="anarow"><b>${t('asymW')}</b><span>${li([...as.vertical.map(v=>`${ar()?'س':'x'} = ${F(v)}`),...as.horizontal.map(h=>`${ar()?'ص':'y'} = ${F(h[1])}`)])}</span></div>
   <div class="anarow"><b>${t('monoW')}</b><span>${li(mo.map(m=>`${t(m[2]==='inc'?'incW':m[2]==='dec'?'decW':'constW')} ${L(iv(m[0],m[1]))}`))}</span></div>
   <div class="anarow"><b>${t('tangentAt')}</b><span><input class="anain" id="anaTan" inputmode="decimal" value="${esc(r.tan??'')}" placeholder="${ar()?'س':'x'}₀"> ${tan}</span></div>
   <div class="anarow"><b>${t('areaW')}</b><span><input class="anain" id="anaA" inputmode="decimal" value="${esc(r.area?r.area[0]:'')}" placeholder="${t('fromW')}"> <input class="anain" id="anaB" inputmode="decimal" value="${esc(r.area?r.area[1]:'')}" placeholder="${t('toW')}"> ${area?`= <b>${L(area)}</b>`:''}</span></div>
   <div class="acts"><button class="btn sm" id="anaTable">${t('tableValues')}</button><label class="chk" style="min-height:30px"><input type="checkbox" id="anaPts" ${r.pts?'checked':''}>${t('showPts')}</label><label class="chk" style="min-height:30px"><input type="checkbox" id="anaAs" ${S.asym?'checked':''}>${t('asymW')}</label></div>`;
  const num=v=>v.trim()===''?'':String(parseFloat(v.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫','.').replace('−','-')));
  $('#anaTan').onchange=e=>{r.tan=num(e.target.value);save();draw();};
  const ab=()=>{r.area=[num($('#anaA').value),num($('#anaB').value)];save();draw();};$('#anaA').onchange=ab;$('#anaB').onchange=ab;
  $('#anaPts').onchange=e=>{r.pts=e.target.checked;save();draw();};$('#anaAs').onchange=e=>{S.asym=e.target.checked;save();draw();};
  $('#anaTable').onclick=()=>api.tableDialog&&api.tableDialog(c.fx,{fmt,ar:ar()});}
/* expression list */
export function renderList(){const L=$('#plotList');if(!L)return;const rows=S.rows;
  L.innerHTML=rows.map((r,i)=>{const c=r.src.trim()?classify(r.src):null,bad=c&&c.kind==='error';
    return `<div class="erow${i===sel?' on':''}${bad?' bad':''}" data-r="${i}"><button class="edot" data-tog="${i}" style="background:${r.show?r.color:'transparent'};border-color:${r.color}" title="${t('showHide')}"></button>
    <input class="ein" data-in="${i}" aria-label="${esc(t('plotPh'))} ${i+1}" dir="auto" value="${esc(r.src)}" placeholder="${esc(t('plotPh'))}" spellcheck="false" autocomplete="off"><input type="color" class="ecol" data-col="${i}" value="${r.color}" title="${t('color')}">
    <button class="ib sm" data-del="${i}" title="${t('remove')}">×</button></div>`;}).join('');
  L.querySelectorAll('[data-in]').forEach(inp=>{const i=+inp.dataset.in;inp.onfocus=()=>{sel=i;L.querySelectorAll('.erow').forEach(e=>e.classList.toggle('on',+e.dataset.r===i));renderAnalysis();};
    inp.oninput=()=>{S.rows[i].src=inp.value;const c=inp.value.trim()?classify(inp.value):null;inp.parentNode.classList.toggle('bad',!!c&&c.kind==='error');
      if(i===S.rows.length-1&&inp.value.trim()){S.rows.push(blank());renderList();const n=$(`#plotList [data-in="${i}"]`);n.focus();n.setSelectionRange(n.value.length,n.value.length);}renderSliders();save();draw();};
    inp.onkeydown=e=>{if(e.key==='Enter'){const n=$(`#plotList [data-in="${i+1}"]`);if(n)n.focus();}};});
  L.querySelectorAll('[data-tog]').forEach(b=>b.onclick=()=>{const r=S.rows[+b.dataset.tog];r.show=!r.show;save();renderList();draw();});
  L.querySelectorAll('[data-col]').forEach(b=>b.oninput=()=>{S.rows[+b.dataset.col].color=b.value;save();renderList();draw();});
  L.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{S.rows.splice(+b.dataset.del,1);if(!S.rows.length||S.rows[S.rows.length-1].src)S.rows.push(blank());sel=Math.min(sel,S.rows.length-1);save();renderList();renderSliders();draw();});
  renderSliders();}
function renderSliders(){const B=$('#plotSliders');if(!B)return;const used=new Set();for(const c of compiled())for(const p of c.params||[])used.add(p);
  const names=[...used].sort();B.innerHTML=names.map(n=>{const s=S.sliders[n];return `<div class="srow"><b>${esc(n)} = <span data-sv="${esc(n)}" dir="ltr" class="mn">${fmt(s.v,2)}</span></b><input type="range" data-s="${esc(n)}" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.v}">
    <input class="anain" data-smin="${esc(n)}" value="${s.min}" title="min"><input class="anain" data-smax="${esc(n)}" value="${s.max}" title="max"></div>`;}).join('');
  B.querySelectorAll('[data-s]').forEach(r=>r.oninput=()=>{const n=r.dataset.s;S.sliders[n].v=+r.value;B.querySelector(`[data-sv="${n}"]`).textContent=fmt(+r.value,2);save();draw();});
  B.querySelectorAll('[data-smin]').forEach(r=>r.onchange=()=>{S.sliders[r.dataset.smin].min=+r.value||-10;save();renderSliders();});
  B.querySelectorAll('[data-smax]').forEach(r=>r.onchange=()=>{S.sliders[r.dataset.smax].max=+r.value||10;save();renderSliders();});}
/* pan, zoom, pinch, hover, pin */
function wireCanvas(){const cv=$('#plotC'),pts=new Map();let last=null,pinch=null,moved=false;
  const W=()=>cv.clientWidth,H=()=>cv.clientHeight;
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.offsetX,e.offsetY]);moved=false;last=[e.offsetX,e.offsetY];if(pts.size===2){const [a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),s:S.view.s};}});
  cv.addEventListener('pointermove',e=>{if(pts.has(e.pointerId)){pts.set(e.pointerId,[e.offsetX,e.offsetY]);
      if(pts.size===2&&pinch){const [a,b]=[...pts.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);S.view.s=Math.max(2,Math.min(4000,pinch.s*d/pinch.d));moved=true;draw();return;}
      const dx=e.offsetX-last[0],dy=e.offsetY-last[1];if(Math.abs(dx)+Math.abs(dy)>2)moved=true;S.view.cx-=dx/S.view.s;S.view.cy+=dy/S.view.s;last=[e.offsetX,e.offsetY];hover=null;draw();return;}
    // hover: nearest explicit curve under the pointer
    const [wx]=toW(S.view,W(),H());const xv=wx(e.offsetX);let best=null;for(const c of compiled()){if(c.kind!=='fx'||!c.row.show)continue;const y=c.fx(xv);if(!isFinite(y))continue;const dY=Math.abs(toS(S.view,W(),H())[1](y)-e.offsetY);if(dY<14&&(!best||dY<best.d))best={x:xv,y,c:c.row.color,d:dY};}
    const had=!!hover;hover=best;if(best||had)draw();});
  const up=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!moved&&hover){pins.push({...hover});if(pins.length>8)pins.shift();draw();}save();};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>{if(hover){hover=null;draw();}});
  cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.offsetX,e.offsetY,Math.exp(-e.deltaY*.0015));},{passive:false});
  cv.addEventListener('dblclick',e=>zoomAt(e.offsetX,e.offsetY,1.6));}
function zoomAt(X,Y,k){const cv=$('#plotC'),[wx,wy]=toW(S.view,cv.clientWidth,cv.clientHeight),x0=wx(X),y0=wy(Y);S.view.s=Math.max(2,Math.min(4000,S.view.s*k));
  const [wx2,wy2]=toW(S.view,cv.clientWidth,cv.clientHeight);S.view.cx+=x0-wx2(X);S.view.cy+=y0-wy2(Y);save();draw();}
export function zoom(k){const cv=$('#plotC');zoomAt(cv.clientWidth/2,cv.clientHeight/2,k);}
export function resetView(){S.view={cx:0,cy:0,s:40};pins=[];save();draw();}
export function clearPins(){pins=[];draw();}
/* export */
export function toCanvas(scale=2){const cv=$('#plotC'),W=cv.clientWidth,H=cv.clientHeight,c=document.createElement('canvas');c.width=W*scale;c.height=H*scale;const x=c.getContext('2d');x.scale(scale,scale);renderTo(x,W,H,{export:true});return c;}
export function toSvg(){const cv=$('#plotC'),W=cv.clientWidth,H=cv.clientHeight,x=svgContext(document.createElement('canvas').getContext('2d'));renderTo(x,W,H,{export:true});
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${x.svg}</svg>`;}
export function addFromTex(tex){const src=texToExpr(tex);const i=S.rows.findIndex(r=>!r.src.trim());S.rows[i<0?S.rows.length:i]={...blank(),src:'y = '+src};if(S.rows[S.rows.length-1].src)S.rows.push(blank());save();renderList();draw();}
export function setLangMode(a){S.ar=a;save();draw();}
export const PLOT_HTML=`<div class="lab plotlab">
  <aside class="lside"><div class="lhead"><b data-i="exprs">الدوال والمعادلات</b><span class="seg sm" id="plotLang"><button data-v="ar">س ص ٣</button><button data-v="en">x y 3</button></span></div>
    <div id="plotList" class="elist"></div><div id="plotSliders" class="sliders"></div>
    <details class="more"><summary data-i="plotHelpT">أمثلة وصيغ مقبولة</summary><div class="note" id="plotHelp"></div></details></aside>
  <div class="lmain"><div class="ltool"><button class="ib" id="pZin" data-tt="zoomIn"></button><button class="ib" id="pZout" data-tt="zoomOut"></button><button class="ib" id="pHome" data-tt="resetView"></button>
      <label class="chk" style="min-height:34px"><input type="checkbox" id="pGrid" checked><span data-i="gridW">الشبكة</span></label><span style="flex:1"></span>
      <button class="btn sm" id="pPng">PNG</button><button class="btn sm" id="pSvg">SVG</button><button class="btn sm pri" id="pDoc" data-i="toDoc">إلى المستند</button></div>
    <div class="lcanvas"><canvas id="plotC"></canvas></div>
    <div class="ana" id="plotAna"></div></div></div>`;
export function initPlot(a){api=a;S=store.get('hms-plot',null);if(!S||!Array.isArray(S.rows))S=SAMPLE();if(!S.rows.length||S.rows[S.rows.length-1].src)S.rows.push(blank());}
export function wirePlot(){wireCanvas();renderList();
  $('#pZin').onclick=()=>zoom(1.4);$('#pZout').onclick=()=>zoom(1/1.4);$('#pHome').onclick=resetView;$('#pGrid').onchange=e=>{S.grid=e.target.checked;save();draw();};
  $$('#plotLang button').forEach(b=>b.onclick=()=>{setLangMode(b.dataset.v==='ar');$$('#plotLang button').forEach(x=>x.classList.toggle('on',x===b));renderAnalysis();});
  $$('#plotLang button').forEach(b=>b.classList.toggle('on',(b.dataset.v==='ar')===ar()));
  $('#plotHelp').innerHTML=t('plotHelp');}
