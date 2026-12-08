/* Statistics and probability lab: data as values, a frequency table, grouped classes, categories or (x, y) pairs;
   frequency table, bar chart, histogram, frequency polygon, ogive, pie chart, box plot, stem-and-leaf, scatter plot with
   regression, probability tree and Venn diagram. Results follow the exam terms and write the law before the working. */
import * as ST from '../math/stats.js';
import {thumb,svgContext} from '../core/render.js';
import {fmtNum,vis} from '../math/expr.js';
import {niceStep} from './axes.js';
import {store,shape} from '../core/store.js';
import {lang} from '../i18n.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FONT='"IBM Plex Sans Arabic",Tahoma,sans-serif',INK='#14203a',MUTE='#5d6885',NAVY='#0f2347',GOLD='#c9a227';
const PAL=['#1d3fa8','#c9a227','#1b7f3a','#c62828','#7b1fa2','#00838f','#e65100','#5d4037','#455a64','#ad1457'];
let api={},S=null,raf=0;
export const MODES=[['values','قيم مفردة','Raw values'],['freq','جدول تكراري','Frequency table'],['grouped','فئات','Grouped classes'],['cat','فئات وصفية','Categories'],['pairs','أزواج (س، ص)','Pairs (x, y)'],['prob','الاحتمالات','Probability']];
const CHARTS={values:['table','bar','line','pie','box','stem'],freq:['table','bar','line','pie','box'],grouped:['table','hist','poly','ogive'],cat:['table','bar','pie'],pairs:['scatter','table'],prob:['tree','venn','count']};
const CHART_NAMES={table:['الجدول التكراري','Frequency table'],bar:['الأعمدة البيانية','Bar chart'],line:['المضلع التكراري','Frequency polygon'],pie:['القطاعات الدائرية','Pie chart'],box:['الصندوق ذو العارضتين','Box plot'],
  stem:['الساق والورقة','Stem and leaf'],hist:['المدرج التكراري','Histogram'],poly:['المضلع التكراري','Frequency polygon'],ogive:['المنحنى التكراري المتجمع','Cumulative frequency curve'],scatter:['شكل الانتشار','Scatter plot'],
  tree:['الشجرة البيانية','Probability tree'],venn:['أشكال فن','Venn diagram'],count:['التباديل والتوافيق','Permutations & combinations']};
const SAMPLE=()=>({mode:'values',chart:'bar',title:'',values:'٧ ٨ ٥ ٩ ٧ ٦ ٨ ٧ ١٠ ٦',freq:[[2,3],[3,5],[4,8],[5,4]],grouped:[[0,10,4],[10,20,9],[20,30,12],[30,40,5]],
  cats:[['كرة القدم',12],['السباحة',7],['السلة',5],['التنس',4]],pairs:'١ ٢\n٢ ٣\n٣ ٥\n٤ ٤\n٥ ٦\n٦ ٧',
  tree:[[{label:'أ',p:'1/2'},{label:'ب',p:'1/2'}],[{label:'ح',p:'1/3'},{label:'ك',p:'2/3'}]],venn:{n:2,names:['أ','ب','ج'],r:[6,4,5,3,0,0,0,0]},count:{n:5,r:2},sample:false,ar:null,nt:{perm:'L',comb:'binom',prob:'L'}});
const ar=()=>S.ar==null?lang==='ar':S.ar;
const tx=(a,e)=>lang==='ar'?a:e,sx=(a,e)=>ar()?a:e;
const num=(v,dp=2)=>fmtNum(v,{ar:ar(),dp});
export function getStats(){return JSON.parse(JSON.stringify(S));}
export function setStats(s){S=load(s&&s.mode?JSON.parse(JSON.stringify(s)):null);renderSide();draw();}
// saved data of the wrong kind falls back to the sample, field by field
function load(sv){const d=SAMPLE(),o=shape(sv,d);o.ar=sv&&typeof sv.ar==='boolean'?sv.ar:null;for(const k of ['freq','grouped','cats'])o[k]=o[k].filter(r=>Array.isArray(r));o.tree=o.tree.filter(st=>Array.isArray(st)).map(st=>st.filter(b=>b&&typeof b==='object'));if(!o.tree.length)o.tree=d.tree;
  if(!Array.isArray(o.venn.names))o.venn.names=d.venn.names;if(!Array.isArray(o.venn.r))o.venn.r=d.venn.r;S=o;fixChart();return o;}
