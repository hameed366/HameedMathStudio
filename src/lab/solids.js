/* 3D solids lab: cube, cuboid, regular prism and pyramid, cylinder, cone, sphere, hemisphere and composite solids.
   Own renderer (no 3D library): free rotation, the oblique textbook view and perspective; hidden edges dashed;
   vertex names and dimension lines kept off the edges; cross-sections with their area; nets; volume and surface area
   written as law → substitution → result with the math typesetter. */
import {thumb,svgContext} from '../core/render.js';
import {fmtNum} from '../math/expr.js';
import {store,shape} from '../core/store.js';
import {lang} from '../i18n.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PI=Math.PI,FONT='"IBM Plex Sans Arabic",Tahoma,sans-serif';
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(a[0],a[1],a[2]);
let api={},S=null,raf=0;
export const KINDS=[['cube','مكعب','Cube'],['cuboid','متوازي مستطيلات','Cuboid'],['prism','منشور منتظم','Regular prism'],['pyramid','هرم منتظم','Regular pyramid'],
  ['cylinder','أسطوانة','Cylinder'],['cone','مخروط','Cone'],['sphere','كرة','Sphere'],['hemi','نصف كرة','Hemisphere'],
  ['coneCyl','مخروط فوق أسطوانة','Cone on cylinder'],['pyrCub','هرم فوق متوازي مستطيلات','Pyramid on cuboid'],['hemiCyl','نصف كرة فوق أسطوانة','Hemisphere on cylinder']];
// parameters of each solid: [key, Arabic symbol, English symbol, Arabic name, English name]
const PARAMS={cube:[['a','ل','s','طول الحرف','Edge']],cuboid:[['a','ل','l','الطول','Length'],['b','ض','w','العرض','Width'],['c','ع','h','الارتفاع','Height']],
  prism:[['n','ن','n','عدد أضلاع القاعدة','Base sides'],['a','ق','s','طول ضلع القاعدة','Base side'],['h','ع','h','الارتفاع','Height']],
  pyramid:[['np','ن','n','عدد أضلاع القاعدة','Base sides'],['a','ق','s','طول ضلع القاعدة','Base side'],['h','ع','h','الارتفاع','Height']],
  cylinder:[['r','نق','r','نصف القطر','Radius'],['h','ع','h','الارتفاع','Height']],cone:[['r','نق','r','نصف القطر','Radius'],['h','ع','h','الارتفاع','Height']],
  sphere:[['r','نق','r','نصف القطر','Radius']],hemi:[['r','نق','r','نصف القطر','Radius']],
  coneCyl:[['r','نق','r','نصف القطر','Radius'],['h','ع','h','ارتفاع الأسطوانة','Cylinder height'],['h2','ع_{م}','h_c','ارتفاع المخروط','Cone height']],
  pyrCub:[['a','ق','s','ضلع القاعدة المربعة','Square side'],['h','ع','h','ارتفاع متوازي المستطيلات','Cuboid height'],['h2','ع_{هـ}','h_p','ارتفاع الهرم','Pyramid height']],
  hemiCyl:[['r','نق','r','نصف القطر','Radius'],['h','ع','h','ارتفاع الأسطوانة','Cylinder height']]};
const SAMPLE=()=>({kind:'cuboid',p:{a:5,b:3,c:4,n:3,np:4,h:6,r:3,h2:4},view:{yaw:-32,pitch:24,mode:'oblique',persp:false,zoom:1},
  show:{labels:true,dims:true,dimMode:'val',hidden:true,fill:true,trans:false},section:{type:'none',at:.5},net:false,unit:'سم',ar:null});
const ar=()=>!S||S.ar==null?lang==='ar':S.ar;
const tx=(a,e)=>lang==='ar'?a:e;           // interface text
const sx=(a,e)=>ar()?a:e;                   // text drawn in the figure and the results
const unitName=()=>{const u=(S&&S.unit)||'سم';if(ar())return u;return {'سم':'cm','م':'m','مم':'mm','كم':'km'}[u]||u;};
export function getSolids(){return JSON.parse(JSON.stringify(S));}
export function setSolids(s){S=shape(s&&s.kind?JSON.parse(JSON.stringify(s)):null,SAMPLE());S.ar=s&&typeof s.ar==='boolean'?s.ar:null;normalize();renderSide();draw();}
const save=()=>{store.set('hms-solids',S);api.onChange&&api.onChange();};
function normalize(){const p=S.p,c=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;};
  p.a=c(p.a,.1,1e4,5);p.b=c(p.b,.1,1e4,3);p.c=c(p.c,.1,1e4,4);p.h=c(p.h,.1,1e4,6);p.r=c(p.r,.1,1e4,3);p.h2=c(p.h2,.1,1e4,4);p.n=Math.round(c(p.n,3,12,3));p.np=Math.round(c(p.np,3,12,4));
  if(!KINDS.some(k=>k[0]===S.kind))S.kind='cuboid';}
