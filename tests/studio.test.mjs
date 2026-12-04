import test from 'node:test';
import assert from 'node:assert/strict';
const M=await import('../src/studio/model.js');
const bank=()=>[M.newQ('mcq',{id:'a',unit:'١',level:'k',marks:1,stem:'ناتج ٢+٣',choices:['٤','٥','٦','٧'],answer:1}),M.newQ('mcq',{id:'b',unit:'١',level:'u',marks:1,stem:'ناتج ٣×٣',choices:['٦','٩','١٢','٣'],answer:1}),
  M.newQ('tf',{id:'c',unit:'٢',level:'k',marks:1,stem:'π عدد نسبي',answer:false}),M.newQ('essay',{id:'d',unit:'٢',level:'a',marks:4,stem:'حل المعادلة'}),M.newQ('mcq',{id:'e',unit:'٢',level:'r',marks:2,stem:'ناتج  ٢ + ٣',choices:['٤','٥','٦','٧'],answer:1})];
test('version keeps the right answer when choices are shuffled',()=>{const B=bank(),ex=M.newExam({sections:[{title:'',qids:['a','b']}],versions:3,shuffleC:true,shuffleQ:true,seed:5});
  for(let v=0;v<3;v++){const V=M.buildVersion(ex,B,v);for(const it of V[0].items){const shown=it.order.map(i=>it.q.choices[i]);assert.equal(shown[it.answer],it.q.choices[it.q.answer]);}}
  const v0=M.buildVersion(ex,B,0)[0].items.map(i=>i.q.id);assert.deepEqual(v0,['a','b'],'version أ keeps the original order');
  assert.deepEqual(M.buildVersion(ex,B,2),M.buildVersion(ex,B,2),'same seed, same version');});
test('no question twice; same wording detected',()=>{const B=bank(),ex=M.newExam();assert.ok(M.addToExam(ex,'a'));assert.equal(M.addToExam(ex,'a'),false);M.addToExam(ex,'e');
  const d=M.duplicates(ex,B);assert.equal(d.length,1);assert.equal(d[0].why,'text');});
test('table of specifications',()=>{const B=bank(),ex=M.newExam({sections:[{title:'',qids:['a','b','c','d']}]});const t=M.specTable(ex,B);assert.equal(t.tot.marks,7);assert.equal(t.rows.length,2);
  const u2=t.rows.find(r=>r.unit==='٢');assert.equal(u2.marks,5);assert.ok(Math.abs(u2.pct-500/7)<1e-9);assert.equal(t.tot.lv.k.n,2);});
test('automatic pick meets targets, never repeats, reports what is missing',()=>{const B=bank();const r=M.autoPick(B,[{unit:'١',count:2},{unit:'٢',level:'k',count:2}],{seed:3});
  assert.equal(r.picked.length,3);assert.equal(new Set(r.picked.map(q=>q.id)).size,3);assert.deepEqual(r.short.map(s=>s.missing),[1]);
  B[0].used=['x'];const r2=M.autoPick(B,[{unit:'١',count:2}],{avoidUsed:true});assert.deepEqual(r2.picked.map(q=>q.id),['b']);});
test('sections by type in exam order; sort by unit',()=>{const B=bank();const s=M.sectionsByType([B[3],B[0],B[2]]);assert.deepEqual(s.map(x=>x.type),['mcq','tf','essay']);
  const ex=M.newExam({sections:[{qids:['d','a','c']}]});M.sortByUnit(ex,B);assert.deepEqual(ex.sections[0].qids,['a','d','c'].sort((x,y)=>B.find(q=>q.id===x).unit.localeCompare(B.find(q=>q.id===y).unit,'ar')));});
test('CSV import with Arabic headers, quotes and answers',()=>{const q=M.fromCSV('النوع,الوحدة,الدرس,المستوى,الدرجة,السؤال,أ,ب,ج,د,الإجابة\nاختيار,١,٢,تطبيق,٢,"ناتج ٢, ٣",٤,٥,٦,٧,ب\nصح وخطأ,١,,معرفة,١,الصفر عدد زوجي,,,,,صح');
  assert.equal(q.length,2);assert.equal(q[0].type,'mcq');assert.equal(q[0].answer,1);assert.equal(q[0].stem,'ناتج ٢, ٣');assert.equal(q[0].level,'a');assert.equal(q[0].marks,2);assert.equal(q[1].type,'tf');assert.equal(q[1].answer,true);});
test('text import: numbered questions, choices, answers, unit',()=>{const q=M.fromText('الوحدة: الأعداد\n١) أي الأعداد أولي؟\nأ) ٤\nب) ٧\nجـ) ٩\nد) ١٥\nالإجابة: ب\n٢) أكمل: ٣ × ٤ = ......\nالإجابة: ١٢\n٣) حل المعادلة ٢س = ٨\nالقانون: س = ب ÷ أ\nالحل: س = ٤');
  assert.equal(q.length,3);assert.equal(q[0].type,'mcq');assert.equal(q[0].answer,1);assert.equal(q[0].unit,'الأعداد');assert.equal(q[1].type,'blank');assert.equal(q[1].answer,'١٢');assert.equal(q[2].law,'س = ب ÷ أ');});
test('normalizing Arabic text for duplicate checks',()=>{assert.equal(M.normText('إِذا'),M.normText('اذا'));assert.equal(M.normText('٣ أعداد'),'3 اعداد');});
