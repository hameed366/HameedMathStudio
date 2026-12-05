/* The document as a real Word file: paragraphs and runs with formatting, headings, numbered and bulleted lists,
   tables, pictures, editable equations (OMML), page breaks, columns, page size, margins, header and footer with page numbers.
   And back: a .docx becomes an editable document, Word equations included. */
import {toOMML} from '../core/omml.js';
import {ommlToLatex} from '../core/omml-import.js';
import {eqHTML,sanitize,PAPERS} from './document.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const AR=/[؀-ۿ]/;
const tw=mm=>Math.round(mm*56.6929);
const hex=c=>{if(!c)return null;if(c.startsWith('#'))return c.slice(1,7).padEnd(6,'0');const m=c.match(/\d+/g);return m?m.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join(''):null;};
export async function docToDocx(docObj,host){const JSZip=(await import('jszip')).default,zip=new JSZip(),s=docObj.setup,R=s.dir==='rtl';
  const rels=[],media=[];let rid=10,pid=1;const numUsed=new Set();
  const addRel=(type,target)=>{const id='rId'+(rid++);rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`);return id;};
  const runProps=(st)=>{let p='';if(st.b)p+='<w:b/><w:bCs/>';if(st.i)p+='<w:i/><w:iCs/>';if(st.u)p+='<w:u w:val="single"/>';if(st.s)p+='<w:strike/>';
    if(st.color)p+=`<w:color w:val="${st.color}"/>`;if(st.hl)p+=`<w:shd w:val="clear" w:color="auto" w:fill="${st.hl}"/>`;if(st.sz)p+=`<w:sz w:val="${st.sz}"/><w:szCs w:val="${st.sz}"/>`;
    if(st.va)p+=`<w:vertAlign w:val="${st.va}"/>`;if(st.font)p+=`<w:rFonts w:ascii="${esc(st.font)}" w:hAnsi="${esc(st.font)}" w:cs="${esc(st.font)}"/>`;return p;};
  const txtRun=(text,st)=>{if(!text)return '';const ar=AR.test(text)||(st.rtl&&!/[A-Za-z]/.test(text));return `<w:r><w:rPr>${runProps(st)}${ar?'<w:rtl/>':''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;};
  async function imgRun(img,maxW){const src=img.getAttribute('src')||'';const m=src.match(/^data:image\/(png|jpe?g|gif);base64,(.+)$/);if(!m)return '';
    const ext=m[1].replace('jpeg','jpg'),name=`media/img${media.length+1}.${ext}`;zip.file('word/'+name,m[2],{base64:true});media.push(ext);const id=addRel('image',name);
    const nat=await new Promise(r=>{const im=new Image();im.onload=()=>r([im.naturalWidth,im.naturalHeight]);im.onerror=()=>r([400,300]);im.src=src;});
    const pct=parseFloat(img.style.width)||0,wpx=img.style.width.endsWith('%')?maxW*pct/100:(parseFloat(img.style.width)||Math.min(nat[0],maxW));const cx=Math.round(Math.min(wpx,maxW)*9525),cy=Math.round(cx*nat[1]/nat[0]);const n=pid++;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Picture ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="img${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;}
  const [pw,ph]=(()=>{let [w,h]=PAPERS[s.paper]||PAPERS.A4;return s.orient==='l'?[h,w]:[w,h];})(),textW=(pw-s.ml-s.mr)*96/25.4;
  // inline content of an element → runs
  async function runs(el,st,ctx){let out='';for(const n of el.childNodes){
      if(n.nodeType===3){out+=txtRun(n.data.replace(/​/g,''),st);continue;}if(n.nodeType!==1)continue;const tag=n.tagName,cs=n.style;
      if(n.classList.contains('meq')){const tex=n.dataset.tex||'',rtl=n.dataset.rtl==='1',dig=n.dataset.dig||'h';
        if(ctx.eqImages||(rtl&&ctx.arImages)){const im=n.querySelector('img');if(im)out+=await imgRun(im,textW);}else out+=toOMML(tex,{rtl,dig,visual:true,para:false});continue;}
      if(tag==='BR'){out+='<w:r><w:br/></w:r>';continue;}
      if(tag==='IMG'){out+=await imgRun(n,textW);continue;}
      const s2={...st};if(tag==='B'||tag==='STRONG'||+cs.fontWeight>=600||cs.fontWeight==='bold')s2.b=1;if(tag==='I'||tag==='EM'||cs.fontStyle==='italic')s2.i=1;
      if(tag==='U'||/underline/.test(cs.textDecoration))s2.u=1;if(tag==='S'||tag==='STRIKE'||/line-through/.test(cs.textDecoration))s2.s=1;if(tag==='SUP')s2.va='superscript';if(tag==='SUB')s2.va='subscript';
      if(cs.color)s2.color=hex(cs.color);if(cs.backgroundColor)s2.hl=hex(cs.backgroundColor);if(tag==='FONT'&&n.color)s2.color=hex(n.color);
      if(cs.fontSize){const v=parseFloat(cs.fontSize);s2.sz=Math.round((cs.fontSize.endsWith('pt')?v:v*.75)*2);}if(cs.fontFamily)s2.font=cs.fontFamily.split(',')[0].replace(/["']/g,'').trim();
      out+=await runs(n,s2,ctx);}return out;}
  const align=(el,rtl)=>{const ta=el.style.textAlign||el.getAttribute('align');if(!ta)return '';const m={right:rtl?'start':'right',left:rtl?'end':'left',center:'center',justify:'both'};return m[ta]?`<w:jc w:val="${m[ta]==='start'?'right':m[ta]==='end'?'left':m[ta]}"/>`:'';};
  const isRtl=(el,inh)=>{const d=el.getAttribute&&el.getAttribute('dir');return d?d==='rtl':inh;};
  const HSZ={H1:40,H2:32,H3:28,H4:26};
  // picture position: float right/left → that side; centred or not set → centre (in a right-to-left paragraph Word's start is the right)
  const picJc=(img,rtl)=>{const f=img.style.float;return `<w:jc w:val="${f==='right'?(rtl?'start':'right'):f==='left'?(rtl?'end':'left'):'center'}"/>`;};
  async function para(el,rtl,ctx,extra=''){const r2=isRtl(el,rtl),st={rtl:r2};if(HSZ[el.tagName]){st.b=1;st.sz=HSZ[el.tagName];st.color='0F2347';}
    const style=HSZ[el.tagName]?`<w:pStyle w:val="Heading${el.tagName[1]}"/>`:'';const lh=parseFloat(el.style.lineHeight);
    const eqOnly=el.classList&&el.classList.contains('eqline');
    // a line holding only a picture takes the picture's position (right / centre / left) in Word
    const pics=el.querySelectorAll?el.querySelectorAll('img'):[];const onlyPic=pics.length===1&&!el.textContent.trim()?pics[0]:null;
    if(eqOnly){const q=el.querySelector('.meq');if(q&&!(ctx.eqImages||(q.dataset.rtl==='1'&&ctx.arImages)))return `<w:p><w:pPr>${r2?'<w:bidi/>':''}</w:pPr>${toOMML(q.dataset.tex||'',{rtl:q.dataset.rtl==='1',dig:q.dataset.dig,visual:true,para:true})}</w:p>`;}
    if(el.classList&&el.classList.contains('aline'))extra+='<w:pBdr><w:bottom w:val="dotted" w:sz="6" w:space="1" w:color="9AA3B5"/></w:pBdr><w:spacing w:before="200" w:after="0"/>';
    return `<w:p><w:pPr>${style}${extra}${r2?'<w:bidi/>':''}${lh?`<w:spacing w:line="${Math.round(lh*240)}" w:lineRule="auto"/>`:''}${eqOnly?'<w:jc w:val="center"/>':onlyPic?picJc(onlyPic,r2):align(el,r2)}</w:pPr>${await runs(el,st,ctx)}</w:p>`;}
  async function table(el,rtl,ctx){const rows=[...el.querySelectorAll(':scope > tbody > tr, :scope > tr')],nc=Math.max(1,...rows.map(r=>r.children.length)),colW=Math.floor(tw(pw-s.ml-s.mr)/nc);
    const nb=el.classList.contains('nb');let x=`<w:tbl><w:tblPr>${rtl?'<w:bidiVisual/>':''}<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(b=>nb?`<w:${b} w:val="nil"/>`:`<w:${b} w:val="single" w:sz="6" w:space="0" w:color="8A93A8"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${Array(nc).fill(`<w:gridCol w:w="${colW}"/>`).join('')}</w:tblGrid>`;
    for(const r of rows){x+=`<w:tr>${el.classList.contains('qk')||r.classList.contains('qk')?'<w:trPr><w:cantSplit/></w:trPr>':''}`;for(const c of r.children){const th=c.tagName==='TH';const inner=[...c.childNodes].some(n=>n.nodeType===1&&/^(P|DIV|H\d|UL|OL)$/.test(n.tagName))?await blocks(c,rtl,ctx):`<w:p><w:pPr>${rtl?'<w:bidi/>':''}<w:jc w:val="center"/></w:pPr>${await runs(c,{rtl,b:th?1:0},ctx)}</w:p>`;
        x+=`<w:tc><w:tcPr><w:tcW w:w="${c.dataset.w?Math.round(colW*nc*(+c.dataset.w)/100):colW}" w:type="dxa"/>${th?'<w:shd w:val="clear" w:color="auto" w:fill="E8EEF8"/>':''}</w:tcPr>${inner||'<w:p/>'}</w:tc>`;}x+='</w:tr>';}
    return x+'</w:tbl><w:p/>';}
  const sect=(cols,cont)=>`<w:sectPr>${cont?'<w:type w:val="continuous"/>':''}<w:pgSz w:w="${tw(pw)}" w:h="${tw(ph)}"${s.orient==='l'?' w:orient="landscape"':''}/><w:pgMar w:top="${tw(s.mt)}" w:right="${tw(s.mr)}" w:bottom="${tw(s.mb)}" w:left="${tw(s.ml)}" w:header="${tw(s.mt*.35)}" w:footer="${tw(s.mb*.35)}" w:gutter="0"/>${cols>1?`<w:cols w:num="${cols}" w:space="567"/>`:''}${R?'<w:bidi/>':''}${ctxRefs}</w:sectPr>`;
  let ctxRefs='';
  async function blocks(root,rtl,ctx){let out='';for(const n of root.childNodes){
      if(n.nodeType===3){if(n.data.trim())out+=`<w:p><w:pPr>${rtl?'<w:bidi/>':''}</w:pPr>${txtRun(n.data,{rtl})}</w:p>`;continue;}if(n.nodeType!==1)continue;const tag=n.tagName,r2=isRtl(n,rtl);
      if(n.classList.contains('pb')){out+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';continue;}
      if(n.classList.contains('cols')){const c=+(n.style.columnCount||2);out+=`<w:p><w:pPr>${sect(1,true)}</w:pPr></w:p>`+await blocks(n,r2,ctx)+`<w:p><w:pPr>${sect(c,true)}</w:pPr></w:p>`;continue;}
      if(n.classList.contains('tbox')){out+=`<w:tbl><w:tblPr>${r2?'<w:bidiVisual/>':''}<w:tblW w:w="${Math.round(50*(parseFloat(n.style.width)||45))}" w:type="pct"/><w:tblBorders>${['top','left','bottom','right'].map(b=>`<w:${b} w:val="single" w:sz="8" w:space="0" w:color="C9A227"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="4000"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${await blocks(n,r2,ctx)||'<w:p/>'}</w:tc></w:tr></w:tbl><w:p/>`;continue;}
      if(tag==='TABLE'){out+=await table(n,r2,ctx);continue;}
      if(tag==='UL'||tag==='OL'){const id=tag==='OL'?2:1;numUsed.add(id);for(const li of n.children)out+=await para(li,isRtl(li,r2),ctx,`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${id}"/></w:numPr>`);continue;}
      if(tag==='HR'){out+='<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="8A93A8"/></w:pBdr></w:pPr></w:p>';continue;}
      if(tag==='IMG'){out+=`<w:p><w:pPr>${r2?'<w:bidi/>':''}${picJc(n,r2)}</w:pPr>${await imgRun(n,textW)}</w:p>`;continue;}
      if(/^(P|H1|H2|H3|H4|BLOCKQUOTE|LI)$/.test(tag)){out+=await para(n,r2,ctx);continue;}
      if(tag==='DIV'||tag==='SECTION'){const hasBlock=[...n.childNodes].some(c=>c.nodeType===1&&/^(P|DIV|H\d|UL|OL|TABLE)$/.test(c.tagName));out+=hasBlock?await blocks(n,r2,ctx):await para(n,r2,ctx);continue;}
      out+=`<w:p><w:pPr>${r2?'<w:bidi/>':''}</w:pPr>${await runs({childNodes:[n]},{rtl:r2},ctx)}</w:p>`;}
    return out;}
  // header / footer with live page numbers
  const hfRun=(text,center)=>{const parts=String(text||'').split(/(\{page\}|\{pages\})/);return `<w:p><w:pPr>${R?'<w:bidi/>':''}<w:jc w:val="center"/></w:pPr>${parts.map(p=>p==='{page}'?'<w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple>':p==='{pages}'?'<w:fldSimple w:instr="NUMPAGES"><w:r><w:t>1</w:t></w:r></w:fldSimple>':p?txtRun(p.replace(/\{date\}/g,new Date().toLocaleDateString(R?'ar-KW':'en-GB')).replace(/\{title\}/g,docObj.title||''),{rtl:R,color:'5D6885',sz:18}):'').join('')}</w:p>`;};
  const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  if(s.header){const id=addRel('header','header1.xml');ctxRefs+=`<w:headerReference w:type="default" r:id="${id}"/>`;zip.file('word/header1.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${hfRun(s.header)}</w:hdr>`);}
  if(s.pnum&&s.footer){const id=addRel('footer','footer1.xml');ctxRefs+=`<w:footerReference w:type="default" r:id="${id}"/>`;zip.file('word/footer1.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>${hfRun(s.footer)}</w:ftr>`);}
  const ctx={eqImages:docObj.wordEq==='image',arImages:docObj.wordAr==='image'};
  const bodyXml=await blocks(host,R,ctx);
  addRel('styles','styles.xml');addRel('numbering','numbering.xml');
  zip.file('word/document.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${bodyXml}${sect(1,false)}</w:body></w:document>`);
  const font=s.font==='IBM Plex Sans Arabic'?'Arial':s.font;
  zip.file('word/styles.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/><w:sz w:val="${Math.round(s.size*1.5)}"/><w:szCs w:val="${Math.round(s.size*1.5)}"/><w:lang w:val="en-US" w:bidi="ar-KW"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
    <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${[1,2,3,4].map(i=>`<w:style w:type="paragraph" w:styleId="Heading${i}"><w:name w:val="heading ${i}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${i-1}"/></w:pPr><w:rPr><w:b/><w:bCs/><w:color w:val="0F2347"/><w:sz w:val="${[40,32,28,26][i-1]}"/><w:szCs w:val="${[40,32,28,26][i-1]}"/></w:rPr></w:style>`).join('')}</w:styles>`);
  zip.file('word/numbering.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${R&&s.dig==='h'?'hindiNumbers':'decimal'}"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`);
  zip.file('word/_rels/document.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
  zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>${s.header?'<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>':''}${s.pnum&&s.footer?'<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>':''}</Types>`);
  return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});}
/* ---------- import ---------- */
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',MN='http://schemas.openxmlformats.org/officeDocument/2006/math',RN='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const wv=(el,name)=>{const c=[...el.childNodes].find(n=>n.localName===name);return c?(c.getAttributeNS(W,'val')??c.getAttribute('w:val')??''):null;};
export async function docxToHtml(file){const JSZip=(await import('jszip')).default,z=await JSZip.loadAsync(file),xml=await z.file('word/document.xml').async('string'),P=new DOMParser();
  const d=P.parseFromString(xml,'application/xml'),relsF=z.file('word/_rels/document.xml.rels'),rels={};
  if(relsF){const rd=P.parseFromString(await relsF.async('string'),'application/xml');for(const r of rd.getElementsByTagName('Relationship'))rels[r.getAttribute('Id')]=r.getAttribute('Target');}
  const imgs={};for(const [id,tg] of Object.entries(rels)){if(/^media\//.test(tg)&&z.file('word/'+tg)){const ext=tg.split('.').pop().toLowerCase().replace('jpg','jpeg');imgs[id]=`data:image/${ext};base64,`+await z.file('word/'+tg).async('base64');}}
  let rtlDoc=false;
  const runHtml=r=>{const pr=[...r.childNodes].find(n=>n.localName==='rPr');let s='';
    for(const n of r.childNodes){if(n.localName==='t')s+=esc(n.textContent);else if(n.localName==='br')s+=n.getAttributeNS(W,'type')==='page'?'\u0000PB\u0000':'<br>';else if(n.localName==='tab')s+='&emsp;';
      else if(n.localName==='drawing'){const b=n.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main','blip')[0];const id=b&&(b.getAttributeNS(RN,'embed')||b.getAttribute('r:embed'));if(id&&imgs[id])s+=`<img class="dimg" src="${imgs[id]}" style="width:60%" alt="">`;}}
    if(!pr||!s)return s;const st=[];const col=wv(pr,'color');if(col&&col!=='auto')st.push('color:#'+col);const sz=wv(pr,'sz');if(sz)st.push(`font-size:${+sz/2}pt`);
    if(wv(pr,'b')!==null&&wv(pr,'b')!=='0')s=`<b>${s}</b>`;if(wv(pr,'i')!==null&&wv(pr,'i')!=='0')s=`<i>${s}</i>`;if(wv(pr,'u')&&wv(pr,'u')!=='none')s=`<u>${s}</u>`;
    const va=wv(pr,'vertAlign');if(va==='superscript')s=`<sup>${s}</sup>`;if(va==='subscript')s=`<sub>${s}</sub>`;return st.length?`<span style="${st.join(';')}">${s}</span>`:s;};
  const inline=p=>{let h='';for(const n of p.childNodes){const ln=n.localName;
      if(ln==='r')h+=runHtml(n);else if(ln==='hyperlink'||ln==='ins'||ln==='smartTag'||ln==='fldSimple')h+=inline(n);
      else if(ln==='oMath'&&n.namespaceURI===MN){const q=ommlToLatex(n);if(q.tex)h+=eqHTML(q.tex,q.rtl,'h','inline');}
      else if(ln==='oMathPara'){const q=ommlToLatex(n);if(q.tex)h+='\u0000EQ\u0000'+eqHTML(q.tex,q.rtl,'h','block');}}return h;};
  let out='',listTag=null;
  const closeList=()=>{if(listTag){out+=`</${listTag}>`;listTag=null;}};
  const paraHtml=p=>{const pr=[...p.childNodes].find(n=>n.localName==='pPr');let tag='p',attrs='';
    if(pr){const st=wv(pr,'pStyle')||'';const m=st.match(/heading\s?(\d)|Heading(\d)|^(\d)$/i);if(/^(Heading|heading)/.test(st)&&m)tag='h'+Math.min(3,+(m[1]||m[2]||1));if(/^Title$/i.test(st))tag='h1';
      if([...pr.childNodes].some(n=>n.localName==='bidi')){attrs+=' dir="rtl"';rtlDoc=true;}const jc=wv(pr,'jc');if(jc){const a={center:'center',both:'justify',right:'right',left:'left',start:'',end:''}[jc];if(a)attrs+=` style="text-align:${a}"`;}}
    let inner=inline(p);if(inner.includes('\u0000EQ\u0000')){return {tag:'p',html:`<p class="eqline">${inner.split('\u0000EQ\u0000').join('')}</p>`};}
    const parts=inner.split('\u0000PB\u0000');let h=parts.map((x,i)=>`<${tag}${attrs}>${x||'<br>'}</${tag}>`).join('<div class="pb" contenteditable="false"></div>');
    const num=pr&&[...pr.childNodes].find(n=>n.localName==='numPr');return {tag,html:h,list:!!num,inner,attrs};};
  const tableHtml=tbl=>{let h='<table class="dt"><tbody>';for(const tr of [...tbl.childNodes].filter(n=>n.localName==='tr')){h+='<tr>';for(const tc of [...tr.childNodes].filter(n=>n.localName==='tc'))h+=`<td>${[...tc.childNodes].filter(n=>n.localName==='p').map(p=>inline(p)).join('<br>')||'<br>'}</td>`;h+='</tr>';}return h+'</tbody></table>';};
  const bodyEl=d.getElementsByTagNameNS(W,'body')[0];
  for(const n of bodyEl.childNodes){if(n.localName==='p'){const r=paraHtml(n);if(r.list){if(!listTag){listTag='ol';out+='<ol>';}out+=`<li${r.attrs}>${r.inner||'<br>'}</li>`;}else{closeList();out+=r.html;}}
    else if(n.localName==='tbl'){closeList();out+=tableHtml(n);}}
  closeList();
  const sp=bodyEl.getElementsByTagNameNS(W,'pgSz')[0],mar=bodyEl.getElementsByTagNameNS(W,'pgMar')[0],setup={};
  if(sp){const w=+(sp.getAttributeNS(W,'w')||sp.getAttribute('w:w'))/56.6929,h=+(sp.getAttributeNS(W,'h')||sp.getAttribute('w:h'))/56.6929;setup.orient=w>h?'l':'p';const [a,b]=w>h?[h,w]:[w,h];
    let best='A4',bd=1e9;for(const [k,[x,y]] of Object.entries(PAPERS)){const dd=Math.abs(x-a)+Math.abs(y-b);if(dd<bd){bd=dd;best=k;}}setup.paper=best;}
  if(mar){const g=k=>+(mar.getAttributeNS(W,k)||mar.getAttribute('w:'+k)||0)/56.6929;setup.mt=Math.round(g('top'));setup.mb=Math.round(g('bottom'));setup.ml=Math.round(g('left'));setup.mr=Math.round(g('right'));}
  setup.dir=rtlDoc?'rtl':'ltr';
  return {html:sanitize(out||'<p><br></p>'),setup};}