/* ---------- meshes ---------- */
const ring=(n,R,z,ph=0)=>Array.from({length:n},(_,i)=>{const t=ph+2*PI*i/n;return [R*Math.cos(t),R*Math.sin(t),z];});
const polyPhase=n=>-PI/2-PI/n;              // one base side faces the viewer
const eff=(kind,p)=>kind==='pyramid'?{...p,n:p.np}:p;
export function buildMesh(kind,p){p=eff(kind,p);const V=[],F=[],feat=new Set(),labels=[],dims=[],marks=[];
  const addV=pts=>{const i=V.length;V.push(...pts);return pts.map((_,k)=>i+k);};
  const face=(v,g)=>F.push({v,g});
  const band=(A,B,g)=>{for(let i=0;i<A.length;i++){const j=(i+1)%A.length;face([A[i],A[j],B[j],B[i]],g);}};
  const cap=(A,g)=>face([...A],g);
  const fan=(A,apex,g)=>{for(let i=0;i<A.length;i++)face([A[i],A[(i+1)%A.length],apex],g);};
  const dome=(r,z0,n,m,top)=>{let prev=null,first=null;for(let j=0;j<m;j++){const ph=(PI/2)*j/m,rr=r*Math.cos(ph),R=addV(ring(n,rr,z0+r*Math.sin(ph)));if(!first)first=R;if(prev)band(prev,R,'sph');prev=R;}
    const tp=addV([[0,0,z0+r]])[0];fan(prev,tp,'sph');return first;};
  const N=72;let H=0;
  const box=(a,b,c,z0,withTop=true,withBottom=true)=>{const B=addV([[-a/2,-b/2,z0],[a/2,-b/2,z0],[a/2,b/2,z0],[-a/2,b/2,z0]]),T=addV([[-a/2,-b/2,z0+c],[a/2,-b/2,z0+c],[a/2,b/2,z0+c],[-a/2,b/2,z0+c]]);
    for(let i=0;i<4;i++)face([B[i],B[(i+1)%4],T[(i+1)%4],T[i]],'f'+i+z0);if(withBottom)cap(B,'bot'+z0);if(withTop)cap(T,'top'+z0);return [B,T];};
  if(kind==='cube'||kind==='cuboid'){const a=p.a,b=kind==='cube'?p.a:p.b,c=kind==='cube'?p.a:p.c;H=c;const [B,T]=box(a,b,c,0);labels.push(...B,...T);
    dims.push({t:'edge',a:V[B[0]],b:V[B[1]],k:kind==='cube'?'a':'a'},{t:'edge',a:V[B[1]],b:V[B[2]],k:kind==='cube'?'a':'b'},{t:'edge',a:V[B[1]],b:V[T[1]],k:kind==='cube'?'a':'c'});}
  else if(kind==='prism'||kind==='pyramid'){const n=p.n,R=p.a/(2*Math.sin(PI/n)),B=addV(ring(n,R,0,polyPhase(n)));H=p.h;cap(B,'bot');labels.push(...B);
    if(kind==='prism'){const T=addV(ring(n,R,p.h,polyPhase(n)));band(B,T,null);cap(T,'top');labels.push(...T);dims.push({t:'edge',a:V[B[0]],b:V[B[1]],k:'a'},{t:'edge',a:V[B[1]],b:V[T[1]],k:'h'});}
    else{const ap=addV([[0,0,p.h]])[0];fan(B,ap,null);labels.push(ap);const m=mul(add(V[B[0]],V[B[1]]),.5);
      dims.push({t:'edge',a:V[B[0]],b:V[B[1]],k:'a'},{t:'inner',a:[0,0,0],b:[0,0,p.h],k:'h',dash:true,side:'L'},{t:'inner',a:m,b:[0,0,p.h],k:'l',side:'R'});marks.push({p:[0,0,0],name:sx('م','O')});}}
  else if(kind==='cylinder'||kind==='coneCyl'||kind==='hemiCyl'){const r=p.r,h=p.h,B=addV(ring(N,r,0)),T=addV(ring(N,r,h));band(B,T,'cyl');cap(B,'bot');H=h;
    if(kind==='cylinder'){cap(T,'top');dims.push({t:'inner',a:[0,0,h],b:[r,0,h],k:'r',side:'U'},{t:'edge',a:[r,0,0],b:[r,0,h],k:'h',sil:true});marks.push({p:[0,0,h],name:sx('م','O')});}
    else if(kind==='coneCyl'){const ap=addV([[0,0,h+p.h2]])[0];fan(T,ap,'cone');H=h+p.h2;dims.push({t:'inner',a:[0,0,0],b:[r,0,0],k:'r',side:'D',dash:true},{t:'edge',a:[r,0,0],b:[r,0,h],k:'h',sil:true},{t:'inner',a:[0,0,h],b:[0,0,h+p.h2],k:'h2',dash:true,side:'L'});}
    else{const D=dome(r,h,N,18);for(let i=0;i<N;i++){feat.add(ek(T[i],T[(i+1)%N]));}
      // the dome's first ring coincides with the cylinder top: reuse it by merging the two rings
      for(let i=0;i<N;i++)remap(F,D[i],T[i]);H=h+r;dims.push({t:'inner',a:[0,0,h],b:[r,0,h],k:'r',side:'U',dash:true},{t:'edge',a:[r,0,0],b:[r,0,h],k:'h',sil:true});}}
  else if(kind==='cone'){const r=p.r,B=addV(ring(N,r,0)),ap=addV([[0,0,p.h]])[0];fan(B,ap,'cone');cap(B,'bot');H=p.h;
    dims.push({t:'inner',a:[0,0,0],b:[r,0,0],k:'r',side:'D',dash:true},{t:'inner',a:[0,0,0],b:[0,0,p.h],k:'h',dash:true,side:'L'},{t:'edge',a:[r,0,0],b:[0,0,p.h],k:'l',sil:true});marks.push({p:[0,0,0],name:sx('م','O')});}
  else if(kind==='sphere'){const r=p.r,n=N,m=36,rings=[];for(let j=1;j<m;j++){const th=PI*j/m;rings.push(addV(ring(n,r*Math.sin(th),r-r*Math.cos(th))));}
    const bot=addV([[0,0,0]])[0],top=addV([[0,0,2*r]])[0];fan([...rings[0]].reverse(),bot,'sph');for(let j=0;j<rings.length-1;j++)band(rings[j],rings[j+1],'sph');fan(rings[rings.length-1],top,'sph');
    const eq=rings[m/2-1];for(let i=0;i<n;i++)feat.add(ek(eq[i],eq[(i+1)%n]));H=2*r;dims.push({t:'inner',a:[0,0,r],b:[r,0,r],k:'r',side:'U'});marks.push({p:[0,0,r],name:sx('م','O')});}
  else if(kind==='hemi'){const r=p.r,B=addV(ring(N,r,0));cap(B,'bot');const D=dome(r,0,N,18);for(let i=0;i<N;i++)remap(F,D[i],B[i]);H=r;
    dims.push({t:'inner',a:[0,0,0],b:[r,0,0],k:'r',side:'D',dash:true});marks.push({p:[0,0,0],name:sx('م','O')});}
  else if(kind==='pyrCub'){const a=p.a,h=p.h;const [B,T]=box(a,a,h,0,false);const ap=addV([[0,0,h+p.h2]])[0];fan(T,ap,null);H=h+p.h2;labels.push(...B,...T,ap);
    dims.push({t:'edge',a:V[B[0]],b:V[B[1]],k:'a'},{t:'edge',a:V[B[1]],b:V[T[1]],k:'h'},{t:'inner',a:[0,0,h],b:[0,0,h+p.h2],k:'h2',dash:true,side:'L'});}
  // outward winding (every solid here is convex), so the view test can use the face normal
  const C=mul(V.reduce((s,v)=>add(s,v),[0,0,0]),1/V.length);
  for(const f of F){const n=normal(V,f.v);const c=centroid(V,f.v);if(dot(n,sub(c,C))<0)f.v.reverse();f.n=normal(V,f.v);f.c=centroid(V,f.v);}
  // edges with their neighbouring faces; an edge between two faces of one curved surface is smooth
  const E=new Map();F.forEach((f,fi)=>{for(let i=0;i<f.v.length;i++){const a=f.v[i],b=f.v[(i+1)%f.v.length],k=ek(a,b);if(!E.has(k))E.set(k,{a:Math.min(a,b),b:Math.max(a,b),f:[]});E.get(k).f.push(fi);}});
  for(const e of E.values()){const [f1,f2]=e.f;e.smooth=f2!=null&&F[f1].g&&F[f1].g===F[f2].g&&!feat.has(ek(e.a,e.b));
    if(f2!=null&&!e.smooth&&!feat.has(ek(e.a,e.b))&&Math.abs(dot(F[f1].n,F[f2].n)-1)<1e-9)e.coplanar=true;}
  return {V,F,E:[...E.values()],labels,dims,marks,H,C};}
const ek=(a,b)=>a<b?a+'-'+b:b+'-'+a;
function remap(F,from,to){for(const f of F)f.v=f.v.map(v=>v===from?to:v);}
function normal(V,ids){let n=[0,0,0];for(let i=0;i<ids.length;i++){const a=V[ids[i]],b=V[ids[(i+1)%ids.length]];n=add(n,[(a[1]-b[1])*(a[2]+b[2]),(a[2]-b[2])*(a[0]+b[0]),(a[0]-b[0])*(a[1]+b[1])]);}const l=len(n)||1;return mul(n,1/l);}
function centroid(V,ids){return mul(ids.reduce((s,i)=>add(s,V[i]),[0,0,0]),1/ids.length);}
/* ---------- projection ---------- */
function camera(M){const v=S.view,yaw=v.yaw*PI/180,pit=v.pitch*PI/180,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit);
  const Hh=M.H/2,size=Math.max(...M.V.map(p=>Math.hypot(p[0],p[1],p[2]-Hh)))||1;
  if(v.mode==='oblique'){const k=.5,th=PI/4,d=[-k*Math.cos(th),1,-k*Math.sin(th)];
    return {proj:p=>[p[0]+k*p[1]*Math.cos(th),-(p[2]-Hh+k*p[1]*Math.sin(th)),p[1]],dir:()=>d,depth:p=>dot(p,d)};}
  const rot=p=>{const x=p[0]*cy-p[1]*sy,y=p[0]*sy+p[1]*cy,z=p[2]-Hh;return [x,y*cp-z*sp,y*sp+z*cp];};
  const D=size*4.5,eyeR=[0,-D,0];
  const inv=q=>{const y=q[1]*cp+q[2]*sp,z=-q[1]*sp+q[2]*cp;return [q[0]*cy+y*sy,-q[0]*sy+y*cy,z+Hh];};
  if(!v.persp)return {proj:p=>{const q=rot(p);return [q[0],-q[2],q[1]];},dir:()=>sub(inv([0,1,0]),inv([0,0,0])),depth:p=>rot(p)[1]};
  const eye=inv(eyeR);return {proj:p=>{const q=rot(p),f=D/(D+q[1]);return [q[0]*f,-q[2]*f,q[1]];},dir:p=>sub(p,eye),depth:p=>len(sub(p,eye))};}
