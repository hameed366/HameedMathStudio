/* A small, safe math language for the plotter. Text is parsed into a tree and turned into closures —
   nothing typed is ever run as JavaScript. Arabic names are understood: س ص, جا جتا ظا, لو لط, جذر, π. */
const FUNCS={sin:Math.sin,cos:Math.cos,tan:Math.tan,cot:x=>1/Math.tan(x),sec:x=>1/Math.cos(x),csc:x=>1/Math.sin(x),
  asin:Math.asin,acos:Math.acos,atan:Math.atan,arcsin:Math.asin,arccos:Math.acos,arctan:Math.atan,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,
  sqrt:Math.sqrt,cbrt:Math.cbrt,abs:Math.abs,ln:Math.log,log:Math.log10,exp:Math.exp,floor:Math.floor,ceil:Math.ceil,round:Math.round,sign:Math.sign,
  max:Math.max,min:Math.min,nroot:(x,n)=>x<0&&Math.round(n)%2===1?-Math.pow(-x,1/n):Math.pow(x,1/n),logb:(x,b)=>Math.log(x)/Math.log(b)};
const CONSTS={pi:Math.PI,e:Math.E,'π':Math.PI};
const isF=k=>Object.prototype.hasOwnProperty.call(FUNCS,k),isC=k=>Object.prototype.hasOwnProperty.call(CONSTS,k);
const AR_WORDS=[['جتا','cos'],['ظتا','cot'],['قتا','csc'],['جا','sin'],['ظا','tan'],['قا','sec'],['لو','log'],['لط','ln'],['لن','ln'],['جذر','sqrt'],['مطلق','abs'],['نق','r'],['ثيتا','θ'],['هـ','θ']];
export const VARS=new Set(['x','y','t','θ','r']);
// normalise Arabic digits, letters and symbols to the internal spelling
export function normalize(src){let s=String(src||'');
  s=s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g,'.').replace(/،/g,',');
  for(const [a,b] of AR_WORDS)s=s.split(a).join(` ${b} `);
  s=s.replace(/س/g,'x').replace(/ص/g,'y').replace(/ـ/g,'');
  s=s.replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/²/g,'^2').replace(/³/g,'^3').replace(/√/g,'sqrt').replace(/theta/g,'θ');
  return s;}
// formulas from the equation editor (LaTeX subset) become plotter text
export function texToExpr(tex){let s=String(tex||'');
  for(let k=0;k<6;k++)s=s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g,'(($1)/($2))').replace(/\\sqrt\[([^\]]*)\]\{([^{}]*)\}/g,'nroot($2,$1)').replace(/\\sqrt\{([^{}]*)\}/g,'sqrt($1)').replace(/\^\{([^{}]*)\}/g,'^($1)').replace(/_\{([^{}]*)\}/g,'');
  return s.replace(/\\left|\\right/g,'').replace(/\\cdot|\\times/g,'*').replace(/\\div/g,'/').replace(/\\pi/g,'π').replace(/\\(sin|cos|tan|cot|sec|csc|ln|log|exp)/g,' $1 ').replace(/\\text\{([^}]*)\}/g,' $1 ').replace(/\\le/g,'<=').replace(/\\ge/g,'>=').replace(/\\[a-zA-Z]+/g,' ').replace(/[{}]/g,'');}
/* tokens */
function lex(s){const T=[];let i=0;while(i<s.length){const c=s[i];
    if(/\s/.test(c)){i++;continue;}
    if(/[0-9.]/.test(c)){let j=i;while(j<s.length&&/[0-9.]/.test(s[j]))j++;if(/[eE]/.test(s[j]||'')&&/[-+0-9]/.test(s[j+1]||'')&&/[0-9]/.test(s[j+1]==='-'||s[j+1]==='+'?s[j+2]||'':s[j+1])){j+=2;while(/[0-9]/.test(s[j]||''))j++;}T.push({k:'num',v:parseFloat(s.slice(i,j))});i=j;continue;}
    if(/[a-zA-Zθπ؀-ۿ]/.test(c)){let j=i;while(j<s.length&&/[a-zA-Zθπ؀-ۿ]/.test(s[j]))j++;T.push({k:'id',v:s.slice(i,j)});i=j;continue;}
    const two=s.slice(i,i+2);if(['<=','>=','!=','=='].includes(two)){T.push({k:'op',v:two==='=='?'=':two});i+=2;continue;}
    if('+-*/^()<>=,|{}:!;[]'.includes(c)){T.push({k:'op',v:c});i++;continue;}
    throw new Error('bad-char:'+c);}
  return T;}
