/* Word equations (OMML) back to the editor's formula, so equations in imported .docx files stay editable. */
import {CH2TEX} from './mathml.js';
const M='http://schemas.openxmlformats.org/officeDocument/2006/math';
const kids=(el,name)=>[...el.childNodes].filter(n=>n.nodeType===1&&(!name||n.localName===name));
const kid=(el,name)=>kids(el,name)[0]||null;
const prop=(el,pr,name)=>{const p=kid(el,pr);const c=p&&kid(p,name);return c?c.getAttributeNS(M,'val')??c.getAttribute('m:val'):null;};
const ACC={'\u20D7':'\\vec','\u20D6':'\\overleftarrow','\u0302':'\\hat','\u0303':'\\tilde','\u0307':'\\dot','\u0308':'\\ddot','\u0305':'\\overline','¯':'\\overline'};
const DEL={'{':'\\{','}':'\\}','|':'\\vert ','‖':'\\Vert ','⟨':'\\langle ','⟩':'\\rangle ','':'.'};
const NARY={'∑':'\\sum','∏':'\\prod','∫':'\\int','∬':'\\iint','∭':'\\iiint','∮':'\\oint','⋃':'\\bigcup','⋂':'\\bigcap'};
const wrap=s=>/^(\\[a-zA-Z]+ ?|[^\\\s{}])$/.test(s.trim())?s.trim():`{${s}}`;
function text(t){return [...t].map(ch=>CH2TEX[ch]&&!/[{}%&]/.test(ch)?CH2TEX[ch]:ch==='{'?'\\{':ch==='}'?'\\}':ch).join('');}
function conv(el){if(!el)return '';const n=el.localName;const all=()=>kids(el).map(conv).join('');
  switch(n){
    case 'oMathPara':return kids(el,'oMath').map(conv).join(' \\\\ ');
    case 'oMath':case 'e':case 'num':case 'den':case 'sub':case 'sup':case 'deg':case 'lim':case 'fName':return kids(el).filter(k=>!/Pr$/.test(k.localName)).map(conv).join('');
    case 'r':{const t=kids(el,'t').map(x=>x.textContent).join('');const plain=prop(el,'rPr','sty')==='p';if(plain&&/^[a-zA-Z]{2,}$/.test(t))return /^(sin|cos|tan|cot|sec|csc|log|ln|lim|max|min|exp|det)$/.test(t)?`\\${t} `:`\\text{${t}}`;return text(t);}
    case 'f':{const nb=prop(el,'fPr','type')==='noBar';return `${nb?'\\binom':'\\frac'}{${conv(kid(el,'num'))}}{${conv(kid(el,'den'))}}`;}
    case 'rad':{const d=conv(kid(el,'deg'));return d.trim()?`\\sqrt[${d}]{${conv(kid(el,'e'))}}`:`\\sqrt{${conv(kid(el,'e'))}}`;}
    case 'sSup':return `${wrap(conv(kid(el,'e')))}^{${conv(kid(el,'sup'))}}`;
    case 'sSub':return `${wrap(conv(kid(el,'e')))}_{${conv(kid(el,'sub'))}}`;
    case 'sSubSup':return `${wrap(conv(kid(el,'e')))}_{${conv(kid(el,'sub'))}}^{${conv(kid(el,'sup'))}}`;
    case 'sPre':{const s=conv(kid(el,'sub')),p=conv(kid(el,'sup'));return `${wrap(conv(kid(el,'e')))}${s?`_{${s}}`:''}${p?`^{${p}}`:''}`;}
    case 'd':{const b=prop(el,'dPr','begChr'),e=prop(el,'dPr','endChr'),sep=prop(el,'dPr','sepChr')??',';const L=b==null?'(':b,R=e==null?')':e;
      return `\\left${DEL[L]??L}${kids(el,'e').map(conv).join(sep==='|'?' \\vert ':' '+sep+' ')}\\right${DEL[R]??R}`;}
    case 'nary':{const ch=prop(el,'naryPr','chr')||'∫',cmd=NARY[ch]||ch,s=conv(kid(el,'sub')),p=conv(kid(el,'sup'));return `${cmd}${s?`_{${s}}`:''}${p?`^{${p}}`:''} ${conv(kid(el,'e'))}`;}
    case 'func':return `${conv(kid(el,'fName'))} ${conv(kid(el,'e'))}`;
    case 'limLow':return `${wrap(conv(kid(el,'e')))}_{${conv(kid(el,'lim'))}}`;
    case 'limUpp':return `\\overset{${conv(kid(el,'lim'))}}{${conv(kid(el,'e'))}}`;
    case 'acc':{const ch=prop(el,'accPr','chr')||'\u0302';return `${ACC[ch]||'\\hat'}{${conv(kid(el,'e'))}}`;}
    case 'bar':return `${prop(el,'barPr','pos')==='bot'?'\\underline':'\\overline'}{${conv(kid(el,'e'))}}`;
    case 'm':return `\\begin{matrix}${kids(el,'mr').map(r=>kids(r,'e').map(conv).join(' & ')).join(' \\\\ ')}\\end{matrix}`;
    case 'eqArr':return kids(el,'e').map(conv).join(' \\\\ ');
    case 'box':case 'borderBox':case 'groupChr':case 'phant':return conv(kid(el,'e'));
    default:return all();}}
// el: an m:oMath or m:oMathPara element → {tex, rtl}
export function ommlToLatex(el){const tex=conv(el).replace(/\s+/g,' ').trim();return {tex,rtl:/[\u0600-\u06FF]/.test(tex)};}
