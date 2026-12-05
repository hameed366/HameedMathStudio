/* System Diagnostics: checks that run in the browser (storage, data, libraries, equation engine, exports, labs, browser
   features), an error log of uncaught errors, a downloadable report, and a safe Repair & Recover that backs up first.
   Nothing here changes the app's code; repairs only touch the user's local data and settings. */
import {store,idb} from './store.js';
import {mParse,MED} from './engine.js';
import {toOMML} from './omml.js';
import {toMathML,mathmlToLatex} from './mathml.js';
import {eqPng,eqSvg} from './render.js';
export const VERSION='1.6.0';
const LOG='hms-errlog',MAX=100;
// uncaught errors and rejected promises are kept (last 100) so they show up in the report
export function installErrorLog(){const push=(kind,msg,where)=>{try{const l=store.get(LOG,[]);l.push({t:new Date().toISOString(),kind,msg:String(msg).slice(0,400),where:String(where||'').slice(0,200)});
    while(l.length>MAX)l.shift();localStorage.setItem(LOG,JSON.stringify(l));}catch(e){}};
  addEventListener('error',e=>push('error',e.message,(e.filename||'')+':'+(e.lineno||'')));
  addEventListener('unhandledrejection',e=>push('promise',e.reason&&(e.reason.stack||e.reason.message)||e.reason,''));
  return push;}
export const errorLog=()=>store.get(LOG,[]);
export const clearErrorLog=()=>{try{localStorage.removeItem(LOG);}catch(e){}};
const SAMPLES=[['\\frac{a}{b} + 2\\frac{1}{2}',0],['x^{2} + \\sqrt[3]{x}',0],['\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}',0],['\\lim_{x \\to 0} \\frac{\\sin x}{x}',0],
  ['\\int_{0}^{1} x \\,dx',0],['\\left\\vert -3 \\right\\vert \\le 5',0],['0.\\overline{3}',0],['\\vec{AB} \\perp \\overline{CD}',0],['\\text{جا} س + \\frac{د}{دس}',1],['\\sum_{n=1}^{\\infty} \\frac{1}{n^{2}}',0]];