/* ---------- drawing ---------- */
const INK='#14203a',FILL='#dfe7f7';
function fit(M,cam,W,H,pad){const P=M.V.map(cam.proj);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  const k=Math.min((W-2*pad)/Math.max(1e-6,x1-x0),(H-2*pad)/Math.max(1e-6,y1-y0))*(S.view.zoom||1),cx=(x0+x1)/2,cy=(y0+y1)/2;
  return p=>{const q=cam.proj(p);return [W/2+(q[0]-cx)*k,H/2+(q[1]-cy)*k,q[2]];};}
const num=(v,dp=2)=>fmtNum(v,{ar:ar(),dp});
function dimText(d){const p=S.p,sym=k=>{const P=(PARAMS[S.kind]||[]).find(x=>x[0]===k);if(P)return (ar()?P[1]:P[2]).replace(/_\{(.*)\}/,'$1');return k==='l'?sx('ل','l'):k;};
  if(S.show.dimMode==='sym')return sym(d.k);const v=d.k==='l'?slant():(d.k==='a'&&S.kind==='cube'?p.a:p[d.k]);return ar()?num(v)+' '+unitName():num(v)+' '+unitName();}
function slant(){const p=eff(S.kind,S.p);if(S.kind==='cone')return Math.hypot(p.r,p.h);if(S.kind==='coneCyl')return Math.hypot(p.r,p.h2);
  if(S.kind==='pyramid')return Math.hypot(p.h,p.a/(2*Math.tan(PI/p.n)));if(S.kind==='pyrCub')return Math.hypot(p.h2,p.a/2);return 0;}
function text(x,s,X,Y,o={}){x.save();x.font=`${o.w||600} ${o.fs||14}px ${FONT}`;x.textAlign=o.al||'center';x.textBaseline='middle';x.direction=ar()?'rtl':'ltr';
  x.lineJoin='round';x.lineWidth=4;x.strokeStyle='#ffffff';x.strokeText&&x.strokeText(s,X,Y);x.fillStyle=o.c||INK;x.fillText(s,X,Y);x.restore();}
function renderTo(x,W,H,opts={}){x.fillStyle='#fff';x.fillRect(0,0,W,H);if(S.net){renderNet(x,W,H);return;}
  const M=buildMesh(S.kind,S.p),cam=camera(M),P=fit(M,cam,W,H,Math.min(W,H)*.16),Q=M.V.map(P);
  const front=M.F.map(f=>dot(f.n,cam.dir(f.c))<0);
  // faces back to front
  if(S.show.fill||S.show.trans){const order=M.F.map((f,i)=>i).sort((a,b)=>cam.depth(M.F[b].c)-cam.depth(M.F[a].c));
    for(const i of order){const f=M.F[i];if(!S.show.trans&&!front[i])continue;const light=.55+.45*Math.max(0,-dot(f.n,norm3(cam.dir(f.c))));
      x.fillStyle=shade(light);x.globalAlpha=S.show.trans?.28:1;x.beginPath();f.v.forEach((v,k)=>k?x.lineTo(Q[v][0],Q[v][1]):x.moveTo(Q[v][0],Q[v][1]));x.closePath();x.fill();
      if(!f.g||!/^(cyl|cone|sph)$/.test(f.g)){x.strokeStyle=shade(light);x.lineWidth=.6;x.stroke();}}x.globalAlpha=1;}
  // section under the edges so the outline stays visible
  const sec=sectionPoly(M);if(sec){x.save();x.fillStyle='rgba(201,162,39,.38)';x.strokeStyle='#8a6d0f';x.lineWidth=2;x.beginPath();sec.pts.forEach((p,k)=>{const q=P(p);k?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]);});x.closePath();x.fill();x.stroke();x.restore();}
  // edges: visible solid, hidden dashed; smooth surfaces only show their outline
  const hid=[],vis_=[];for(const e of M.E){if(e.coplanar)continue;const fs=e.f.map(i=>front[i]);
    if(e.smooth){if(fs[0]!==fs[1])vis_.push(e);continue;}if(fs.some(Boolean))vis_.push(e);else hid.push(e);}
  x.lineCap='round';x.strokeStyle=INK;
  if(S.show.hidden){x.save();x.setLineDash([6,5]);x.lineWidth=1.3;x.globalAlpha=.75;x.beginPath();for(const e of hid){x.moveTo(Q[e.a][0],Q[e.a][1]);x.lineTo(Q[e.b][0],Q[e.b][1]);}x.stroke();x.restore();}
  x.lineWidth=2.2;x.beginPath();for(const e of vis_){x.moveTo(Q[e.a][0],Q[e.a][1]);x.lineTo(Q[e.b][0],Q[e.b][1]);}x.stroke();
  const ctr=P([0,0,M.H/2]);
  if(S.show.dims)for(const d of M.dims)drawDim(x,d,P,ctr,M,cam);
  for(const m of M.marks){const q=P(m.p);x.fillStyle=INK;x.beginPath();x.arc(q[0],q[1],3,0,2*PI);x.fill();if(S.show.labels)text(x,m.name,q[0]+(ar()?-12:12),q[1]+12,{fs:14});}
  if(S.show.labels&&M.labels.length){const names=ar()?['أ','ب','جـ','د','هـ','و','ز','ح','ط','ي','ك','ل','م','ن','س','ع','ف','ص','ق','ر','ش','ت','ث','خ','ذ']:'ABCDEFGHIJKLMNOPQRSTUVWXY'.split('');
    M.labels.forEach((vi,k)=>{const q=Q[vi];let dx=q[0]-ctr[0],dy=q[1]-ctr[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;text(x,names[k%names.length],q[0]+dx*15,q[1]+dy*15,{fs:15,w:700});});}
}
const norm3=v=>{const l=len(v)||1;return mul(v,1/l);};
function shade(l){const a=[223,231,247],b=[150,170,210];const m=k=>Math.round(b[k]+(a[k]-b[k])*l);return `rgb(${m(0)},${m(1)},${m(2)})`;}
// a dimension: along an edge (offset outward with end ticks) or inside the solid (radius, height); the text never sits on a line
function drawDim(x,d,P,ctr,M,cam){const s=dimText(d);if(!s)return;let A=P(d.a),B=P(d.b);
  if(d.sil&&S.view.mode!=='oblique'){// follow the outline of a round solid: the rim point furthest to the side on screen
    const r=S.kind==='hemiCyl'||S.kind==='coneCyl'||S.kind==='cylinder'||S.kind==='cone'?S.p.r:0;if(r){let best=null;for(let i=0;i<72;i++){const t=2*PI*i/72,pt=[r*Math.cos(t),r*Math.sin(t),d.a[2]],q=P(pt);if(!best||q[0]>best.q[0])best={pt,q};}
      const dz=d.b[0]===0&&d.b[1]===0?d.b:[best.pt[0],best.pt[1],d.b[2]];A=best.q;B=P(dz);}}
  const dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy);if(L<4)return;const ux=dx/L,uy=dy/L;let nx=-uy,ny=ux;
  x.save();x.strokeStyle='#1d3fa8';x.fillStyle='#1d3fa8';x.lineWidth=1.3;
  if(d.t==='edge'){const mx=(A[0]+B[0])/2-ctr[0],my=(A[1]+B[1])/2-ctr[1];if(nx*mx+ny*my<0){nx=-nx;ny=-ny;}const o=16,a=[A[0]+nx*o,A[1]+ny*o],b=[B[0]+nx*o,B[1]+ny*o];
    x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.moveTo(A[0]+nx*6,A[1]+ny*6);x.lineTo(A[0]+nx*22,A[1]+ny*22);x.moveTo(B[0]+nx*6,B[1]+ny*6);x.lineTo(B[0]+nx*22,B[1]+ny*22);x.stroke();
    arrow(x,a,b);arrow(x,b,a);const tw=measure(x,s);const off=o+10+Math.abs(nx)*tw/2+Math.abs(ny)*8;text(x,s,(A[0]+B[0])/2+nx*off,(A[1]+B[1])/2+ny*off,{c:'#1d3fa8',fs:13.5});}
  else{if(d.dash)x.setLineDash([5,4]);x.beginPath();x.moveTo(A[0],A[1]);x.lineTo(B[0],B[1]);x.stroke();x.setLineDash([]);
    const dir={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]}[d.side||'U'];if(nx*dir[0]+ny*dir[1]<0){nx=-nx;ny=-ny;}const tw=measure(x,s);const off=10+Math.abs(nx)*tw/2+Math.abs(ny)*8;
    text(x,s,(A[0]+B[0])/2+nx*off,(A[1]+B[1])/2+ny*off,{c:'#1d3fa8',fs:13.5});}
  x.restore();}
