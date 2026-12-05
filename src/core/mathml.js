/* MathML: export from the formula tree (with dir="rtl" for Arabic) and import back to the editor's formula. */
import {mParse} from './engine.js';
import {esc,digits,isNum,BIGOP,LIMS,INTS,ACC_CH,dch} from './convert-common.js';
const FN=new Set(['sin','cos','tan','cot','sec','csc','arcsin','arccos','arctan','sinh','cosh','tanh','log','ln','lg','exp','lim','max','min','det','gcd','lcm','mod','deg','dim','arg','sup','inf']);
function mm(n,o){if(!n)return '<mrow/>';
  switch(n.t){
    case 'row':{const c=n.c.filter(k=>k.t!=='caret'&&k.t!=='mark');return c.length===1?mm(c[0],o):`<mrow>${c.map(k=>mm(k,o)).join('')}</mrow>`;}
    case 'sym':{const v=digits(n.v,o);if(isNum(v))return `<mn>${esc(v)}</mn>`;if(BIGOP.has(v))return `<mo largeop="true">${esc(v)}</mo>`;if(/^[()[\]{}|]$/.test(v))return `<mo>${esc(v)}</mo>`;return `<mi>${esc(v)}</mi>`;}
    case 'op':return `<mo>${esc(n.v)}</mo>`;
    case 'fg':return `<mtext fontfamily="${esc(n.f)}">${esc(String.fromCodePoint(n.c))}</mtext>`;
    case 'txt':return FN.has(n.v)||LIMS.has(n.v)?`<mi mathvariant="normal">${esc(n.v)}</mi>`:`<mtext>${esc(n.v)}</mtext>`;
    case 'frac':return `<mfrac>${mm(n.n,o)}${mm(n.d,o)}</mfrac>`;
    case 'sqrt':return n.idx?`<mroot>${mm(n.c,o)}${mm(n.idx,o)}</mroot>`:`<msqrt>${mm(n.c,o)}</msqrt>`;
    case 'script':{const bv=n.b&&(n.b.t==='sym'||n.b.t==='txt')?n.b.v:'',b=mm(n.b,o);
      if((BIGOP.has(bv)&&!INTS.has(bv))||LIMS.has(bv)){if(n.sub&&n.sup)return `<munderover>${b}${mm(n.sub,o)}${mm(n.sup,o)}</munderover>`;return n.sub?`<munder>${b}${mm(n.sub,o)}</munder>`:`<mover>${b}${mm(n.sup,o)}</mover>`;}
      if(n.sub&&n.sup)return `<msubsup>${b}${mm(n.sub,o)}${mm(n.sup,o)}</msubsup>`;return n.sup?`<msup>${b}${mm(n.sup,o)}</msup>`:`<msub>${b}${mm(n.sub,o)}</msub>`;}
    case 'acc':return n.k==='underline'?`<munder>${mm(n.c,o)}<mo>_</mo></munder>`:`<mover accent="true">${mm(n.c,o)}<mo>${esc(ACC_CH[n.k]||'‾')}</mo></mover>`;
    case 'xarr':{if(n.k==='over'){const base=mm(n.base,o);return n.lo?`<munder>${base}${mm(n.lo,o)}</munder>`:`<mover>${base}${mm(n.c,o)}</mover>`;}
      const ar=n.k==='xleftarrow'?'←':n.k==='xrightleftharpoons'?'⇌':'→';return n.lo?`<munderover><mo>${ar}</mo>${mm(n.lo,o)}${mm(n.c,o)}</munderover>`:`<mover><mo>${ar}</mo>${mm(n.c,o)}</mover>`;}
    case 'binom':return `<mrow><mo>(</mo><mfrac linethickness="0">${mm(n.n,o)}${mm(n.d,o)}</mfrac><mo>)</mo></mrow>`;
    case 'delim':{const l=dch(n.l),r=dch(n.r);return `<mrow>${l?`<mo fence="true" stretchy="true">${esc(l)}</mo>`:''}${mm(n.c,o)}${r?`<mo fence="true" stretchy="true">${esc(r)}</mo>`:''}</mrow>`;}
    case 'grid':return `<mtable${n.start?` columnalign="${o.rtl?'right':'left'}"`:''}>${n.rows.map(r=>`<mtr>${r.map(c=>`<mtd>${mm(c,o)}</mtd>`).join('')}</mtr>`).join('')}</mtable>`;
    case 'lines':return `<mtable columnalign="${o.rtl?'right':'left'}">${n.rows.map(r=>`<mtr><mtd>${mm(r,o)}</mtd></mtr>`).join('')}</mtable>`;
    default:return '';}}
export function toMathML(tex,{rtl=false,dig='h',display=true}={}){
  return `<math xmlns="http://www.w3.org/1998/Math/MathML"${display?' display="block"':''}${rtl?' dir="rtl"':''}>${mm(mParse(tex),{rtl,dig})}</math>`;}