const save=()=>{store.set('hms-stats',S);api.onChange&&api.onChange();};
function fixChart(){if(!MODES.some(m=>m[0]===S.mode))S.mode='values';if(!CHARTS[S.mode].includes(S.chart))S.chart=CHARTS[S.mode][0];}
const toW=s=>String(s??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.').replace(/[−–]/g,'-').trim();
// a probability written as 0.25, 1/4 or ٠٫٢٥ — read without evaluating anything
export function parseProb(s){s=toW(s);let m=s.match(/^(\d*\.?\d+)\s*\/\s*(\d*\.?\d+)$/);if(m){const d=+m[2];return d?+m[1]/d:NaN;}m=s.match(/^(\d*\.?\d+)%$/);if(m)return +m[1]/100;return /^\d*\.?\d+$/.test(s)?+s:NaN;}
// a number typed or pasted in either writing: Hindi or Western digits, ٫ or ., and the sign before or after (٣− as written in Kuwaiti books)
export const pnum=s=>{const m=toW(s).match(/^(-?)(\d*\.?\d+)(-?)$/);return m&&!(m[1]&&m[3])?(m[1]||m[3]?-1:1)*+m[2]:NaN;};
const HD='٠١٢٣٤٥٦٧٨٩';
// one number as an input shows it. Arabic: Hindi digits and ٫, the sign first in logical order so the RTL field shows it on the right (٣−).
// English: Western digits, sign on the left. Only the text changes; the stored number stays as it is.
export function numIn(v,A){if(typeof v!=='number'||!Number.isFinite(v))return String(v??'');let s=String(Math.abs(v));if(A)s=s.replace(/[0-9]/g,d=>HD[d]).replace('.','٫');return (v<0?(A?'−':'-'):'')+s;}
// every number in free text (values, pairs) in the active writing; other text is left alone
export function locText(t,A){return String(t??'').replace(/(^|[\s,،;؛])([-−–]?)([0-9٠-٩]*[.٫]?[0-9٠-٩]+)([-−–]?)(?=$|[\s,،;؛])/g,(m,pre,a,n,b)=>{if(a&&b)return m;const w=toW(n);if(!/^\d*\.?\d+$/.test(w))return m;const neg=!!(a||b);return pre+(neg?(A?'−':'-'):'')+(A?w.replace(/[0-9]/g,d=>HD[d]).replace('.','٫'):w);});}
/* ---------- data ---------- */
export function dataset(){const m=S.mode;
  if(m==='values'){const a=ST.parseNums(S.values);return a.length?{kind:'values',a,d:ST.describe(a),ft:ST.freqTable(a)}:null;}
  if(m==='freq'){const rows=S.freq.filter(r=>Number.isFinite(+r[0])&&+r[1]>0).map(r=>[+r[0],Math.round(+r[1])]).sort((x,y)=>x[0]-y[0]);if(!rows.length)return null;
    const d=ST.describeFreq(rows);let cum=0;return {kind:'freq',rows,d,ft:rows.map(([v,f])=>{cum+=f;return {v,f,cum,rel:f/d.sumF};})};}
  if(m==='grouped'){const rows=S.grouped.filter(r=>[0,1,2].every(i=>Number.isFinite(+r[i]))&&+r[1]>+r[0]&&+r[2]>=0).map(r=>[+r[0],+r[1],+r[2]]).sort((x,y)=>x[0]-y[0]);if(!rows.length||!rows.some(r=>r[2]>0))return null;return {kind:'grouped',rows,g:ST.describeGrouped(rows)};}
  if(m==='cat'){const rows=S.cats.filter(r=>String(r[0]).trim()&&+r[1]>=0).map(r=>[String(r[0]).trim(),+r[1]]);if(!rows.length)return null;return {kind:'cat',rows,total:ST.sum(rows.map(r=>r[1]))};}
  if(m==='pairs'){const pts=String(S.pairs).split(/\n+/).map(l=>ST.parseNums(l)).filter(p=>p.length>=2).map(p=>[p[0],p[1]]);return pts.length>=2?{kind:'pairs',pts,reg:ST.regression(pts)}:null;}
  return {kind:'prob'};}
/* ---------- chart helpers ---------- */
function text(x,s,X,Y,o={}){x.save();x.font=`${o.w||500} ${o.fs||13}px ${FONT}`;x.textAlign=o.al||'center';x.textBaseline=o.bl||'middle';x.direction=o.dir||(ar()?'rtl':'ltr');
  if(o.halo!==false){x.lineJoin='round';x.lineWidth=3.5;x.strokeStyle='#fff';x.strokeText&&x.strokeText(s,X,Y);}x.fillStyle=o.c||INK;x.fillText(s,X,Y);x.restore();}
const ntext=(x,v,X,Y,o={})=>text(x,vis(typeof v==='string'?v:num(v,o.dp??2)),X,Y,{...o,dir:'ltr'});
function measure(x,s,fs=13){x.save();x.font=`500 ${fs}px ${FONT}`;const w=x.measureText?x.measureText(s).width:s.length*7;x.restore();return w;}
// plot frame: y axis on the left in English and on the right in Arabic; numbers kept clear of the axes
function frame(x,W,H,{ymax,ylab,xlab,xmin=0,xmax=1,xnum=false,ymin=0,top=50}){const L=ar()?40:66,R=ar()?66:40,B=58,box={l:L,r:W-R,t:top,b:H-B};
  const st=niceStep((ymax-ymin)/6||1),y1=Math.ceil(ymax/st)*st||st,y0=Math.floor(ymin/st)*st;const sy=v=>box.b-(v-y0)/(y1-y0)*(box.b-box.t),sxx=v=>box.l+(v-xmin)/(xmax-xmin||1)*(box.r-box.l);
  x.save();x.strokeStyle='#e3e8f2';x.lineWidth=1;x.beginPath();for(let v=y0;v<=y1+1e-9;v+=st){const Y=Math.round(sy(v))+.5;x.moveTo(box.l,Y);x.lineTo(box.r,Y);}x.stroke();
  x.strokeStyle=INK;x.lineWidth=1.4;x.beginPath();x.moveTo(box.l,box.b);x.lineTo(box.r,box.b);const ax=ar()?box.r:box.l;x.moveTo(ax,box.b);x.lineTo(ax,box.t-8);x.stroke();
  for(let v=y0;v<=y1+1e-9;v+=st){const Y=sy(v);x.beginPath();x.moveTo(ax-3,Y);x.lineTo(ax+3,Y);x.stroke();ntext(x,num(v,Math.max(0,-Math.floor(Math.log10(st)))),ar()?ax+12:ax-12,Y,{al:ar()?'left':'right',c:MUTE,fs:12});}
  if(ylab)text(x,ylab,ax,box.t-24,{w:600,fs:13,c:NAVY});if(xlab)text(x,xlab,(box.l+box.r)/2,H-14,{w:600,fs:13,c:NAVY});
  if(xnum){const xs=niceStep((xmax-xmin)/8||1);for(let v=Math.ceil(xmin/xs)*xs;v<=xmax+1e-9;v+=xs){const X=sxx(v);x.beginPath();x.moveTo(X,box.b-3);x.lineTo(X,box.b+3);x.stroke();ntext(x,num(v),X,box.b+16,{c:MUTE,fs:12});}}
  x.restore();return {box,sy,sx:sxx,y1};}
function titleOf(){return S.title||sx(CHART_NAMES[S.chart][0],CHART_NAMES[S.chart][1]);}
/* ---------- charts ---------- */
function renderTo(x,W,H){x.fillStyle='#fff';x.fillRect(0,0,W,H);const D=dataset(),c=S.chart;
  text(x,titleOf(),W/2,22,{w:700,fs:16,c:NAVY});
  if(!D){text(x,sx('أدخل البيانات في اللوحة الجانبية','Enter data in the side panel'),W/2,H/2,{fs:15,c:MUTE});return;}
  const fr=sx('التكرار','Frequency'),val=sx('القيمة','Value');
  if(c==='table')return drawTable(x,W,H,D);
  if(c==='bar'||c==='line'){let labels,vals;if(D.kind==='cat'){labels=D.rows.map(r=>r[0]);vals=D.rows.map(r=>r[1]);}else{labels=D.ft.map(r=>num(r.v));vals=D.ft.map(r=>r.f);}
    const n=vals.length,F=frame(x,W,H,{ymax:Math.max(...vals),ylab:fr,xlab:D.kind==='cat'?'':val}),bw=(F.box.r-F.box.l)/n;
    // categories read right to left in Arabic; numbers keep increasing to the right
    const pos=i=>(ar()&&D.kind==='cat')?F.box.r-(i+.5)*bw:F.box.l+(i+.5)*bw;const pts=[];
    vals.forEach((v,i)=>{const X=pos(i),Y=F.sy(v);if(c==='bar'){x.fillStyle=D.kind==='cat'?PAL[i%PAL.length]:'#1d3fa8';x.fillRect(X-bw*.32,Y,bw*.64,F.box.b-Y);ntext(x,v,X,Y-11,{fs:12,w:600});}else pts.push([X,Y]);
      const lab=D.kind==='cat'?labels[i]:vis(labels[i]);text(x,lab,X,F.box.b+16,{fs:12.5,dir:D.kind==='cat'?undefined:'ltr'});});
    if(c==='line'){x.strokeStyle='#1d3fa8';x.lineWidth=2.4;x.beginPath();pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();pts.forEach((p,i)=>{x.fillStyle='#fff';x.beginPath();x.arc(p[0],p[1],4.5,0,7);x.fill();x.stroke();ntext(x,vals[i],p[0],p[1]-14,{fs:12,w:600});});}
    return;}
  if(c==='pie'){let labels,vals;if(D.kind==='cat'){labels=D.rows.map(r=>r[0]);vals=D.rows.map(r=>r[1]);}else{labels=D.ft.map(r=>num(r.v));vals=D.ft.map(r=>r.f);}return drawPie(x,W,H,labels,vals);}
  if(c==='box')return drawBox(x,W,H,D.d);
  if(c==='stem')return drawStem(x,W,H,D.a);
  if(c==='hist'||c==='poly'||c==='ogive'){const R=D.rows,x0=R[0][0],x1=R[R.length-1][1],w=R[0][1]-R[0][0];
    if(c==='ogive'){let cum=0;const pts=[[x0,0],...R.map(r=>{cum+=r[2];return [r[1],cum];})];const F=frame(x,W,H,{ymax:cum,ylab:sx('التكرار المتجمع','Cumulative frequency'),xlab:sx('الحدود العليا للفئات','Upper class boundaries'),xmin:x0,xmax:x1,xnum:true});
      x.strokeStyle='#1d3fa8';x.lineWidth=2.4;x.beginPath();pts.forEach((p,i)=>{const X=F.sx(p[0]),Y=F.sy(p[1]);i?x.lineTo(X,Y):x.moveTo(X,Y);});x.stroke();pts.forEach(p=>{x.fillStyle='#fff';x.beginPath();x.arc(F.sx(p[0]),F.sy(p[1]),4.5,0,7);x.fill();x.stroke();});return;}
    const F=frame(x,W,H,{ymax:Math.max(...R.map(r=>r[2])),ylab:fr,xlab:sx('الفئات','Classes'),xmin:c==='poly'?x0-w:x0,xmax:c==='poly'?x1+w:x1,xnum:true});
    if(c==='hist'){R.forEach(r=>{const a=F.sx(r[0]),b=F.sx(r[1]),Y=F.sy(r[2]);x.fillStyle='#c9d6f2';x.strokeStyle=NAVY;x.lineWidth=1.6;x.fillRect(a,Y,b-a,F.box.b-Y);x.strokeRect(a,Y,b-a,F.box.b-Y);if(r[2])ntext(x,r[2],(a+b)/2,Y-11,{fs:12,w:600});});}
    else{const pts=[[x0-w/2,0],...R.map(r=>[(r[0]+r[1])/2,r[2]]),[x1+w/2,0]];x.strokeStyle='#1d3fa8';x.lineWidth=2.4;x.beginPath();pts.forEach((p,i)=>{const X=F.sx(p[0]),Y=F.sy(p[1]);i?x.lineTo(X,Y):x.moveTo(X,Y);});x.stroke();
      pts.forEach(p=>{x.fillStyle='#fff';x.beginPath();x.arc(F.sx(p[0]),F.sy(p[1]),4.5,0,7);x.fill();x.stroke();});}
    return;}
  if(c==='scatter'){const P=D.pts,xs=P.map(p=>p[0]),ys=P.map(p=>p[1]),xa=Math.min(...xs),xb=Math.max(...xs),pad=(xb-xa)*.1||1;
    const F=frame(x,W,H,{ymax:Math.max(...ys)*1.1,ymin:Math.min(0,Math.min(...ys)),ylab:sx('ص','y'),xlab:sx('س','x'),xmin:Math.min(0,xa-pad),xmax:xb+pad,xnum:true});
    const {a,b}=D.reg;x.save();x.beginPath();x.rect(F.box.l,F.box.t-8,F.box.r-F.box.l,F.box.b-F.box.t+8);x.clip();x.strokeStyle=GOLD;x.lineWidth=2.2;x.beginPath();const X0=Math.min(0,xa-pad),X1=xb+pad;x.moveTo(F.sx(X0),F.sy(a+b*X0));x.lineTo(F.sx(X1),F.sy(a+b*X1));x.stroke();x.restore();
    for(const p of P){x.fillStyle='#1d3fa8';x.beginPath();x.arc(F.sx(p[0]),F.sy(p[1]),5,0,7);x.fill();}return;}
  if(c==='tree')return drawTree(x,W,H);
  if(c==='venn')return drawVenn(x,W,H);
  if(c==='count'){const {n,r}=S.count;text(x,sx(`ن = ${num(n)} ، ر = ${num(r)}`,`n = ${n}, r = ${r}`),W/2,H/2-30,{fs:18,w:600});
    text(x,sx(`عدد التباديل = ${num(ST.nPr(n,r),0)}`,`Permutations = ${ST.nPr(n,r)}`),W/2,H/2+10,{fs:17});text(x,sx(`عدد التوافيق = ${num(ST.nCr(n,r),0)}`,`Combinations = ${ST.nCr(n,r)}`),W/2,H/2+44,{fs:17});}}
function drawTable(x,W,H,D){let head,rows;
  if(D.kind==='grouped'){let cum=0;head=[sx('الفئة','Class'),sx('مركز الفئة','Centre'),sx('التكرار','Frequency'),sx('التكرار المتجمع','Cumulative')];rows=D.rows.map(r=>{cum+=r[2];return [ar()?`${num(r[0])} −`:`${r[0]} –`,num((r[0]+r[1])/2),num(r[2]),num(cum)];});
    rows.push([sx('المجموع','Total'),'',num(D.g.F),'']);}
  else if(D.kind==='cat'){head=[sx('الفئة','Category'),sx('التكرار','Frequency'),sx('النسبة المئوية','Percent'),sx('زاوية القطاع','Sector angle')];rows=D.rows.map(r=>[r[0],num(r[1]),num(r[1]/D.total*100,1)+'٪'.replace('٪',ar()?'٪':'%'),num(r[1]/D.total*360,1)+'°']);rows.push([sx('المجموع','Total'),num(D.total),ar()?'١٠٠٪':'100%',ar()?'٣٦٠°':'360°']);}
  else if(D.kind==='pairs'){head=[sx('س','x'),sx('ص','y')];rows=D.pts.map(p=>[num(p[0]),num(p[1])]);}
  else{const n=D.d.n;head=[sx('القيمة','Value'),sx('التكرار','Frequency'),sx('التكرار المتجمع','Cumulative'),sx('التكرار النسبي','Relative')];rows=D.ft.map(r=>[num(r.v),num(r.f),num(r.cum),num(r.f/n,2)]);rows.push([sx('المجموع','Total'),num(n),'',num(1)]);}
  const cols=head.length,maxR=Math.min(rows.length,Math.floor((H-80)/30)),cw=Math.min(170,(W-60)/cols),tw=cw*cols,x0=(W-tw)/2,y0=46,rh=Math.min(34,(H-y0-20)/(maxR+1));
  const colX=i=>ar()?x0+tw-(i+1)*cw:x0+i*cw;
  x.fillStyle=NAVY;x.fillRect(x0,y0,tw,rh);head.forEach((h,i)=>text(x,h,colX(i)+cw/2,y0+rh/2,{c:'#fff',w:700,fs:13,halo:false}));
  rows.slice(0,maxR).forEach((r,j)=>{const Y=y0+rh*(j+1);x.fillStyle=j%2?'#f4f6fb':'#fff';x.fillRect(x0,Y,tw,rh);r.forEach((v,i)=>{const isNum=/^[\d٠-٩.٫−\-%٪°]+$/.test(String(v).replace(/\s/g,''));
      (isNum?ntext:text)(x,v,colX(i)+cw/2,Y+rh/2,{fs:13,halo:false,w:j===rows.length-1&&r[0]===sx('المجموع','Total')?700:500});});});
  x.strokeStyle='#c4cde0';x.lineWidth=1;x.strokeRect(x0,y0,tw,rh*(maxR+1));x.beginPath();for(let i=1;i<cols;i++){x.moveTo(x0+i*cw,y0);x.lineTo(x0+i*cw,y0+rh*(maxR+1));}for(let j=1;j<=maxR;j++){x.moveTo(x0,y0+rh*j);x.lineTo(x0+tw,y0+rh*j);}x.stroke();
  if(rows.length>maxR)text(x,'…',W/2,y0+rh*(maxR+1)+12,{c:MUTE});}
function drawPie(x,W,H,labels,vals){const T=ST.sum(vals);if(!T)return;const R=Math.min(W*.28,(H-90)/2),cx=W/2,cy=H/2+14;let a=-Math.PI/2;const dirn=ar()?-1:1;
  vals.forEach((v,i)=>{const da=v/T*2*Math.PI*dirn;x.fillStyle=PAL[i%PAL.length];x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,R,a,a+da,dirn<0);x.closePath();x.fill();x.strokeStyle='#fff';x.lineWidth=2;x.stroke();
    const m=a+da/2,lx=cx+Math.cos(m)*(R+18),ly=cy+Math.sin(m)*(R+18),pct=num(v/T*100,1)+(ar()?'٪':'%');
    if(v){const s=`${labels[i]} (${pct})`;const al=Math.cos(m)>.15?'left':Math.cos(m)<-.15?'right':'center';x.strokeStyle=PAL[i%PAL.length];x.lineWidth=1.2;x.beginPath();x.moveTo(cx+Math.cos(m)*R,cy+Math.sin(m)*R);x.lineTo(cx+Math.cos(m)*(R+12),cy+Math.sin(m)*(R+12));x.stroke();
      text(x,s,lx,ly,{fs:13,al:ar()?(al==='left'?'right':al==='right'?'left':'center'):al,dir:ar()?'rtl':'ltr'});}a+=da;});}
