/* Test studio: question bank, exam builder, preview and export (student copy, solved copy, answer key, table of specifications). */
import * as M from './model.js';
import {examDoc,questionPreview,sectionTitle,VER_AR,VER_EN,marksWord,ctxOf,rich} from './render.js';
import {store,idb} from '../core/store.js';
import {lang} from '../i18n.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tx=(a,e)=>lang==='ar'?a:e;
const hd=v=>lang==='ar'?String(v).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]).replace('.','٫'):String(v);
const typeName=t=>{const x=M.TYPES.find(y=>y[0]===t);return x?tx(x[1],x[2]):t;},levelName=l=>{const x=M.LEVELS.find(y=>y[0]===l);return x?tx(x[1],x[2]):l;};
let api={},bank=[],exam=null,ui={tab:'bank',f:{q:'',unit:'',lesson:'',type:'',level:'',fav:false},copy:'student',v:0},prevT=0;
export const getExam=()=>JSON.parse(JSON.stringify(exam));
export function setExam(e){exam=e&&e.sections?{...M.newExam(),...JSON.parse(JSON.stringify(e)),header:{...M.newExam().header,...(e.header||{})}}:M.newExam();renderExam();schedulePreview();}
export const getBank=()=>bank;
const saveExam=()=>{store.set('hms-exam',exam);api.onChange&&api.onChange();};
async function saveQ(q){const i=bank.findIndex(x=>x.id===q.id);if(i>=0)bank[i]=q;else bank.push(q);await idb.put('bank',q);}
async function delQ(id){bank=bank.filter(q=>q.id!==id);await idb.del('bank',id);for(const s of exam.sections)s.qids=s.qids.filter(x=>x!==id);saveExam();}
/* ---------- bank pane ---------- */
function filtered(){const f=ui.f,qq=M.normText(f.q);return bank.filter(q=>(!f.unit||q.unit===f.unit)&&(!f.lesson||q.lesson===f.lesson)&&(!f.type||q.type===f.type)&&(!f.level||q.level===f.level)&&(!f.fav||q.fav)&&(!qq||M.normText(q.stem+' '+q.unit+' '+q.lesson).includes(qq)))
  .sort((a,b)=>a.unit.localeCompare(b.unit,'ar',{numeric:true})||a.lesson.localeCompare(b.lesson,'ar',{numeric:true})||a.created-b.created);}
const units=()=>[...new Set(bank.map(q=>q.unit).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar',{numeric:true}));
const lessons=u=>[...new Set(bank.filter(q=>!u||q.unit===u).map(q=>q.lesson).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar',{numeric:true}));
const SUP={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','-':'⁻','n':'ⁿ'};
// readable one-line form of the math for lists (the pages and previews use the real typesetter)
export function texLine(t){let s=String(t);for(let i=0;i<4;i++)s=s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g,'($1)/($2)').replace(/\\sqrt\{([^{}]*)\}/g,'√($1)');
  return s.replace(/\^\{([^{}]*)\}/g,(m,e)=>/^[0-9n-]+$/.test(e)?[...e].map(c=>SUP[c]).join(''):'^('+e+')').replace(/\^([0-9])/g,(m,e)=>SUP[e]).replace(/_\{([^{}]*)\}/g,'_$1')
    .replace(/\\times/g,'×').replace(/\\div/g,'÷').replace(/\\pi/g,'π').replace(/\\cdot/g,'·').replace(/\\le(q)?/g,'≤').replace(/\\ge(q)?/g,'≥').replace(/\\ne(q)?/g,'≠').replace(/\\pm/g,'±').replace(/\\degree/g,'°')
    .replace(/\\(left|right)/g,'').replace(/\\text\{([^{}]*)\}/g,'$1').replace(/\\[a-zA-Z]+/g,'').replace(/[{}]/g,'').replace(/\s+/g,' ').trim();}
const plain=s=>String(s||'').replace(/\$([^$]*)\$/g,(m,t)=>' '+texLine(t)+' ').replace(/\s+/g,' ').trim();
export function renderBank(){const B=$('#spBank');if(!B)return;const f=ui.f,list=filtered(),inExam=new Set(exam.sections.flatMap(s=>s.qids));
  const sel=(id,val,opts,all)=>`<select id="${id}" class="rsel"><option value="">${all}</option>${opts.map(([v,l])=>`<option value="${esc(v)}"${v===val?' selected':''}>${esc(l)}</option>`).join('')}</select>`;
  B.innerHTML=`<div class="sphead"><b>${tx('بنك الأسئلة','Question bank')}</b><span class="badge">${hd(bank.length)}</span><span style="flex:1"></span>
     <button class="btn sm pri" id="qNew">＋ ${tx('سؤال','Question')}</button><button class="btn sm" id="qImp">${tx('استيراد','Import')}</button><button class="btn sm" id="qMore" aria-label="${tx('المزيد','More')}">⋯</button></div>
   <div class="sfilters"><input id="fQ" type="search" dir="auto" placeholder="${tx('بحث في الأسئلة','Search questions')}" value="${esc(f.q)}">
     ${sel('fUnit',f.unit,units().map(u=>[u,u]),tx('كل الوحدات','All units'))}${sel('fLesson',f.lesson,lessons(f.unit).map(u=>[u,u]),tx('كل الدروس','All lessons'))}
     ${sel('fType',f.type,M.TYPES.map(t=>[t[0],tx(t[1],t[2])]),tx('كل الأنواع','All types'))}${sel('fLevel',f.level,M.LEVELS.map(t=>[t[0],tx(t[1],t[2])]),tx('كل المستويات','All levels'))}
     <label class="chk"><input type="checkbox" id="fFav" ${f.fav?'checked':''}>★ ${tx('المفضلة','Favourites')}</label></div>
   <div class="slist">${list.length?list.map(q=>`<div class="qcard${inExam.has(q.id)?' in':''}" data-id="${q.id}">
       <div class="qmeta"><span class="tag">${esc(typeName(q.type))}</span>${q.unit?`<span>${esc(q.unit)}</span>`:''}${q.lesson?`<span>· ${esc(q.lesson)}</span>`:''}<span>· ${esc(levelName(q.level))}</span><span>· ${esc(marksWord(q.marks,ctxOf({dir:lang==='ar'?'rtl':'ltr'})))}</span>${q.used.length?`<span class="used">· ${tx('استُخدم','used')} ${hd(q.used.length)}</span>`:''}</div>
       <div class="qtext qrich" dir="${lang==='ar'?'rtl':'ltr'}">${q.stem.length>400?esc(plain(q.stem).slice(0,220))+'…':rich(q.stem,ctxOf({dir:lang==='ar'?'rtl':'ltr'}))||'—'}${q.fig?' 🖼':''}</div>
       <div class="qacts"><button class="ib sm" data-fav="${q.id}" title="${tx('مفضلة','Favourite')}">${q.fav?'★':'☆'}</button><button class="ib sm" data-edit="${q.id}" title="${tx('تعديل','Edit')}">✎</button><button class="ib sm" data-dup="${q.id}" title="${tx('نسخ','Duplicate')}">⧉</button><button class="ib sm" data-del="${q.id}" title="${tx('حذف','Delete')}">🗑</button>
         <span style="flex:1"></span>${inExam.has(q.id)?`<span class="note">${tx('في الاختبار','In the exam')} ✓</span>`:`<button class="btn sm" data-add="${q.id}">${tx('أضف للاختبار','Add to exam')}</button>`}</div></div>`).join('')
     :`<div class="empty"><p>${bank.length?tx('لا توجد أسئلة مطابقة.','No matching questions.'):tx('البنك فارغ. أضف أسئلتك، أو استوردها من ملف Word أو CSV أو JSON، أو انقلها من ورقة العمل.','The bank is empty. Add questions, import a Word, CSV or JSON file, or bring them from the worksheet.')}</p>
       ${bank.length?'':`<button class="btn sm" id="qSamples">${tx('إضافة أمثلة توضيحية','Add example questions')}</button>`}</div>`}</div>`;
  api.renderEq(B.querySelector('.slist'));
  const on=(id,ev,fn)=>{const e=$('#'+id);if(e)e[ev]=fn;};
  on('qNew','onclick',()=>openEditor(M.newQ('mcq',{unit:f.unit,lesson:f.lesson})));on('qImp','onclick',()=>$('#bankFile').click());on('qMore','onclick',e=>moreMenu(e.currentTarget));on('qSamples','onclick',addSamples);
  on('fQ','oninput',e=>{ui.f.q=e.target.value;clearTimeout(prevT);prevT=setTimeout(()=>{renderBank();const i=$('#fQ');i.focus();i.setSelectionRange(i.value.length,i.value.length);},250);});
  on('fUnit','onchange',e=>{ui.f.unit=e.target.value;ui.f.lesson='';renderBank();});on('fLesson','onchange',e=>{ui.f.lesson=e.target.value;renderBank();});
  on('fType','onchange',e=>{ui.f.type=e.target.value;renderBank();});on('fLevel','onchange',e=>{ui.f.level=e.target.value;renderBank();});on('fFav','onchange',e=>{ui.f.fav=e.target.checked;renderBank();});
  B.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const q=bank.find(x=>x.id===b.dataset.add);addQuestion(q);});
  B.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openEditor(JSON.parse(JSON.stringify(bank.find(x=>x.id===b.dataset.edit)))));
  B.querySelectorAll('[data-dup]').forEach(b=>b.onclick=async()=>{const q=bank.find(x=>x.id===b.dataset.dup);await saveQ(M.normQ({...JSON.parse(JSON.stringify(q)),id:M.uid(),used:[],created:Date.now()}));renderBank();});
  B.querySelectorAll('[data-fav]').forEach(b=>b.onclick=async()=>{const q=bank.find(x=>x.id===b.dataset.fav);q.fav=!q.fav;await saveQ(q);renderBank();});
  B.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(!confirm(tx('حذف هذا السؤال من البنك؟','Delete this question from the bank?')))return;await delQ(b.dataset.del);renderBank();renderExam();schedulePreview();});}