/* import */
export const CH2TEX={'×':'\\times ','÷':'\\div ','±':'\\pm ','∓':'\\mp ','·':'\\cdot ','≤':'\\le ','≥':'\\ge ','≠':'\\ne ','≈':'\\approx ','∞':'\\infty ','π':'\\pi ','→':'\\to ','∈':'\\in ','∉':'\\notin ','∪':'\\cup ','∩':'\\cap ','⊂':'\\subset ','⊆':'\\subseteq ','∅':'\\emptyset ','∠':'\\angle ','°':'\\degree ','∑':'\\sum ','∏':'\\prod ','∫':'\\int ','∬':'\\iint ','∮':'\\oint ','√':'\\sqrt{}','⇒':'\\Rightarrow ','⇔':'\\Leftrightarrow ','{':'\\{','}':'\\}','%':'\\%','&':'\\&'};
const OPEN='([{|‖⟨',CLOSE=')]}|‖⟩',DTEX={'{':'\\{','}':'\\}','‖':'\\Vert ','⟨':'\\langle ','⟩':'\\rangle '};
const wrap=s=>/^(\\[a-zA-Z]+ ?|[^\\\s{}])$/.test(s.trim())?s.trim():`{${s}}`;
function ml(el){if(el.nodeType===3)return el.textContent.trim();if(el.nodeType!==1)return '';const tag=el.localName,kids=[...el.children],txt=(el.textContent||'').trim(),K=i=>kids[i]?ml(kids[i]):'';
  switch(tag){
    case 'math':case 'mrow':case 'mstyle':case 'mpadded':case 'mphantom':case 'menclose':case 'mtd':{
      if(tag==='mrow'&&kids.length>=2&&kids[0].localName==='mo'&&kids[kids.length-1].localName==='mo'&&OPEN.includes(kids[0].textContent.trim())&&CLOSE.includes(kids[kids.length-1].textContent.trim())){
        const l=kids[0].textContent.trim(),r=kids[kids.length-1].textContent.trim();return `\\left${DTEX[l]||l}${kids.slice(1,-1).map(ml).join(' ')}\\right${DTEX[r]||r}`;}
      return kids.map(ml).join(' ');}
    case 'semantics':return K(0);
    case 'mi':return txt.length>1&&/^[a-z]+$/i.test(txt)?(FN.has(txt)?`\\${txt} `:`\\text{${txt}}`):(CH2TEX[txt]||txt);
    case 'mn':return txt;
    case 'mo':return CH2TEX[txt]||txt;
    case 'mtext':return txt?`\\text{${txt}}`:'';
    case 'mspace':return '\\ ';
    case 'mfrac':return el.getAttribute('linethickness')==='0'?`\\binom{${K(0)}}{${K(1)}}`:`\\frac{${K(0)}}{${K(1)}}`;
    case 'msqrt':return `\\sqrt{${kids.map(ml).join(' ')}}`;
    case 'mroot':return `\\sqrt[${K(1)}]{${K(0)}}`;
    case 'msup':return `${wrap(K(0))}^{${K(1)}}`;
    case 'msub':return `${wrap(K(0))}_{${K(1)}}`;
    case 'msubsup':case 'munderover':return `${wrap(K(0))}_{${K(1)}}^{${K(2)}}`;
    case 'munder':return `${wrap(K(0))}_{${K(1)}}`;
    case 'mover':{const a=kids[1]&&kids[1].textContent.trim();if(el.getAttribute('accent')==='true'||/^[‾¯→←^~˙¨]$/.test(a||'')){const m={'‾':'\\overline','¯':'\\overline','→':'\\vec','←':'\\overleftarrow','^':'\\hat','~':'\\tilde','˙':'\\dot','¨':'\\ddot'}[a]||'\\overline';return `${m}{${K(0)}}`;}
      return `${wrap(K(0))}^{${K(1)}}`;}
    case 'mtable':return `\\begin{matrix}${kids.map(tr=>[...tr.children].map(ml).join(' & ')).join(' \\\\ ')}\\end{matrix}`;
    case 'mfenced':{const l=el.getAttribute('open')??'(',r=el.getAttribute('close')??')';return `\\left${DTEX[l]||l||'.'}${kids.map(ml).join(' , ')}\\right${DTEX[r]||r||'.'}`;}
    default:return kids.map(ml).join(' ');}}
export function mathmlToLatex(src){const doc=new DOMParser().parseFromString(String(src).trim(),'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw new Error('bad-mathml');
  const root=doc.documentElement;return {tex:ml(root).replace(/\s+/g,' ').trim(),rtl:root.getAttribute('dir')==='rtl'};}
