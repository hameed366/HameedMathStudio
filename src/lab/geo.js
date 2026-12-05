/* Geometry and coordinate lab. Figures are made of dependent objects: move a vertex and everything built on it follows.
   Drawing rules: labels never sit on a line, angle measures go inside the angle near its vertex, a right angle gets a square,
   figures built from stated measures are drawn true to them, axis numbers keep clear of the axes, Arabic minus goes on the right. */
import {fmtNum,fmtPoint,vis} from '../math/expr.js';
import {drawAxes,toS,toW,niceStep} from './axes.js';
import {svgContext} from '../core/render.js';
import {store} from '../core/store.js';
import {t} from '../i18n.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AR_NAMES=['أ','ب','جـ','د','هـ','و','ز','ح','ط','ي','ك','ل','م','ن','س','ع','ف','ص','ق','ر'],EN_NAMES='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const RAD=Math.PI/180;
let lastCross=0,api={},G=null,tool='select',pending=[],selIds=new Set(),hist=[],fut=[],labelBoxes=[],drag=null,ghost=null,raf=0;
const SAMPLE=()=>{const g=blankG();const A=addRaw(g,{type:'point',x:-3,y:-1.5}),B=addRaw(g,{type:'point',x:3,y:-1.5}),C=addRaw(g,{type:'point',x:-1,y:2.5});
  addRaw(g,{type:'polygon',pts:[A,B,C],fill:'#c9a227',op:.12,edges:true});for(const [p,q,tk] of [[A,B,0],[B,C,0],[C,A,0]])addRaw(g,{type:'segment',a:p,b:q,showLen:true,ticks:tk});
  addRaw(g,{type:'angle',a:B,v:A,b:C,showVal:true});addRaw(g,{type:'angle',a:C,v:B,b:A,showVal:true});addRaw(g,{type:'angle',a:A,v:C,b:B,showVal:true});return g;};
function blankG(){return {objs:[],view:{cx:0,cy:0,s:45},coord:false,grid:true,snap:true,ar:true,unit:'سم',n:0,names:0};}
const ar=()=>G.ar!==false;
function addRaw(g,o){g.n++;o.id='o'+g.n;if(o.type==='point'||['mid','foot','inter','tpoint','ppoint'].includes(o.type)){if(o.label==null){o.label=nextName(g);}}
  o.color=o.color||(o.type==='polygon'||o.type==='sector'?'#0f2347':['point','mid','foot','inter','tpoint','ppoint'].includes(o.type)?'#0f2347':'#14203a');o.w=o.w||2;g.objs.push(o);return o.id;}
function nextName(g){const names=g.ar!==false?AR_NAMES:EN_NAMES,i=g.names++;return names[i%names.length]+(i>=names.length?String(Math.floor(i/names.length)):'');}
const byId=id=>G.objs.find(o=>o.id===id);
const isPt=o=>o&&['point','mid','foot','inter','tpoint','ppoint'].includes(o.type);
const isLine=o=>o&&['segment','line','ray','perp','par','bisector','pbis'].includes(o.type);
const isCirc=o=>o&&['circle','circleR','compass'].includes(o.type);
/* ---------- geometry of dependent objects ---------- */
const memo=new Map();
function P(id,depth=0){if(memo.has(id))return memo.get(id);const o=byId(id);let r=null;if(!o||depth>60)return null;
  switch(o.type){case 'point':r=[o.x,o.y];break;
    case 'mid':{const a=P(o.a,depth+1),b=P(o.b,depth+1);r=a&&b?[(a[0]+b[0])/2,(a[1]+b[1])/2]:null;break;}
    case 'foot':{const p=P(o.p,depth+1),L=lineOf(byId(o.l),depth+1);if(p&&L){const [a,b]=L,dx=b[0]-a[0],dy=b[1]-a[1],k=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1);r=[a[0]+k*dx,a[1]+k*dy];}break;}
    case 'inter':{const L1=lineOf(byId(o.l1),depth+1),L2=lineOf(byId(o.l2),depth+1);if(L1&&L2)r=lineInter(L1,L2);break;}
    case 'tpoint':{const s=P(o.src,depth+1);r=s?applyTf(s,o.tf,depth):null;break;}
    case 'ppoint':{const f=P(o.o,depth+1);if(!f)break;let base=0;if(o.d1&&o.d2){const a=P(o.d1,depth+1),b=P(o.d2,depth+1);if(!a||!b)break;base=Math.atan2(b[1]-a[1],b[0]-a[0]);}
      let len=o.len;if(o.l1&&o.l2){const a=P(o.l1,depth+1),b=P(o.l2,depth+1);if(!a||!b)break;len=Math.hypot(b[0]-a[0],b[1]-a[1])*(o.k||1);}
      const ang=base+(o.turn||0)*RAD;r=[f[0]+len*Math.cos(ang),f[1]+len*Math.sin(ang)];break;}}
  memo.set(id,r);return r;}
function applyTf(p,tf,depth){const [x,y]=p;switch(tf.k){
    case 'translate':return [x+tf.dx,y+tf.dy];
    case 'rotate':{const c=tf.c?P(tf.c,depth+1):[tf.cx||0,tf.cy||0];if(!c)return null;const a=tf.deg*RAD,dx=x-c[0],dy=y-c[1];return [c[0]+dx*Math.cos(a)-dy*Math.sin(a),c[1]+dx*Math.sin(a)+dy*Math.cos(a)];}
    case 'dilate':{const c=tf.c?P(tf.c,depth+1):[tf.cx||0,tf.cy||0];if(!c)return null;return [c[0]+(x-c[0])*tf.f,c[1]+(y-c[1])*tf.f];}
    case 'reflect':{if(tf.axis==='x')return [x,-y];if(tf.axis==='y')return [-x,y];if(tf.axis==='yx')return [y,x];if(tf.axis==='y-x')return [-y,-x];
      const L=lineOf(byId(tf.line),depth+1);if(!L)return null;const [a,b]=L,dx=b[0]-a[0],dy=b[1]-a[1],k=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),fx=a[0]+k*dx,fy=a[1]+k*dy;return [2*fx-x,2*fy-y];}}return p;}
function lineInter([a,b],[c,d]){const d1=[b[0]-a[0],b[1]-a[1]],d2=[d[0]-c[0],d[1]-c[1]],den=d1[0]*d2[1]-d1[1]*d2[0];if(Math.abs(den)<1e-12)return null;const k=((c[0]-a[0])*d2[1]-(c[1]-a[1])*d2[0])/den;return [a[0]+k*d1[0],a[1]+k*d1[1]];}
// two points defining a line-like object
function lineOf(o,depth=0){if(!o)return null;switch(o.type){case 'segment':case 'line':case 'ray':{const a=P(o.a,depth+1),b=P(o.b,depth+1);return a&&b?[a,b]:null;}
    case 'perp':case 'par':{const p=P(o.p,depth+1),L=lineOf(byId(o.l),depth+1);if(!p||!L)return null;const dx=L[1][0]-L[0][0],dy=L[1][1]-L[0][1];return o.type==='perp'?[p,[p[0]-dy,p[1]+dx]]:[p,[p[0]+dx,p[1]+dy]];}
    case 'pbis':{const a=P(o.a,depth+1),b=P(o.b,depth+1);if(!a||!b)return null;const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];return [m,[m[0]-(b[1]-a[1]),m[1]+(b[0]-a[0])]];}
    case 'bisector':{const a=P(o.a,depth+1),v=P(o.v,depth+1),b=P(o.b,depth+1);if(!a||!v||!b)return null;const u1=unit([a[0]-v[0],a[1]-v[1]]),u2=unit([b[0]-v[0],b[1]-v[1]]);return [v,[v[0]+u1[0]+u2[0],v[1]+u1[1]+u2[1]]];}}return null;}