function drawBox(x,W,H,d){const lo=d.min,hi=d.max,pad=(hi-lo)*.1||1,F={l:60,r:W-60};const sxx=v=>F.l+(v-(lo-pad))/((hi+pad)-(lo-pad))*(F.r-F.l);const Y=H/2+10,bh=56;
  x.strokeStyle=INK;x.lineWidth=1.4;x.beginPath();x.moveTo(F.l,Y+bh);x.lineTo(F.r,Y+bh);x.stroke();const xs=niceStep(((hi+pad)-(lo-pad))/8);
  for(let v=Math.ceil((lo-pad)/xs)*xs;v<=hi+pad+1e-9;v+=xs){const X=sxx(v);x.beginPath();x.moveTo(X,Y+bh-3);x.lineTo(X,Y+bh+3);x.stroke();ntext(x,num(v),X,Y+bh+16,{c:MUTE,fs:12});}
  const q1=sxx(d.q1),q2=sxx(d.q2),q3=sxx(d.q3),a=sxx(lo),b=sxx(hi);x.lineWidth=2;x.strokeStyle=NAVY;x.fillStyle='#dfe7f7';x.fillRect(q1,Y-bh/2,q3-q1,bh);x.strokeRect(q1,Y-bh/2,q3-q1,bh);
  x.beginPath();x.moveTo(q2,Y-bh/2);x.lineTo(q2,Y+bh/2);x.moveTo(a,Y);x.lineTo(q1,Y);x.moveTo(q3,Y);x.lineTo(b,Y);x.moveTo(a,Y-12);x.lineTo(a,Y+12);x.moveTo(b,Y-12);x.lineTo(b,Y+12);x.stroke();
  // the five numbers alternate above the box so no label touches a line
  const L=[[a,lo,sx('أصغر قيمة','Min')],[q1,d.q1,sx('الربيع الأدنى','Q1')],[q2,d.q2,sx('الوسيط','Median')],[q3,d.q3,sx('الربيع الأعلى','Q3')],[b,hi,sx('أكبر قيمة','Max')]];
  L.forEach(([X,v,n],i)=>{const up=i%2===0?62:96;text(x,n,X,Y-up,{fs:12.5,c:MUTE});ntext(x,v,X,Y-up+16,{fs:13,w:700});});}