function measure(x,s){x.save();x.font=`600 13.5px ${FONT}`;const w=x.measureText?x.measureText(s).width:s.length*8;x.restore();return w;}
function arrow(x,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(a[0]+ux*7-uy*3,a[1]+uy*7+ux*3);x.lineTo(a[0]+ux*7+uy*3,a[1]+uy*7-ux*3);x.closePath();x.fill();}
/* ---------- cross-sections ---------- */
function sectionPoly(M){const s=S.section;if(!s||s.type==='none')return null;let n,d;
  if(s.type==='h'){n=[0,0,1];d=Math.min(M.H*.999,Math.max(M.H*.001,s.at*M.H));}else{n=[0,1,0];d=0;}
  const pts=[];for(const e of M.E){const A=M.V[e.a],B=M.V[e.b],da=dot(A,n)-d,db=dot(B,n)-d;if((da>0)===(db>0))continue;if(da===db)continue;const t=da/(da-db);const p=add(A,mul(sub(B,A),t));if(!pts.some(q=>len(sub(q,p))<1e-7))pts.push(p);}
  if(pts.length<3)return null;const c=mul(pts.reduce((a,b)=>add(a,b),[0,0,0]),1/pts.length);const u=Math.abs(n[2])>.5?[1,0,0]:[1,0,0],w=cross(n,u);
  pts.sort((p,q)=>Math.atan2(dot(sub(p,c),w),dot(sub(p,c),u))-Math.atan2(dot(sub(q,c),w),dot(sub(q,c),u)));
  let a=[0,0,0];for(let i=0;i<pts.length;i++)a=add(a,cross(pts[i],pts[(i+1)%pts.length]));return {pts,area:Math.abs(dot(a,n))/2,d};}
// exact section areas where a formula exists (the mesh value is used otherwise)
function sectionExact(M,sec){const p=eff(S.kind,S.p),k=S.kind,s=S.section,c=sec.d;
  const B=(n,a)=>n*a*a/(4*Math.tan(PI/n));
  if(s.type==='h'){switch(k){case 'cube':return [p.a*p.a,sx('مربع','square')];case 'cuboid':return [p.a*p.b,sx('مستطيل','rectangle')];case 'prism':return [B(p.n,p.a),sx('مضلع منتظم','regular polygon')];
    case 'pyramid':return [B(p.n,p.a)*(1-c/p.h)**2,sx('مضلع منتظم','regular polygon')];case 'cylinder':return [PI*p.r**2,sx('دائرة','circle')];case 'cone':return [PI*(p.r*(1-c/p.h))**2,sx('دائرة','circle')];
    case 'sphere':return [PI*(p.r**2-(c-p.r)**2),sx('دائرة','circle')];case 'hemi':return [PI*(p.r**2-c*c),sx('دائرة','circle')];
    case 'coneCyl':return [c<=p.h?PI*p.r**2:PI*(p.r*(1-(c-p.h)/p.h2))**2,sx('دائرة','circle')];case 'hemiCyl':return [c<=p.h?PI*p.r**2:PI*(p.r**2-(c-p.h)**2),sx('دائرة','circle')];
    case 'pyrCub':return [c<=p.h?p.a*p.a:(p.a*(1-(c-p.h)/p.h2))**2,sx('مربع','square')];}}
  else{switch(k){case 'cube':return [p.a*p.a,sx('مربع','square')];case 'cuboid':return [p.a*p.c,sx('مستطيل','rectangle')];case 'cylinder':return [2*p.r*p.h,sx('مستطيل','rectangle')];
    case 'cone':return [p.r*p.h,sx('مثلث','triangle')];case 'sphere':return [PI*p.r**2,sx('دائرة','circle')];case 'hemi':return [PI*p.r**2/2,sx('نصف دائرة','semicircle')];
    case 'coneCyl':return [2*p.r*p.h+p.r*p.h2,sx('مستطيل ومثلث','rectangle and triangle')];case 'hemiCyl':return [2*p.r*p.h+PI*p.r**2/2,sx('مستطيل ونصف دائرة','rectangle and semicircle')];
    case 'pyrCub':return [p.a*p.h+p.a*p.h2/2,sx('مستطيل ومثلث','rectangle and triangle')];case 'pyramid':if(p.n===4)return [p.a*p.h/2,sx('مثلث','triangle')];break;case 'prism':if(p.n===4)return [p.a*p.h,sx('مستطيل','rectangle')];break;}}
  return null;}