const unit=v=>{const l=Math.hypot(v[0],v[1])||1;return [v[0]/l,v[1]/l];};
function circOf(o){const c=P(o.c);if(!c)return null;if(o.type==='circle'){const p=P(o.p);return p?[c,Math.hypot(p[0]-c[0],p[1]-c[1])]:null;}if(o.type==='compass'){const a=P(o.a),b=P(o.b);return a&&b?[c,Math.hypot(b[0]-a[0],b[1]-a[1])]:null;}return [c,o.r];}
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
function angleDeg(a,v,b){let d=(Math.atan2(b[1]-v[1],b[0]-v[0])-Math.atan2(a[1]-v[1],a[0]-v[0]))/RAD;d=((d%360)+360)%360;return d>180?360-d:d;}
/* ---------- text in the figure ---------- */
const fmtLen=v=>{const n=fmtNum(v,{ar:ar(),dp:1}),u=G.unit?(ar()?G.unit:(G.unit==='سم'?'cm':G.unit==='م'?'m':G.unit)):'';return !u?n:ar()?(/[\u0600-\u06FF]/.test(u)?u+' '+n:n+' '+u):n+' '+u;};
const fmtAng=v=>{const n=fmtNum(Math.round(v*10)/10,{ar:ar(),dp:1});return vis(ar()?'°'+n:n+'°');};   // Arabic: the degree sign on the upper left
/* ---------- render ---------- */
function render(x,W,H,{exp=false}={}){memo.clear();labelBoxes=[];const v=G.view,[sx,sy]=toS(v,W,H),S=p=>[sx(p[0]),sy(p[1])];
  x.fillStyle='#fff';x.fillRect(0,0,W,H);
  if(G.coord)drawAxes(x,v,W,H,{ar:ar(),grid:G.grid,xName:G.xName,yName:G.yName});else if(G.grid&&!exp)drawAxes(x,v,W,H,{grid:true,axes:false});
  const placed=[];const font='"IBM Plex Sans Arabic",Tahoma,sans-serif';
  const box=(cx,cy,w,h)=>({x:cx-w/2,y:cy-h/2,w,h});const hit=(b)=>placed.some(q=>b.x<q.x+q.w&&b.x+b.w>q.x&&b.y<q.y+q.h&&b.y+b.h>q.y);
  // lines are obstacles for labels: sample their screen segments
  const segs=[];
  const lab=(text,cx,cy,id,o={})=>{x.font=`${o.bold?700:500} ${o.size||14}px ${font}`;x.direction='ltr';const w=x.measureText(text).width+6,h=(o.size||14)+6;
    let b=box(cx,cy,w,h);const crosses=bb=>segs.some(([p,q])=>segBox(p,q,bb));
    if((hit(b)||crosses(b))&&o.alt){for(const alt of o.alt){const b2=box(alt[0],alt[1],w,h);if(!hit(b2)&&!crosses(b2)){b=b2;break;}}}
    placed.push(b);x.fillStyle=o.color||'#14203a';x.textAlign='center';x.textBaseline='middle';
    if(o.halo!==false){x.save();x.lineWidth=4;x.strokeStyle='#ffffff';x.lineJoin='round';x.strokeText(text,b.x+b.w/2,b.y+b.h/2+.5);x.restore();}
    x.fillText(text,b.x+b.w/2,b.y+b.h/2+.5);if(id)labelBoxes.push({id,...b});};
  const order=o=>({polygon:0,sector:0}[o.type]??(isPt(o)?3:o.type==='angle'?2:1));
  const objs=G.objs.filter(o=>!o.hidden).sort((a,b)=>order(a)-order(b));
  const selStyle=o=>selIds.has(o.id);
  // fills
  for(const o of objs){if(o.type==='polygon'){const pts=o.pts.map(P);if(pts.some(p=>!p))continue;x.beginPath();pts.forEach((p,i)=>{const [X,Y]=S(p);i?x.lineTo(X,Y):x.moveTo(X,Y);});x.closePath();
      x.save();x.globalAlpha=o.op??.12;x.fillStyle=o.fill||'#c9a227';if(o.fill!=='none')x.fill();x.restore();if(selStyle(o)){x.save();x.strokeStyle='#c9a227';x.lineWidth=5;x.globalAlpha=.35;x.stroke();x.restore();}}
    if(o.type==='sector'||o.type==='arc'){const c=P(o.c),a=P(o.a),b=P(o.b);if(!c||!a||!b)continue;const r=dist(c,a)*v.s,a0=-Math.atan2(a[1]-c[1],a[0]-c[0]),a1=-Math.atan2(b[1]-c[1],b[0]-c[0]);const [cx,cy]=S(c);
      x.beginPath();if(o.type==='sector')x.moveTo(cx,cy);x.arc(cx,cy,r,a0,a1,true);if(o.type==='sector'){x.closePath();x.save();x.globalAlpha=o.op??.15;x.fillStyle=o.fill||'#c9a227';x.fill();x.restore();}
      x.strokeStyle=selStyle(o)?'#c9a227':o.color;x.lineWidth=o.w;x.setLineDash(o.dash?[7,5]:[]);x.stroke();x.setLineDash([]);
      if(o.type==='sector'){segs.push([[cx,cy],S(a)],[[cx,cy],S(b)]);}}}
  // lines, circles
  for(const o of objs){x.strokeStyle=selStyle(o)?'#c9a227':o.color;x.lineWidth=selStyle(o)?o.w+1.5:o.w;x.setLineDash(o.dash?[8,6]:[]);
    if(isLine(o)){const L=lineOf(o);if(!L)continue;let [a,b]=[S(L[0]),S(L[1])];const d=unit([b[0]-a[0],b[1]-a[1]]),far=(W+H)*2;
      let p=a,q=b;if(o.type==='line'||o.type==='perp'||o.type==='par'||o.type==='pbis'){p=[a[0]-d[0]*far,a[1]-d[1]*far];q=[a[0]+d[0]*far,a[1]+d[1]*far];}else if(o.type==='ray'||o.type==='bisector'){q=[a[0]+d[0]*far,a[1]+d[1]*far];}
      x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke();segs.push([p,q]);
      if(o.type==='segment'){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],n=[-d[1],d[0]];x.setLineDash([]);x.lineWidth=1.8;
        for(let k=0;k<(o.ticks||0);k++){const off=(k-((o.ticks-1)/2))*5;const c=[m[0]+d[0]*off,m[1]+d[1]*off];x.beginPath();x.moveTo(c[0]-n[0]*6,c[1]-n[1]*6);x.lineTo(c[0]+n[0]*6,c[1]+n[1]*6);x.stroke();}
        for(let k=0;k<(o.arrows||0);k++){const off=(k-((o.arrows-1)/2))*7+2;const c=[m[0]+d[0]*off,m[1]+d[1]*off];x.beginPath();x.moveTo(c[0]-d[0]*6-n[0]*5,c[1]-d[1]*6-n[1]*5);x.lineTo(c[0],c[1]);x.lineTo(c[0]-d[0]*6+n[0]*5,c[1]-d[1]*6+n[1]*5);x.stroke();}}}
    else if(isCirc(o)){const C=circOf(o);if(!C)continue;const [cx,cy]=S(C[0]);x.beginPath();x.arc(cx,cy,C[1]*v.s,0,Math.PI*2);if(o.fill&&o.fill!=='none'){x.save();x.globalAlpha=o.op??.12;x.fillStyle=o.fill;x.fill();x.restore();}x.stroke();}
    else if(o.type==='polygon'&&!o.edges){const pts=o.pts.map(P);if(pts.some(p=>!p))continue;x.beginPath();pts.forEach((p,i)=>{const [X,Y]=S(p);i?x.lineTo(X,Y):x.moveTo(X,Y);});x.closePath();x.stroke();pts.forEach((p,i)=>segs.push([S(p),S(pts[(i+1)%pts.length])]));}
    x.setLineDash([]);}
  // angles: arc (or a square for a right angle) and the measure inside the angle near the vertex
  for(const o of objs){if(o.type!=='angle')continue;const a=P(o.a),vv=P(o.v),b=P(o.b);if(!a||!vv||!b)continue;const deg=angleDeg(a,vv,b),[VX,VY]=S(vv);
    const ua=unit([sx(a[0])-VX,sy(a[1])-VY]),ub=unit([sx(b[0])-VX,sy(b[1])-VY]);const side=Math.min(dist(S(a),[VX,VY]),dist(S(b),[VX,VY]));const r=Math.max(14,Math.min(30,side*.28));
    x.strokeStyle=selStyle(o)?'#c9a227':o.color;x.lineWidth=1.6;const right=Math.abs(deg-90)<.05&&o.right!==false;
    if(right){const s=Math.min(12,r*.6);x.beginPath();x.moveTo(VX+ua[0]*s,VY+ua[1]*s);x.lineTo(VX+(ua[0]+ub[0])*s,VY+(ua[1]+ub[1])*s);x.lineTo(VX+ub[0]*s,VY+ub[1]*s);x.stroke();}
    else{let t0=Math.atan2(ua[1],ua[0]),t1=Math.atan2(ub[1],ub[0]);let dd=t1-t0;while(dd<=-Math.PI)dd+=2*Math.PI;while(dd>Math.PI)dd-=2*Math.PI;for(let k=0;k<(o.marks||1);k++){x.beginPath();x.arc(VX,VY,r+k*4,t0,t0+dd,dd<0);x.stroke();}}
    if(o.showVal&&!(right&&o.hideRightVal)){const bis=unit([ua[0]+ub[0],ua[1]+ub[1]]),small=deg<35;const rr=r+(o.marks||1)*4+(small?22:13);
      lab(fmtAng(deg),VX+bis[0]*rr,VY+bis[1]*rr,null,{size:13,color:o.color==='#14203a'?'#7a4f01':o.color,alt:[[VX+bis[0]*(rr+14),VY+bis[1]*(rr+14)]]});}}
  // segment lengths: beside the midpoint, on the side away from the figure
  const cen=(()=>{const ps=G.objs.filter(isPt).map(o=>P(o.id)).filter(Boolean);if(!ps.length)return [0,0];return S([ps.reduce((s,p)=>s+p[0],0)/ps.length,ps.reduce((s,p)=>s+p[1],0)/ps.length]);})();
  for(const o of objs){if(o.type!=='segment'||!o.showLen)continue;const a=P(o.a),b=P(o.b);if(!a||!b)continue;const A2=S(a),B2=S(b),m=[(A2[0]+B2[0])/2,(A2[1]+B2[1])/2],d=unit([B2[0]-A2[0],B2[1]-A2[1]]);let n=[-d[1],d[0]];
    const poly=G.objs.find(p=>p.type==='polygon'&&p.pts.includes(o.a)&&p.pts.includes(o.b));let ref=cen;if(poly){const ps=poly.pts.map(P).filter(Boolean).map(S);ref=[ps.reduce((s,p)=>s+p[0],0)/ps.length,ps.reduce((s,p)=>s+p[1],0)/ps.length];}
    if((m[0]+n[0]-ref[0])**2+(m[1]+n[1]-ref[1])**2<(m[0]-n[0]-ref[0])**2+(m[1]-n[1]-ref[1])**2)n=[-n[0],-n[1]];
    const off=16+((o.ticks||o.arrows)?6:0)+Math.abs(n[0])*14;lab(o.lenText||fmtLen(dist(a,b)),m[0]+n[0]*off,m[1]+n[1]*off,null,{size:13,color:'#1d3fa8',alt:[[m[0]-n[0]*off,m[1]-n[1]*off]]});}
  // points and their names, placed away from the lines that meet at the point
  for(const o of objs){if(!isPt(o))continue;const p=P(o.id);if(!p)continue;const [X,Y]=S(p);
    x.fillStyle=selStyle(o)?'#c9a227':o.color;x.beginPath();x.arc(X,Y,o.type==='point'?4.2:3.6,0,Math.PI*2);x.fill();if(o.type!=='point'){x.fillStyle='#fff';x.beginPath();x.arc(X,Y,1.6,0,Math.PI*2);x.fill();}
    if(o.hideLabel)continue;let text=o.label||'';if(G.coord&&G.showCoords){const c=fmtPoint(p[0],p[1],{ar:ar(),dp:1});text=ar()?vis(c)+text:text+vis(c);}if(!text)continue;
    let dir=[0,0];for(const q of G.objs){if(q.hidden)continue;let other=[];if((q.type==='segment'||q.type==='ray'||q.type==='line')&&(q.a===o.id||q.b===o.id))other=[q.a===o.id?q.b:q.a];
      if(q.type==='polygon'&&q.pts.includes(o.id)){const i=q.pts.indexOf(o.id);other=[q.pts[(i+1)%q.pts.length],q.pts[(i-1+q.pts.length)%q.pts.length]];}
      if((q.type==='mid'||q.type==='foot')&&q.id===o.id){}
      for(const id of other){const op=P(id);if(op){const u=unit([sx(op[0])-X,sy(op[1])-Y]);dir[0]+=u[0];dir[1]+=u[1];}}}
    let u=Math.hypot(dir[0],dir[1])<.2?unit([.7,-.7]):unit([-dir[0],-dir[1]]);const r=17;let cx=X+u[0]*r,cy=Y+u[1]*r;if(o.lx!=null){cx=X+o.lx;cy=Y+o.ly;}
    const alts=[0,1,2,3,4,5,6,7].map(k=>{const a=Math.atan2(u[1],u[0])+(k%2?1:-1)*Math.ceil(k/2)*Math.PI/4;return [X+Math.cos(a)*r*1.15,Y+Math.sin(a)*r*1.15];});
    lab(text,cx,cy,o.id,{bold:true,size:15,color:o.color==='#0f2347'?'#0f2347':o.color,alt:o.lx!=null?null:alts});}
  lastCross=placed.filter(b=>segs.some(([p,q])=>segBox(p,q,b))).length;
  for(const o of objs){if(o.type!=='text')continue;const [X,Y]=S([o.x,o.y]);x.font=`500 ${o.size||16}px ${font}`;x.direction=/[؀-ۿ]/.test(o.text)?'rtl':'ltr';x.textAlign='center';x.textBaseline='middle';x.fillStyle=selStyle(o)?'#c9a227':o.color;x.fillText(o.text,X,Y);
    const w=x.measureText(o.text).width;labelBoxes.push({id:o.id,x:X-w/2,y:Y-(o.size||16)/2,w,h:o.size||16});}
  // construction preview
  if(ghost&&!exp){x.save();x.globalAlpha=.6;x.strokeStyle='#c9a227';x.setLineDash([5,4]);x.lineWidth=1.5;x.beginPath();const [gx,gy]=S(ghost.to);for(const id of ghost.from){const p=P(id);if(p){const [X,Y]=S(p);x.moveTo(X,Y);x.lineTo(gx,gy);}}x.stroke();x.restore();}}