function drawStem(x,W,H,a){const ints=a.every(v=>Number.isInteger(v)&&v>=0);if(!ints){text(x,sx('الساق والورقة للأعداد الكلية فقط','Stem and leaf needs whole numbers'),W/2,H/2,{c:MUTE,fs:14});return;}
  const rows=ST.stemLeaf(a),rh=Math.min(30,(H-120)/rows.length),y0=60,cx=W/2;text(x,sx('الساق','Stem'),ar()?cx+40:cx-40,y0,{w:700});text(x,sx('الأوراق','Leaves'),ar()?cx-90:cx+90,y0,{w:700});
  x.strokeStyle=INK;x.lineWidth=1.6;x.beginPath();x.moveTo(cx,y0+14);x.lineTo(cx,y0+14+rh*rows.length);x.stroke();
  rows.forEach(([s,l],i)=>{const Y=y0+14+rh*(i+.5);ntext(x,num(s,0),ar()?cx+40:cx-40,Y,{fs:15,w:600});const str=l.map(v=>num(v,0)).join('  ');
    if(ar())text(x,vis(l.map(v=>num(v,0)).reverse().join('  ')),cx-16,Y,{fs:15,al:'right',dir:'ltr'});else ntext(x,str,cx+16,Y,{fs:15,al:'left'});});
  const ex=rows.find(r=>r[1].length);if(ex)text(x,sx(`المفتاح: ${num(ex[0],0)} | ${num(ex[1][0],0)} تعني ${num(ex[0]*10+ex[1][0],0)}`,`Key: ${ex[0]} | ${ex[1][0]} means ${ex[0]*10+ex[1][0]}`),W/2,H-24,{fs:13,c:MUTE});}
function drawTree(x,W,H){const st=S.tree.filter(s=>s.length);if(!st.length)return;const paths=ST.treePaths(st.map(s=>s.map(b=>({label:b.label,p:parseProb(b.p)}))));
  const levels=st.length,leaves=paths.length,colW=(W-220)/levels,rowH=(H-80)/leaves,dir=ar()?-1:1,X=i=>ar()?W-40-i*colW:40+i*colW;
  // node positions: each node is centred over its leaves
  const node=(lvl,idx)=>{const span=leaves/st.slice(0,lvl).reduce((m,s)=>m*s.length,1);return 60+rowH*(idx*span+span/2);};
  x.lineWidth=1.6;x.strokeStyle=NAVY;x.fillStyle=NAVY;x.beginPath();x.arc(X(0),node(0,0),4,0,7);x.fill();
  for(let l=0;l<levels;l++){const count=st.slice(0,l).reduce((m,s)=>m*s.length,1);for(let i=0;i<count;i++){const y=node(l,i);st[l].forEach((b,j)=>{const ci=i*st[l].length+j,y2=node(l+1,ci),x1=X(l),x2=X(l+1);
        x.beginPath();x.moveTo(x1+dir*6,y);x.lineTo(x2-dir*18,y2);x.stroke();text(x,b.label,x2,y2,{w:700,fs:15});
        // probability on the branch, nudged off the line
        const mx=(x1+x2)/2,my=(y+y2)/2,ang=Math.atan2(y2-y,x2-x1),nx=Math.sin(ang),ny=-Math.cos(ang),side=y2<=y?1:-1;const ps=String(b.p).replace(/[0-9]/g,d=>ar()?'٠١٢٣٤٥٦٧٨٩'[d]:d).replace('.',ar()?'٫':'.');
        ntext(x,ps,mx+nx*14*side*dir,my+ny*14*side,{fs:13,c:'#1d3fa8',w:600});});}}
  paths.forEach((p,i)=>{const y=node(levels,i),xe=ar()?X(levels)-34:X(levels)+34;const s=p.labels.join(ar()?'، ':', ');text(x,`${s}:`,xe,y,{fs:13,al:ar()?'right':'left'});
    const w=measure(x,s+':');ntext(x,num(p.p,4),ar()?xe-w-10:xe+w+10,y,{fs:13,al:ar()?'right':'left',w:700,c:'#1b7f3a'});});}