/* ---------- nets ---------- */
function renderNet(x,W,H){const p=eff(S.kind,S.p),k=S.kind,polys=[],circles=[],labs=[];let sector=null;
  const rect=(x0,y0,w,h)=>polys.push([[x0,y0],[x0+w,y0],[x0+w,y0+h],[x0,y0+h]]);
  const ngonOn=(P,Q,n)=>{// regular n-gon built outward on the edge P→Q (left of the direction P→Q)
    const pts=[P,Q];let cur=Q,dir=Math.atan2(Q[1]-P[1],Q[0]-P[0]);const a=Math.hypot(Q[0]-P[0],Q[1]-P[1]);for(let i=0;i<n-2;i++){dir+=2*PI/n;cur=[cur[0]+a*Math.cos(dir),cur[1]+a*Math.sin(dir)];pts.push(cur);}return pts;};
  const lab=(P,Q,s,inward)=>labs.push({P,Q,s,inward});
  const V=v=>S.show.dimMode==='sym'?null:num(v)+' '+unitName();
  if(k==='cube'||k==='cuboid'){const a=p.a,b=k==='cube'?p.a:p.b,c=k==='cube'?p.a:p.c;
    rect(0,0,b,c);rect(b,0,a,c);rect(b+a,0,b,c);rect(2*b+a,0,a,c);rect(b,c,a,b);rect(b,-b,a,b);
    lab([b,0],[b+a,0],V(a)||sym('a'),[0,1]);lab([b+a,0],[b+a,c],V(c)||sym(k==='cube'?'a':'c'),[-1,0]);lab([b+a,c],[b+a,c+b],V(b)||sym(k==='cube'?'a':'b'),[-1,0]);}
  else if(k==='prism'){const n=p.n,a=p.a,h=p.h;for(let i=0;i<n;i++)rect(i*a,0,a,h);const m=Math.floor(n/2);polys.push(ngonOn([m*a+a,h],[m*a,h],n).map(q=>q));polys.push(ngonOn([m*a,0],[m*a+a,0],n));
    lab([0,0],[a,0],V(a)||sym('a'),[0,1]);lab([0,0],[0,h],V(h)||sym('h'),[1,0]);}
  else if(k==='pyramid'){const n=p.n,a=p.a,R=a/(2*Math.sin(PI/n)),apo=a/(2*Math.tan(PI/n)),l=Math.hypot(p.h,apo),base=ring(n,R,0,polyPhase(n)).map(v=>[v[0],v[1]]);polys.push(base);
    for(let i=0;i<n;i++){const A=base[i],B=base[(i+1)%n],m=[(A[0]+B[0])/2,(A[1]+B[1])/2],o=Math.hypot(m[0],m[1]),T=[m[0]+m[0]/o*l,m[1]+m[1]/o*l];polys.push([A,B,T]);if(i===0){lab(A,B,V(a)||sym('a'),[-m[0]/o,-m[1]/o]);lab(m,T,V(l)||sx('ل','l'),null);}}}
  else if(k==='cylinder'){const r=p.r,h=p.h,w=2*PI*r;rect(0,0,w,h);circles.push([w/2,h+r,r],[w/2,-r,r]);
    labs.push({P:[0,0],Q:[w,0],s:S.show.dimMode==='sym'?sx('٢ π نق','2πr'):(sx('٢ π نق ≈ ','2πr ≈ ')+num(w)+' '+unitName()),inward:[0,1]});lab([w,0],[w,h],V(h)||sym('h'),[-1,0]);circlesLab(labs,[w/2,h+r],r);}
  else if(k==='cone'){const r=p.r,l=Math.hypot(r,p.h),phi=2*PI*r/l;sector={c:[0,0],R:l,a0:-PI/2-phi/2,a1:-PI/2+phi/2};circles.push([0,-l-r,r]);
    labs.push({P:[0,0],Q:[l*Math.cos(sector.a1),l*Math.sin(sector.a1)],s:V(l)||sx('ل','l'),inward:null});labs.push({ang:true,s:num(phi*180/PI,1)+'°'});circlesLab(labs,[0,-l-r],r);}
  else{text(x,sx('لا توجد شبكة مستوية لهذا المجسم','This solid has no flat net'),W/2,H/2,{fs:16});return;}
  // fit
  const all=[...polys.flat(),...circles.flatMap(c=>[[c[0]-c[2],c[1]-c[2]],[c[0]+c[2],c[1]+c[2]]])];if(sector){all.push([sector.c[0]-sector.R,sector.c[1]-sector.R],[sector.c[0]+sector.R,sector.c[1]+sector.R*.2]);}
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of all){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}
  const pad=50,kk=Math.min((W-2*pad)/(x1-x0||1),(H-2*pad)/(y1-y0||1))*(S.view.zoom||1),mirror=ar()?-1:1;
  const T=q=>[W/2+mirror*(q[0]-(x0+x1)/2)*kk,H/2-(q[1]-(y0+y1)/2)*kk];
  x.lineWidth=2;x.strokeStyle=INK;x.fillStyle=FILL;
  for(const P of polys){x.beginPath();P.forEach((q,i)=>{const s=T(q);i?x.lineTo(s[0],s[1]):x.moveTo(s[0],s[1]);});x.closePath();x.fill();x.stroke();}
  for(const c of circles){const s=T([c[0],c[1]]);x.beginPath();x.arc(s[0],s[1],c[2]*kk,0,2*PI);x.fill();x.stroke();}
  if(sector){const s=T(sector.c);x.beginPath();x.moveTo(s[0],s[1]);const N=120;for(let i=0;i<=N;i++){const a=sector.a0+(sector.a1-sector.a0)*i/N,q=T([sector.c[0]+sector.R*Math.cos(a),sector.c[1]+sector.R*Math.sin(a)]);x.lineTo(q[0],q[1]);}x.closePath();x.fill();x.stroke();
    x.save();x.strokeStyle='#1d3fa8';x.lineWidth=1.3;x.beginPath();const ra=26,half=(sector.a1-sector.a0)/2;x.arc(s[0],s[1],ra,PI/2-half,PI/2+half);x.stroke();x.restore();}
  for(const L of labs){if(L.ang){const s=T(sector.c);text(x,L.s,s[0],s[1]+44,{c:'#1d3fa8',fs:13.5});continue;}const P=T(L.P),Q=T(L.Q),m=[(P[0]+Q[0])/2,(P[1]+Q[1])/2];let nx,ny;
    if(L.inward){nx=mirror*L.inward[0];ny=-L.inward[1];}else{const dx=Q[0]-P[0],dy=Q[1]-P[1],l=Math.hypot(dx,dy)||1;nx=-dy/l;ny=dx/l;}
    if(L.c){text(x,L.s,P[0],P[1],{c:'#1d3fa8',fs:13.5});continue;}const tw=measure(x,L.s);text(x,L.s,m[0]+nx*(12+Math.abs(nx)*tw/2),m[1]+ny*14,{c:'#1d3fa8',fs:13.5});}}