function walk(n,f){if(!n||typeof n!=='object')return;f(n);for(const v of Object.values(n))if(v&&typeof v==='object')Array.isArray(v)?v.forEach(x=>walk(x,f)):walk(v,f);}
const xmlOK=s=>{const d=new DOMParser().parseFromString(s,'application/xml');return !d.getElementsByTagName('parsererror').length;};
// each check returns [status, detail]; status: pass | warn | fail
export async function runDiagnostics(api={},onProgress){const out=[];const add=(group,name,status,detail='')=>{out.push({group,name,status,detail:String(detail)});onProgress&&onProgress(out);};
  const safe=async(group,name,fn)=>{try{const r=await fn();add(group,name,r[0],r[1]);}catch(e){add(group,name,'fail',e&&e.message||e);}};
  // browser
  const feats=[['IndexedDB',()=>!!window.indexedDB],['localStorage',()=>!!window.localStorage],['FontFace',()=>!!window.FontFace],['Canvas 2D',()=>!!document.createElement('canvas').getContext('2d')],
    ['Blob / download',()=>!!(window.Blob&&URL.createObjectURL)],['DOMParser',()=>!!window.DOMParser],['ResizeObserver',()=>!!window.ResizeObserver],['Service worker',()=>'serviceWorker' in navigator],['Clipboard',()=>!!(navigator.clipboard)]];
  for(const [n,f] of feats)await safe('browser',n,()=>{const ok=f();return [ok?'pass':(n==='Service worker'||n==='Clipboard'?'warn':'fail'),ok?'':'not available'];});
  add('browser','User agent','pass',navigator.userAgent);
  // storage
  await safe('storage','localStorage read/write',()=>{const k='hms-diag-test',v=String(Date.now());localStorage.setItem(k,v);const ok=localStorage.getItem(k)===v;localStorage.removeItem(k);return [ok?'pass':'fail',''];});
  await safe('storage','Settings are valid JSON',()=>{const bad=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k.startsWith('hms-'))continue;try{JSON.parse(localStorage.getItem(k));}catch(e){bad.push(k);}}return [bad.length?'fail':'pass',bad.length?'damaged: '+bad.join(', '):''];});
  await safe('storage','Space used',async()=>{let bytes=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);bytes+=(k.length+(localStorage.getItem(k)||'').length)*2;}
    let q='';if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();q=` · device storage ${Math.round((e.usage||0)/1048576)} MB of ${Math.round((e.quota||0)/1048576)} MB`;
      if(e.quota&&e.usage/e.quota>.9)return ['warn',`local settings ${Math.round(bytes/1024)} KB${q} — nearly full`];}
    return [bytes>4.5*1048576?'warn':'pass',`local settings ${Math.round(bytes/1024)} KB${q}`];});
  await safe('storage','IndexedDB read/write',async()=>{const rec={id:'__diag__',type:'essay',stem:'diag'};const w=await idb.put('bank',rec);const r=await idb.get('bank','__diag__');await idb.del('bank','__diag__');return [w&&r&&r.stem==='diag'?'pass':'fail',''];});
  // data integrity
  await safe('data','Projects',async()=>{const ps=await idb.all('projects');const bad=ps.filter(p=>!p||!p.id||(typeof p.eq!=='object'&&typeof p.doc!=='object'));return [bad.length?'warn':'pass',`${ps.length} saved${bad.length?`, ${bad.length} incomplete`:''}`];});
  await safe('data','Question bank',async()=>{const qs=await idb.all('bank');const bad=qs.filter(q=>!q||!q.id||typeof q.stem!=='string'||!q.type);return [bad.length?'warn':'pass',`${qs.length} questions${bad.length?`, ${bad.length} damaged`:''}`];});
  await safe('data','Exam refers only to existing questions',async()=>{const ex=store.get('hms-exam',null);if(!ex||!ex.sections)return ['pass','no exam'];const ids=new Set((await idb.all('bank')).map(q=>q.id));
    const miss=ex.sections.flatMap(s=>s.qids||[]).filter(id=>!ids.has(id));return [miss.length?'warn':'pass',miss.length?`${miss.length} missing questions (Repair removes them)`:''];});
  await safe('data','Document',()=>{const d=store.get('hms-doc',null);return [!d||typeof d.html==='string'?'pass':'fail',d?`${Math.round((d.html||'').length/1024)} KB`:'empty'];});
  // libraries (loaded on demand)
  const libs=[['JSZip (Word files)',()=>import('jszip')],['jsPDF (PDF)',()=>import('jspdf')],['html2canvas (PDF pages)',()=>import('html2canvas')],['pdf.js (PDF import)',()=>import('pdfjs-dist/legacy/build/pdf.mjs')],['opentype.js (fonts)',()=>import('opentype.js')]];
  for(const [n,f] of libs)await safe('libraries',n,async()=>{await f();return ['pass','loaded'];});
  // equation engine
  await safe('engine','Parse and lay out sample equations',()=>{const c=document.createElement('canvas').getContext('2d');let raw=0;
    for(const [t,ar] of SAMPLES){const tree=mParse(t);walk(tree,n=>{if(typeof n.v==='string'&&(n.t==='sym'||n.t==='txt')&&n.v.includes('\\'))raw++;});api.layout&&api.layout(t,20,c,!!ar);}
    return [raw?'fail':'pass',`${SAMPLES.length} samples${raw?`, ${raw} unparsed commands`:''}`];});
  await safe('engine','Word equations (OMML) are well-formed',()=>{const ns='xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const bad=SAMPLES.filter(([t,ar])=>!xmlOK(`<r ${ns}>${toOMML(t,{rtl:!!ar,dig:ar?'h':'w',visual:true})}</r>`));return [bad.length?'fail':'pass',bad.map(b=>b[0]).join(' ; ')];});
  await safe('engine','MathML export and import',()=>{const bad=SAMPLES.filter(([t,ar])=>{const m=toMathML(t,{rtl:!!ar});if(!xmlOK(m))return true;const back=mathmlToLatex(m);return !back||!back.tex;});return [bad.length?'fail':'pass',bad.map(b=>b[0]).join(' ; ')];});
  await safe('engine','Arabic layout rules',()=>{const f=MED.form;return ['pass',`comparison signs ${f.rel?'mirrored':'as is'}, arrows ${f.arr?'mirrored':'as is'}, integral ${f.int?'mirrored':'as is'}, radical ${f.root?'mirrored':'as is'}`];});
  // exports produce real files
  await safe('export','PNG',async()=>{const b=(await eqPng({tex:'\\frac{1}{2} + س',rtl:true,dig:'h'},{pt:16,dpi:150,bg:'#ffffff',color:'#000'})).blob;const h=new Uint8Array(await b.slice(0,8).arrayBuffer());return [h[1]===0x50&&h[2]===0x4e&&h[3]===0x47?'pass':'fail',`${b.size} bytes`];});
  await safe('export','SVG',()=>{const s=eqSvg({tex:'\\sqrt{2} + x^{2}',rtl:false,dig:'w'},{pt:16,color:'#000'});return [xmlOK(s)?'pass':'fail',`${s.length} characters`];});
  await safe('export','Word (DOCX)',async()=>{if(!api.docx)return ['warn','not checked'];const blob=await api.docx();const JSZip=(await import('jszip')).default,z=await JSZip.loadAsync(blob),x=await z.file('word/document.xml').async('string');
    return [x.includes('<m:oMath')&&xmlOK(x)?'pass':'fail',`${blob.size} bytes, editable equations ${x.includes('<m:oMath')?'present':'missing'}`];});
  await safe('export','PDF',async()=>{const {jsPDF}=await import('jspdf');const d=new jsPDF();d.text('Hameed Math Studio',10,10);const b=d.output('arraybuffer');const h=new TextDecoder().decode(new Uint8Array(b).slice(0,4));return [h==='%PDF'?'pass':'fail',`${b.byteLength} bytes`];});
  // labs give known answers
  await safe('labs','Solids: cube of edge 2 has volume 8',()=>{const v=api.cubeVolume?api.cubeVolume(2):NaN;return [Math.abs(v-8)<1e-9?'pass':'fail',String(v)];});
  await safe('labs','Statistics: median of 3 7 7 2 9 4 7 is 7',()=>{const m=api.median?api.median([3,7,7,2,9,4,7]):NaN;return [m===7?'pass':'fail',String(m)];});
  await safe('labs','Graphs: zeros of x² − 4 are ±2',()=>{const z=(api.zeros?api.zeros('x^2-4',-5,5):[]).map(p=>Array.isArray(p)?p[0]:p);return [z.length===2&&z.some(v=>Math.abs(v+2)<1e-6)&&z.some(v=>Math.abs(v-2)<1e-6)?'pass':'fail',z.map(v=>v.toFixed(4)).join(', ')];});
  // fonts
  await safe('fonts','Built-in fonts',async()=>{const fs=['Amiri','IBM Plex Sans Arabic','Readex Pro','Arapey'];const r=await Promise.all(fs.map(f=>document.fonts.load(`20px "${f}"`,'اa').then(x=>x.length>0)));const miss=fs.filter((f,i)=>!r[i]);return [miss.length?'warn':'pass',miss.length?'not loaded: '+miss.join(', '):fs.join(', ')];});
  await safe('fonts','Your fonts on this device',async()=>{const fs=await idb.all('fonts');return ['pass',fs.length?fs.map(f=>f.name).join(', '):'none'];});
  // errors since the last check
  const log=errorLog();add('errors','Uncaught errors recorded',log.length?'warn':'pass',log.length?`${log.length} — latest: ${log[log.length-1].msg}`:'none');
  add('app','Version','pass',VERSION);
  return out;}
export function reportText(results){const ln=[`Hameed Math Studio Pro — diagnostics ${VERSION} — ${new Date().toISOString()}`,navigator.userAgent,''];
  for(const r of results)ln.push(`[${r.status.toUpperCase()}] ${r.group} · ${r.name}${r.detail?' — '+r.detail:''}`);
  const log=errorLog();if(log.length){ln.push('','Error log:');for(const e of log)ln.push(`${e.t} ${e.kind}: ${e.msg} ${e.where}`);}
  const c={pass:0,warn:0,fail:0};results.forEach(r=>c[r.status]++);ln.push('',`pass ${c.pass} · warn ${c.warn} · fail ${c.fail}`);return ln.join('\n');}
// full backup of the user's local data (settings, projects, bank, exam, document; font files listed by name)
export async function backup(){const ls={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('hms-'))ls[k]=localStorage.getItem(k);}
  return {format:'hms-backup',version:VERSION,date:new Date().toISOString(),localStorage:ls,projects:await idb.all('projects'),bank:await idb.all('bank'),fonts:(await idb.all('fonts')).map(f=>({name:f.name,kind:f.kind}))};}