function segBox(p,q,b){// does a segment cross a box (shrunk a little)
  const r={x:b.x+2,y:b.y+2,w:b.w-4,h:b.h-4};const inside=pt=>pt[0]>=r.x&&pt[0]<=r.x+r.w&&pt[1]>=r.y&&pt[1]<=r.y+r.h;if(inside(p)||inside(q))return true;
  const edges=[[[r.x,r.y],[r.x+r.w,r.y]],[[r.x+r.w,r.y],[r.x+r.w,r.y+r.h]],[[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]],[[r.x,r.y+r.h],[r.x,r.y]]];
  const cr=(a,b,c,d)=>{const o=(p,q,s)=>Math.sign((q[0]-p[0])*(s[1]-p[1])-(q[1]-p[1])*(s[0]-p[0]));return o(a,b,c)!==o(a,b,d)&&o(c,d,a)!==o(c,d,b);};return edges.some(([e1,e2])=>cr(p,q,e1,e2));}
export function draw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const cv=$('#geoC');if(!cv||!cv.clientWidth)return;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(3,devicePixelRatio||1);
  cv.width=Math.round(W*d);cv.height=Math.round(H*d);const x=cv.getContext('2d');x.scale(d,d);render(x,W,H);hint();});}
/* ---------- history ---------- */
function commit(){hist.push(JSON.stringify(G));if(hist.length>150)hist.shift();fut=[];}
const save=()=>{store.set('hms-geo',G);api.onChange&&api.onChange();api.onSelect&&api.onSelect();};
export function undo(){if(!hist.length)return;fut.push(JSON.stringify(G));G=JSON.parse(hist.pop());selIds.clear();save();draw();}
export function redo(){if(!fut.length)return;hist.push(JSON.stringify(G));G=JSON.parse(fut.pop());selIds.clear();save();draw();}
export function getGeo(){return JSON.parse(JSON.stringify(G));}
export function setGeo(g){G=g&&Array.isArray(g.objs)?JSON.parse(JSON.stringify(g)):SAMPLE();selIds.clear();hist=[];fut=[];save();draw();}
/* ---------- hit testing ---------- */
function world(cv,e){const r=cv.getBoundingClientRect(),X=e.clientX-r.left,Y=e.clientY-r.top,[wx,wy]=toW(G.view,cv.clientWidth,cv.clientHeight);return {X,Y,x:wx(X),y:wy(Y)};}
function hitTest(X,Y,cv,filter){memo.clear();const W=cv.clientWidth,H=cv.clientHeight,[sx,sy]=toS(G.view,W,H),S=p=>[sx(p[0]),sy(p[1])];let best=null,bd=1e9;
  const consider=(o,d,lim)=>{if(d<lim&&d<bd&&(!filter||filter(o))){bd=d;best=o;}};
  for(const o of G.objs){if(o.hidden)continue;
    if(isPt(o)){const p=P(o.id);if(p){const [px,py]=S(p);consider(o,Math.hypot(px-X,py-Y)-3,10);}}
    else if(isLine(o)){const L=lineOf(o);if(!L)continue;const a=S(L[0]),b=S(L[1]);const d=[b[0]-a[0],b[1]-a[1]],l2=d[0]*d[0]+d[1]*d[1]||1;let k=((X-a[0])*d[0]+(Y-a[1])*d[1])/l2;
      if(o.type==='segment')k=Math.max(0,Math.min(1,k));else if(o.type==='ray'||o.type==='bisector')k=Math.max(0,k);consider(o,Math.hypot(a[0]+k*d[0]-X,a[1]+k*d[1]-Y)+1,7);}
    else if(isCirc(o)){const C=circOf(o);if(C){const [cx,cy]=S(C[0]);consider(o,Math.abs(Math.hypot(cx-X,cy-Y)-C[1]*G.view.s)+1,7);}}
    else if(o.type==='angle'){const v=P(o.v);if(v){const [vx,vy]=S(v);const d=Math.hypot(vx-X,vy-Y);if(d>8&&d<40)consider(o,d/4+4,11);}}
    else if(o.type==='polygon'||o.type==='sector'){const pts=o.type==='polygon'?o.pts.map(P):[P(o.c),P(o.a),P(o.b)];if(pts.some(p=>!p))continue;const sp=pts.map(S);if(pip(X,Y,sp))consider(o,9.5,10);}}
  for(const b of labelBoxes){const o=byId(b.id);if(o&&o.type==='text'&&X>=b.x&&X<=b.x+b.w&&Y>=b.y&&Y<=b.y+b.h)consider(o,0,1);}
  return best;}
