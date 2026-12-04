/* Exam → document HTML (the document engine lays it out in pages and exports PDF and Word).
   Student copy, solved copy (law first, then substitution and steps), answer key and table of specifications. */
import {eqHTML,DEFAULT_SETUP} from '../doc/document.js';
import {buildVersion,specTable,totalMarks,examQuestions,LEVELS,TYPES,OBJECTIVE} from './model.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HD='٠١٢٣٤٥٦٧٨٩';
export const ORD=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر'];
const ORD_EN=['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'];
const LET_AR=['أ','ب','جـ','د','هـ','و','ز','ح'],LET_EN=['a','b','c','d','e','f','g','h'];
export const VER_AR=['أ','ب','جـ','د'],VER_EN=['A','B','C','D'];
export function sectionTitle(type,ar){const A={mcq:'اختر الإجابة الصحيحة لكل مما يلي:',tf:'ضع علامة (✓) أمام العبارة الصحيحة وعلامة (✗) أمام العبارة الخاطئة:',blank:'أكمل الفراغات التالية بما يناسبها:',
  match:'اختر من العمود (ب) ما يناسب كل عبارة في العمود (أ):',essay:'أجب عن الأسئلة التالية:',word:'حل المسائل التالية:',geo:'حل المسائل الهندسية التالية:',proof:'أثبت ما يلي:'};
  const E={mcq:'Choose the correct answer:',tf:'Mark each statement ✓ if true or ✗ if false:',blank:'Fill in the blanks:',match:'Match each item in column A with column B:',essay:'Answer the following:',word:'Solve the following problems:',geo:'Solve the following geometry problems:',proof:'Prove the following:'};
  return (ar?A:E)[type]||'';}
export function ctxOf(exam){const ar=exam.dir!=='ltr';return {ar,dig:ar?'h':'w',n:v=>{const s=String(Math.round(v*100)/100);return ar?s.replace(/[0-9]/g,d=>HD[d]).replace('.','٫'):s;},L:(a,e)=>ar?a:e};}
export function marksWord(m,c){if(!c.ar)return `${c.n(m)} ${m===1?'mark':'marks'}`;if(m===1)return 'درجة واحدة';if(m===2)return 'درجتان';if(Number.isInteger(m)&&m>=3&&m<=10)return `${c.n(m)} درجات`;return `${c.n(m)} درجة`;}
// text with math between $…$ → HTML with editable equations; new lines kept
// plain text that is really math goes through the typesetter so it follows the same rules:
// a negative number (minus on the right in Arabic) and a unit with a power such as سم²
const TEXT_MATH=/(^|[\s(=:،,؛])([-−][0-9٠-٩]+(?:[.٫][0-9٠-٩]+)?)(?=$|[\s)،,.؛:])|((?:سم|مم|كم|م|cm|mm|km|m)([²³]))/g;
function plainHTML(p,c){let out='',last=0;p.replace(TEXT_MATH,(m,pre,neg,unit,pw,off)=>{const start=off+(pre?pre.length:0);out+=textHTML(p.slice(last,start),c);
    out+=neg?eqHTML(neg.replace('−','-').replace(/[٠-٩]/g,d=>HD.indexOf(d)).replace('٫','.'),c.ar,c.dig,'inline'):eqHTML(`\\text{${unit.slice(0,-1)}}^{${pw==='²'?2:3}}`,c.ar,c.dig,'inline');last=off+m.length;return m;});
  return out+textHTML(p.slice(last),c);}
const textHTML=(p,c)=>esc(c.ar?p.replace(/(\d)\.(\d)/g,'$1٫$2').replace(/[0-9]/g,d=>HD[d]):p).replace(/\n/g,'<br>');
export function rich(text,c){const parts=String(text||'').split(/\$([^$]+)\$/);return parts.map((p,i)=>i%2?eqHTML(p.trim(),c.ar,c.dig,'inline'):plainHTML(p,c)).join('');}
const BLANK_RE=/(_{3,}|\.{4,}|…{2,})/,IS_BLANK=/^(_{3,}|\.{4,}|…{2,})$/;
function choicesHTML(it,teacher,c){const q=it.q,letters=c.ar?LET_AR:LET_EN,items=it.order.map((oi,k)=>({k,txt:q.choices[oi],ok:k===it.answer}));
  const long=items.some(x=>x.txt.replace(/\$[^$]*\$/g,'xxxx').length>16)||q.fig,per=items.length<=4&&!long?items.length:items.some(x=>x.txt.length>40)?1:2;
  let h='<table class="nb ch"><tbody>';for(let i=0;i<items.length;i+=per){h+='<tr>';for(let j=i;j<i+per;j++){const x=items[j];if(!x){h+='<td></td>';continue;}
      const cell=`<b>${letters[x.k]})</b> ${rich(x.txt,c)}`;h+=`<td data-w="${Math.round(100/per)}">${teacher&&x.ok?`<span class="ans" style="background-color:#dcf3e2;color:#14692f;font-weight:700">${cell} ✓</span>`:cell}</td>`;}h+='</tr>';}
  return h+'</tbody></table>';}