function circlesLab(labs,c,r){labs.push({P:[c[0],c[1]],Q:[c[0],c[1]],s:S.show.dimMode==='sym'?sx('نق','r'):(sx('نق = ','r = ')+num(r)+' '+unitName()),c:true});}
const sym=k=>{const P=(PARAMS[S.kind]||[]).find(x=>x[0]===k);return P?(ar()?P[1]:P[2]):k;};
/* ---------- volume and surface area: law → substitution → result ---------- */
const n2=v=>{const r=Math.round(v*100)/100;return String(Math.abs(r-Math.round(r))<1e-9?Math.round(r):r);};
function piForm(coef){for(const q of [1,2,3,4,6,9,12]){const pq=coef*q;if(Math.abs(pq-Math.round(pq))<1e-9&&Math.abs(Math.round(pq))<1e7){const P=Math.round(pq);return q===1?(P===1?'\\pi':`${P} \\pi`):`\\frac{${P}}{${q}} \\pi`;}}return null;}
export function computeSteps(kind=S.kind,p=S.p,isAr=ar()){p=eff(kind,p);const A=isAr,u=A?`\\text{${unitName()}}`:`\\text{${unitName()}}`,u2=`${u}^{2}`,u3=`${u}^{3}`;
  const V_=A?'ح':'V',Ar=A?'م':'A',L_=A?'م_{ج}':'L',T_=A?'م_{ك}':'S',r=A?'نق':'r',h=A?'ع':'h',sl=A?'ل':'l',tm='\\times ',out=[];
  const res=(name,val,unit,pc)=>{if(pc!=null){const f=piForm(pc);return f?`${name} = ${f} \\approx ${n2(val)} ${unit}`:`${name} \\approx ${n2(val)} ${unit}`;}return `${name} = ${n2(val)} ${unit}`;};
  const step=(title,law,subst,val,unit,pc)=>out.push({title,law,sub:subst,res:res(law.split(' = ')[0],val,unit,pc),val});
  const tV=A?'الحجم':'Volume',tL=A?'المساحة الجانبية':'Lateral area',tT=A?'المساحة الكلية':'Total surface area',tS=A?'مساحة السطح':'Surface area';
  const B=(n,a)=>n*a*a/(4*Math.tan(PI/n));const baseLaw=(n,s)=>n===3?`\\frac{\\sqrt{3}}{4} ${s}^{2}`:n===4?`${s}^{2}`:n===6?`\\frac{3 \\sqrt{3}}{2} ${s}^{2}`:`\\frac{${A?'ن':'n'} ${s}^{2}}{4 ${A?'\\text{ظا}':'\\tan'}\\left(\\frac{180\\degree }{${A?'ن':'n'}}\\right)}`;
  const baseSub=(n,a)=>n===3?`\\frac{\\sqrt{3}}{4} ${tm}${n2(a)}^{2}`:n===4?`${n2(a)}^{2}`:n===6?`\\frac{3 \\sqrt{3}}{2} ${tm}${n2(a)}^{2}`:`\\frac{${n} ${tm}${n2(a)}^{2}}{4 ${A?'\\text{ظا}':'\\tan'}\\left(\\frac{180\\degree }{${n}}\\right)}`;
  const Bn=A?'م_{ق}':'B',per=A?'\\text{محيط القاعدة}':'\\text{base perimeter}',s_=A?'ق':'s';
  switch(kind){
  case 'cube':{const a=p.a,l=A?'ل':'s';step(tV,`${V_} = ${l}^{3}`,`${V_} = ${n2(a)}^{3}`,a**3,u3);step(tT,`${T_} = 6 ${l}^{2}`,`${T_} = 6 ${tm}${n2(a)}^{2}`,6*a*a,u2);break;}
  case 'cuboid':{const {a,b,c}=p,[l,w,hh]=A?['ل','ض','ع']:['l','w','h'];step(tV,`${V_} = ${l} ${tm}${w} ${tm}${hh}`,`${V_} = ${n2(a)} ${tm}${n2(b)} ${tm}${n2(c)}`,a*b*c,u3);
    step(tL,`${L_} = 2 \\left(${l} + ${w}\\right) ${tm}${hh}`,`${L_} = 2 \\left(${n2(a)} + ${n2(b)}\\right) ${tm}${n2(c)}`,2*(a+b)*c,u2);
    step(tT,`${T_} = 2 \\left(${l} ${w} + ${l} ${hh} + ${w} ${hh}\\right)`,`${T_} = 2 \\left(${n2(a)} ${tm}${n2(b)} + ${n2(a)} ${tm}${n2(c)} + ${n2(b)} ${tm}${n2(c)}\\right)`,2*(a*b+a*c+b*c),u2);break;}
  case 'prism':{const {n,a}=p,hh=p.h,b=B(n,a);step(A?'مساحة القاعدة':'Base area',`${Bn} = ${baseLaw(n,s_)}`,`${Bn} = ${baseSub(n,a)}`,b,u2);
    step(tV,`${V_} = ${Bn} ${tm}${h}`,`${V_} = ${n2(b)} ${tm}${n2(hh)}`,b*hh,u3);step(tL,`${L_} = ${per} ${tm}${h}`,`${L_} = ${n} ${tm}${n2(a)} ${tm}${n2(hh)}`,n*a*hh,u2);
    step(tT,`${T_} = ${L_} + 2 ${Bn}`,`${T_} = ${n2(n*a*hh)} + 2 ${tm}${n2(b)}`,n*a*hh+2*b,u2);break;}
  case 'pyramid':{const {n,a}=p,hh=p.h,b=B(n,a),apo=a/(2*Math.tan(PI/n)),l=Math.hypot(hh,apo);step(A?'مساحة القاعدة':'Base area',`${Bn} = ${baseLaw(n,s_)}`,`${Bn} = ${baseSub(n,a)}`,b,u2);
    step(tV,`${V_} = \\frac{1}{3} ${Bn} ${tm}${h}`,`${V_} = \\frac{1}{3} ${tm}${n2(b)} ${tm}${n2(hh)}`,b*hh/3,u3);
    const apL=n===4?`\\frac{${s_}}{2}`:`\\frac{${s_}}{2 ${A?'\\text{ظا}':'\\tan'}\\left(\\frac{180\\degree }{${A?'ن':'n'}}\\right)}`,apS=n===4?`\\frac{${n2(a)}}{2}`:n2(apo);
    step(A?'الارتفاع الجانبي':'Slant height',`${sl} = \\sqrt{${h}^{2} + \\left(${apL}\\right)^{2}}`,`${sl} = \\sqrt{${n2(hh)}^{2} + \\left(${apS}\\right)^{2}}`,l,u);
    step(tL,`${L_} = \\frac{1}{2} ${tm}${per} ${tm}${sl}`,`${L_} = \\frac{1}{2} ${tm}${n2(n*a)} ${tm}${n2(l)}`,n*a*l/2,u2);step(tT,`${T_} = ${L_} + ${Bn}`,`${T_} = ${n2(n*a*l/2)} + ${n2(b)}`,n*a*l/2+b,u2);break;}
  case 'cylinder':{const R=p.r,hh=p.h;step(tV,`${V_} = \\pi ${r}^{2} ${h}`,`${V_} = \\pi ${tm}${n2(R)}^{2} ${tm}${n2(hh)}`,PI*R*R*hh,u3,R*R*hh);
    step(tL,`${L_} = 2 \\pi ${r} ${h}`,`${L_} = 2 ${tm}\\pi ${tm}${n2(R)} ${tm}${n2(hh)}`,2*PI*R*hh,u2,2*R*hh);
    step(tT,`${T_} = 2 \\pi ${r} ${h} + 2 \\pi ${r}^{2}`,`${T_} = 2 ${tm}\\pi ${tm}${n2(R)} ${tm}${n2(hh)} + 2 ${tm}\\pi ${tm}${n2(R)}^{2}`,2*PI*R*hh+2*PI*R*R,u2,2*R*hh+2*R*R);break;}
  case 'cone':{const R=p.r,hh=p.h,l=Math.hypot(R,hh);step(A?'الارتفاع الجانبي':'Slant height',`${sl} = \\sqrt{${r}^{2} + ${h}^{2}}`,`${sl} = \\sqrt{${n2(R)}^{2} + ${n2(hh)}^{2}}`,l,u);
    step(tV,`${V_} = \\frac{1}{3} \\pi ${r}^{2} ${h}`,`${V_} = \\frac{1}{3} ${tm}\\pi ${tm}${n2(R)}^{2} ${tm}${n2(hh)}`,PI*R*R*hh/3,u3,R*R*hh/3);
    step(tL,`${L_} = \\pi ${r} ${sl}`,`${L_} = \\pi ${tm}${n2(R)} ${tm}${n2(l)}`,PI*R*l,u2,isInt(l)?R*l:null);
    step(tT,`${T_} = \\pi ${r} ${sl} + \\pi ${r}^{2}`,`${T_} = \\pi ${tm}${n2(R)} ${tm}${n2(l)} + \\pi ${tm}${n2(R)}^{2}`,PI*R*l+PI*R*R,u2,isInt(l)?R*l+R*R:null);break;}
  case 'sphere':{const R=p.r;step(tV,`${V_} = \\frac{4}{3} \\pi ${r}^{3}`,`${V_} = \\frac{4}{3} ${tm}\\pi ${tm}${n2(R)}^{3}`,4/3*PI*R**3,u3,4/3*R**3);
    step(tS,`${Ar} = 4 \\pi ${r}^{2}`,`${Ar} = 4 ${tm}\\pi ${tm}${n2(R)}^{2}`,4*PI*R*R,u2,4*R*R);break;}
  case 'hemi':{const R=p.r;step(tV,`${V_} = \\frac{2}{3} \\pi ${r}^{3}`,`${V_} = \\frac{2}{3} ${tm}\\pi ${tm}${n2(R)}^{3}`,2/3*PI*R**3,u3,2/3*R**3);
    step(A?'المساحة المنحنية':'Curved area',`${L_} = 2 \\pi ${r}^{2}`,`${L_} = 2 ${tm}\\pi ${tm}${n2(R)}^{2}`,2*PI*R*R,u2,2*R*R);
    step(tT,`${T_} = 3 \\pi ${r}^{2}`,`${T_} = 3 ${tm}\\pi ${tm}${n2(R)}^{2}`,3*PI*R*R,u2,3*R*R);break;}
  case 'coneCyl':{const R=p.r,hh=p.h,h2=p.h2,l=Math.hypot(R,h2),hc=A?'ع_{م}':'h_{c}';
    step(tV,`${V_} = \\pi ${r}^{2} ${h} + \\frac{1}{3} \\pi ${r}^{2} ${hc}`,`${V_} = \\pi ${tm}${n2(R)}^{2} ${tm}${n2(hh)} + \\frac{1}{3} ${tm}\\pi ${tm}${n2(R)}^{2} ${tm}${n2(h2)}`,PI*R*R*hh+PI*R*R*h2/3,u3,R*R*hh+R*R*h2/3);
    step(A?'الارتفاع الجانبي للمخروط':'Cone slant height',`${sl} = \\sqrt{${r}^{2} + ${hc}^{2}}`,`${sl} = \\sqrt{${n2(R)}^{2} + ${n2(h2)}^{2}}`,l,u);
    step(tT,`${T_} = \\pi ${r}^{2} + 2 \\pi ${r} ${h} + \\pi ${r} ${sl}`,`${T_} = \\pi ${tm}${n2(R)}^{2} + 2 ${tm}\\pi ${tm}${n2(R)} ${tm}${n2(hh)} + \\pi ${tm}${n2(R)} ${tm}${n2(l)}`,PI*R*R+2*PI*R*hh+PI*R*l,u2,isInt(l)?R*R+2*R*hh+R*l:null);break;}
  case 'pyrCub':{const a=p.a,hh=p.h,h2=p.h2,l=Math.hypot(h2,a/2),hp=A?'ع_{هـ}':'h_{p}';
    step(tV,`${V_} = ${s_}^{2} ${h} + \\frac{1}{3} ${s_}^{2} ${hp}`,`${V_} = ${n2(a)}^{2} ${tm}${n2(hh)} + \\frac{1}{3} ${tm}${n2(a)}^{2} ${tm}${n2(h2)}`,a*a*hh+a*a*h2/3,u3);
    step(A?'الارتفاع الجانبي للهرم':'Pyramid slant height',`${sl} = \\sqrt{${hp}^{2} + \\left(\\frac{${s_}}{2}\\right)^{2}}`,`${sl} = \\sqrt{${n2(h2)}^{2} + \\left(\\frac{${n2(a)}}{2}\\right)^{2}}`,l,u);
    step(tT,`${T_} = ${s_}^{2} + 4 ${s_} ${h} + 2 ${s_} ${sl}`,`${T_} = ${n2(a)}^{2} + 4 ${tm}${n2(a)} ${tm}${n2(hh)} + 2 ${tm}${n2(a)} ${tm}${n2(l)}`,a*a+4*a*hh+2*a*l,u2);break;}
  case 'hemiCyl':{const R=p.r,hh=p.h;step(tV,`${V_} = \\pi ${r}^{2} ${h} + \\frac{2}{3} \\pi ${r}^{3}`,`${V_} = \\pi ${tm}${n2(R)}^{2} ${tm}${n2(hh)} + \\frac{2}{3} ${tm}\\pi ${tm}${n2(R)}^{3}`,PI*R*R*hh+2/3*PI*R**3,u3,R*R*hh+2/3*R**3);
    step(tT,`${T_} = \\pi ${r}^{2} + 2 \\pi ${r} ${h} + 2 \\pi ${r}^{2}`,`${T_} = \\pi ${tm}${n2(R)}^{2} + 2 ${tm}\\pi ${tm}${n2(R)} ${tm}${n2(hh)} + 2 ${tm}\\pi ${tm}${n2(R)}^{2}`,3*PI*R*R+2*PI*R*hh,u2,3*R*R+2*R*hh);break;}}
  return out;}