// a question goes to the section of its type (made if missing), so the exam is grouped like the textbook exams
function addQuestion(q){if(!q)return;let i=exam.sections.findIndex(s=>s.type===q.type);if(i<0){exam.sections.push({title:'',type:q.type,qids:[]});i=exam.sections.length-1;}
  if(!M.addToExam(exam,q.id,i)){api.toast(tx('السؤال موجود في الاختبار','Already in the exam'));return;}saveExam();renderBank();renderExam();schedulePreview();api.toast(tx('أُضيف إلى الاختبار','Added to the exam'));}
function moreMenu(btn){closePop();const P=document.createElement('div');P.className='spop';const r=btn.getBoundingClientRect();P.style.top=r.bottom+4+'px';
  const items=[['exp',tx('تصدير البنك (JSON)','Export bank (JSON)')],['csv',tx('تصدير CSV','Export CSV')],['tpl',tx('تنزيل قالب CSV','Download CSV template')],['ws',tx('نقل أسئلة ورقة العمل','Bring worksheet questions')],['help',tx('صيغة الاستيراد من Word','Word import format')]];
  P.innerHTML=items.map(([k,l])=>`<button data-k="${k}">${esc(l)}</button>`).join('');document.body.appendChild(P);
  // keep the menu on screen: open toward the inside of the page from the button
  const w=P.offsetWidth,want=lang==='ar'?r.left:r.right-w;P.style.left=Math.max(8,Math.min(innerWidth-w-8,want))+'px';
  P.onclick=e=>{const k=e.target.dataset.k;closePop();if(k==='exp')exportBank();if(k==='csv')exportCSV(false);if(k==='tpl')exportCSV(true);if(k==='ws')fromWorksheet();if(k==='help')importHelp();};
  setTimeout(()=>document.addEventListener('pointerdown',function h(ev){if(!P.contains(ev.target)){closePop();document.removeEventListener('pointerdown',h);}}),0);}
