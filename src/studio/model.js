/* Test studio data: question bank, exams, versions, table of specifications. Pure functions (no DOM) so they can be tested.
   Questions are only ever taken from the teacher's own bank — nothing is invented. */
export const TYPES=[['mcq','اختيار من متعدد','Multiple choice'],['tf','صح أو خطأ','True / false'],['blank','أكمل الفراغ','Fill in the blank'],['match','المطابقة','Matching'],
  ['essay','مقالي','Essay'],['word','مسألة لفظية','Word problem'],['geo','مسألة هندسية','Geometry problem'],['proof','برهان','Proof']];
export const LEVELS=[['k','معرفة','Knowledge'],['u','فهم','Understanding'],['a','تطبيق','Application'],['r','استدلال','Reasoning']];
export const KINDS=[['quiz','اختبار قصير','Quiz'],['final','اختبار نهائي','Final exam'],['ws','ورقة عمل','Worksheet'],['memo','مذكرة','Study notes'],['project','مشروع رياضي','Math project'],['bank','بنك أسئلة','Question bank']];
export const OBJECTIVE=new Set(['mcq','tf','blank','match']);
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
export function newQ(type='mcq',o={}){const q={id:uid(),type,unit:'',lesson:'',level:'u',diff:2,marks:1,stem:'',fig:null,figW:40,choices:type==='mcq'?['','','','']:[],answer:type==='tf'?true:type==='mcq'?0:'',
  pairs:type==='match'?[['',''],['',''],['','']]:[],law:'',steps:'',final:'',space:OBJECTIVE.has(type)?0:4,fav:false,used:[],created:Date.now()};return normQ({...q,...o});}
export function normQ(q){q={...q};if(!TYPES.some(t=>t[0]===q.type))q.type='essay';if(!LEVELS.some(l=>l[0]===q.level))q.level='u';
  q.marks=Math.max(0,+q.marks||0);q.space=Math.max(0,Math.min(30,Math.round(+q.space||0)));q.choices=Array.isArray(q.choices)?q.choices.map(String):[];q.pairs=Array.isArray(q.pairs)?q.pairs.map(p=>[String(p[0]??''),String(p[1]??'')]):[];
  q.used=Array.isArray(q.used)?q.used:[];for(const k of ['unit','lesson','stem','law','steps','final'])q[k]=String(q[k]??'');
  if(q.type==='mcq')q.answer=Math.max(0,Math.min(q.choices.length-1,+q.answer||0));if(q.type==='tf')q.answer=q.answer===true||q.answer==='true'||q.answer==='صح';return q;}
export function newExam(o={}){return {id:uid(),kind:'quiz',title:'اختبار قصير',dir:'rtl',
  header:{ministry:'وزارة التربية',district:'',school:'',teacher:'',subject:'الرياضيات',grade:'',term:'',year:'',time:'',logo:null},
  sections:[],versions:1,shuffleQ:false,shuffleC:false,showMarks:true,compact:false,nameLine:true,instructions:'',seed:1,...o};}