function drawVenn(x,W,H){const v=S.venn,n=v.n===3?3:2,r=v.r.map(k=>Math.max(0,+k||0));const U={l:40,t:50,r:W-40,b:H-30};x.strokeStyle=INK;x.lineWidth=1.6;x.strokeRect(U.l,U.t,U.r-U.l,U.b-U.t);text(x,sx('ش','U'),ar()?U.r-14:U.l+14,U.t+16,{w:700,fs:15});
  const R=Math.min((U.r-U.l)/(n===2?3.4:3.2),(U.b-U.t)/(n===2?2.4:3.2)),cx=(U.l+U.r)/2,cy=(U.t+U.b)/2+(n===3?8:0);
  const C=n===2?[[cx+(ar()?R*.55:-R*.55),cy],[cx+(ar()?-R*.55:R*.55),cy]]:[[cx+(ar()?R*.5:-R*.5),cy-R*.38],[cx+(ar()?-R*.5:R*.5),cy-R*.38],[cx,cy+R*.48]];
  C.forEach((c,i)=>{x.fillStyle=PAL[i]+'22';x.beginPath();x.arc(c[0],c[1],R,0,7);x.fill();x.strokeStyle=PAL[i];x.lineWidth=2;x.stroke();
    const away=n===2?[c[0]+(c[0]<cx?-1:1)*R*.7,c[1]-R*1.0]:[c[0]+(c[0]<cx?-1:c[0]>cx?1:0)*R*.75,c[1]+(i===2?R*1.08:-R*1.05)];text(x,v.names[i]||'',away[0],away[1],{w:700,fs:16,c:PAL[i]});});
  // region counts: 2 sets [A only, B only, both, neither]; 3 sets [A,B,C only, AB, AC, BC, ABC, neither]
  const P=n===2?[[C[0][0]+(C[0][0]<cx?-R*.45:R*.45),cy],[C[1][0]+(C[1][0]<cx?-R*.45:R*.45),cy],[cx,cy],[ar()?U.l+30:U.r-30,U.b-20]]
    :[[C[0][0]+(C[0][0]<cx?-R*.4:R*.4),C[0][1]-R*.2],[C[1][0]+(C[1][0]<cx?-R*.4:R*.4),C[1][1]-R*.2],[cx,C[2][1]+R*.45],[cx,C[0][1]-R*.35],[(C[0][0]+C[2][0])/2+(C[0][0]<cx?-R*.15:R*.15),(C[0][1]+C[2][1])/2+R*.12],[(C[1][0]+C[2][0])/2+(C[1][0]<cx?-R*.15:R*.15),(C[1][1]+C[2][1])/2+R*.12],[cx,cy-R*.02],[ar()?U.l+30:U.r-30,U.b-20]];
  P.forEach((p,i)=>ntext(x,r[i],p[0],p[1],{fs:16,w:700}));}