function pip(x,y,pts){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;}
function labelAt(X,Y){for(let i=labelBoxes.length-1;i>=0;i--){const b=labelBoxes[i],o=byId(b.id);if(o&&isPt(o)&&X>=b.x&&X<=b.x+b.w&&Y>=b.y&&Y<=b.y+b.h)return o;}return null;}
function snapXY(x,y,cv,X,Y){const pt=hitTest(X,Y,cv,isPt);if(pt)return {id:pt.id};if(G.snap){const st=G.coord?Math.max(niceStep(70/G.view.s)/ (G.view.s>60?2:1),.5):.5;x=Math.round(x/st)*st;y=Math.round(y/st)*st;}return {x,y};}
function ptFrom(s){if(s.id)return s.id;return addRaw(G,{type:'point',x:s.x,y:s.y});}
/* ---------- tools ---------- */
const TOOLS={select:[],point:['p'],segment:['p','p'],line:['p','p'],ray:['p','p'],polygon:['poly'],regpoly:['p','p'],circle:['p','p'],circleR:['p'],compass:['p','p','p'],arc:['p','p','p'],sector:['p','p','p'],
  mid:['p','p'],perp:['p','l'],par:['p','l'],bisector:['p','p','p'],pbis:['p','p'],median:['p','l'],altitude:['p','l'],tangent:['c','p'],inter:['l','l'],angle:['p','p','p'],length:['l'],text:['p'],erase:['any'],ruler:['p'],protractor:['p','p']};