function solutionHTML(q,c){const L=c.L;let h='';if(q.law)h+=`<p class="sl"><b style="color:#0f2347">${L('القانون:','Law:')}</b> ${rich(q.law,c)}</p>`;
  if(q.steps)h+=q.steps.split(/\n/).filter(s=>s.trim()).map((s,i)=>`<p class="sl">${i===0?`<b style="color:#0f2347">${L('الحل:','Solution:')}</b> `:''}${rich(s,c)}</p>`).join('');
  if(q.final)h+=`<p class="sl"><b style="color:#14692f">${L('الناتج:','Answer:')}</b> <span style="color:#14692f;font-weight:700">${rich(q.final,c)}</span></p>`;
  if(!h&&typeof q.answer==='string'&&q.answer)h=`<p class="sl"><span style="color:#14692f;font-weight:700">${rich(q.answer,c)}</span></p>`;
  return h?`<div class="sol">${h}</div>`:'';}
function questionHTML(it,exam,teacher,c){const q=it.q,mk=exam.showMarks&&q.marks?` <span class="qm">(${marksWord(q.marks,c)})</span>`:'';let body='';const num=`<b class="qn">${c.n(it.no)})</b> `;
  if(q.type==='tf'){const mark=teacher?`<span class="ans" style="color:#14692f;font-weight:700">( ${q.answer?'✓':'✗'} )</span>`:'(&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)';body=`<p class="qs">${num}${mark} ${rich(q.stem,c)}${mk}</p>`;}
  else if(q.type==='blank'){const answers=String(q.answer||'').split(/[،,؛;]\s*/);let k=0;let stem=String(q.stem||'');if(!BLANK_RE.test(stem))stem+=' ……';
    const pieces=stem.split(BLANK_RE);body=`<p class="qs">${num}${pieces.map((p,i)=>IS_BLANK.test(p)?(teacher?`<span class="ans" style="color:#14692f;font-weight:700;text-decoration:underline">&nbsp;${rich(answers[k++]||answers[0]||'',c)}&nbsp;</span>`:'<span class="blank">.............................</span>'):rich(p,c)).join('')}${mk}</p>`;}
  else{body=`<p class="qs">${num}${rich(q.stem,c)}${mk}</p>`;
    if(q.type==='mcq')body+=choicesHTML(it,teacher,c);
    if(q.type==='match'){const letters=c.ar?LET_AR:LET_EN,right=it.pairOrder.map(i=>q.pairs[i][1]);
      body+=`<table class="dt mt"><tbody><tr><th>${c.L('العمود (أ)','Column A')}</th><th>${c.L('الإجابة','Answer')}</th><th>${c.L('العمود (ب)','Column B')}</th></tr>${q.pairs.map((p,i)=>`<tr><td>${c.n(i+1)}) ${rich(p[0],c)}</td><td>${teacher?`<span style="color:#14692f;font-weight:700">${letters[it.pairOrder.indexOf(i)]}</span>`:'(&nbsp;&nbsp;&nbsp;&nbsp;)'}</td><td>${letters[i]}) ${rich(right[i],c)}</td></tr>`).join('')}</tbody></table>`;}
    if(!OBJECTIVE.has(q.type)){if(teacher)body+=solutionHTML(q,c);else body+=Array.from({length:q.space},()=>'<p class="aline">&nbsp;</p>').join('');}}
  if(teacher&&q.type==='mcq'&&(q.law||q.steps))body+=solutionHTML({...q,final:''},c);
  // Arabic: the figure on the left of the question, the text and choices on the right
  if(q.fig)return `<div class="qk sq"><table class="nb qrow"><tbody><tr><td data-w="${100-q.figW}">${body}</td><td data-w="${q.figW}" class="qfig"><img class="dimg" src="${esc(q.fig)}" style="width:100%"></td></tr></tbody></table></div>`;
  return `<div class="qk sq">${body}</div>`;}