/* ---------- results: law → substitution → result ---------- */
const n2=v=>{const r=Math.round(v*100)/100;return String(Math.abs(r-Math.round(r))<1e-9?Math.round(r):r);};
// every common way of writing these: ل(ن، ر) / ⁿلᵣ / P(n, r); (ن ر) / ق(ن، ر) / ⁿقᵣ; ل(أ) / P(أ)
function permTex(n,r,A){const f=(S.nt||{}).perm||'L';if(!A)return f==='sup'?`{}^{${n}}P_{${r}}`:`P(${n} , ${r})`;return f==='sup'?`{}^{${n}}ل_{${r}}`:f==='P'?`P(${n} , ${r})`:`ل(${n} ، ${r})`;}
function combTex(n,r,A){const f=(S.nt||{}).comb||'binom';if(f==='binom')return `\\binom{${n}}{${r}}`;if(!A)return f==='sup'?`{}^{${n}}C_{${r}}`:`C(${n} , ${r})`;return f==='sup'?`{}^{${n}}ق_{${r}}`:f==='C'?`C(${n} , ${r})`:`ق(${n} ، ${r})`;}
const PR=A=>A&&((S.nt||{}).prob||'L')==='L'?'ل':'P';
export function statSteps(){const D=dataset(),A=ar(),out=[];if(!D)return out;
  const X=A?'س':'x',N=A?'ن':'n',K=A?'ك':'f',bar=`\\bar{${X}}`,sig='\\sigma',add=(title,law,sub,res,note)=>out.push({title,law,sub,res,note});
  const T=(a,e)=>A?a:e;
  if(D.kind==='values'||D.kind==='freq'){const d=D.d,list=D.kind==='values'?D.a:null;
    if(D.kind==='values'){const sumS=list.length<=12?list.map(n2).join(' + '):`${n2(d.sum)}`;add(T('الوسط الحسابي','Mean'),`${bar} = \\frac{\\sum ${X}}{${N}}`,`${bar} = \\frac{${sumS}}{${d.n}}`,`${bar} = \\frac{${n2(d.sum)}}{${d.n}} = ${n2(d.mean)}`);}
    else{const terms=D.rows.length<=8?D.rows.map(([v,f])=>`${n2(v)} \\times ${f}`).join(' + '):n2(d.sumXF);add(T('الوسط الحسابي','Mean'),`${bar} = \\frac{\\sum ${X} ${K}}{\\sum ${K}}`,`${bar} = \\frac{${terms}}{${d.sumF}}`,`${bar} = \\frac{${n2(d.sumXF)}}{${d.sumF}} = ${n2(d.mean)}`);}
    const n=d.n,pos=n%2?`\\frac{${N} + 1}{2}`:`\\frac{${N}}{2} , \\frac{${N}}{2} + 1`;const posS=n%2?`\\frac{${n} + 1}{2} = ${(n+1)/2}`:`${n/2} , ${n/2+1}`;
    add(T('الوسيط','Median'),T(`\\text{ترتيب الوسيط} = ${pos}`,`\\text{position} = ${pos}`),T(`\\text{الترتيب} = ${posS}`,`\\text{position} = ${posS}`),T(`\\text{الوسيط} = ${n2(d.median)}`,`\\text{median} = ${n2(d.median)}`),
      T('بعد ترتيب القيم تصاعديًا','after sorting the values in ascending order'));
    add(T('المنوال','Mode'),'','',d.modes.length?T(`\\text{المنوال} = ${d.modes.map(n2).join(' , ')}`,`\\text{mode} = ${d.modes.map(n2).join(' , ')}`):T('\\text{لا يوجد منوال}','\\text{no mode}'),T('القيمة الأكثر تكرارًا','the most frequent value'));
    add(T('المدى','Range'),T('\\text{المدى} = \\text{أكبر قيمة} − \\text{أصغر قيمة}','\\text{range} = \\text{max} − \\text{min}'),T(`\\text{المدى} = ${n2(d.max)} − ${n2(d.min)}`,`\\text{range} = ${n2(d.max)} − ${n2(d.min)}`),T(`\\text{المدى} = ${n2(d.range)}`,`\\text{range} = ${n2(d.range)}`));
    add(T('الربيعان','Quartiles'),'','',T(`\\text{الربيع الأدنى} = ${n2(d.q1)} , \\text{الربيع الأعلى} = ${n2(d.q3)}`,`Q_{1} = ${n2(d.q1)} , Q_{3} = ${n2(d.q3)}`),T('وسيط النصف الأدنى ووسيط النصف الأعلى','medians of the lower and upper halves'));
    add(T('المدى الربيعي','Interquartile range'),T('\\text{المدى الربيعي} = \\text{الربيع الأعلى} − \\text{الربيع الأدنى}','IQR = Q_{3} − Q_{1}'),T(`\\text{المدى الربيعي} = ${n2(d.q3)} − ${n2(d.q1)}`,`IQR = ${n2(d.q3)} − ${n2(d.q1)}`),T(`\\text{المدى الربيعي} = ${n2(d.iqr)}`,`IQR = ${n2(d.iqr)}`));
    const smp=S.sample&&n>1,den=smp?`${N} − 1`:N,denS=smp?`${n} − 1`:`${n}`,v=smp?d.varS:d.varP,ss=v*(smp?n-1:n);
    add(T('التباين','Variance'),`${sig}^{2} = \\frac{\\sum \\left(${X} − ${bar}\\right)^{2}}{${den}}`,`${sig}^{2} = \\frac{${n2(ss)}}{${denS}}`,`${sig}^{2} = ${n2(v)}`);
    add(T('الانحراف المعياري','Standard deviation'),`${sig} = \\sqrt{${sig}^{2}}`,`${sig} = \\sqrt{${n2(v)}}`,`${sig} \\approx ${n2(Math.sqrt(v))}`);}
  else if(D.kind==='grouped'){const g=D.g,M=A?'م':'m';
    add(T('الوسط الحسابي','Mean'),`${bar} = \\frac{\\sum ${M} ${K}}{\\sum ${K}}`,`${bar} = \\frac{${n2(g.sXF)}}{${g.F}}`,`${bar} = ${n2(g.mean)}`,T('م: مركز الفئة ، ك: التكرار','m: class centre, f: frequency'));
    add(T('الفئة المنوالية','Modal class'),'','',g.modal.map(r=>`${n2(r[0])} − ${n2(r[1])}`).join(' , '),T('الفئة ذات أكبر تكرار','the class with the greatest frequency'));
    if(g.medClass){const r=g.medClass;let cum=0;for(const q of D.rows){if(q===r)break;cum+=q[2];}const L=A?'ح_{د}':'L',Cf=A?'ك_{م}':'F',f=A?'ك':'f',w=A?'ل':'w';
      add(T('الوسيط','Median'),`${T('\\text{الوسيط}','\\text{median}')} = ${L} + \\frac{\\frac{\\sum ${K}}{2} − ${Cf}}{${f}} \\times ${w}`,`${T('\\text{الوسيط}','\\text{median}')} = ${n2(r[0])} + \\frac{${n2(g.F/2)} − ${cum}}{${r[2]}} \\times ${n2(r[1]-r[0])}`,`${T('\\text{الوسيط}','\\text{median}')} = ${n2(g.median)}`,
        T('ح د: الحد الأدنى لفئة الوسيط ، ك م: التكرار المتجمع قبلها ، ك: تكرارها ، ل: طول الفئة','L: lower boundary of the median class, F: cumulative frequency before it, f: its frequency, w: class width'));}
    add(T('الانحراف المعياري','Standard deviation'),`${sig} = \\sqrt{\\frac{\\sum ${K} \\left(${M} − ${bar}\\right)^{2}}{\\sum ${K}}}`,`${sig} = \\sqrt{${n2(g.varP)}}`,`${sig} \\approx ${n2(g.sdP)}`);}
  else if(D.kind==='cat'){add(T('المجموع','Total'),'','',`${T('\\text{المجموع}','\\text{total}')} = ${D.total}`);
    add(T('زاوية القطاع','Sector angle'),T('\\text{زاوية القطاع} = \\frac{\\text{التكرار}}{\\text{المجموع}} \\times 360\\degree ','\\text{angle} = \\frac{\\text{frequency}}{\\text{total}} \\times 360\\degree '),
      `\\frac{${D.rows[0][1]}}{${D.total}} \\times 360\\degree `,`${n2(D.rows[0][1]/D.total*360)}\\degree `,T(`مثال: ${D.rows[0][0]}`,`e.g. ${D.rows[0][0]}`));}
  else if(D.kind==='pairs'){const r=D.reg,Y=A?'ص':'y';add(T('معادلة خط الانحدار','Regression line'),`\\hat{${Y}} = ${A?'أ':'a'} + ${A?'ب':'b'} ${X}`,'',`\\hat{${Y}} = ${n2(r.a)} ${r.b<0?'−':'+'} ${n2(Math.abs(r.b))} ${X}`);
    add(T('معامل الارتباط','Correlation coefficient'),'','',`r = ${n2(r.r)}`,T(Math.abs(r.r)>=.7?(r.r>0?'ارتباط طردي قوي':'ارتباط عكسي قوي'):Math.abs(r.r)>=.3?(r.r>0?'ارتباط طردي متوسط':'ارتباط عكسي متوسط'):'ارتباط ضعيف',
      Math.abs(r.r)>=.7?(r.r>0?'strong positive':'strong negative'):Math.abs(r.r)>=.3?(r.r>0?'moderate positive':'moderate negative'):'weak'));}
  else if(S.chart==='count'){const {n,r}=S.count,nn=A?'ن':'n',rr=A?'ر':'r';
    add(T('التباديل','Permutations'),`${permTex(nn,rr,A)} = \\frac{${nn}!}{\\left(${nn} − ${rr}\\right)!}`,`${permTex(n,r,A)} = \\frac{${n}!}{${n-r}!}`,`${permTex(n,r,A)} = ${ST.nPr(n,r)}`);
    add(T('التوافيق','Combinations'),`${combTex(nn,rr,A)} = \\frac{${nn}!}{${rr}! \\left(${nn} − ${rr}\\right)!}`,`${combTex(n,r,A)} = \\frac{${n}!}{${r}! \\times ${n-r}!}`,`${combTex(n,r,A)} = ${ST.nCr(n,r)}`);}
  else if(S.chart==='tree'){const st=S.tree.filter(s=>s.length),paths=ST.treePaths(st.map(s=>s.map(b=>({label:b.label,p:parseProb(b.p)}))));
    const p0=paths[0];if(p0)add(T('احتمال مسار','Probability of a path'),T('\\text{احتمال المسار} = \\text{حاصل ضرب احتمالات فروعه}','P(\\text{path}) = \\text{product of its branches}'),
      `${PR(A)}(${p0.labels.join(' , ')}) = ${st.map(s=>{const b=s.find(q=>q.label===p0.labels[st.indexOf(s)]);return b?toW(b.p):'';}).join(' \\times ')}`,`${PR(A)}(${p0.labels.join(' , ')}) = ${n2(p0.p)}`);
    const tot=paths.reduce((s,p)=>s+p.p,0);add(T('مجموع الاحتمالات','Sum of probabilities'),'','',`\\sum P = ${n2(tot)}`,Math.abs(tot-1)<1e-6?T('مجموع احتمالات المسارات يساوي ١','the paths add up to 1'):T('تنبيه: مجموع احتمالات كل فرع يجب أن يساوي ١','warning: each branch set should add up to 1'));}
  else if(S.chart==='venn'){const v=S.venn,r=v.r.map(k=>Math.max(0,+k||0)),a=v.names[0]||'A',b=v.names[1]||'B';
    if(v.n!==3){const tot=r[0]+r[1]+r[2]+r[3],nA=r[0]+r[2],nB=r[1]+r[2],nU=r[0]+r[1]+r[2];
      add(T('احتمال الحادث','Probability of an event'),`${PR(A)}(${a}) = \\frac{${T('\\text{ن}','n')}(${a})}{${T('\\text{ن}','n')}(${T('ش','U')})}`,`${PR(A)}(${a}) = \\frac{${nA}}{${tot}}`,`${PR(A)}(${a}) = ${n2(tot?nA/tot:0)}`);
      add(T('الاتحاد','Union'),`${PR(A)}(${a} \\cup ${b}) = ${PR(A)}(${a}) + ${PR(A)}(${b}) − ${PR(A)}(${a} \\cap ${b})`,`${PR(A)}(${a} \\cup ${b}) = \\frac{${nA}}{${tot}} + \\frac{${nB}}{${tot}} − \\frac{${r[2]}}{${tot}}`,`${PR(A)}(${a} \\cup ${b}) = ${n2(tot?nU/tot:0)}`);
      add(T('التقاطع','Intersection'),'','',`${PR(A)}(${a} \\cap ${b}) = \\frac{${r[2]}}{${tot}} = ${n2(tot?r[2]/tot:0)}`);}
    else{const tot=ST.sum(r);add(T('العدد الكلي','Total'),'','',`${T('\\text{ن}','n')}(${T('ش','U')}) = ${tot}`);}}
  return out;}
