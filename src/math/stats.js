/* Statistics and probability, with the terms used in the Kuwaiti exams (الوسيط، المنوال، المدى، الربيع الأدنى والأعلى).
   Quartiles use the median of each half (the middle value is left out when the count is odd). */
export const sum=a=>a.reduce((s,v)=>s+v,0);
export const sorted=a=>[...a].sort((x,y)=>x-y);
export function median(a){const s=sorted(a),n=s.length;if(!n)return NaN;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2;}
export function quartiles(a){const s=sorted(a),n=s.length;if(n<2)return {q1:s[0],q2:s[0],q3:s[0]};const lo=s.slice(0,Math.floor(n/2)),hi=s.slice(Math.ceil(n/2));return {q1:median(lo),q2:median(s),q3:median(hi)};}
export function modes(a){const m=new Map();for(const v of a)m.set(v,(m.get(v)||0)+1);const max=Math.max(...m.values());if(m.size>1&&[...m.values()].every(c=>c===max))return [];return [...m].filter(([,c])=>c===max).map(([v])=>v).sort((x,y)=>x-y);}
export function describe(a){const n=a.length,mean=sum(a)/n,s=sorted(a),q=quartiles(a),ss=sum(a.map(v=>(v-mean)**2));
  return {n,sum:sum(a),mean,median:median(a),modes:modes(a),min:s[0],max:s[n-1],range:s[n-1]-s[0],...q,iqr:q.q3-q.q1,varP:ss/n,sdP:Math.sqrt(ss/n),varS:n>1?ss/(n-1):NaN,sdS:n>1?Math.sqrt(ss/(n-1)):NaN,sorted:s};}
// frequency table rows [value, freq]
export function describeFreq(rows){const all=[];for(const [v,f] of rows)for(let i=0;i<f;i++)all.push(v);const d=describe(all);d.sumXF=sum(rows.map(([v,f])=>v*f));d.sumF=sum(rows.map(r=>r[1]));
  const maxF=Math.max(...rows.map(r=>r[1]));d.modes=rows.every(r=>r[1]===maxF)&&rows.length>1?[]:rows.filter(r=>r[1]===maxF).map(r=>r[0]);return d;}
export function freqTable(a){const m=new Map();for(const v of a)m.set(v,(m.get(v)||0)+1);const rows=[...m].sort((x,y)=>x[0]-y[0]);let cum=0;const n=a.length;return rows.map(([v,f])=>{cum+=f;return {v,f,cum,rel:f/n};});}
// grouped data rows [from, to, freq] — mean from the class centres, modal class, median class by interpolation
export function describeGrouped(rows){const mids=rows.map(([a,b])=>(a+b)/2),F=sum(rows.map(r=>r[2])),sXF=sum(rows.map((r,i)=>mids[i]*r[2])),mean=sXF/F;
  const maxF=Math.max(...rows.map(r=>r[2])),modal=rows.filter(r=>r[2]===maxF);let cum=0,medClass=null,medVal=NaN;
  for(const r of rows){if(cum+r[2]>=F/2&&!medClass){medClass=r;medVal=r[0]+((F/2-cum)/r[2])*(r[1]-r[0]);}cum+=r[2];}
  const ss=sum(rows.map((r,i)=>r[2]*(mids[i]-mean)**2));return {F,sXF,mean,mids,modal,medClass,median:medVal,varP:ss/F,sdP:Math.sqrt(ss/F),range:rows[rows.length-1][1]-rows[0][0]};}
export function regression(pts){const n=pts.length,xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),mx=sum(xs)/n,my=sum(ys)/n;
  const sxy=sum(pts.map(([x,y])=>(x-mx)*(y-my))),sxx=sum(xs.map(x=>(x-mx)**2)),syy=sum(ys.map(y=>(y-my)**2));const b=sxy/sxx,a=my-b*mx;return {n,mx,my,b,a,r:sxy/Math.sqrt(sxx*syy)};}
export function fact(n){if(n<0||n!==Math.floor(n))return NaN;let r=1;for(let i=2;i<=n;i++)r*=i;return r;}
export const nPr=(n,r)=>r>n||r<0?0:fact(n)/fact(n-r);
export function nCr(n,r){if(r>n||r<0)return 0;r=Math.min(r,n-r);let c=1;for(let i=1;i<=r;i++)c=c*(n-r+i)/i;return Math.round(c);}
// stem-and-leaf for whole numbers: stem = tens, leaf = units
export function stemLeaf(a){const m=new Map();for(const v of sorted(a)){const st=Math.floor(v/10),lf=Math.abs(v)%10;if(!m.has(st))m.set(st,[]);m.get(st).push(lf);}
  const stems=[...m.keys()];const out=[];for(let s=Math.min(...stems);s<=Math.max(...stems);s++)out.push([s,m.get(s)||[]]);return out;}
// probability tree: stages = [[{label,p}, ...], ...]; every path and its probability
export function treePaths(stages){let paths=[{labels:[],p:1}];for(const st of stages){const next=[];for(const pa of paths)for(const br of st)next.push({labels:[...pa.labels,br.label],p:pa.p*br.p});paths=next;}return paths;}
export function parseNums(text){return String(text||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.').replace(/[−–]/g,'-').split(/[\s,،;؛\n]+/).map(s=>s.trim()).filter(Boolean).map(s=>s.replace(/^(\d*\.?\d+)-$/,'-$1')).map(Number).filter(v=>Number.isFinite(v));}