// safe repairs only: damaged settings removed, missing references dropped, stale offline copy cleared
export async function repair(){const done=[];
  for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(!k||!k.startsWith('hms-'))continue;try{JSON.parse(localStorage.getItem(k));}catch(e){localStorage.removeItem(k);done.push(`removed damaged setting ${k}`);}}
  const ui=store.get('hms-ui',null);if(ui&&(typeof ui!=='object'||Array.isArray(ui))){localStorage.removeItem('hms-ui');done.push('reset interface settings');}
  const ex=store.get('hms-exam',null);if(ex&&ex.sections){const ids=new Set((await idb.all('bank')).map(q=>q.id));let n=0;for(const s of ex.sections){const before=(s.qids||[]).length;s.qids=(s.qids||[]).filter(id=>ids.has(id));n+=before-s.qids.length;}
    if(n){store.set('hms-exam',ex);done.push(`removed ${n} missing questions from the exam`);}}
  for(const q of await idb.all('bank'))if(!q||typeof q.stem!=='string'||!q.type){await idb.del('bank',q&&q.id);done.push('removed a damaged question');}
  try{if('caches' in window){for(const k of await caches.keys()){await caches.delete(k);done.push(`cleared offline copy ${k}`);}}}catch(e){}
  // ask the offline copy to refresh itself (not available on a local file or in some browsers — then there is nothing to refresh)
  try{if(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations){for(const r of await navigator.serviceWorker.getRegistrations())await r.update().catch(()=>{});}}catch(e){}
  clearErrorLog();done.push('cleared the error log');return done;}