function renderResults(){const P=$('#statRes');if(!P)return;const steps=statSteps(),rtl=ar();
  P.innerHTML=steps.length?steps.map((s,i)=>`<div class="solstep"><b>${esc(s.title)}</b>${s.note?`<span class="note">${esc(s.note)}</span>`:''}<div class="soleq">${['law','sub','res'].filter(k=>s[k]).map(k=>`<canvas data-st="${i}" data-l="${k}"></canvas>`).join('')}</div></div>`).join(''):`<p class="note">${tx('أدخل البيانات لعرض النتائج','Enter data to see the results')}</p>`;
  P.querySelectorAll('canvas').forEach(cv=>{const s=steps[+cv.dataset.st];thumb(cv,s[cv.dataset.l],rtl,{fs:18,maxW:Math.max(260,P.clientWidth-30),dig:rtl?'h':'w',bg:'#ffffff',minH:34});});}
export function resultTex(){return statSteps().flatMap(s=>[s.law,s.sub,s.res].filter(Boolean));}
/* ---------- side panel ---------- */
export function renderSide(){const B=$('#statSide');if(!B)return;const m=S.mode;
  let data='';
  if(m==='values')data=`<label class="fld"><span>${tx('القيم (افصل بمسافة أو فاصلة)','Values (space or comma separated)')}</span><textarea id="stVals" rows="4" dir="${ar()?'rtl':'ltr'}">${esc(locText(S.values,ar()))}</textarea></label>`;
  else if(m==='freq')data=rowsEditor('freq',[tx('القيمة','Value'),tx('التكرار','Freq.')],S.freq);
  else if(m==='grouped')data=rowsEditor('grouped',[tx('من','From'),tx('إلى','To'),tx('التكرار','Freq.')],S.grouped);
  else if(m==='cat')data=rowsEditor('cats',[tx('الفئة','Category'),tx('التكرار','Freq.')],S.cats);
  else if(m==='pairs')data=`<label class="fld"><span>${tx('زوج في كل سطر: س ص','One pair per line: x y')}</span><textarea id="stPairs" rows="6" dir="${ar()?'rtl':'ltr'}">${esc(locText(S.pairs,ar()))}</textarea></label>`;
  else data=probEditor();
  B.innerHTML=`<div class="lhead"><b>${tx('البيانات','Data')}</b><span class="seg sm" id="stLang"><button data-v="ar" class="${ar()?'on':''}">ع ٣</button><button data-v="en" class="${ar()?'':'on'}">A 3</button></span></div>
   <div class="seg sm wrap" id="stMode">${MODES.map(([id,a,e])=>`<button data-v="${id}" class="${id===m?'on':''}">${esc(tx(a,e))}</button>`).join('')}</div>${data}
   <div class="pcard"><b>${tx('التمثيل','Chart')}</b><div class="seg sm wrap" id="stChart">${CHARTS[m].map(c=>`<button data-v="${c}" class="${c===S.chart?'on':''}">${esc(tx(...CHART_NAMES[c]))}</button>`).join('')}</div>
    <label class="fld sm"><span>${tx('العنوان','Title')}</span><input id="stTitle" dir="auto" value="${esc(S.title)}" placeholder="${esc(tx(...CHART_NAMES[S.chart]))}"></label>
    ${m==='values'||m==='freq'?`<label class="chk"><input type="checkbox" id="stSample" ${S.sample?'checked':''}>${tx('عينة (القسمة على ن − ١)','Sample (divide by n − 1)')}</label>`:''}</div>`;
  $$('#stMode button').forEach(b=>b.onclick=()=>{S.mode=b.dataset.v;fixChart();save();renderSide();draw();});
  $$('#stChart button').forEach(b=>b.onclick=()=>{S.chart=b.dataset.v;save();renderSide();draw();});
  $$('#stLang button').forEach(b=>b.onclick=()=>{S.ar=b.dataset.v==='ar';save();renderSide();draw();});
  $('#stTitle').oninput=e=>{S.title=e.target.value;save();draw();};if($('#stSample'))$('#stSample').onchange=e=>{S.sample=e.target.checked;save();draw();};
  // free text: read as typed; after a paste or when the field is left, every number is rewritten in the active writing
  const tidy=(el,k)=>{const v=locText(el.value,ar());if(v!==el.value){el.value=v;el.setSelectionRange(v.length,v.length);}S[k]=v;save();draw();};
  [['stVals','values'],['stPairs','pairs']].forEach(([id,k])=>{const el=$('#'+id);if(!el)return;el.oninput=()=>{S[k]=el.value;save();draw();};el.onchange=()=>tidy(el,k);el.onpaste=()=>setTimeout(()=>tidy(el,k));});
  B.querySelectorAll('[data-rows]').forEach(tb=>{const key=tb.dataset.rows;
    tb.querySelectorAll('input').forEach(inp=>inp.oninput=()=>{const [i,j]=inp.dataset.c.split(',').map(Number);const v=key==='cats'&&j===0?inp.value:pnum(inp.value);if(key!=='cats'||j!==0){inp.classList.toggle('bad',!Number.isFinite(v));if(!Number.isFinite(v))return;}S[key][i][j]=v;save();draw();});
    // a number cell shows its value in the active writing once it is left or after a paste (the stored number does not change)
    tb.querySelectorAll('input[inputmode]').forEach(inp=>{const fix=()=>{const [i,j]=inp.dataset.c.split(',').map(Number);const v=S[key][i]&&S[key][i][j];if(typeof v==='number'&&Number.isFinite(pnum(inp.value)))inp.value=numIn(v,ar());};inp.onchange=fix;inp.onpaste=()=>setTimeout(fix);});
    tb.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{S[key].splice(+b.dataset.del,1);save();renderSide();draw();});
    tb.parentNode.querySelector('[data-addrow]').onclick=()=>{const L=S[key],last=L[L.length-1];let row;if(key==='grouped'){const w=last?last[1]-last[0]:10;row=last?[last[1],last[1]+w,0]:[0,10,0];}else if(key==='freq')row=[last?last[0]+1:0,0];else row=[tx('فئة','item'),0];L.push(row);save();renderSide();draw();};});
  wireProb();}
function rowsEditor(key,head,rows){const show=v=>typeof v==='number'?numIn(v,ar()):v,nd=ar()?'rtl':'ltr';
  return `<div class="strows"><table data-rows="${key}"><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r,i)=>`<tr>${r.map((v,j)=>`<td><input data-c="${i},${j}" value="${esc(show(v))}" ${key==='cats'&&j===0?'dir="auto"':`inputmode="decimal" dir="${nd}"`}></td>`).join('')}<td><button class="ib sm" data-del="${i}">×</button></td></tr>`).join('')}</tbody></table><button class="btn sm" data-addrow>${tx('+ صف','+ row')}</button></div>`;}
function ntPicker(){const nt=S.nt||(S.nt={perm:'L',comb:'binom',prob:'L'}),sel=(k,opts)=>`<select data-nt="${k}" class="rsel">${opts.map(([v,l])=>`<option value="${v}"${nt[k]===v?' selected':''}>${l}</option>`).join('')}</select>`;
  return `<div class="pcard"><b>${tx('صيغة الرموز في الحل','Notation in the solution')}</b><div class="solps">
   <label class="fld sm"><span>${tx('التباديل','Permutations')}</span>${sel('perm',[['L','ل(ن ، ر)'],['sup','ⁿلᵣ'],['P','P(n , r)']])}</label>
   <label class="fld sm"><span>${tx('التوافيق','Combinations')}</span>${sel('comb',[['binom','(ن ر)'],['Q','ق(ن ، ر)'],['sup','ⁿقᵣ'],['C','C(n , r)']])}</label>
   <label class="fld sm"><span>${tx('الاحتمال','Probability')}</span>${sel('prob',[['L','ل(أ)'],['P','P(أ)']])}</label></div></div>`;}