function headerHTML(exam,c,{v,copy,total}){const h=exam.header,L=c.L,ver=exam.versions>1?` — ${L('النموذج','Version')} (${(c.ar?VER_AR:VER_EN)[v]})`:'';
  const right=[h.ministry,h.district,h.school].filter(Boolean).map(esc).join('<br>');
  const left=[h.subject&&`${L('المادة','Subject')}: ${esc(h.subject)}`,h.grade&&`${L('الصف','Grade')}: ${esc(h.grade)}`,h.time&&`${L('الزمن','Time')}: ${esc(h.time)}`,h.year&&`${L('العام الدراسي','Year')}: ${esc(h.year)}`,h.term&&esc(h.term)].filter(Boolean).join('<br>');
  const mid=h.logo?`<img class="dimg" src="${esc(h.logo)}" style="width:22%">`:'';
  let x=`<table class="nb exhdr"><tbody><tr><td data-w="38">${right}</td><td data-w="24" style="text-align:center">${mid}</td><td data-w="38">${left}</td></tr></tbody></table>`;
  const tag=copy==='teacher'?L(' (النسخة المحلولة)',' (solved copy)'):copy==='key'?L(' — نموذج الإجابة',' — answer key'):'';
  x+=`<h2 style="text-align:center">${esc(exam.title||'')}${tag}${ver}</h2>`;
  if(copy==='student'&&exam.nameLine)x+=`<table class="nb exname"><tbody><tr><td data-w="55">${L('اسم الطالب','Name')}: ..............................................</td><td data-w="25">${L('الصف','Class')}: ............</td><td data-w="20">${L('الدرجة','Score')}: ...... / ${c.n(total)}</td></tr></tbody></table>`;
  else x+=`<p style="text-align:center">${L('الدرجة الكلية','Total')}: ${c.n(total)}${h.teacher?` · ${L('المعلم','Teacher')}: ${esc(h.teacher)}`:''}</p>`;
  if(exam.instructions&&copy!=='key')x+=`<p class="inst">${rich(exam.instructions,c)}</p>`;return x;}
export function setupOf(exam){const ar=exam.dir!=='ltr';return {...DEFAULT_SETUP,dir:ar?'rtl':'ltr',dig:ar?'h':'w',header:'',footer:ar?'صفحة {page} من {pages}':'Page {page} of {pages}',pnum:true,size:exam.compact?14:15,mt:14,mb:16,mr:14,ml:14};}
export function examHTML(exam,bank,{v=0,copy='student'}={}){const c=ctxOf(exam),V=buildVersion(exam,bank,v),total=totalMarks(exam,bank);let h=headerHTML(exam,c,{v,copy,total});
  if(copy==='key')return h+keyHTML(V,exam,c);
  V.forEach((s,i)=>{if(!s.items.length)return;const sm=s.items.reduce((a,it)=>a+it.q.marks,0),title=s.title||sectionTitle(s.items[0].q.type,c.ar);
    h+=`<h3 class="qhead">${c.L(`السؤال ${ORD[i]||c.n(i+1)}`,`Question ${ORD_EN[i]||i+1}`)}: ${esc(title)}${exam.showMarks?` <span class="qm">(${marksWord(sm,c)})</span>`:''}</h3>`;
    if(s.note)h+=`<p>${rich(s.note,c)}</p>`;for(const it of s.items)h+=questionHTML(it,exam,copy==='teacher',c);});
  return h+`<p style="text-align:center;margin-top:1em">${c.L('انتهت الأسئلة','End of questions')}</p>`;}
