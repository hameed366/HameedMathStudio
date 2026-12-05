/* Office Math (OMML) for editable equations in Word.
   Word draws math left-to-right, so an Arabic equation can be written in visual order
   (rows reversed, exponents placed before the base with m:sPre, brackets mirrored) to look right-to-left while staying editable. */
import {mParse,mixedOrder} from './engine.js';
import {esc,digits,isNum,BIGOP,LIMS,INTS,dch,mirror} from './convert-common.js';
const ACC={vec:'⃗',overrightarrow:'⃗',overleftarrow:'⃖',hat:'̂',widehat:'̂',tilde:'̃',dot:'̇',ddot:'̈'};
const run=(t,plain,ar)=>`<m:r>${plain?'<m:rPr><m:sty m:val="p"/></m:rPr>':''}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math" w:cs="${ar?'Arial':'Cambria Math'}"/>${ar?'<w:rtl/>':''}</w:rPr><m:t xml:space="preserve">${esc(t)}</m:t></m:r>`;
const AR=/[؀-ۿ]/;
function om(n,o){if(!n)return '';const V=o.vis;
  switch(n.t){
    case 'row':{let c=n.c.filter(k=>k.t!=='caret'&&k.t!=='mark');if(V)c=mixedOrder(c).reverse();return c.map(k=>om(k,o)).join('');}
    case 'sym':{let v=digits(n.v,o);if(V&&!isNum(v)&&!AR.test(v))v=mirror(v);if(BIGOP.has(v))return run(v,true);return run(v,isNum(v)||AR.test(v)||!/^[a-zA-Z]$/.test(v),AR.test(v));}
    case 'op':return run(V?mirror(n.v):n.v,true);
    case 'txt':return run(n.v,true,AR.test(n.v));
    // a symbol-font glyph keeps its font in Word (it shows correctly where that font is installed)
    case 'fg':{const f=esc(n.f);return `<m:r><m:rPr><m:sty m:val="p"/></m:rPr><w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/></w:rPr><m:t xml:space="preserve">${esc(String.fromCodePoint(n.c))}</m:t></m:r>`;}
    case 'frac':return `<m:f><m:num>${om(n.n,o)}</m:num><m:den>${om(n.d,o)}</m:den></m:f>`;
    case 'sqrt':return n.idx?`<m:rad><m:deg>${om(n.idx,o)}</m:deg><m:e>${om(n.c,o)}</m:e></m:rad>`:`<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${om(n.c,o)}</m:e></m:rad>`;
    case 'script':{const bv=n.b&&(n.b.t==='sym'||n.b.t==='txt')?n.b.v:'';
      if(BIGOP.has(bv))return `<m:nary><m:naryPr><m:chr m:val="${bv}"/><m:limLoc m:val="${INTS.has(bv)?'subSup':'undOvr'}"/>${n.sub?'':'<m:subHide m:val="1"/>'}${n.sup?'':'<m:supHide m:val="1"/>'}</m:naryPr><m:sub>${om(n.sub,o)}</m:sub><m:sup>${om(n.sup,o)}</m:sup><m:e/></m:nary>`;
      if(LIMS.has(bv))return `<m:limLow><m:e>${run(bv,true,AR.test(bv))}</m:e><m:lim>${om(n.sub,o)}</m:lim></m:limLow>`;
      const b=om(n.b,o);
      if(V)return `<m:sPre><m:sub>${om(n.sub,o)}</m:sub><m:sup>${om(n.sup,o)}</m:sup><m:e>${b}</m:e></m:sPre>`;
      if(n.sub&&n.sup)return `<m:sSubSup><m:e>${b}</m:e><m:sub>${om(n.sub,o)}</m:sub><m:sup>${om(n.sup,o)}</m:sup></m:sSubSup>`;
      return n.sup?`<m:sSup><m:e>${b}</m:e><m:sup>${om(n.sup,o)}</m:sup></m:sSup>`:`<m:sSub><m:e>${b}</m:e><m:sub>${om(n.sub,o)}</m:sub></m:sSub>`;}
    case 'acc':{if(n.k==='bar'||n.k==='overline'||n.k==='underline')return `<m:bar><m:barPr><m:pos m:val="${n.k==='underline'?'bot':'top'}"/></m:barPr><m:e>${om(n.c,o)}</m:e></m:bar>`;
      return `<m:acc><m:accPr><m:chr m:val="${ACC[n.k]||'̅'}"/></m:accPr><m:e>${om(n.c,o)}</m:e></m:acc>`;}
    case 'xarr':{const base=n.k==='over'?om(n.base,o):run(n.k==='xleftarrow'?'←':n.k==='xrightleftharpoons'?'⇌':(V?'←':'→'),true);
      let r=base;if(n.c&&n.c.c&&n.c.c.length)r=`<m:limUpp><m:e>${r}</m:e><m:lim>${om(n.c,o)}</m:lim></m:limUpp>`;if(n.lo)r=`<m:limLow><m:e>${r}</m:e><m:lim>${om(n.lo,o)}</m:lim></m:limLow>`;return r;}
    case 'binom':return `<m:d><m:e><m:f><m:fPr><m:type m:val="noBar"/></m:fPr><m:num>${om(n.n,o)}</m:num><m:den>${om(n.d,o)}</m:den></m:f></m:e></m:d>`;
    case 'delim':{let l=dch(n.l),r=dch(n.r);if(V){[l,r]=[mirror(r),mirror(l)];}return `<m:d><m:dPr><m:begChr m:val="${esc(l)}"/><m:endChr m:val="${esc(r)}"/></m:dPr><m:e>${om(n.c,o)}</m:e></m:d>`;}
    case 'grid':{const nc=Math.max(1,...n.rows.map(r=>r.length)),jc=n.start?(V?'right':'left'):'center';
      return `<m:m><m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="${nc}"/><m:mcJc m:val="${jc}"/></m:mcPr></m:mc></m:mcs></m:mPr>${n.rows.map(r=>{let cells=r.slice();while(cells.length<nc)cells.push(null);if(V)cells.reverse();return `<m:mr>${cells.map(c=>`<m:e>${om(c,o)}</m:e>`).join('')}</m:mr>`;}).join('')}</m:m>`;}
    case 'lines':return `<m:eqArr>${n.rows.map(r=>`<m:e>${om(r,o)}</m:e>`).join('')}</m:eqArr>`;
    default:return '';}}
// oMath for one equation; visual=true writes an Arabic equation in right-to-left visual order
export function toOMML(tex,{rtl=false,dig='h',visual=rtl,para=true}={}){const body=`<m:oMath>${om(mParse(tex),{rtl,dig,vis:rtl&&visual})}</m:oMath>`;
  return para?`<m:oMathPara><m:oMathParaPr><m:jc m:val="${rtl?'right':'left'}"/></m:oMathParaPr>${body}</m:oMathPara>`:body;}
export const OMML_NS='xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