function probEditor(){if(S.chart==='count')return ntPicker()+`<div class="solps"><label class="fld sm"><span>${tx('ن (عدد العناصر)','n (items)')}</span><input id="stN" inputmode="numeric" dir="ltr" data-hm-unsigned value="${S.count.n}"></label><label class="fld sm"><span>${tx('ر (عدد المختار)','r (chosen)')}</span><input id="stR" inputmode="numeric" dir="ltr" data-hm-unsigned value="${S.count.r}"></label></div>`;
  if(S.chart==='venn'){const v=S.venn,lab2=[tx('أ فقط','A only'),tx('ب فقط','B only'),tx('أ ∩ ب','A ∩ B'),tx('خارجهما','neither')],lab3=[tx('أ فقط','A only'),tx('ب فقط','B only'),tx('ج فقط','C only'),tx('أ ∩ ب فقط','A∩B only'),tx('أ ∩ ج فقط','A∩C only'),tx('ب ∩ ج فقط','B∩C only'),tx('الثلاث','all three'),tx('خارجها','none')];const L=v.n===3?lab3:lab2;
    return ntPicker()+`<div class="seg sm" id="stVn"><button data-v="2" class="${v.n!==3?'on':''}">${tx('مجموعتان','2 sets')}</button><button data-v="3" class="${v.n===3?'on':''}">${tx('ثلاث','3 sets')}</button></div>
     <div class="solps">${[0,1,2].slice(0,v.n===3?3:2).map(i=>`<label class="fld sm"><span>${tx('اسم المجموعة','Set name')} ${i+1}</span><input data-vname="${i}" dir="auto" value="${esc(v.names[i])}"></label>`).join('')}
     ${L.map((l,i)=>`<label class="fld sm"><span>${esc(l)}</span><input data-vr="${i}" inputmode="numeric" dir="ltr" data-hm-unsigned value="${v.r[i]||0}"></label>`).join('')}</div>`;}
  return ntPicker()+`<div class="treeed">${S.tree.map((st,i)=>`<div class="pcard"><b>${tx('المرحلة','Stage')} ${ar()?String(i+1).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]):i+1}</b>${st.map((b,j)=>`<div class="trow"><input data-tl="${i},${j}" dir="auto" value="${esc(b.label)}" placeholder="${tx('الفرع','branch')}"><input data-tp="${i},${j}" dir="ltr" inputmode="decimal" data-hm-unsigned value="${esc(b.p)}" placeholder="1/2"><button class="ib sm" data-tdel="${i},${j}">×</button></div>`).join('')}
    <button class="btn sm" data-tadd="${i}">${tx('+ فرع','+ branch')}</button></div>`).join('')}<div class="acts"><button class="btn sm" id="stAddStage">${tx('+ مرحلة','+ stage')}</button>${S.tree.length>1?`<button class="btn sm" id="stDelStage">${tx('− مرحلة','− stage')}</button>`:''}</div></div>`;}
function wireProb(){const B=$('#statSide');if(S.mode!=='prob')return;
  B.querySelectorAll('[data-nt]').forEach(sl=>sl.onchange=()=>{S.nt={...(S.nt||{}),[sl.dataset.nt]:sl.value};save();draw();});
  if($('#stN')){const f=()=>{const n=Math.round(pnum($('#stN').value)),r=Math.round(pnum($('#stR').value));if(Number.isFinite(n)&&Number.isFinite(r)&&n>=0&&n<=170&&r>=0){S.count={n,r};save();draw();}};$('#stN').oninput=f;$('#stR').oninput=f;}
  $$('#stVn button').forEach(b=>b.onclick=()=>{S.venn.n=+b.dataset.v;save();renderSide();draw();});
  B.querySelectorAll('[data-vname]').forEach(i=>i.oninput=()=>{S.venn.names[+i.dataset.vname]=i.value;save();draw();});
  B.querySelectorAll('[data-vr]').forEach(i=>i.oninput=()=>{const v=pnum(i.value);if(Number.isFinite(v)&&v>=0){S.venn.r[+i.dataset.vr]=v;save();draw();}});
  B.querySelectorAll('[data-tl]').forEach(i=>i.oninput=()=>{const [a,b]=i.dataset.tl.split(',').map(Number);S.tree[a][b].label=i.value;save();draw();});
  B.querySelectorAll('[data-tp]').forEach(i=>i.oninput=()=>{const [a,b]=i.dataset.tp.split(',').map(Number);const ok=Number.isFinite(parseProb(i.value))&&parseProb(i.value)<=1;i.classList.toggle('bad',!ok);if(ok){S.tree[a][b].p=toW(i.value);save();draw();}});
  B.querySelectorAll('[data-tdel]').forEach(b=>b.onclick=()=>{const [a,c]=b.dataset.tdel.split(',').map(Number);if(S.tree[a].length>1)S.tree[a].splice(c,1);save();renderSide();draw();});
  B.querySelectorAll('[data-tadd]').forEach(b=>b.onclick=()=>{S.tree[+b.dataset.tadd].push({label:'',p:'0'});save();renderSide();draw();});
  if($('#stAddStage'))$('#stAddStage').onclick=()=>{S.tree.push([{label:sx('نعم','yes'),p:'1/2'},{label:sx('لا','no'),p:'1/2'}]);save();renderSide();draw();};
  if($('#stDelStage'))$('#stDelStage').onclick=()=>{S.tree.pop();save();renderSide();draw();};}
/* ---------- canvas & export ---------- */
export function draw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const cv=$('#statC');if(!cv||!cv.clientWidth)return;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(3,devicePixelRatio||1);
  cv.width=Math.round(W*d);cv.height=Math.round(H*d);const x=cv.getContext('2d');x.scale(d,d);renderTo(x,W,H);renderResults();});}
export function toCanvas(scale=2){const cv=$('#statC'),W=cv.clientWidth||800,H=cv.clientHeight||520,c=document.createElement('canvas');c.width=W*scale;c.height=H*scale;const x=c.getContext('2d');x.scale(scale,scale);renderTo(x,W,H);return c;}
export function toSvg(){const cv=$('#statC'),W=cv.clientWidth||800,H=cv.clientHeight||520,x=svgContext(document.createElement('canvas').getContext('2d'));renderTo(x,W,H);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${x.svg}</svg>`;}
export function info(){return {data:dataset(),steps:statSteps()};}
export const STAT_HTML=`<div class="lab plotlab statlab">
  <aside class="lside" id="statSide"></aside>
  <div class="lmain"><div class="ltool"><span style="flex:1"></span><button class="btn sm" id="stPng">PNG</button><button class="btn sm" id="stSvg">SVG</button><button class="btn sm" id="stWs" data-i="toWs">إلى ورقة العمل</button><button class="btn sm" id="stEqDoc" data-i="solStepsDoc">الحل إلى المستند</button><button class="btn sm pri" id="stDoc" data-i="toDoc">إلى المستند</button></div>
    <div class="lcanvas"><canvas id="statC"></canvas></div>
    <div class="ana solres" id="statRes"></div></div></div>`;
export function initStats(a){api=a;S=load(store.get('hms-stats',null));}
export function wireStats(){renderSide();}