const isInt=v=>Math.abs(v-Math.round(v))<1e-9;
function renderResults(){const P=$('#solRes');if(!P)return;const steps=computeSteps(),rtl=ar();let h='';
  steps.forEach((s,i)=>{h+=`<div class="solstep"><b>${esc(s.title)}</b><div class="soleq"><canvas data-st="${i}" data-l="law"></canvas><canvas data-st="${i}" data-l="sub"></canvas><canvas data-st="${i}" data-l="res"></canvas></div></div>`;});
  const M=buildMesh(S.kind,S.p),sec=sectionPoly(M);
  if(sec){const ex=sectionExact(M,sec),a=ex?ex[0]:sec.area;h+=`<div class="solstep"><b>${tx('مساحة المقطع','Section area')}</b><span>${ex?esc(ex[1])+' — ':''}<span dir="ltr" class="mn">${esc(num(a))}</span> ${esc(unitName())}<sup>${ar()?'٢':'2'}</sup>${ex?'':' '+tx('(تقريبية)','(approx.)')}</span></div>`;}
  if(!steps.length)h=`<p class="note">—</p>`;P.innerHTML=h;
  P.querySelectorAll('canvas').forEach(cv=>{const s=steps[+cv.dataset.st];thumb(cv,s[cv.dataset.l],rtl,{fs:19,maxW:Math.max(260,P.clientWidth-30),dig:rtl?'h':'w',bg:'#ffffff',minH:34});});}
export function resultTex(){return computeSteps().flatMap(s=>[s.law,s.sub,s.res]);}
/* ---------- side panel ---------- */
export function renderSide(){const B=$('#solSide');if(!B)return;const k=S.kind,ps=PARAMS[k]||[];
  B.innerHTML=`<div class="lhead"><b>${tx('المجسم','Solid')}</b><span class="seg sm" id="solLang"><button data-v="ar" class="${ar()?'on':''}">ع ٣</button><button data-v="en" class="${ar()?'':'on'}">A 3</button></span></div>
   <div class="solkinds">${KINDS.map(([id,a,e])=>`<button class="gtool${id===k?' on':''}" data-kind="${id}" title="${esc(tx(a,e))}">${kindIcon(id)}<span>${esc(tx(a,e))}</span></button>`).join('')}</div>
   <div class="solps">${ps.map(([key,sa,se,na,ne])=>`<label class="fld sm"><span>${esc(tx(na,ne))} <i class="sym">(${esc((ar()?sa:se).replace(/_\{(.*)\}/,'$1'))})</i></span><input data-p="${key}" inputmode="decimal" dir="ltr" data-hm-unsigned value="${esc(key==='n'||key==='np'?S.p[key]:fmtIn(S.p[key]))}"></label>`).join('')}
    <label class="fld sm"><span>${tx('الوحدة','Unit')}</span><select id="solUnit" class="rsel">${['سم','م','مم','كم'].map(u=>`<option value="${u}"${S.unit===u?' selected':''}>${ar()?u:{'سم':'cm','م':'m','مم':'mm','كم':'km'}[u]}</option>`).join('')}</select></label></div>
   <div class="pcard"><b>${tx('العرض','View')}</b><div class="seg sm" id="solMode"><button data-v="oblique">${tx('مائل (الكتاب)','Oblique (book)')}</button><button data-v="free">${tx('دوران حر','Free rotation')}</button></div>
    <label class="chk"><input type="checkbox" id="solPersp" ${S.view.persp?'checked':''}>${tx('منظور','Perspective')}</label>
    <label class="chk"><input type="checkbox" id="solLabels" ${S.show.labels?'checked':''}>${tx('أسماء الرؤوس','Vertex names')}</label>
    <label class="chk"><input type="checkbox" id="solDims" ${S.show.dims?'checked':''}>${tx('الأبعاد','Dimensions')}</label>
    <div class="seg sm" id="solDimMode"><button data-v="val">${tx('قيم','Values')}</button><button data-v="sym">${tx('رموز','Symbols')}</button></div>
    <label class="chk"><input type="checkbox" id="solHidden" ${S.show.hidden?'checked':''}>${tx('الأحرف المخفية متقطعة','Hidden edges dashed')}</label>
    <label class="chk"><input type="checkbox" id="solFill" ${S.show.fill?'checked':''}>${tx('تظليل','Shading')}</label>
    <label class="chk"><input type="checkbox" id="solTrans" ${S.show.trans?'checked':''}>${tx('شفاف','Transparent')}</label></div>
   <div class="pcard"><b>${tx('المقطع','Cross-section')}</b><div class="seg sm" id="solSec"><button data-v="none">${tx('بدون','None')}</button><button data-v="h">${tx('أفقي','Horizontal')}</button><button data-v="v">${tx('رأسي من المحور','Vertical (axis)')}</button></div>
    <input type="range" id="solAt" min="0.02" max="0.98" step="0.01" value="${S.section.at}" ${S.section.type==='h'?'':'disabled'} aria-label="${tx('ارتفاع المقطع','Section height')}"></div>
   <div class="pcard"><label class="chk"><input type="checkbox" id="solNet" ${S.net?'checked':''}>${tx('عرض الشبكة','Show the net')}</label></div>`;
  B.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{S.kind=b.dataset.kind;S.section.type='none';save();renderSide();draw();});
  B.querySelectorAll('[data-p]').forEach(inp=>inp.oninput=()=>{const v=parseNum(inp.value);if(!Number.isFinite(v)||v<=0){inp.classList.add('bad');return;}inp.classList.remove('bad');S.p[inp.dataset.p]=v;normalize();save();draw();});
  $('#solUnit').onchange=e=>{S.unit=e.target.value;save();draw();};
  const seg=(id,get,set)=>{$$(`#${id} button`).forEach(b=>{b.classList.toggle('on',b.dataset.v===get());b.onclick=()=>{set(b.dataset.v);save();renderSide();draw();};});};
  seg('solMode',()=>S.view.mode,v=>S.view.mode=v);seg('solDimMode',()=>S.show.dimMode,v=>S.show.dimMode=v);seg('solSec',()=>S.section.type,v=>{S.section.type=v;if(v!=='none')S.net=false;});
  seg('solLang',()=>ar()?'ar':'en',v=>S.ar=v==='ar');
  const chk=(id,set)=>{$('#'+id).onchange=e=>{set(e.target.checked);save();draw();};};
  chk('solPersp',v=>{S.view.persp=v;if(v)S.view.mode='free';renderSide();});chk('solLabels',v=>S.show.labels=v);chk('solDims',v=>S.show.dims=v);chk('solHidden',v=>S.show.hidden=v);
  chk('solFill',v=>S.show.fill=v);chk('solTrans',v=>S.show.trans=v);chk('solNet',v=>{S.net=v;if(v)S.section.type='none';renderSide();});
  $('#solAt').oninput=e=>{S.section.at=+e.target.value;save();draw();};}