// seeded random so a version always comes out the same
export function rng(seed){let a=seed>>>0||1;return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
export function shuffled(arr,r){const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const byId=bank=>{const m=new Map();for(const q of bank)m.set(q.id,q);return m;};
export function examQuestions(exam,bank){const m=byId(bank);return exam.sections.flatMap(s=>s.qids.map(id=>m.get(id)).filter(Boolean));}
export function totalMarks(exam,bank){return examQuestions(exam,bank).reduce((s,q)=>s+q.marks,0);}
// a version: question order (inside each section) and choice order, with the answer moved with its choice
export function buildVersion(exam,bank,v=0){const m=byId(bank),r=rng((exam.seed||1)*7919+v*104729),out=[];let n=0;
  for(const s of exam.sections){let qs=s.qids.map(id=>m.get(id)).filter(Boolean);if(exam.shuffleQ&&v>0)qs=shuffled(qs,r);
    out.push({title:s.title,note:s.note||'',items:qs.map(q=>{n++;let order=q.choices.map((_,i)=>i);if(q.type==='mcq'&&exam.shuffleC&&v>0)order=shuffled(order,r);
      let pairOrder=q.pairs.map((_,i)=>i);if(q.type==='match')pairOrder=shuffled(pairOrder,rng((exam.seed||1)+v*31+n));
      return {q,no:n,order,answer:q.type==='mcq'?order.indexOf(q.answer):q.answer,pairOrder};})});}
  return out;}
// duplicates: the same question twice, or two questions whose wording is the same
export const normText=s=>String(s||'').replace(/[ً-ْـ]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s+/g,' ').trim().toLowerCase();
export function duplicates(exam,bank){const m=byId(bank),seen=new Map(),ids=new Set(),out=[];
  for(const s of exam.sections)for(const id of s.qids){if(ids.has(id)){out.push({id,why:'same'});continue;}ids.add(id);const q=m.get(id);if(!q)continue;const k=(normText(q.stem)+'|'+q.choices.map(normText).join('|')).replace(/\s/g,'');
    if(k.length>1&&seen.has(k))out.push({id,why:'text',other:seen.get(k)});else seen.set(k,id);}return out;}
export function addToExam(exam,qid,sectionIdx){if(exam.sections.some(s=>s.qids.includes(qid)))return false;if(!exam.sections.length)exam.sections.push({title:'',qids:[]});
  const i=sectionIdx==null?exam.sections.length-1:sectionIdx;exam.sections[i].qids.push(qid);return true;}
// table of specifications: rows unit (and lesson), columns levels; counts, marks and the share of the total
export function specTable(exam,bank){const qs=examQuestions(exam,bank),rows=new Map(),tot={n:0,marks:0,lv:{}};
  for(const q of qs){const key=(q.unit||'—')+'\u0001'+(q.lesson||'');if(!rows.has(key))rows.set(key,{unit:q.unit||'—',lesson:q.lesson||'',n:0,marks:0,lv:{}});const r=rows.get(key);
    r.n++;r.marks+=q.marks;r.lv[q.level]=(r.lv[q.level]||{n:0,marks:0});r.lv[q.level].n++;r.lv[q.level].marks+=q.marks;tot.n++;tot.marks+=q.marks;tot.lv[q.level]=(tot.lv[q.level]||{n:0,marks:0});tot.lv[q.level].n++;tot.lv[q.level].marks+=q.marks;}
  const list=[...rows.values()].sort((a,b)=>a.unit.localeCompare(b.unit,'ar')||a.lesson.localeCompare(b.lesson,'ar'));for(const r of list)r.pct=tot.marks?r.marks/tot.marks*100:0;return {rows:list,tot};}
// automatic choice from the bank to meet targets [{unit, lesson, level, type, count}] — no question twice, optionally none used before
export function autoPick(bank,targets,{seed=1,avoidUsed=false,exclude=[]}={}){const r=rng(seed),taken=new Set(exclude),picked=[],short=[];
  for(const t of targets){const pool=shuffled(bank.filter(q=>!taken.has(q.id)&&(!t.unit||q.unit===t.unit)&&(!t.lesson||q.lesson===t.lesson)&&(!t.level||q.level===t.level)&&(!t.type||q.type===t.type)&&(!avoidUsed||!q.used.length)),r);
    const take=pool.slice(0,Math.max(0,t.count|0));take.forEach(q=>taken.add(q.id));picked.push(...take);if(take.length<t.count)short.push({...t,missing:t.count-take.length});}
  return {picked,short};}
// group picked questions into sections by type, in the usual exam order
export function sectionsByType(qs,titles){const order=['mcq','tf','blank','match','essay','word','geo','proof'],g=new Map();for(const q of qs){if(!g.has(q.type))g.set(q.type,[]);g.get(q.type).push(q.id);}
  return order.filter(t=>g.has(t)).map(t=>({title:titles?titles(t):'',type:t,qids:g.get(t)}));}
export function sortByUnit(exam,bank){const m=byId(bank),key=id=>{const q=m.get(id);return q?[q.unit,q.lesson]:['',''];};
  for(const s of exam.sections)s.qids.sort((a,b)=>{const A=key(a),B=key(b);return A[0].localeCompare(B[0],'ar',{numeric:true})||A[1].localeCompare(B[1],'ar',{numeric:true});});}
export function markUsed(exam,bank){const ids=new Set(exam.sections.flatMap(s=>s.qids));for(const q of bank)if(ids.has(q.id)&&!q.used.includes(exam.id))q.used.push(exam.id);return [...ids];}
/* ---------- import ---------- */
// CSV columns: type, unit, lesson, level, marks, stem, choice1..4, answer, law, steps, final
export function parseCSV(text){const rows=[];let row=[],cell='',q=false;const s=String(text).replace(/^﻿/,'');
  for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=c;}
    else if(c==='"')q=true;else if(c===','||c==='\t'){row.push(cell);cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}
  if(cell||row.length){row.push(cell);rows.push(row);}return rows.filter(r=>r.some(x=>x.trim()));}
const TYPE_ALIASES={'اختيار':'mcq','اختيار من متعدد':'mcq','mcq':'mcq','صح وخطأ':'tf','صح أو خطأ':'tf','tf':'tf','أكمل':'blank','أكمل الفراغ':'blank','blank':'blank','مطابقة':'match','المطابقة':'match','match':'match',
  'مقالي':'essay','essay':'essay','لفظية':'word','مسألة لفظية':'word','word':'word','هندسية':'geo','مسألة هندسية':'geo','geo':'geo','برهان':'proof','proof':'proof'};
const LEVEL_ALIASES={'معرفة':'k','تذكر':'k','k':'k','فهم':'u','u':'u','تطبيق':'a','a':'a','استدلال':'r','تفكير':'r','r':'r'};
const LET='أبجد';const choiceIndex=s=>{s=String(s).trim().replace(/[()\s.]/g,'').replace('جـ','ج');const i=LET.indexOf(s);if(i>=0)return i;const j='abcd'.indexOf(s.toLowerCase());if(j>=0)return j;const n=+String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));return n>=1&&n<=8?n-1:0;};
export function fromCSV(text){const rows=parseCSV(text);if(!rows.length)return [];const head=rows[0].map(h=>h.trim().toLowerCase());const hasHead=head.includes('stem')||head.includes('السؤال')||head.includes('type')||head.includes('النوع');
  const body=hasHead?rows.slice(1):rows;return body.map(r=>{const [type,unit,lesson,level,marks,stem,c1,c2,c3,c4,ans,law,steps,fin]=r.map(x=>(x||'').trim());const ty=TYPE_ALIASES[type]||TYPE_ALIASES[(type||'').toLowerCase()]||'essay';
    const choices=[c1,c2,c3,c4].filter(Boolean);return newQ(ty,{unit,lesson,level:LEVEL_ALIASES[level]||'u',marks:+String(marks).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))||1,stem,choices:ty==='mcq'?choices:[],
      answer:ty==='mcq'?choiceIndex(ans):ty==='tf'?/^(صح|true|t|1|✓|صحيحة)$/i.test(ans):ans,law,steps,final:fin});}).filter(q=>q.stem);}