const closePop=()=>$$('.spop').forEach(p=>p.remove());
function exportBank(){api.saveFile('بنك الأسئلة.json',new Blob([JSON.stringify({format:'hms-bank',version:1,questions:bank},null,1)],{type:'application/json'}));}
function exportCSV(tpl){const q=v=>`"${String(v??'').replace(/"/g,'""')}"`,L=['النوع','الوحدة','الدرس','المستوى','الدرجة','السؤال','أ','ب','ج','د','الإجابة','القانون','الحل','الناتج'];
  const LET='أبجد',rows=tpl?[['اختيار','الوحدة الأولى','الدرس ١','تطبيق','1','ناتج $\\frac{1}{2} + \\frac{1}{4}$ يساوي','$\\frac{3}{4}$','$\\frac{2}{6}$','$\\frac{1}{8}$','$\\frac{2}{4}$','أ','','',''],['صح وخطأ','الوحدة الأولى','الدرس ٢','معرفة','1','العدد ٧ عدد أولي','','','','','صح','','',''],['مقالي','الوحدة الثانية','الدرس ١','تطبيق','3','حل المعادلة $2س + 3 = 11$','','','','','','','$2س = 8$','$س = 4$']]
   :bank.map(x=>[M.TYPES.find(t=>t[0]===x.type)[1],x.unit,x.lesson,levelName(x.level),x.marks,x.stem,...[0,1,2,3].map(i=>x.choices[i]||''),x.type==='mcq'?LET[x.answer]||'':x.type==='tf'?(x.answer?'صح':'خطأ'):x.answer,x.law,x.steps,x.final]);
  api.saveFile(tpl?'قالب بنك الأسئلة.csv':'بنك الأسئلة.csv',new Blob(['﻿'+[L,...rows].map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv'}));}
function importHelp(){openDialog(tx('الاستيراد من Word أو نص','Import from Word or text'),`<div class="hlp" dir="auto"><p>${tx('اكتب الأسئلة مرقمة، والخيارات بحروف، ثم سطر الإجابة. يمكن تحديد الوحدة والدرس بسطر قبل أسئلتهما. المعادلات المكتوبة في Word تُستورد معادلات قابلة للتحرير.','Number the questions, letter the choices, then an answer line. A unit or lesson line applies to the questions after it. Word equations come in as editable equations.')}</p>
  <pre dir="rtl">الوحدة: الأعداد الحقيقية
الدرس: الأعداد النسبية
١) أي الأعداد التالية عدد نسبي؟
أ) π
ب) $\\sqrt{2}$
جـ) ٠٫٥
د) $\\sqrt{3}$
الإجابة: جـ
٢) أكمل: $3^{2}$ = ......
الإجابة: ٩
٣) حل المعادلة $2س = 8$
القانون: ...
الحل: $س = 8 ÷ 2 = 4$</pre></div>`,[[tx('حسنًا','OK'),null,true]]);}
function fromWorksheet(){const ws=api.getWs&&api.getWs();const items=(ws&&ws.items||[]).filter(i=>!i.type||i.type==='draw'||i.type==='img');if(!items.length){api.toast(tx('ورقة العمل فارغة','The worksheet is empty'));return;}
  const qs=items.map(i=>M.newQ('essay',{stem:[i.q||'',i.tex?`$${i.tex}$`:''].filter(Boolean).join(' '),final:i.ans?`$${i.ans}$`:'',fig:i.type==='img'||i.type==='draw'?api.wsFigure(i):null,space:i.lines||4}));
  Promise.all(qs.map(saveQ)).then(()=>{renderBank();api.toast(tx(`نُقل ${hd(qs.length)} سؤالًا إلى البنك`,`${qs.length} questions added`));});}
export async function importFile(file){if(!file)return;const name=file.name.toLowerCase();let qs=[];
  try{if(name.endsWith('.json')){const d=JSON.parse(await file.text());qs=(Array.isArray(d)?d:d.questions||[]).map(q=>M.normQ({...M.newQ(q.type||'essay'),...q,id:M.uid()}));}
    else if(name.endsWith('.csv')||name.endsWith('.tsv'))qs=M.fromCSV(await file.text());
    else if(name.endsWith('.docx')){const r=await api.docxToHtml(file);const d=document.createElement('div');d.innerHTML=r.html||'';d.querySelectorAll('.meq').forEach(m=>m.replaceWith(`$${m.dataset.tex||''}$`));
      d.querySelectorAll('p,li,h1,h2,h3,h4,div,tr').forEach(el=>el.append('\n'));qs=M.fromText(d.textContent);}
    else qs=M.fromText(await file.text());}catch(e){console.error(e);api.toast(tx('تعذّر قراءة الملف','Could not read the file'));return;}
  if(!qs.length){api.toast(tx('لم يُعثر على أسئلة في الملف','No questions found in the file'));return;}
  reviewImport(qs);}
// imported questions are shown for review before they enter the bank
function reviewImport(qs){openDialog(tx(`مراجعة الأسئلة المستوردة (${hd(qs.length)})`,`Review imported questions (${qs.length})`),
  `<p class="note">${tx('راجع الأسئلة وأزل ما لا تريده قبل إضافتها.','Check the questions and untick any you do not want.')}</p><div class="impl">${qs.map((q,i)=>`<label class="impq"><input type="checkbox" data-i="${i}" checked><span><b>${esc(typeName(q.type))}</b>${q.unit?' · '+esc(q.unit):''} — <span dir="auto">${esc(plain(q.stem)).slice(0,160)}</span>${q.type==='mcq'?` <i>(${hd(q.choices.length)} ${tx('خيارات','choices')})</i>`:''}</span></label>`).join('')}</div>`,
  [[tx('إضافة إلى البنك','Add to bank'),async D=>{const keep=[...D.querySelectorAll('[data-i]')].filter(c=>c.checked).map(c=>qs[+c.dataset.i]);for(const q of keep)await saveQ(q);renderBank();api.toast(tx(`أُضيف ${hd(keep.length)} سؤالًا`,`${keep.length} questions added`));},true],[tx('إلغاء','Cancel'),null]]);}
async function addSamples(){const u=tx('مثال: الوحدة الأولى','Example: unit 1'),qs=[
  M.newQ('mcq',{unit:u,lesson:tx('الأعداد النسبية','Rational numbers'),level:'k',stem:tx('أي الأعداد التالية عدد نسبي؟','Which number is rational?'),choices:['$\\pi$','$\\sqrt{2}$','$0.5$','$\\sqrt{3}$'],answer:2}),
  M.newQ('mcq',{unit:u,lesson:tx('الأسس','Exponents'),level:'u',stem:tx('ناتج $2^{3} \\times 2^{2}$ يساوي','$2^{3} \\times 2^{2}$ equals'),choices:['$2^{5}$','$2^{6}$','$4^{5}$','$4^{6}$'],answer:0}),
  M.newQ('tf',{unit:u,lesson:tx('الأعداد النسبية','Rational numbers'),level:'k',stem:tx('العدد $\\pi$ عدد نسبي.','$\\pi$ is rational.'),answer:false}),
  M.newQ('blank',{unit:u,lesson:tx('الأسس','Exponents'),level:'k',stem:tx('قيمة $3^{2}$ تساوي ......','$3^{2}$ = ......'),answer:'9'}),
  M.newQ('essay',{unit:u,lesson:tx('المعادلات','Equations'),level:'a',marks:3,stem:tx('حل المعادلة: $2س + 3 = 11$','Solve: $2x + 3 = 11$'),steps:tx('$2س = 11 − 3 = 8$','$2x = 11 − 3 = 8$'),final:tx('$س = 4$','$x = 4$'),space:4}),
  M.newQ('word',{unit:u,lesson:tx('المساحة','Area'),level:'a',marks:3,stem:tx('حديقة مستطيلة طولها ١٢ م وعرضها ٥ م. أوجد مساحتها.','A garden is 12 m by 5 m. Find its area.'),law:tx('$م = ل \\times ض$','$A = l \\times w$'),steps:tx('$م = 12 \\times 5$','$A = 12 \\times 5$'),final:tx('$60$ م²','$60$ m²'),space:4})];
  for(const q of qs)await saveQ(q);renderBank();}
/* ---------- question editor ---------- */
function openEditor(q){const isNew=!bank.some(x=>x.id===q.id),ar=lang==='ar';
  const dl=(id,vals)=>`<datalist id="${id}">${vals.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`;
  const body=()=>`<div class="qed">
   <div class="qgrid"><label class="fld sm"><span>${tx('النوع','Type')}</span><select id="eType" class="rsel">${M.TYPES.map(t=>`<option value="${t[0]}"${t[0]===q.type?' selected':''}>${esc(tx(t[1],t[2]))}</option>`).join('')}</select></label>
    <label class="fld sm"><span>${tx('الوحدة','Unit')}</span><input id="eUnit" list="dlU" dir="auto" value="${esc(q.unit)}"></label>${dl('dlU',units())}
    <label class="fld sm"><span>${tx('الدرس','Lesson')}</span><input id="eLesson" list="dlL" dir="auto" value="${esc(q.lesson)}"></label>${dl('dlL',lessons(q.unit))}
    <label class="fld sm"><span>${tx('المستوى','Level')}</span><select id="eLevel" class="rsel">${M.LEVELS.map(t=>`<option value="${t[0]}"${t[0]===q.level?' selected':''}>${esc(tx(t[1],t[2]))}</option>`).join('')}</select></label>
    <label class="fld sm"><span>${tx('الدرجة','Marks')}</span><input id="eMarks" inputmode="decimal" dir="ltr" value="${hd(q.marks)}"></label>
    ${M.OBJECTIVE.has(q.type)?'':`<label class="fld sm"><span>${tx('أسطر الإجابة','Answer lines')}</span><input id="eSpace" inputmode="numeric" dir="ltr" value="${hd(q.space)}"></label>`}</div>
   <label class="fld"><span>${tx('نص السؤال','Question')} <i class="note">${tx('— ضع المعادلة بين علامتي $ $ أو أدرج المعادلة المكتوبة في المحرر','— put math between $ $ or insert the equation from the editor')}${q.type==='blank'?tx('، وضع …… مكان الفراغ',', and …… for each blank'):''}</i></span>
     <div class="eqbar"><button class="btn sm" data-ins="eStem">∑ ${tx('إدراج المعادلة الحالية','Insert current equation')}</button></div><textarea id="eStem" rows="3" dir="auto">${esc(q.stem)}</textarea></label>
   ${q.type==='mcq'?`<div class="fld"><span>${tx('الخيارات (اختر الإجابة الصحيحة)','Choices (pick the correct one)')}</span>${q.choices.map((c,i)=>`<div class="chrow"><input type="radio" name="eAns" value="${i}" ${i===q.answer?'checked':''} aria-label="${tx('الإجابة الصحيحة','Correct')}"><b>${(ar?['أ','ب','جـ','د','هـ','و']:['a','b','c','d','e','f'])[i]})</b><input data-ch="${i}" dir="auto" value="${esc(c)}"><button class="ib sm" data-insch="${i}" title="${tx('إدراج المعادلة','Insert equation')}">∑</button>${q.choices.length>2?`<button class="ib sm" data-delch="${i}">×</button>`:''}</div>`).join('')}${q.choices.length<6?`<button class="btn sm" id="eAddCh">＋ ${tx('خيار','choice')}</button>`:''}</div>`:''}
   ${q.type==='tf'?`<div class="fld"><span>${tx('الإجابة','Answer')}</span><div class="seg sm" id="eTF"><button data-v="1" class="${q.answer?'on':''}">${tx('صح ✓','True ✓')}</button><button data-v="0" class="${q.answer?'':'on'}">${tx('خطأ ✗','False ✗')}</button></div></div>`:''}
   ${q.type==='blank'?`<label class="fld sm"><span>${tx('إجابة الفراغ (افصل بين الفراغات بفاصلة ،)','Blank answers (comma separated)')}</span><input id="eBlank" dir="auto" value="${esc(q.answer)}"></label>`:''}
   ${q.type==='match'?`<div class="fld"><span>${tx('أزواج المطابقة (تُخلط بنود العمود ب في الاختبار)','Matching pairs (column B is shuffled)')}</span>${q.pairs.map((p,i)=>`<div class="chrow"><b>${hd(i+1)}</b><input data-pl="${i}" dir="auto" value="${esc(p[0])}" placeholder="${tx('العمود أ','Column A')}"><input data-pr="${i}" dir="auto" value="${esc(p[1])}" placeholder="${tx('العمود ب','Column B')}">${q.pairs.length>2?`<button class="ib sm" data-delp="${i}">×</button>`:''}</div>`).join('')}<button class="btn sm" id="eAddP">＋ ${tx('زوج','pair')}</button></div>`:''}
   <div class="fld"><span>${tx('الرسم أو الصورة (يظهر يسار السؤال في العربية)','Figure (shown on the left in Arabic)')}</span><div class="figrow">${q.fig?`<img src="${esc(q.fig)}" alt="">`:''}
     <button class="btn sm" id="eFigFile">${tx('صورة من الجهاز','Picture')}</button><button class="btn sm" id="eFigDraw">${tx('رسم حر','Draw')}</button>
     <select id="eFigLab" class="rsel"><option value="">${tx('من مختبر…','From a lab…')}</option><option value="geo">${tx('الهندسة','Geometry')}</option><option value="plot">${tx('الدوال','Graphs')}</option><option value="solid">${tx('المجسمات','Solids')}</option><option value="stats">${tx('الإحصاء','Statistics')}</option></select>
     ${q.fig?`<label class="fld sm"><span>${tx('العرض','Width')}</span><input type="range" id="eFigW" min="20" max="60" value="${q.figW}"></label><button class="btn sm" id="eFigDel">${tx('حذف الرسم','Remove')}</button>`:''}</div></div>
   ${M.OBJECTIVE.has(q.type)&&q.type!=='mcq'?'':`<details class="solbox" ${q.law||q.steps||q.final?'open':''}><summary>${tx('الحل للنسخة المحلولة: القانون ثم خطوات الحل ثم الناتج','Solution for the solved copy: law, steps, answer')}</summary>
     <label class="fld sm"><span>${tx('القانون','Law')}</span><div class="eqbar"><button class="btn sm" data-ins="eLaw">∑</button></div><input id="eLaw" dir="auto" value="${esc(q.law)}"></label>
     <label class="fld sm"><span>${tx('التعويض وخطوات الحل (خطوة في كل سطر)','Substitution and steps (one per line)')}</span><div class="eqbar"><button class="btn sm" data-ins="eSteps">∑</button></div><textarea id="eSteps" rows="3" dir="auto">${esc(q.steps)}</textarea></label>
     ${q.type==='mcq'?'':`<label class="fld sm"><span>${tx('الناتج','Answer')}</span><div class="eqbar"><button class="btn sm" data-ins="eFinal">∑</button></div><input id="eFinal" dir="auto" value="${esc(q.final)}"></label>`}</details>`}
   <div class="fld"><span>${tx('معاينة: نسخة الطالب ثم المحلولة','Preview: student, then solved')}</span><div class="qprev pc" dir="${ar?'rtl':'ltr'}" id="ePrev"></div></div></div>`;
  const read=()=>{const v=id=>{const e=$('#'+id);return e?e.value:null;};const num=s=>{const n=parseFloat(String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫','.'));return Number.isFinite(n)?n:0;};
    q.unit=v('eUnit')??q.unit;q.lesson=v('eLesson')??q.lesson;q.level=v('eLevel')||q.level;q.marks=num(v('eMarks'));if(v('eSpace')!=null)q.space=num(v('eSpace'));q.stem=v('eStem')??q.stem;
    $$('[data-ch]').forEach(i=>q.choices[+i.dataset.ch]=i.value);const r=document.querySelector('[name=eAns]:checked');if(r)q.answer=+r.value;
    if(v('eBlank')!=null)q.answer=v('eBlank');$$('[data-pl]').forEach(i=>q.pairs[+i.dataset.pl][0]=i.value);$$('[data-pr]').forEach(i=>q.pairs[+i.dataset.pr][1]=i.value);
    if(v('eLaw')!=null)q.law=v('eLaw');if(v('eSteps')!=null)q.steps=v('eSteps');if(v('eFinal')!=null)q.final=v('eFinal');};
  const D=openDialog(isNew?tx('سؤال جديد','New question'):tx('تعديل السؤال','Edit question'),body(),[[tx('حفظ في البنك','Save to bank'),async()=>{read();await saveQ(M.normQ(q));renderBank();renderExam();schedulePreview();},true],[tx('إلغاء','Cancel'),null]],'wide');
  const preview=()=>{read();const P=$('#ePrev');if(!P)return;P.innerHTML=questionPreview(M.normQ(q),{dir:ar?'rtl':'ltr'});api.renderEq(P);};
  const rebuild=()=>{read();D.querySelector('.sdbody').innerHTML=body();wire();preview();};
  const insertAt=(el,txt)=>{const s=el.selectionStart??el.value.length,e=el.selectionEnd??s;el.value=el.value.slice(0,s)+txt+el.value.slice(e);el.focus();el.setSelectionRange(s+txt.length,s+txt.length);preview();};
  const eqTxt=()=>{const e=api.currentEq();if(!e||!e.tex){api.toast(tx('اكتب المعادلة في المحرر أولًا','Write the equation in the editor first'));return null;}return `$${e.tex}$`;};
  function wire(){D.querySelector('#eType').onchange=e=>{read();const t=e.target.value;const nq=M.newQ(t);q.type=t;if(t==='mcq'&&q.choices.length<2){q.choices=nq.choices;q.answer=0;}if(t==='tf')q.answer=!!q.answer&&q.answer!=='';if(t==='match'&&q.pairs.length<2)q.pairs=nq.pairs;if(t==='blank'||M.OBJECTIVE.has(t)===false)q.answer=typeof q.answer==='string'?q.answer:'';if(!M.OBJECTIVE.has(t)&&!q.space)q.space=4;rebuild();};
    D.querySelector('#eUnit').onchange=()=>{read();};
    D.querySelectorAll('input,textarea,select').forEach(i=>{if(i.id!=='eType')i.addEventListener('input',preview);});
    D.querySelectorAll('[data-ins]').forEach(b=>b.onclick=()=>{const t=eqTxt();if(t)insertAt($('#'+b.dataset.ins),t);});
    D.querySelectorAll('[data-insch]').forEach(b=>b.onclick=()=>{const t=eqTxt();if(t)insertAt(D.querySelector(`[data-ch="${b.dataset.insch}"]`),t);});
    D.querySelectorAll('[data-delch]').forEach(b=>b.onclick=()=>{read();const i=+b.dataset.delch;q.choices.splice(i,1);if(q.answer>=q.choices.length||q.answer===i)q.answer=0;rebuild();});
    const add=D.querySelector('#eAddCh');if(add)add.onclick=()=>{read();q.choices.push('');rebuild();};
    D.querySelectorAll('#eTF button').forEach(b=>b.onclick=()=>{q.answer=b.dataset.v==='1';D.querySelectorAll('#eTF button').forEach(x=>x.classList.toggle('on',x===b));preview();});
    D.querySelectorAll('[data-delp]').forEach(b=>b.onclick=()=>{read();q.pairs.splice(+b.dataset.delp,1);rebuild();});const ap=D.querySelector('#eAddP');if(ap)ap.onclick=()=>{read();q.pairs.push(['','']);rebuild();};
    D.querySelector('#eFigFile').onclick=()=>{const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>{const file=f.files[0];if(!file)return;shrinkImage(file).then(src=>{read();q.fig=src;rebuild();});};f.click();};
    D.querySelector('#eFigDraw').onclick=()=>{read();api.drawFigure(src=>{q.fig=src;rebuild();});};
    D.querySelector('#eFigLab').onchange=e=>{const k=e.target.value;if(!k)return;read();const src=api.labImage(k);if(src){q.fig=src;rebuild();}else api.toast(tx('افتح المختبر وارسم الشكل أولًا','Open the lab and draw the figure first'));};
    const fw=D.querySelector('#eFigW');if(fw)fw.oninput=e=>{q.figW=+e.target.value;preview();};const fd=D.querySelector('#eFigDel');if(fd)fd.onclick=()=>{read();q.fig=null;rebuild();};}
  wire();preview();}
function shrinkImage(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,1200/im.naturalWidth),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/png'));};im.onerror=rej;im.src=r.result;};r.onerror=rej;r.readAsDataURL(file);});}
/* ---------- small dialog ---------- */
function openDialog(title,html,buttons,cls=''){const O=document.createElement('div');O.className='sdov';O.innerHTML=`<div class="sdlg ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sdhead"><b>${esc(title)}</b><button class="ib" data-x aria-label="${tx('إغلاق','Close')}">✕</button></div><div class="sdbody">${html}</div><div class="sdfoot"></div></div>`;
  document.body.appendChild(O);const close=()=>{O.remove();document.removeEventListener('keydown',esc_);};const esc_=e=>{if(e.key==='Escape')close();};document.addEventListener('keydown',esc_);
  O.querySelector('[data-x]').onclick=close;O.addEventListener('pointerdown',e=>{if(e.target===O)close();});
  const F=O.querySelector('.sdfoot');for(const [label,fn,pri] of buttons){const b=document.createElement('button');b.className='btn'+(pri?' pri':'');b.textContent=label;b.onclick=async()=>{if(fn){const r=await fn(O);if(r===false)return;}close();};F.appendChild(b);}
  return O.querySelector('.sdlg');}
/* ---------- exam pane ---------- */
export function renderExam(){const E=$('#spExam');if(!E)return;const m=new Map(bank.map(q=>[q.id,q])),total=M.totalMarks(exam,bank),nq=M.examQuestions(exam,bank).length,dups=M.duplicates(exam,bank),h=exam.header,ar=lang==='ar';
  const opt=(id,v,on,label)=>`<label class="chk"><input type="checkbox" id="${id}" ${on?'checked':''}>${label}</label>`;
  E.innerHTML=`<div class="sphead"><b>${tx('الاختبار','Exam')}</b><span class="badge">${hd(nq)} ${tx('سؤال','q.')} · ${esc(marksWord(total,ctxOf({dir:ar?'rtl':'ltr'})))}</span><span style="flex:1"></span><button class="btn sm" id="xNew">${tx('جديد','New')}</button></div>
   <div class="pcard"><div class="qgrid"><label class="fld sm"><span>${tx('النوع','Kind')}</span><select id="xKind" class="rsel">${M.KINDS.map(k=>`<option value="${k[0]}"${k[0]===exam.kind?' selected':''}>${esc(tx(k[1],k[2]))}</option>`).join('')}</select></label>
     <label class="fld sm"><span>${tx('العنوان','Title')}</span><input id="xTitle" dir="auto" value="${esc(exam.title)}"></label>
     <label class="fld sm"><span>${tx('اللغة','Language')}</span><select id="xDir" class="rsel"><option value="rtl"${exam.dir!=='ltr'?' selected':''}>العربية</option><option value="ltr"${exam.dir==='ltr'?' selected':''}>English</option></select></label>
     <div class="fld sm"><span>${tx('عدد النماذج','Versions')}</span><div class="seg sm" id="xVers">${[1,2,3,4].map(n=>`<button data-v="${n}" class="${exam.versions===n?'on':''}">${hd(n)}</button>`).join('')}</div></div></div>
     <div class="chks">${opt('xShQ',0,exam.shuffleQ,tx('خلط الأسئلة بين النماذج','Shuffle questions across versions'))}${opt('xShC',0,exam.shuffleC,tx('خلط الخيارات','Shuffle choices'))}${opt('xMarks',0,exam.showMarks,tx('إظهار الدرجات','Show marks'))}${opt('xName',0,exam.nameLine,tx('سطر اسم الطالب','Student name line'))}${opt('xCompact',0,exam.compact,tx('تقليل الفراغات','Compact layout'))}</div>
     <details><summary>${tx('الترويسة والتعليمات','Header and instructions')}</summary><div class="qgrid">
       ${[['ministry',tx('الوزارة','Ministry')],['district',tx('المنطقة التعليمية','District')],['school',tx('المدرسة','School')],['teacher',tx('المعلم','Teacher')],['subject',tx('المادة','Subject')],['grade',tx('الصف','Grade')],['term',tx('الفترة','Term')],['year',tx('العام الدراسي','Year')],['time',tx('الزمن','Time')]].map(([k,l])=>`<label class="fld sm"><span>${l}</span><input data-h="${k}" dir="auto" value="${esc(h[k]||'')}"></label>`).join('')}
       <div class="fld sm"><span>${tx('الشعار','Logo')}</span><div class="figrow">${h.logo?`<img src="${esc(h.logo)}" alt="">`:''}<button class="btn sm" id="xLogo">${tx('اختيار','Choose')}</button>${h.logo?`<button class="btn sm" id="xLogoDel">${tx('حذف','Remove')}</button>`:''}</div></div></div>
       <label class="fld sm"><span>${tx('التعليمات','Instructions')}</span><textarea id="xInst" rows="2" dir="auto">${esc(exam.instructions)}</textarea></label></details></div>
   <div class="xtools"><button class="btn sm" id="xAuto">${tx('اختيار تلقائي حسب جدول المواصفات','Auto-pick by specification')}</button><button class="btn sm" id="xSort">${tx('ترتيب حسب الوحدة والدرس','Sort by unit and lesson')}</button><button class="btn sm" id="xSec">＋ ${tx('قسم','Section')}</button></div>
   ${dups.length?`<div class="warn">${tx('تنبيه: أسئلة متكررة في الاختبار','Warning: repeated questions')} — ${dups.map(d=>{const q=m.get(d.id);return esc(plain(q?q.stem:'').slice(0,40));}).join(' ، ')}</div>`:''}
   <div class="xsecs">${exam.sections.length?exam.sections.map((s,si)=>{const sm=s.qids.reduce((a,id)=>a+((m.get(id)||{}).marks||0),0);return `<div class="xsec" data-s="${si}"><div class="xsh"><b>${tx('السؤال','Q')} ${hd(si+1)}</b>
       <input data-st="${si}" dir="auto" value="${esc(s.title)}" placeholder="${esc(sectionTitle(s.type||(m.get(s.qids[0])||{}).type||'essay',exam.dir!=='ltr'))}"><span class="note">${esc(marksWord(sm,ctxOf(exam)))}</span>
       <button class="ib sm" data-sup="${si}" ${si?'':'disabled'}>↑</button><button class="ib sm" data-sdown="${si}" ${si<exam.sections.length-1?'':'disabled'}>↓</button><button class="ib sm" data-sdel="${si}">🗑</button></div>
       ${s.qids.map((id,qi)=>{const q=m.get(id);if(!q)return '';return `<div class="xq"><span class="qn">${hd(qi+1)})</span><span class="qtext" dir="auto">${esc(plain(q.stem)).slice(0,90)||'—'}</span>
         <input class="mk" data-mk="${id}" inputmode="decimal" dir="ltr" value="${hd(q.marks)}" aria-label="${tx('الدرجة','Marks')}"><button class="ib sm" data-qup="${si},${qi}" ${qi?'':'disabled'}>↑</button><button class="ib sm" data-qdown="${si},${qi}" ${qi<s.qids.length-1?'':'disabled'}>↓</button>
         <button class="ib sm" data-qedit="${id}">✎</button><button class="ib sm" data-qrem="${si},${qi}">×</button></div>`;}).join('')||`<p class="note">${tx('قسم فارغ','Empty section')}</p>`}</div>`;}).join('')
     :`<div class="empty"><p>${tx('أضف أسئلة من البنك بزر «أضف للاختبار»، أو استخدم الاختيار التلقائي.','Add questions from the bank, or use auto-pick.')}</p></div>`}</div>`;
  const ch=(fn,prev=true)=>{fn();saveExam();if(prev)schedulePreview();};
  const on=(id,ev,fn)=>{const e=E.querySelector('#'+id);if(e)e[ev]=fn;};
  on('xNew','onclick',()=>{if(nq&&!confirm(tx('بدء اختبار جديد؟ يبقى الحالي محفوظًا في المشروع إن حفظته.','Start a new exam?')))return;exam=M.newExam({header:{...exam.header},dir:exam.dir});saveExam();renderExam();renderBank();schedulePreview();});
  on('xKind','onchange',e=>ch(()=>{const old=M.KINDS.find(k=>k[0]===exam.kind);exam.kind=e.target.value;const k=M.KINDS.find(x=>x[0]===exam.kind);if(!exam.title||(old&&(exam.title===old[1]||exam.title===old[2])))exam.title=exam.dir==='ltr'?k[2]:k[1];renderExam();}));
  on('xTitle','oninput',e=>ch(()=>exam.title=e.target.value));on('xDir','onchange',e=>ch(()=>{exam.dir=e.target.value;renderExam();}));
  E.querySelectorAll('#xVers button').forEach(b=>b.onclick=()=>ch(()=>{exam.versions=+b.dataset.v;if(exam.versions>1&&!exam.shuffleQ&&!exam.shuffleC){exam.shuffleQ=true;exam.shuffleC=true;}ui.v=Math.min(ui.v,exam.versions-1);renderExam();renderPrevBar();}));
  on('xShQ','onchange',e=>ch(()=>exam.shuffleQ=e.target.checked));on('xShC','onchange',e=>ch(()=>exam.shuffleC=e.target.checked));on('xMarks','onchange',e=>ch(()=>exam.showMarks=e.target.checked));
  on('xName','onchange',e=>ch(()=>exam.nameLine=e.target.checked));on('xCompact','onchange',e=>ch(()=>exam.compact=e.target.checked));on('xInst','oninput',e=>ch(()=>exam.instructions=e.target.value));
  E.querySelectorAll('[data-h]').forEach(i=>i.oninput=()=>ch(()=>exam.header[i.dataset.h]=i.value));
  on('xLogo','onclick',()=>{const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>f.files[0]&&shrinkImage(f.files[0]).then(src=>ch(()=>{exam.header.logo=src;renderExam();}));f.click();});
  on('xLogoDel','onclick',()=>ch(()=>{exam.header.logo=null;renderExam();}));
  on('xAuto','onclick',autoDialog);on('xSort','onclick',()=>ch(()=>{M.sortByUnit(exam,bank);renderExam();}));on('xSec','onclick',()=>ch(()=>{exam.sections.push({title:'',qids:[]});renderExam();}));
  E.querySelectorAll('[data-st]').forEach(i=>i.oninput=()=>ch(()=>exam.sections[+i.dataset.st].title=i.value));
  const swap=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]];};
  E.querySelectorAll('[data-sup]').forEach(b=>b.onclick=()=>ch(()=>{const i=+b.dataset.sup;swap(exam.sections,i,i-1);renderExam();}));
  E.querySelectorAll('[data-sdown]').forEach(b=>b.onclick=()=>ch(()=>{const i=+b.dataset.sdown;swap(exam.sections,i,i+1);renderExam();}));
  E.querySelectorAll('[data-sdel]').forEach(b=>b.onclick=()=>ch(()=>{exam.sections.splice(+b.dataset.sdel,1);renderExam();renderBank();}));
  E.querySelectorAll('[data-qup]').forEach(b=>b.onclick=()=>ch(()=>{const [s,i]=b.dataset.qup.split(',').map(Number);swap(exam.sections[s].qids,i,i-1);renderExam();}));
  E.querySelectorAll('[data-qdown]').forEach(b=>b.onclick=()=>ch(()=>{const [s,i]=b.dataset.qdown.split(',').map(Number);swap(exam.sections[s].qids,i,i+1);renderExam();}));
  E.querySelectorAll('[data-qrem]').forEach(b=>b.onclick=()=>ch(()=>{const [s,i]=b.dataset.qrem.split(',').map(Number);exam.sections[s].qids.splice(i,1);renderExam();renderBank();}));
  E.querySelectorAll('[data-mv]').forEach(sl=>sl.onchange=()=>{if(sl.value==='')return;ch(()=>{const [s,i]=sl.dataset.mv.split(',').map(Number);const [id]=exam.sections[s].qids.splice(i,1);exam.sections[+sl.value].qids.push(id);renderExam();});});
  E.querySelectorAll('[data-qedit]').forEach(b=>b.onclick=()=>openEditor(JSON.parse(JSON.stringify(m.get(b.dataset.qedit)))));
  E.querySelectorAll('[data-mk]').forEach(i=>i.onchange=async()=>{const q=m.get(i.dataset.mk),v=parseFloat(i.value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫','.'));if(!q||!Number.isFinite(v)||v<0){i.classList.add('bad');return;}q.marks=v;await saveQ(q);saveExam();renderExam();renderBank();schedulePreview();});}
// targets: rows of unit × level × type × count; picks only from the bank
function autoDialog(){if(!bank.length){api.toast(tx('البنك فارغ','The bank is empty'));return;}const us=units(),rows=[{unit:'',level:'',type:'',count:2}];
  const row=(r,i)=>`<tr><td><select data-r="${i}" data-k="unit" class="rsel"><option value="">${tx('أي وحدة','Any unit')}</option>${us.map(u=>`<option${u===r.unit?' selected':''}>${esc(u)}</option>`).join('')}</select></td>
    <td><select data-r="${i}" data-k="level" class="rsel"><option value="">${tx('أي مستوى','Any level')}</option>${M.LEVELS.map(l=>`<option value="${l[0]}"${l[0]===r.level?' selected':''}>${esc(tx(l[1],l[2]))}</option>`).join('')}</select></td>
    <td><select data-r="${i}" data-k="type" class="rsel"><option value="">${tx('أي نوع','Any type')}</option>${M.TYPES.map(l=>`<option value="${l[0]}"${l[0]===r.type?' selected':''}>${esc(tx(l[1],l[2]))}</option>`).join('')}</select></td>
    <td><input data-r="${i}" data-k="count" inputmode="numeric" dir="ltr" value="${r.count}" style="width:56px"></td><td>${rows.length>1?`<button class="ib sm" data-rdel="${i}">×</button>`:''}</td></tr>`;
  const html=()=>`<p class="note">${tx('حدّد عدد الأسئلة لكل وحدة ومستوى ونوع. تُختار الأسئلة من بنكك فقط، دون تكرار.','Set how many questions per unit, level and type. Questions come from your bank only, never twice.')}</p>
    <table class="atbl"><thead><tr><th>${tx('الوحدة','Unit')}</th><th>${tx('المستوى','Level')}</th><th>${tx('النوع','Type')}</th><th>${tx('العدد','Count')}</th><th></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>
    <button class="btn sm" id="aAdd">＋ ${tx('صف','row')}</button><label class="chk"><input type="checkbox" id="aAvoid">${tx('تجنّب الأسئلة المستخدمة في اختبارات سابقة','Avoid questions used before')}</label>
    <label class="chk"><input type="checkbox" id="aKeep">${tx('الإضافة إلى الأسئلة الحالية بدل استبدالها','Add to the current questions instead of replacing them')}</label>`;
  const D=openDialog(tx('الاختيار التلقائي','Auto-pick'),html(),[[tx('اختيار','Pick'),()=>{const keep=D.querySelector('#aKeep').checked,targets=rows.map(r=>({...r,count:+String(r.count).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))||0}));
      const res=M.autoPick(bank,targets,{seed:Date.now()%100000,avoidUsed:D.querySelector('#aAvoid').checked,exclude:keep?exam.sections.flatMap(s=>s.qids):[]});
      if(!keep)exam.sections=[];for(const q of res.picked)addQuestionSilent(q);saveExam();renderExam();renderBank();schedulePreview();
      if(res.short.length)api.toast(tx(`لم تكفِ أسئلة البنك: ينقص ${hd(res.short.reduce((a,s)=>a+s.missing,0))} سؤالًا`,`Not enough questions: ${res.short.reduce((a,s)=>a+s.missing,0)} missing`),5000);else api.toast(tx(`اختير ${hd(res.picked.length)} سؤالًا`,`${res.picked.length} questions picked`));},true],[tx('إلغاء','Cancel'),null]],'wide');
  const wire=()=>{D.querySelectorAll('[data-r]').forEach(el=>el.oninput=el.onchange=()=>{rows[+el.dataset.r][el.dataset.k]=el.value;});D.querySelector('#aAdd').onclick=()=>{rows.push({unit:'',level:'',type:'',count:1});D.querySelector('.sdbody').innerHTML=html();wire();};
    D.querySelectorAll('[data-rdel]').forEach(b=>b.onclick=()=>{rows.splice(+b.dataset.rdel,1);D.querySelector('.sdbody').innerHTML=html();wire();});};wire();}
function addQuestionSilent(q){let i=exam.sections.findIndex(s=>s.type===q.type);if(i<0){exam.sections.push({title:'',type:q.type,qids:[]});i=exam.sections.length-1;}M.addToExam(exam,q.id,i);
  const order=['mcq','tf','blank','match','essay','word','geo','proof'];exam.sections.sort((a,b)=>order.indexOf(a.type)-order.indexOf(b.type));}
/* ---------- preview & export ---------- */
function renderPrevBar(){const B=$('#spPrevBar');if(!B)return;const ar=lang==='ar',V=exam.dir==='ltr'?VER_EN:VER_AR;
  B.innerHTML=`<div class="seg sm wrap" id="sxCopy">${[['student',tx('نسخة الطالب','Student copy')],['teacher',tx('النسخة المحلولة','Solved copy')],['key',tx('نموذج الإجابة','Answer key')],['spec',tx('جدول المواصفات','Specification table')]].map(([k,l])=>`<button data-v="${k}" class="${ui.copy===k?'on':''}">${l}</button>`).join('')}</div>
   ${exam.versions>1&&ui.copy!=='spec'?`<div class="seg sm" id="sxVer">${Array.from({length:exam.versions},(_,i)=>`<button data-v="${i}" class="${ui.v===i?'on':''}">${tx('نموذج','V')} ${V[i]}</button>`).join('')}</div>`:''}
   <div class="pacts"><button class="btn sm" id="sxPdf">PDF</button><button class="btn sm" id="sxWord">Word</button><button class="btn sm" id="sxPrint">${tx('طباعة','Print')}</button><button class="btn sm pri" id="sxDoc">${tx('إلى المستند','To document')}</button>
   ${exam.versions>1&&ui.copy!=='spec'?`<label class="chk"><input type="checkbox" id="sxAll">${tx('كل النماذج','All versions')}</label>`:''}</div>`;
  B.querySelectorAll('#sxCopy button').forEach(b=>b.onclick=()=>{ui.copy=b.dataset.v;renderPrevBar();schedulePreview(0);});
  B.querySelectorAll('#sxVer button').forEach(b=>b.onclick=()=>{ui.v=+b.dataset.v;renderPrevBar();schedulePreview(0);});
  const all=()=>!!(B.querySelector('#sxAll')&&B.querySelector('#sxAll').checked);
  B.querySelector('#sxPdf').onclick=()=>doExport('pdf',all());B.querySelector('#sxWord').onclick=()=>doExport('word',all());B.querySelector('#sxPrint').onclick=()=>doExport('print',all());B.querySelector('#sxDoc').onclick=()=>doExport('doc',all());}
export const currentDoc=(all=false)=>examDoc(exam,bank,{v:ui.v,copy:ui.copy,all});
function fileBase(){const cp={student:'',teacher:tx(' - محلول',' - solved'),key:tx(' - نموذج الإجابة',' - key'),spec:tx(' - جدول المواصفات',' - specification')}[ui.copy];return ((exam.title||tx('اختبار','exam'))+cp).replace(/[\\/:*?"<>|#&']/g,' ').trim();}
async function doExport(kind,all){if(!M.examQuestions(exam,bank).length){api.toast(tx('أضف أسئلة إلى الاختبار أولًا','Add questions first'));return;}const d=currentDoc(all);
  if(ui.copy==='student'||ui.copy==='teacher'){M.markUsed(exam,bank);for(const q of M.examQuestions(exam,bank))await idb.put('bank',q);}
  try{if(kind==='pdf'){api.toast(tx('جارٍ إنشاء PDF…','Creating PDF…'));api.saveFile(fileBase()+'.pdf',await api.D.exportPdf(d));}
    else if(kind==='word'){const host=document.createElement('div');host.innerHTML=d.html;api.D.renderAllEq(host);api.saveFile(fileBase()+'.docx',await api.docToDocx({...d,wordEq:'omml',wordAr:'omml'},host));}
    else if(kind==='print'){if(!api.D.print(d))api.toast(tx('الطباعة غير متاحة هنا؛ استخدم PDF','Printing is blocked here; use PDF'));}
    else if(kind==='doc'){api.D.appendHtml(d.html);api.setView('doc');api.toast(tx('أُضيف إلى نهاية المستند','Added to the end of the document'));}}
  catch(e){console.error(e);api.toast(tx('تعذّر التصدير','Export failed'));}renderBank();}
export function schedulePreview(delay=300){clearTimeout(schedulePreview.t);schedulePreview.t=setTimeout(renderPreview,delay);}
export function renderPreview(){const P=$('#stPages');if(!P||!P.offsetParent)return;if(!M.examQuestions(exam,bank).length&&ui.copy!=='spec'){P.innerHTML=`<div class="empty"><p>${tx('ستظهر هنا صفحات الاختبار.','The exam pages will appear here.')}</p></div>`;return;}
  const {pages,host}=api.D.paginate(currentDoc(false));P.replaceChildren();const z=Math.min(1,(P.clientWidth-20)/(pages[0].offsetWidth||800));
  pages.forEach(pg=>{const w=document.createElement('div');w.className='pwrap';w.style.width=pg.offsetWidth*z+'px';w.style.height=pg.offsetHeight*z+'px';pg.style.transform=`scale(${z})`;w.appendChild(pg);P.appendChild(w);});host.remove();
  const c=$('#stPageCount');if(c)c.textContent=`${hd(pages.length)} ${tx('صفحة','pages')}`;}
export function setTab(t){ui.tab=t;const S=$('.studio');if(S)S.dataset.tab=t;$$('#stTabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===t));if(t==='prev')schedulePreview(0);}
export const STUDIO_HTML=`<div class="studio" data-tab="bank"><div class="seg stabs" id="stTabs"><button data-v="bank" class="on" data-i="stBank">بنك الأسئلة</button><button data-v="exam" data-i="stExam">الاختبار</button><button data-v="prev" data-i="stPrev">المعاينة</button></div>
  <section class="spane" id="spBank"></section><section class="spane" id="spExam"></section>
  <section class="spane" id="spPrev"><div class="sphead"><b data-i="stPrev">المعاينة</b><span class="badge" id="stPageCount"></span></div><div id="spPrevBar" class="stbar"></div><div class="stpages" id="stPages"></div></section>
  <input type="file" id="bankFile" accept=".json,.csv,.tsv,.txt,.docx" hidden></div>`;
export async function initStudio(a){api=a;exam=store.get('hms-exam',null);exam=exam&&exam.sections?{...M.newExam(),...exam,header:{...M.newExam().header,...(exam.header||{})}}:M.newExam();
  bank=(await idb.all('bank')).map(M.normQ);}
export function wireStudio(){$$('#stTabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.v));$('#bankFile').onchange=e=>{importFile(e.target.files[0]);e.target.value='';};refresh();
  new ResizeObserver(()=>schedulePreview(150)).observe($('#stPages'));}
export function refresh(){renderBank();renderExam();renderPrevBar();schedulePreview(0);}