export const TOOL_LIST=[['select','tSel','M5 3l14 8-6 2-2 6z'],['point','tPoint','circle'],['segment','tSeg','M4 18L20 6'],['line','tLine','M2 20L22 4'],['ray','tRay','M4 18L22 5'],['polygon','tPoly','M4 18L8 5l11 3 1 9z'],['regpoly','tRegPoly','M12 3l8 6-3 10H7L4 9z'],
  ['circle','tCircle','circ'],['circleR','tCircleR','circr'],['compass','tCompass','M12 3l-6 18M12 3l6 18M8 15h8'],['arc','tArc','M4 18a10 10 0 0 1 16-10'],['sector','tSector','M12 18L4 9a11 11 0 0 1 16 0z'],
  ['mid','tMid','M3 18L21 6M12 9v6'],['perp','tPerp','M4 20h16M12 20V4'],['par','tPar','M3 16L15 4M9 20L21 8'],['bisector','tBis','M3 20h18M3 20l16-14M3 20l18-6'],['pbis','tPbis','M3 18L21 6M7 4l10 16'],
  ['median','tMedian','M3 19h18L12 4zM12 4v15'],['altitude','tAlt','M3 19h18L8 4zM8 4v15'],['tangent','tTangent','tan'],['inter','tInter','M3 3l18 18M21 3L3 21'],
  ['angle','tAngle','M4 19h16M4 19L15 5M10 19a6 6 0 0 0-2-4'],['length','tLength','M3 12h18M3 8v8M21 8v8'],['ruler','tRuler','M3 15l12-12 6 6-12 12zM7 11l2 2M10 8l2 2'],['protractor','tProtractor','M3 18a9 9 0 0 1 18 0zM12 18l5-6'],['text','tText','M5 5h14M12 5v14'],['erase','tErase','M4 16l8-8 6 6-5 5H8zM14 20h6']];