const fmtIn=v=>String(Math.round(v*1000)/1000);
function parseNum(s){s=String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.').trim();return /^\d*\.?\d+$/.test(s)?parseFloat(s):NaN;}
function kindIcon(id){const p={cube:'M5 8l7-4 7 4v8l-7 4-7-4zM5 8l7 4 7-4M12 12v8',cuboid:'M3 9l6-4h12l-6 4zM3 9h12v10H3zM15 9l6-4v10l-6 4',prism:'M6 6h12l3 4-3 4H6l-3-4zM3 10v8M21 10v8M6 14v6M18 14v6M3 18l3 2h12l3-2',
  pyramid:'M12 3L3 18l9 3 9-3zM12 3v18',cylinder:'M5 6a7 2.5 0 1 0 14 0a7 2.5 0 1 0-14 0M5 6v12a7 2.5 0 0 0 14 0V6',cone:'M12 3L5 18a7 2.5 0 0 0 14 0zM5 18a7 2.5 0 0 1 14 0',
  sphere:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12a9 3 0 0 0 18 0',hemi:'M3 15a9 9 0 0 1 18 0zM3 15a9 3 0 0 0 18 0',coneCyl:'M12 2L6 9h12zM6 9v10a6 2 0 0 0 12 0V9',
  pyrCub:'M12 2L5 9h14zM5 9v11h14V9',hemiCyl:'M6 10a6 6 0 0 1 12 0M6 10v9a6 2 0 0 0 12 0v-9'}[id]||'';
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${p}"/></svg>`;}
/* ---------- canvas, interaction, export ---------- */
export function draw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const cv=$('#solC');if(!cv||!cv.clientWidth)return;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(3,devicePixelRatio||1);
  cv.width=Math.round(W*d);cv.height=Math.round(H*d);const x=cv.getContext('2d');x.scale(d,d);renderTo(x,W,H);renderResults();});}
function wireCanvas(){const cv=$('#solC'),pts=new Map();let last=null,pinch=null;
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.offsetX,e.offsetY]);last=[e.offsetX,e.offsetY];if(pts.size===2){const [a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:S.view.zoom||1};}});
  cv.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.offsetX,e.offsetY]);
    if(pts.size===2&&pinch){const [a,b]=[...pts.values()];S.view.zoom=Math.max(.3,Math.min(4,pinch.z*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.d));draw();return;}
    if(S.net)return;const dx=e.offsetX-last[0],dy=e.offsetY-last[1];last=[e.offsetX,e.offsetY];if(Math.abs(dx)+Math.abs(dy)<1)return;
    if(S.view.mode!=='free'){S.view.mode='free';renderSide();}S.view.yaw=(S.view.yaw+dx*.5)%360;S.view.pitch=Math.max(-89,Math.min(89,S.view.pitch+dy*.4));draw();});
  const up=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;save();};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();S.view.zoom=Math.max(.3,Math.min(4,(S.view.zoom||1)*Math.exp(-e.deltaY*.0015)));draw();},{passive:false});}
export function resetView(){S.view={...S.view,yaw:-32,pitch:24,zoom:1};save();draw();}
export function rotate(dy,dp){if(S.view.mode!=='free'){S.view.mode='free';renderSide();}S.view.yaw=(S.view.yaw+dy)%360;S.view.pitch=Math.max(-89,Math.min(89,S.view.pitch+dp));save();draw();}
export function toCanvas(scale=2){const cv=$('#solC'),W=cv.clientWidth||800,H=cv.clientHeight||560,c=document.createElement('canvas');c.width=W*scale;c.height=H*scale;const x=c.getContext('2d');x.scale(scale,scale);renderTo(x,W,H,{export:true});return c;}
export function toSvg(){const cv=$('#solC'),W=cv.clientWidth||800,H=cv.clientHeight||560,x=svgContext(document.createElement('canvas').getContext('2d'));renderTo(x,W,H,{export:true});
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${x.svg}</svg>`;}
export function info(){const M=buildMesh(S.kind,S.p);return {faces:M.F.length,edges:M.E.length,verts:M.V.length,H:M.H,section:sectionPoly(M),steps:computeSteps()};}
export const SOLID_HTML=`<div class="lab plotlab sollab">
  <aside class="lside" id="solSide"></aside>
  <div class="lmain"><div class="ltool"><button class="ib" id="sRotL" title="↶">↶</button><button class="ib" id="sRotR" title="↷">↷</button><button class="ib" id="sRotU" title="↑">↑</button><button class="ib" id="sRotD" title="↓">↓</button>
      <button class="ib" id="sHome" data-tt="resetView"></button><span style="flex:1"></span>
      <button class="btn sm" id="sPng">PNG</button><button class="btn sm" id="sSvg">SVG</button><button class="btn sm" id="sWs" data-i="toWs">إلى ورقة العمل</button><button class="btn sm" id="sEqDoc" data-i="solStepsDoc">الحل إلى المستند</button><button class="btn sm pri" id="sDoc" data-i="toDoc">إلى المستند</button></div>
    <div class="lcanvas"><canvas id="solC"></canvas><div class="ghint" id="solHint"></div></div>
    <div class="ana solres" id="solRes"></div></div></div>`;
export function initSolids(a){api=a;const sv=store.get('hms-solids',null);S=shape(sv,SAMPLE());S.ar=sv&&typeof sv.ar==='boolean'?sv.ar:null;normalize();}
export function wireSolids(){wireCanvas();renderSide();
  $('#sRotL').onclick=()=>rotate(-15,0);$('#sRotR').onclick=()=>rotate(15,0);$('#sRotU').onclick=()=>rotate(0,10);$('#sRotD').onclick=()=>rotate(0,-10);$('#sHome').onclick=resetView;hint();}
export function hint(){const h=$('#solHint');if(h)h.textContent=tx('اسحب لتدوير المجسم · العجلة أو إصبعان للتكبير','Drag to rotate · wheel or two fingers to zoom');}