function keyHTML(V,exam,c){const letters=c.ar?LET_AR:LET_EN;let h='';
  V.forEach((s,i)=>{if(!s.items.length)return;h+=`<h3 class="qhead">${c.L(`السؤال ${ORD[i]||c.n(i+1)}`,`Question ${ORD_EN[i]||i+1}`)}</h3>`;
    const obj=s.items.filter(it=>it.q.type==='mcq'||it.q.type==='tf'||it.q.type==='blank');
    if(obj.length){for(let k=0;k<obj.length;k+=10){const ch=obj.slice(k,k+10);
        h+=`<table class="dt"><tbody><tr><th>${c.L('رقم السؤال','No.')}</th>${ch.map(it=>`<th>${c.n(it.no)}</th>`).join('')}</tr><tr><th>${c.L('الإجابة','Answer')}</th>${ch.map(it=>`<td style="color:#14692f;font-weight:700">${it.q.type==='mcq'?letters[it.answer]:it.q.type==='tf'?(it.q.answer?'✓':'✗'):rich(it.q.answer,c)}</td>`).join('')}</tr></tbody></table>`;}}
    for(const it of s.items.filter(it=>!obj.includes(it))){const q=it.q;
      if(q.type==='match')h+=`<p><b>${c.n(it.no)})</b> ${q.pairs.map((p,j)=>`${c.n(j+1)} ← ${letters[it.pairOrder.indexOf(j)]}`).join(c.ar?' ، ':' , ')}</p>`;
      else h+=`<div class="qk"><p><b>${c.n(it.no)})</b> ${rich(q.stem,c)}</p>${solutionHTML(q,c)||`<p class="sl">—</p>`}</div>`;}});
  return h;}
export function specHTML(exam,bank){const c=ctxOf(exam),t=specTable(exam,bank),L=c.L,lv=LEVELS.map(l=>[l[0],c.ar?l[1]:l[2]]);
  const cell=o=>o?`${c.n(o.n)} (${c.n(o.marks)})`:'—';
  let h=`<h2 style="text-align:center">${L('جدول المواصفات','Table of specifications')} — ${esc(exam.title||'')}</h2><p style="text-align:center">${L('في كل خانة: عدد الأسئلة (الدرجة)','Each cell: number of questions (marks)')}</p>`;
  h+=`<table class="dt"><tbody><tr><th>${L('الوحدة','Unit')}</th><th>${L('الدرس','Lesson')}</th>${lv.map(l=>`<th>${l[1]}</th>`).join('')}<th>${L('عدد الأسئلة','Questions')}</th><th>${L('الدرجة','Marks')}</th><th>${L('النسبة','Share')}</th></tr>`;
  for(const r of t.rows)h+=`<tr><td>${esc(r.unit)}</td><td>${esc(r.lesson)||'—'}</td>${lv.map(l=>`<td>${cell(r.lv[l[0]])}</td>`).join('')}<td>${c.n(r.n)}</td><td>${c.n(r.marks)}</td><td>${c.n(Math.round(r.pct*10)/10)}${c.ar?'٪':'%'}</td></tr>`;
  h+=`<tr><th colspan="2">${L('المجموع','Total')}</th>${lv.map(l=>`<th>${cell(t.tot.lv[l[0]])}</th>`).join('')}<th>${c.n(t.tot.n)}</th><th>${c.n(t.tot.marks)}</th><th>${c.ar?'١٠٠٪':'100%'}</th></tr>`;
  h+=`<tr><td colspan="2">${L('نسبة المستوى','Level share')}</td>${lv.map(l=>`<td>${t.tot.marks&&t.tot.lv[l[0]]?c.n(Math.round(t.tot.lv[l[0]].marks/t.tot.marks*1000)/10)+(c.ar?'٪':'%'):'—'}</td>`).join('')}<td colspan="3"></td></tr></tbody></table>`;
  const types=new Map();for(const q of examQuestions(exam,bank))types.set(q.type,(types.get(q.type)||0)+1);
  h+=`<p>${L('أنواع الأسئلة','Question types')}: ${[...types].map(([k,n])=>`${(TYPES.find(x=>x[0]===k)||[])[c.ar?1:2]} (${c.n(n)})`).join(c.ar?' ، ':', ')}</p>`;return h;}
export function examDoc(exam,bank,{v=0,copy='student',all=false}={}){const setup=setupOf(exam);if(copy==='spec')return {setup,html:specHTML(exam,bank)};
  const vs=all?Array.from({length:exam.versions},(_,i)=>i):[v];return {setup,html:vs.map(i=>examHTML(exam,bank,{v:i,copy})).join('<div class="pb" contenteditable="false"></div>')};}
export function questionPreview(q,exam){const c=ctxOf(exam||{dir:'rtl'}),it={q,no:1,order:q.choices.map((_,i)=>i),answer:q.answer,pairOrder:q.pairs.map((_,i)=>i)};return questionHTML(it,{showMarks:true},false,c)+questionHTML(it,{showMarks:false},true,c);}