// split an unknown multi-letter word into known names and single letters: "xy" → x·y, "sinx" → sin x
function splitId(w){const out=[];let i=0;const names=Object.keys(FUNCS).concat(Object.keys(CONSTS)).sort((a,b)=>b.length-a.length);
  while(i<w.length){const n=names.find(n=>w.startsWith(n,i));if(n){out.push(n);i+=n.length;}else{out.push(w[i]);i++;}}return out;}
export function parse(src){const toks=[];for(const t of lex(normalize(src))){if(t.k==='id'&&!isF(t.v)&&!isC(t.v)&&t.v.length>1){const parts=splitId(t.v);
    if(t.v.length>=3&&parts.filter(q=>q.length===1&&!VARS.has(q)&&!isC(q)).length>=2)throw new Error('unknown-name:'+t.v);for(const p of parts)toks.push({k:'id',v:p});}else toks.push(t);}
  let p=0;const peek=()=>toks[p],next=()=>toks[p++],is=(v)=>toks[p]&&toks[p].k==='op'&&toks[p].v===v,expect=v=>{if(!is(v))throw new Error('expected '+v);p++;};
  const startsPrimary=()=>{const t=peek();return t&&(t.k==='num'||t.k==='id'||(t.k==='op'&&t.v==='('));};
  function relation(){let a=sum();const ops=[],terms=[a];while(peek()&&peek().k==='op'&&['<','>','<=','>=','=','!='].includes(peek().v)){ops.push(next().v);terms.push(sum());}
    return ops.length?{t:'rel',ops,terms}:a;}
  function sum(){let a=product();while(is('+')||is('-')){const o=next().v;a={t:'bin',o,a,b:product()};}return a;}
  function product(){let a=unary();for(;;){if(is('*')||is('/')){const o=next().v;a={t:'bin',o,a,b:unary()};}
      else if(startsPrimary()&&!(is('{')&&false)){a={t:'bin',o:'*',a,b:power()};}else break;}return a;}
  function unary(){if(is('-')){next();return {t:'neg',a:unary()};}if(is('+')){next();return unary();}return power();}
  function power(){let b=postfix();if(is('^')){next();const e=unary();return {t:'bin',o:'^',a:b,b:e};}return b;}
  function postfix(){let a=primary();while(is('!')){next();a={t:'fn',f:'fact',args:[a]};}return a;}
  function primary(){const t=next();if(!t)throw new Error('end');
    if(t.k==='num')return {t:'num',v:t.v};
    if(t.k==='id'){if(isC(t.v))return {t:'num',v:CONSTS[t.v]};
      if(isF(t.v)){let pw=null;if(is('^')){next();pw=unary();}let args;
        if(is('(')){next();args=[relation()];while(is(',')){next();args.push(relation());}expect(')');}else args=[power()];
        let n={t:'fn',f:t.v,args};if(pw)n={t:'bin',o:'^',a:n,b:pw};return n;}
      return {t:'var',v:t.v};}
    if(t.v==='('){const items=[relation()];while(is(',')){next();items.push(relation());}expect(')');return items.length>1?{t:'tuple',items}:items[0];}
    if(t.v==='|'){const a=sum();expect('|');return {t:'fn',f:'abs',args:[a]};}
    if(t.v==='{'){const cases=[];let other=null;// {cond: value, cond: value, value}
      for(;;){const c=relation();if(is(':')){next();cases.push([c,relation()]);}else other=c;if(is(',')){next();continue;}break;}expect('}');return {t:'pw',cases,other};}
    throw new Error('unexpected '+t.v);}
  const tree=relation();
  // restriction: expr {cond}
  if(p<toks.length&&is('{')){next();const c=relation();expect('}');if(p!==toks.length)throw new Error('trailing');return {t:'restrict',e:tree,c};}
  if(p!==toks.length)throw new Error('trailing');return tree;}
