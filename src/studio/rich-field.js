/* A text field where equations sit inline, drawn as they will print. Stored as text with $…$ around each equation,
   but the teacher never sees or types those signs: ∑ opens the equation popup, and tapping an equation edits it. */
import {thumb} from '../core/render.js';
import {openEqPopup} from '../editor/eq-popup.js';
function chip(tex,rtl){const s=document.createElement('span');s.className='mq';s.contentEditable='false';s.dataset.tex=tex;const c=document.createElement('canvas');
  thumb(c,tex,rtl,{fs:17,maxW:420,minW:14,minH:22,dig:rtl?'h':'w',bg:'rgba(0,0,0,0)',pad:2});const im=new Image();im.src=c.toDataURL('image/png');im.style.height=c.style.height;im.alt=tex;im.draggable=false;s.appendChild(im);return s;}
export function setValue(el,str,rtl){el.replaceChildren();String(str||'').split(/\$([^$]*)\$/).forEach((p,i)=>{if(i%2){if(p.trim())el.appendChild(chip(p.trim(),rtl));return;}
  p.split('\n').forEach((line,j)=>{if(j)el.appendChild(document.createElement('br'));if(line)el.appendChild(document.createTextNode(line));});});}
export function getValue(el){let out='';const walk=n=>{for(const c of n.childNodes){if(c.nodeType===3)out+=c.nodeValue.replace(/[​ ]/g,m=>m===' '?' ':'');
    else if(c.classList&&c.classList.contains('mq'))out+=`$${c.dataset.tex}$`;else if(c.nodeName==='BR')out+='\n';
    else if(/^(DIV|P)$/.test(c.nodeName)){if(out&&!out.endsWith('\n'))out+='\n';walk(c);}else walk(c);}};walk(el);return out.replace(/\n+$/,'');}
export function initRich(el,value,{rtl,multi=false,onInput}={}){el.contentEditable='true';el.classList.add('rf');setValue(el,value,rtl);let saved=null;
  const keep=()=>{const s=getSelection();if(s.rangeCount&&el.contains(s.getRangeAt(0).startContainer))saved=s.getRangeAt(0).cloneRange();};
  el.addEventListener('keyup',keep);el.addEventListener('mouseup',keep);el.addEventListener('input',()=>{keep();onInput&&onInput();});el.addEventListener('blur',keep);
  el.addEventListener('keydown',e=>{if(e.key==='Enter'&&!multi){e.preventDefault();}});
  // B-52: an empty paste is not cancelled; real content is always inserted as plain text
  el.addEventListener('paste',e=>{const cd=e.clipboardData;if(!cd||!cd.types||!cd.types.length)return;e.preventDefault();const t=(cd.getData('text/plain')||'').replace(/\r/g,'');insertNodes(multi?t:t.replace(/\n/g,' '));});
  // tapping an equation opens it for editing
  el.addEventListener('click',e=>{const m=e.target.closest('.mq');if(!m||!el.contains(m))return;e.preventDefault();openEqPopup(m.dataset.tex,v=>{if(v)m.replaceWith(chip(v,rtl));else m.remove();onInput&&onInput();},{rtl});});
  function insertNodes(content){el.focus();const s=getSelection();let r=saved&&el.contains(saved.startContainer)?saved:null;if(!r){r=document.createRange();r.selectNodeContents(el);r.collapse(false);}
    s.removeAllRanges();s.addRange(r);r.deleteContents();const frag=document.createDocumentFragment();
    if(typeof content==='string'){const tmp=document.createElement('div');setValue(tmp,content,rtl);while(tmp.firstChild)frag.appendChild(tmp.firstChild);}else frag.appendChild(content);
    const last=frag.lastChild,sp=document.createTextNode(' ');r.insertNode(frag);if(last&&last.parentNode){last.after(sp);r.setStartAfter(sp);r.collapse(true);s.removeAllRanges();s.addRange(r);saved=r.cloneRange();}onInput&&onInput();}
  return {insertEquation(){keep();openEqPopup('',v=>{if(v)insertNodes(chip(v,rtl));},{rtl});},get value(){return getValue(el).replace(/[ \t]+$/,'').replace(/^[ \t]+/,'');},set value(v){setValue(el,v,rtl);}};}