export function setTool(tl){tool=tl;pending=[];ghost=null;$$('#geoTools [data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===tl));draw();}
function hint(){const h=$('#geoHint');if(h)h.textContent=tool==='select'?t('gh_select'):t('gh_'+tool)+(pending.length?` (${pending.length})`:'');}
function onClick(e,cv){const w=world(cv,e),need=TOOLS[tool]||[];const step=need[pending.length]||need[0];
  if(tool==='erase'){const o=hitTest(w.X,w.Y,cv);if(o){commit();removeObj(o.id);save();draw();}return;}
  if(tool==='text'){api.prompt&&api.prompt(t('textPrompt'),'',v=>{if(!v)return;commit();addRaw(G,{type:'text',x:w.x,y:w.y,text:v,color:'#14203a'});save();draw();});return;}
  if(step==='p'||step==='poly'){const s=snapXY(w.x,w.y,cv,w.X,w.Y);
    if(step==='poly'){if(pending.length>=3&&s.id===pending[0]){commit();finishPolygon(pending);pending=[];ghost=null;save();draw();return;}commit();pending.push(ptFrom(s));ghost={from:[pending[pending.length-1]],to:[w.x,w.y]};save();draw();return;}
    if(!pending.length)commit();pending.push(ptFrom(s));}
  else if(step==='l'){const o=hitTest(w.X,w.Y,cv,isLine);if(!o)return;if(!pending.length)commit();pending.push(o.id);}
  else if(step==='c'){const o=hitTest(w.X,w.Y,cv,isCirc);if(!o)return;if(!pending.length)commit();pending.push(o.id);}
  if(pending.length>=need.length)finish();else ghost=pending.length&&byId(pending[pending.length-1])&&isPt(byId(pending[pending.length-1]))?{from:[pending[pending.length-1]],to:[w.x,w.y]}:null;save();draw();}
function finishPolygon(ids){addRaw(G,{type:'polygon',pts:[...ids],fill:'#c9a227',op:.12,edges:true});ids.forEach((id,i)=>addRaw(G,{type:'segment',a:id,b:ids[(i+1)%ids.length]}));}
function finish(){const p=pending;pending=[];ghost=null;
  switch(tool){case 'point':break;
    case 'segment':case 'line':case 'ray':addRaw(G,{type:tool,a:p[0],b:p[1]});break;
    case 'circle':addRaw(G,{type:'circle',c:p[0],p:p[1]});break;
    case 'circleR':api.prompt&&api.prompt(t('radiusPrompt'),'2',v=>{const r=parseNum(v);if(r>0){addRaw(G,{type:'circleR',c:p[0],r});save();draw();}});break;
    case 'compass':addRaw(G,{type:'compass',a:p[0],b:p[1],c:p[2]});break;
    case 'arc':case 'sector':addRaw(G,{type:tool,c:p[0],a:p[1],b:p[2],fill:'#c9a227',op:.15});break;
    case 'mid':addRaw(G,{type:'mid',a:p[0],b:p[1]});break;
    case 'perp':case 'par':addRaw(G,{type:tool,p:p[0],l:p[1],dash:false});break;
    case 'bisector':addRaw(G,{type:'bisector',a:p[0],v:p[1],b:p[2]});addRaw(G,{type:'angle',a:p[0],v:p[1],b:p[2],marks:1});break;
    case 'pbis':{addRaw(G,{type:'pbis',a:p[0],b:p[1],dash:true});addRaw(G,{type:'mid',a:p[0],b:p[1]});const s=G.objs.find(o=>o.type==='segment'&&((o.a===p[0]&&o.b===p[1])||(o.a===p[1]&&o.b===p[0])));if(s)s.ticks=1;break;}
    case 'median':{const L=byId(p[1]);if(!L||!L.a)break;const m=addRaw(G,{type:'mid',a:L.a,b:L.b});addRaw(G,{type:'segment',a:p[0],b:m,dash:true});break;}
    case 'altitude':{const f=addRaw(G,{type:'foot',p:p[0],l:p[1]});addRaw(G,{type:'segment',a:p[0],b:f,dash:true});const L=byId(p[1]);if(L&&L.a)addRaw(G,{type:'angle',a:p[0],v:f,b:L.a});break;}
    case 'tangent':{const C=byId(p[0]);addRaw(G,{type:'segment',a:C.c,b:p[1],dash:true});const r=G.objs[G.objs.length-1].id;addRaw(G,{type:'perp',p:p[1],l:r});break;}
    case 'inter':addRaw(G,{type:'inter',l1:p[0],l2:p[1]});break;
    case 'angle':addRaw(G,{type:'angle',a:p[0],v:p[1],b:p[2],showVal:true});break;
    case 'length':{const o=byId(p[0]);if(o&&o.type==='segment')o.showLen=!o.showLen;break;}
    case 'regpoly':api.prompt&&api.prompt(t('nPrompt'),'5',v=>{const n=Math.round(parseNum(v));if(n>=3&&n<=20){regPoly(p[0],p[1],n);save();draw();}});break;
    case 'ruler':api.prompt&&api.prompt(t('lenPrompt'),'5',v=>{const l=parseNum(v);if(l>0){const q=addRaw(G,{type:'ppoint',o:p[0],len:l,turn:0});addRaw(G,{type:'segment',a:p[0],b:q,showLen:true});save();draw();}});break;
    case 'protractor':api.prompt&&api.prompt(t('angPrompt'),'60',v=>{const a=parseNum(v);if(isFinite(a)){const q=addRaw(G,{type:'ppoint',o:p[0],d1:p[0],d2:p[1],l1:p[0],l2:p[1],turn:a});addRaw(G,{type:'ray',a:p[0],b:q});addRaw(G,{type:'angle',a:p[1],v:p[0],b:q,showVal:true});save();draw();}});break;}}
function regPoly(a,b,n){const ids=[a,b];let prev=a,cur=b;for(let k=2;k<n;k++){const q=addRaw(G,{type:'ppoint',o:cur,d1:prev,d2:cur,l1:a,l2:b,turn:360/n});ids.push(q);prev=cur;cur=q;}finishPolygon(ids);}
const parseNum=v=>parseFloat(String(v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫','.').replace(/[−–]/g,'-'));
function removeObj(id){const dead=new Set([id]);let grew=true;while(grew){grew=false;for(const o of G.objs){if(dead.has(o.id))continue;const refs=[o.a,o.b,o.c,o.p,o.v,o.l,o.l1,o.l2,o.src,o.o,o.d1,o.d2,o.tf&&o.tf.c,o.tf&&o.tf.line,...(o.pts||[])];if(refs.some(r=>r&&dead.has(r))){dead.add(o.id);grew=true;}}}
  G.objs=G.objs.filter(o=>!dead.has(o.id));selIds.forEach(s=>{if(dead.has(s))selIds.delete(s);});}
/* ---------- figures from stated measures (drawn true to them) ---------- */
export function buildShape(kind,v){commit();const a0=addRaw(G,{type:'point',x:G.coord?0:-2,y:G.coord?0:-1.5});const P2=(o,len,turn,d1,d2)=>addRaw(G,{type:'ppoint',o,len,turn,d1,d2});let pts=[];
  const tri=(c,Adeg,b)=>{const B=P2(a0,c,0),C=P2(a0,b,Adeg);pts=[a0,B,C];};
  switch(kind){
    case 'sss':{const {a,b,c}=v;const A=Math.acos((b*b+c*c-a*a)/(2*b*c))/RAD;if(!isFinite(A)){toastBad();G.objs.pop();return;}tri(c,A,b);break;}
    case 'sas':tri(v.c,v.A,v.b);break;
    case 'asa':{const C=180-v.A-v.B;if(C<=0){toastBad();G.objs.pop();return;}const b=v.c*Math.sin(v.B*RAD)/Math.sin(C*RAD);tri(v.c,v.A,b);break;}
    case 'right':tri(v.a,90,v.b);break;
    case 'equi':tri(v.a,60,v.a);break;
    case 'iso':{const A=Math.acos((v.base/2)/v.leg)/RAD;if(!isFinite(A)){toastBad();G.objs.pop();return;}tri(v.base,A,v.leg);break;}
    case 'square':{const B=P2(a0,v.a,0),C=P2(B,v.a,90),D=P2(a0,v.a,90);pts=[a0,B,C,D];break;}
    case 'rect':{const B=P2(a0,v.w,0),C=P2(B,v.h,90),D=P2(a0,v.h,90);pts=[a0,B,C,D];break;}
    case 'para':{const B=P2(a0,v.a,0),D=P2(a0,v.b,v.A),C=P2(B,v.b,v.A);pts=[a0,B,C,D];break;}
    case 'rhombus':{const B=P2(a0,v.a,0),D=P2(a0,v.a,v.A),C=P2(B,v.a,v.A);pts=[a0,B,C,D];break;}
    case 'trap':{const off=(v.b1-v.b2)/2,B=P2(a0,v.b1,0),D=addRaw(G,{type:'ppoint',o:a0,len:Math.hypot(off,v.h),turn:Math.atan2(v.h,off)/RAD}),C=P2(D,v.b2,0);pts=[a0,B,C,D];break;}
    case 'reg':{const B=P2(a0,v.a,0);finishPolygonMeasured([a0],B,v.n,v.a);save();draw();return;}
    case 'circleR':{addRaw(G,{type:'circleR',c:a0,r:v.r});const q=P2(a0,v.r,0);addRaw(G,{type:'segment',a:a0,b:q,showLen:true,dash:true});save();draw();return;}}
  finishPolygon(pts);for(let i=0;i<pts.length;i++){const s=G.objs.find(o=>o.type==='segment'&&o.a===pts[i]&&o.b===pts[(i+1)%pts.length]);if(s)s.showLen=true;}
  for(let i=0;i<pts.length;i++)addRaw(G,{type:'angle',a:pts[(i+1)%pts.length],v:pts[i],b:pts[(i-1+pts.length)%pts.length],showVal:v.showAng!==false});
  fitView();save();draw();}
function finishPolygonMeasured(start,B,n,len){const a=start[0],ids=[a,B];let prev=a,cur=B;for(let k=2;k<n;k++){const q=addRaw(G,{type:'ppoint',o:cur,d1:prev,d2:cur,len,turn:360/n});ids.push(q);prev=cur;cur=q;}finishPolygon(ids);ids.forEach((id,i)=>{const s=G.objs.find(o=>o.type==='segment'&&o.a===id&&o.b===ids[(i+1)%ids.length]);if(s)s.showLen=i===0;});fitView();}
function toastBad(){api.toast&&api.toast(t('badMeasures'));}
/* ---------- transformations: image keeps following its original ---------- */
export function transform(tf,mode){const base=new Set();for(const id of selIds){const o=byId(id);if(!o)continue;if(isPt(o))base.add(id);for(const k of ['a','b','c','p','v'])if(o[k]&&isPt(byId(o[k])))base.add(o[k]);(o.pts||[]).forEach(q=>base.add(q));}
  if(!base.size){api.toast&&api.toast(t('selectFirst'));return;}commit();const map={};
  for(const id of base){const o=byId(id);map[id]=addRaw(G,{type:'tpoint',src:id,tf,label:(o.label||'')+'′',color:'#1d3fa8'});}
  for(const id of [...selIds]){const o=byId(id);if(!o)continue;
    if(o.type==='polygon')addRaw(G,{type:'polygon',pts:o.pts.map(q=>map[q]),fill:'#1d3fa8',op:.1,edges:true});
    if(o.type==='segment'&&map[o.a]&&map[o.b])addRaw(G,{type:'segment',a:map[o.a],b:map[o.b],color:'#1d3fa8',dash:mode==='dash'});
    if(isCirc(o)&&map[o.c]){if(o.type==='circle'&&map[o.p])addRaw(G,{type:'circle',c:map[o.c],p:map[o.p],color:'#1d3fa8'});else if(o.type==='circleR')addRaw(G,{type:'circleR',c:map[o.c],r:o.r*(tf.k==='dilate'?Math.abs(tf.f):1),color:'#1d3fa8'});}}
  // edges of a transformed polygon
  for(const id of [...selIds]){const o=byId(id);if(o&&o.type==='polygon')o.pts.forEach((q,i)=>{const r=o.pts[(i+1)%o.pts.length];if(!G.objs.some(s=>s.type==='segment'&&s.a===map[q]&&s.b===map[r]))addRaw(G,{type:'segment',a:map[q],b:map[r],color:'#1d3fa8'});});}
  if(tf.k==='reflect'&&!tf.axis&&tf.line){const L=byId(tf.line);if(L)L.dash=true;}
  fitView();save();draw();}
/* ---------- coordinate mode helpers ---------- */
export function addCoordPoints(text,connect){const re=/([؀-ۿA-Za-z][ـ′']*)?\s*\(\s*([^,،()]+)\s*[,،]\s*([^,،()]+)\s*\)/g;let m,ids=[];commit();
  while((m=re.exec(text))){const x=parseNum(m[2]),y=parseNum(m[3]);if(!isFinite(x)||!isFinite(y))continue;const o={type:'point',x,y};if(m[1])o.label=m[1];ids.push(addRaw(G,o));}
  if(connect&&ids.length>=3)finishPolygon(ids);else if(connect&&ids.length===2)addRaw(G,{type:'segment',a:ids[0],b:ids[1]});save();fitView();draw();return ids.length;}
export function setRange(x0,x1,y0,y1){const cv=$('#geoC');if(!cv)return;const W=cv.clientWidth,H=cv.clientHeight;G.view={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min(W/(x1-x0),H/(y1-y0))*0.95};save();draw();}
export function fitView(){memo.clear();const ps=G.objs.filter(isPt).map(o=>P(o.id)).filter(Boolean);const cv=$('#geoC');if(!ps.length||!cv||!cv.clientWidth)return;
  const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);if(G.coord){x0=Math.min(x0,0);y0=Math.min(y0,0);x1=Math.max(x1,0);y1=Math.max(y1,0);}
  const W=cv.clientWidth,H=cv.clientHeight,pad=1.5;G.view={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min(80,Math.min(W/(x1-x0+pad*2),H/(y1-y0+pad*2)))};}
/* ---------- selection info for the properties panel ---------- */
export function select(ids){selIds=new Set(ids);api.onSelect&&api.onSelect();draw();}
export function crossings(){return lastCross;}
export function selection(){return [...selIds].map(byId).filter(Boolean);}
export function info(){memo.clear();const s=selection(),out={};const pts=s.filter(isPt).map(o=>[o,P(o.id)]).filter(p=>p[1]);
  if(pts.length===2){const [[oa,a],[ob,b]]=pts;out.dist=dist(a,b);out.mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];out.slope=(b[1]-a[1])/(b[0]-a[0]);out.names=[oa.label,ob.label];}
  if(s.length===1&&s[0].type==='segment'){const a=P(s[0].a),b=P(s[0].b);if(a&&b){out.len=dist(a,b);}}
  if(s.length===1&&s[0].type==='angle'){const o=s[0];out.deg=angleDeg(P(o.a),P(o.v),P(o.b));}
  if(s.length===1&&isPt(s[0])){out.pt=P(s[0].id);}
  if(s.length===1&&s[0].type==='polygon'){const ps=s[0].pts.map(P);let A=0,per=0;ps.forEach((p,i)=>{const q=ps[(i+1)%ps.length];A+=p[0]*q[1]-q[0]*p[1];per+=dist(p,q);});out.area=Math.abs(A)/2;out.per=per;}
  if(s.length===1&&isCirc(s[0])){const C=circOf(s[0]);if(C){out.r=C[1];out.area=Math.PI*C[1]*C[1];out.per=2*Math.PI*C[1];}}
  return out;}
export function fmt(v,dp=2){return fmtNum(v,{ar:ar(),dp});}
export function fmtP(x,y){return fmtPoint(x,y,{ar:ar(),dp:2});}
export function styleSel(k,v){if(!selIds.size)return;commit();for(const o of selection()){if(k==='front'){G.objs=G.objs.filter(q=>q!==o);G.objs.push(o);}else if(k==='back'){G.objs=G.objs.filter(q=>q!==o);G.objs.unshift(o);}
    else if(k==='delete')removeObj(o.id);else if(k==='resetLabel'){delete o.lx;delete o.ly;}else o[k]=v;}
  if(k==='group'){const gid='g'+Date.now();selection().forEach(o=>o.g=gid);}if(k==='ungroup')selection().forEach(o=>delete o.g);save();draw();}
export function getG(){return G;}
export function setOpt(k,v){commit();G[k]=v;if(k==='ar'){/* names stay; new names follow */}save();draw();}
/* ---------- pointer handling ---------- */
function wireCanvas(){const cv=$('#geoC');const pts=new Map();let pinch=null;
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);const w=world(cv,e);
    if(pts.size===2){const [a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),s:G.view.s};drag=null;return;}
    if(tool!=='select'){drag={kind:'tool',X:w.X,Y:w.Y,moved:false};return;}
    const lb=labelAt(w.X,w.Y);if(lb){commit();drag={kind:'label',o:lb,X:w.X,Y:w.Y,moved:false};return;}
    const o=hitTest(w.X,w.Y,cv);
    if(o){if(e.shiftKey){selIds.has(o.id)?selIds.delete(o.id):selIds.add(o.id);}else if(!selIds.has(o.id)){selIds.clear();selIds.add(o.id);if(o.g)G.objs.forEach(q=>{if(q.g===o.g)selIds.add(q.id);});}
      const movable=new Set();for(const id of selIds){const q=byId(id);if(!q)continue;const add=k=>{const r=byId(k);if(r&&r.type==='point')movable.add(k);};if(q.type==='point')movable.add(id);['a','b','c','p','v'].forEach(k=>q[k]&&add(q[k]));(q.pts||[]).forEach(add);if(q.type==='text')movable.add(id);}
      commit();drag={kind:'move',ids:[...movable],last:[w.x,w.y],moved:false,start:[w.X,w.Y]};api.onSelect&&api.onSelect();draw();}
    else{if(!e.shiftKey&&selIds.size){selIds.clear();api.onSelect&&api.onSelect();}drag={kind:'pan',X:w.X,Y:w.Y};draw();}});
  cv.addEventListener('pointermove',e=>{if(pts.has(e.pointerId))pts.set(e.pointerId,[e.clientX,e.clientY]);const w=world(cv,e);
    if(pts.size===2&&pinch){const [a,b]=[...pts.values()];G.view.s=Math.max(5,Math.min(600,pinch.s*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.d));draw();return;}
    if(!drag){if(tool!=='select'&&pending.length){const last=byId(pending[pending.length-1]);if(last&&isPt(last)){const s=snapXY(w.x,w.y,cv,w.X,w.Y);memo.clear();ghost={from:[pending[pending.length-1]],to:s.id?P(s.id):[s.x,s.y]};draw();}}return;}
    if(drag.kind==='pan'){G.view.cx-=(w.X-drag.X)/G.view.s;G.view.cy+=(w.Y-drag.Y)/G.view.s;drag.X=w.X;drag.Y=w.Y;draw();return;}
    if(drag.kind==='label'){memo.clear();const p=P(drag.o.id),[sx,sy]=toS(G.view,cv.clientWidth,cv.clientHeight);drag.o.lx=w.X-sx(p[0]);drag.o.ly=w.Y-sy(p[1]);drag.moved=true;draw();return;}
    if(drag.kind==='move'){let dx=w.x-drag.last[0],dy=w.y-drag.last[1];if(!drag.moved&&Math.hypot(w.X-drag.start[0],w.Y-drag.start[1])<3)return;drag.moved=true;
      for(const id of drag.ids){const q=byId(id);q.x+=dx;q.y+=dy;}drag.last=[w.x,w.y];
      if(G.snap&&drag.ids.length===1){const q=byId(drag.ids[0]);if(q.type==='point'){const st=G.coord?.5:.25;q.x=Math.round(q.x/st)*st;q.y=Math.round(q.y/st)*st;drag.last=[q.x,q.y];}}
      draw();}});
  const up=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!drag)return;const d=drag;drag=null;
    if(d.kind==='tool'){onClick(e,cv);return;}
    if(d.kind==='move'&&!d.moved)hist.pop();if(d.kind==='label'&&!d.moved)hist.pop();save();draw();};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();const w=world(cv,e),k=Math.exp(-e.deltaY*.0015);const s0=G.view.s;G.view.s=Math.max(5,Math.min(600,s0*k));const [wx,wy]=toW(G.view,cv.clientWidth,cv.clientHeight);G.view.cx+=w.x-wx(w.X);G.view.cy+=w.y-wy(w.Y);draw();},{passive:false});
  cv.addEventListener('dblclick',e=>{if(tool==='polygon'&&pending.length>=3){commit();finishPolygon(pending);pending=[];ghost=null;save();draw();}});
  document.addEventListener('keydown',e=>{if(!$('#geoView')||$('#geoView').classList.contains('hidden'))return;if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)||document.activeElement.isContentEditable)return;
    if((e.key==='Delete'||e.key==='Backspace')&&selIds.size){e.preventDefault();styleSel('delete');api.onSelect&&api.onSelect();}
    else if(e.key==='Escape'){pending=[];ghost=null;setTool('select');}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}});}
