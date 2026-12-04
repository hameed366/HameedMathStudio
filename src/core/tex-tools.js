/* Pure helpers over the formula string used by the visual editor:
   tokens, cursor stops, matching pairs, atom boundaries, structures and matrix editing. */
const LET=/[a-zA-Z]/;
export function tokEnd(s,i){
  if(s[i]!=='\\')return i+1;
  if(s[i+1]==='\\')return i+2;
  const lr=s.startsWith('\\left',i)&&!LET.test(s[i+5]||'')?5:s.startsWith('\\right',i)&&!LET.test(s[i+6]||'')?6:0;
  if(lr){let j=i+lr;while(s[j]===' ')j++;if(s[j]==='\\'){j++;if(LET.test(s[j]||''))while(LET.test(s[j]||''))j++;else j++;}else j++;if(s[j]===' ')j++;return Math.min(j,s.length);}
  let j=i+1;
  if(LET.test(s[j]||'')){while(LET.test(s[j]||''))j++;const name=s.slice(i+1,j);
    if((name==='begin'||name==='end')&&s[j]==='{'){const k=s.indexOf('}',j);return k<0?s.length:k+1;}
    if(s[j]===' ')j++;return j;}
  return Math.min(i+2,s.length);}
export function toks(s){const T=[];let i=0;while(i<s.length){const j=tokEnd(s,i);T.push({a:i,b:j,v:s.slice(i,j)});i=j;}return T;}
export const isL=v=>/^\\left(?![a-zA-Z])/.test(v),isR=v=>/^\\right(?![a-zA-Z])/.test(v),
  isBegin=v=>/^\\begin\{/.test(v),isEnd=v=>/^\\end\{/.test(v),
  isCmd=v=>/^\\[a-zA-Z]+ ?$/.test(v)&&!isL(v)&&!isR(v);
export const argOpen=(prev,next)=>next==='['?prev.trim()==='\\sqrt':(isCmd(prev)||prev==='}'||prev===']'||prev==='^'||prev==='_');
export function pairs(T){const m=new Map(),stk=[];
  T.forEach((t,k)=>{const v=t.v;
    if(v==='{'||isL(v)||isBegin(v)||(v==='['&&k&&T[k-1].v.trim()==='\\sqrt'))stk.push(k);
    else if(v==='}'||isR(v)||isEnd(v)||v===']'){
      for(let q=stk.length-1;q>=0;q--){const o=T[stk[q]].v;
        const ok=v==='}'?o==='{':v===']'?o==='[':isR(v)?isL(o):isBegin(o);
        if(ok){m.set(stk[q],k);m.set(k,stk[q]);stk.length=q;break;}if(v===']')break;}}});
  return m;}
export function stops(s){const T=toks(s),out=[];
  for(let k=0;k<=T.length;k++){const p=k<T.length?T[k].a:s.length,prev=k?T[k-1].v:'',next=k<T.length?T[k].v:'';
    if((next==='{'||next==='[')&&k&&argOpen(prev,next))continue;
    if(prev==='^'||prev==='_')continue;
    if((next==='^'||next==='_')&&k)continue;
    if(prev===' ')continue;
    out.push(p);}
  return out;}
export const tokAt=(T,p)=>T.findIndex(t=>t.a===p),tokEndAt=(T,p)=>T.findIndex(t=>t.b===p);
export function atomEnd(s,T,M,k){let e=k;const v=T[k].v;
  if(M.has(k)&&(v==='{'||v==='['||isL(v)||isBegin(v)))e=M.get(k);
  else if(isCmd(v)||v==='^'||v==='_'){while(e+1<T.length&&(T[e+1].v==='{'||(T[e+1].v==='['&&v.trim()==='\\sqrt'))&&M.has(e+1))e=M.get(e+1);}
  else if(/[0-9٠-٩]/.test(v)){while(e+1<T.length&&/^[0-9٠-٩.٫]$/.test(T[e+1].v))e++;}
  else if(/^[ء-ي]$/.test(v)){while(e+1<T.length&&/^[ء-ي]$/.test(T[e+1].v))e++;}
  while(e+1<T.length&&(T[e+1].v==='^'||T[e+1].v==='_')){e++;while(e+1<T.length&&T[e+1].v==='{'&&M.has(e+1))e=M.get(e+1);}
  return e;}
// atom boundaries in the group that holds position p (cells of a matrix count as groups)
export function level(s,p){const T=toks(s),M=pairs(T);let g0=0,g1=s.length,ks=0,ke=T.length;
  for(let k=0;k<T.length;k++){if(T[k].a>=p)break;if(M.has(k)&&M.get(k)>k&&T[M.get(k)].a>=p){g0=T[k].b;g1=T[M.get(k)].a;ks=k+1;ke=M.get(k);}}
  // inside a matrix: narrow to the cell
  if(ks>0&&isBegin(T[ks-1].v)){let c0=ks,c1=ke;for(let k=ks;k<ke;k++){if(M.has(k)&&M.get(k)>k){k=M.get(k);continue;}if(T[k].v==='&'||T[k].v==='\\\\'){if(T[k].b<=p)c0=k+1;else{c1=k;break;}}}
    ks=c0;ke=c1;g0=c0<T.length?T[c0].a:s.length;g1=c1<T.length?T[c1].a:s.length;if(c0>c1)g0=g1;}
  const b=[g0];let k=ks;while(k<ke){if(T[k].v===' '){k++;continue;}const e=atomEnd(s,T,M,k);b.push(T[e].b);k=e+1;}
  if(b[b.length-1]!==g1)b.push(g1);return {b,T,M};}
export function inText(v,p){const k=v.lastIndexOf('\\text{',p-1);if(k<0)return false;let d=0;for(let i=k+5;i<p;i++){if(v[i]==='{')d++;else if(v[i]==='}'&&--d===0)return false;}return true;}
// the environment (matrix, cases…) around position p
export function envAt(s,p){const T=toks(s),M=pairs(T);let best=null;
  T.forEach((t,k)=>{if(isBegin(t.v)&&M.has(k)){const e=M.get(k);if(t.b<=p&&T[e].a>=p)best={k,e,a:t.a,b:T[e].b,ia:t.b,ib:T[e].a,name:t.v.slice(7,-1)};}});
  return best;}
// split the inside of an environment into a table of cell strings
export function envCells(inner){const rows=[];let row=[''],d=0;
  for(let i=0;i<inner.length;i++){
    if(inner.startsWith('\\begin{',i)){d++;}else if(inner.startsWith('\\end{',i)){d--;}
    if(d===0&&inner[i]==='\\'&&inner[i+1]==='\\'){rows.push(row);row=[''];i++;continue;}
    if(inner[i]==='\\'){row[row.length-1]+=inner[i]+(inner[i+1]||'');i++;continue;}
    if(inner[i]==='{')d++;else if(inner[i]==='}')d--;
    if(d===0&&inner[i]==='&'){row.push('');continue;}
    row[row.length-1]+=inner[i];}
  rows.push(row);if(rows.length>1&&rows[rows.length-1].length===1&&!rows[rows.length-1][0].trim())rows.pop();
  return rows.map(r=>r.map(c=>c.trim()));}
export const buildEnv=(name,rows)=>`\\begin{${name}}${rows.map(r=>r.join(' & ')).join(' \\\\ ')}\\end{${name}}`;
export const matrixTex=(name,r,c)=>buildEnv(name,Array.from({length:r},()=>Array(c).fill('')));
// row/column operations; returns {tex, caret}
export function envOp(s,p,op){const E=envAt(s,p);if(!E)return null;const rows=envCells(s.slice(E.ia,E.ib)),nc=Math.max(...rows.map(r=>r.length));
  rows.forEach(r=>{while(r.length<nc)r.push('');});
  // which cell holds the caret
  let ri=0,ci=0;{let d=0,r=0,c=0;for(let i=E.ia;i<p;i++){if(s.startsWith('\\begin{',i))d++;else if(s.startsWith('\\end{',i))d--;
      if(d===0&&s[i]==='\\'&&s[i+1]==='\\'){r++;c=0;i++;continue;}if(s[i]==='\\'){i++;continue;}if(s[i]==='{')d++;else if(s[i]==='}')d--;if(d===0&&s[i]==='&')c++;}ri=r;ci=c;}
  if(op==='rowBelow')rows.splice(ri+1,0,Array(nc).fill(''));
  else if(op==='rowAbove')rows.splice(ri,0,Array(nc).fill(''));
  else if(op==='colAfter')rows.forEach(r=>r.splice(ci+1,0,''));
  else if(op==='colBefore')rows.forEach(r=>r.splice(ci,0,''));
  else if(op==='delRow'){if(rows.length>1)rows.splice(ri,1);}
  else if(op==='delCol'){if(nc>1)rows.forEach(r=>r.splice(ci,1));}
  const env=buildEnv(E.name,rows);return {tex:s.slice(0,E.a)+env+s.slice(E.b),caret:E.a+('\\begin{'+E.name+'}').length,rows:rows.length,cols:rows[0].length};}
// keep converting digits to the chosen style
export const toHindi=s=>s.replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]),toWestern=s=>s.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
const FA='۰۱۲۳۴۵۶۷۸۹';
export function convertDigits(tex,to){return tex.replace(/\\[a-zA-Z]+|\\begin\{[^}]*\}|\\end\{[^}]*\}|[0-9٠-٩۰-۹]/g,t=>{if(t[0]==='\\')return t;const w=toWestern(t).replace(/[۰-۹]/g,d=>String(FA.indexOf(d)));return to==='h'?toHindi(w):to==='p'?w.replace(/[0-9]/g,d=>FA[d]):w;});}