function fact(n){if(n<0||n!==Math.floor(n))return NaN;let r=1;for(let i=2;i<=n;i++)r*=i;return r;}
export function compile(node){switch(node.t){
    case 'num':{const v=node.v;return ()=>v;}
    case 'var':{const k=node.v;return e=>Object.prototype.hasOwnProperty.call(e,k)?e[k]:NaN;}
    case 'neg':{const a=compile(node.a);return e=>-a(e);}
    case 'bin':{const a=compile(node.a),b=compile(node.b);switch(node.o){case '+':return e=>a(e)+b(e);case '-':return e=>a(e)-b(e);case '*':return e=>a(e)*b(e);case '/':return e=>a(e)/b(e);
        case '^':return e=>{const x=a(e),y=b(e);if(x<0&&!Number.isInteger(y)){const q=1/y,r=Math.round(q);if(Math.abs(q-r)<1e-9&&r%2===1)return -Math.pow(-x,y);}return Math.pow(x,y);};}break;}
    case 'fn':{const fs=node.args.map(compile),f=node.f==='fact'?fact:FUNCS[node.f];return fs.length===1?e=>f(fs[0](e)):e=>f(...fs.map(g=>g(e)));}
    case 'rel':{const ts=node.terms.map(compile),ops=node.ops;return e=>{for(let i=0;i<ops.length;i++){const a=ts[i](e),b=ts[i+1](e),o=ops[i];
        if(!(o==='<'?a<b:o==='>'?a>b:o==='<='?a<=b:o==='>='?a>=b:o==='='?Math.abs(a-b)<1e-9:a!==b))return 0;}return 1;};}
    case 'pw':{const cs=node.cases.map(([c,v])=>[compile(c),compile(v)]),o=node.other?compile(node.other):()=>NaN;return e=>{for(const [c,v] of cs)if(c(e))return v(e);return o(e);};}
    case 'restrict':{const f=compile(node.e),c=compile(node.c);return e=>c(e)?f(e):NaN;}
    case 'tuple':{const fs=node.items.map(compile);return e=>fs.map(g=>g(e));}}
  throw new Error('compile');}
export function freeVars(node,out=new Set()){if(!node||typeof node!=='object')return out;if(node.t==='var')out.add(node.v);for(const v of Object.values(node)){if(Array.isArray(v))v.forEach(x=>Array.isArray(x)?x.forEach(y=>freeVars(y,out)):freeVars(x,out));else if(v&&typeof v==='object')freeVars(v,out);}return out;}
/* classify a line of the plotter */
export function classify(src){const raw=String(src||'').trim();if(!raw)return {kind:'empty'};
  let tree;try{tree=parse(raw);}catch(e){return {kind:'error',msg:e.message};}
  const fv=freeVars(tree),params=[...fv].filter(v=>!VARS.has(v));
  const has=v=>fv.has(v);let rel=null;
  if(tree.t==='rel'&&tree.ops.length===1){const [L,Rt]=tree.terms,op=tree.ops[0];
    if(L.t==='var'&&L.v==='y'&&!freeVars(Rt).has('y'))return {kind:'fx',f:compile(Rt),tree:Rt,op,params};
    if(Rt.t==='var'&&Rt.v==='y'&&!freeVars(L).has('y'))return {kind:'fx',f:compile(L),tree:L,op:{'<':'>','>':'<','<=':'>=','>=':'<=','=':'=','!=':'!='}[op],params};
    if(L.t==='var'&&L.v==='x'&&!freeVars(Rt).has('x')&&!freeVars(Rt).has('t'))return {kind:'fy',f:compile(Rt),tree:Rt,op,params};
    if(L.t==='var'&&L.v==='r')return {kind:'polar',f:compile(Rt),params};
    if(L.t==='fn'||L.t==='var'&&L.v.length===1&&!VARS.has(L.v)){}   // f(x)= … is handled by the caller
    rel={F:compile({t:'bin',o:'-',a:L,b:Rt}),op};return {kind:'implicit',...rel,params};}
  if(tree.t==='restrict'&&!freeVars(tree.e).has('y'))return {kind:'fx',f:compile(tree),tree,op:'=',params};
  if(tree.t==='tuple'&&tree.items.length===2){return has('t')?{kind:'param',f:compile(tree),params}:{kind:'point',f:compile(tree),params};}
  if(tree.t==='rel')return {kind:'error',msg:'relation'};
  if(!has('y'))return {kind:'fx',f:compile(tree),tree,op:'=',params};
  return {kind:'error',msg:'y'};}
/* numbers for people: Hindi digits and the minus sign on the right in Arabic */
export function fmtNum(v,{ar=false,dig='h',dp=2}={}){if(!isFinite(v))return v>0?'∞':v<0?(ar?'∞−':'−∞'):'—';
  let s=Math.abs(v)<1e-10?'0':(+v.toFixed(dp)).toString();const neg=s.startsWith('-');if(neg)s=s.slice(1);
  if(ar&&dig!=='w'){s=s.replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]).replace('.','٫');}
  return neg?(ar?s+'−':'−'+s):s;}
// a coordinate pair as it should read: in Arabic the x-coordinate stands on the right
export function fmtPoint(x,y,o={}){const a=fmtNum(x,o),b=fmtNum(y,o);return o.ar?`(${b} ،${a})`:`(${a}, ${b})`;}

// draw a number string exactly in the stored visual order (no bidi reordering of digits, minus and comma)
export const vis=s=>'\u202D'+s+'\u202C';