export function zoom(k){G.view.s=Math.max(5,Math.min(600,G.view.s*k));save();draw();}
export function home(){fitView();if(!G.objs.length)G.view={cx:0,cy:0,s:45};save();draw();}
export function clearAll(){commit();G.objs=[];G.names=0;selIds.clear();save();draw();}
export function toCanvas(scale=2){const cv=$('#geoC'),W=cv.clientWidth,H=cv.clientHeight,c=document.createElement('canvas');c.width=W*scale;c.height=H*scale;const x=c.getContext('2d');x.scale(scale,scale);const keep=new Set(selIds);selIds.clear();render(x,W,H,{exp:true});keep.forEach(i=>selIds.add(i));return c;}
export function toSvg(){const cv=$('#geoC'),W=cv.clientWidth,H=cv.clientHeight,x=svgContext(document.createElement('canvas').getContext('2d'));const keep=new Set(selIds);selIds.clear();render(x,W,H,{exp:true});keep.forEach(i=>selIds.add(i));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${x.svg}</svg>`;}
const toolIcon=d=>{let inner;if(d==='circle')inner='<circle cx="12" cy="12" r="3.5" fill="currentColor"/>';else if(d==='circ')inner='<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="20" cy="12" r="1.5" fill="currentColor"/>';
  else if(d==='circr')inner='<circle cx="12" cy="12" r="8"/><path d="M12 12h8"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>';else if(d==='tan')inner='<circle cx="10" cy="13" r="6"/><path d="M3 4l17 7"/>';else inner=`<path d="${d}"/>`;
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;};
export const GEO_HTML=()=>`<div class="lab geolab"><div class="gtools" id="geoTools">${TOOL_LIST.map(([k,lab,d])=>`<button class="gtool${k==='select'?' on':''}" data-t="${k}" title="${esc(t(lab))}">${toolIcon(d)}<span>${esc(t(lab))}</span></button>`).join('')}</div>
  <div class="lmain"><div class="ltool"><button class="btn sm" id="gShapes" data-i="shapesM">أشكال بقياسات</button><button class="btn sm" id="gTf" data-i="transformsM">تحويلات</button><button class="btn sm" id="gCoord" data-i="coordM">المستوى الإحداثي</button><button class="btn sm" id="gPts" data-i="coordPts">نقاط بالإحداثيات</button>
      <label class="chk" style="min-height:34px"><input type="checkbox" id="gSnap"><span data-i="snapW">التقاط</span></label><label class="chk" style="min-height:34px"><input type="checkbox" id="gGrid"><span data-i="gridW">الشبكة</span></label>
      <span style="flex:1"></span><button class="ib" id="gUndo" data-tt="undo"></button><button class="ib" id="gRedo" data-tt="redo"></button><button class="ib" id="gTrash"></button><button class="ib" id="gZin" data-tt="zoomIn"></button><button class="ib" id="gZout" data-tt="zoomOut"></button><button class="ib" id="gHome" data-tt="resetView"></button>
      <button class="btn sm" id="gPng">PNG</button><button class="btn sm" id="gSvg">SVG</button><button class="btn sm pri" id="gDoc" data-i="toDoc">إلى المستند</button><button class="btn sm" id="gWs" data-i="toWs">إلى ورقة العمل</button></div>
    <div class="lcanvas"><canvas id="geoC"></canvas><div class="ghint" id="geoHint"></div></div></div></div>`;
export function initGeo(a){api=a;G=store.get('hms-geo',null);if(!G||!Array.isArray(G.objs))G=SAMPLE();}
export function wireGeo(){wireCanvas();$$('#geoTools [data-t]').forEach(b=>b.onclick=()=>setTool(b.dataset.t));
  $('#gUndo').onclick=undo;$('#gRedo').onclick=redo;$('#gZin').onclick=()=>zoom(1.3);$('#gZout').onclick=()=>zoom(1/1.3);$('#gHome').onclick=home;
  $('#gSnap').checked=G.snap;$('#gGrid').checked=G.grid;$('#gSnap').onchange=e=>setOpt('snap',e.target.checked);$('#gGrid').onchange=e=>setOpt('grid',e.target.checked);
  $('#gCoord').classList.toggle('pri',!!G.coord);$('#gCoord').onclick=()=>{setOpt('coord',!G.coord);$('#gCoord').classList.toggle('pri',!!G.coord);if(G.coord&&!G.objs.length)G.view={cx:0,cy:0,s:35};draw();};}