// plain text (from Word or a paste): numbered questions; lines "أ) …" are choices; "الإجابة: ب" is the answer; "الوحدة:" / "الدرس:" set the unit and lesson for what follows
export function fromText(text,ctx={}){const out=[];let cur=null,unit=ctx.unit||'',lesson=ctx.lesson||'';const lines=String(text).split(/\n+/).map(l=>l.trim()).filter(Boolean);
  const push=()=>{if(cur&&cur.stem){if(cur.choices.length>=2){cur.type=cur.choices.length===2&&cur.choices.every(c=>/^(صح|خطأ|صواب)$/.test(c))?'tf':'mcq';}out.push(newQ(cur.type,cur));}cur=null;};
  for(const l of lines){let m;
    if((m=l.match(/^(?:الوحدة|unit)\s*[:：]\s*(.+)$/i))){push();unit=m[1];continue;}if((m=l.match(/^(?:الدرس|lesson)\s*[:：]\s*(.+)$/i))){push();lesson=m[1];continue;}
    if((m=l.match(/^(?:الإجابة|الاجابة|answer)\s*[:：]\s*(.+)$/i))){if(cur){if(cur.choices.length>=2)cur.answer=choiceIndex(m[1]);else cur.answer=m[1];}continue;}
    if((m=l.match(/^(?:القانون|law)\s*[:：]\s*(.+)$/i))){if(cur)cur.law=m[1];continue;}
    if((m=l.match(/^(?:الحل|solution)\s*[:：]\s*(.+)$/i))){if(cur)cur.steps=(cur.steps?cur.steps+'\n':'')+m[1];continue;}
    if((m=l.match(/^\(?([أبجد]|جـ|[a-dA-D])\s*[)\-–.]\s*(.+)$/))&&cur){cur.choices.push(m[2]);continue;}
    if((m=l.match(/^(?:س\s*)?([0-9٠-٩]+)\s*[)\-–.:]\s*(.+)$/))){push();cur={type:/[_…]{3,}|\.{4,}/.test(m[2])?'blank':'essay',stem:m[2],choices:[],unit,lesson};continue;}
    if(cur)cur.stem+='\n'+l;}
  push();return out.map(q=>{if(q.type==='mcq'&&typeof q.answer!=='number')q.answer=0;if(q.type==='tf'&&q.choices.length){const a=q.choices[q.answer]||'';q.answer=/صح|صواب/.test(a);q.choices=[];}return normQ(q);});}
