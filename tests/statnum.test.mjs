// Negative numbers in the statistics lab (Hameed, final approval of v2.3.0):
// Arabic shows Hindi digits with the sign on the right (٣−), English Western digits with the sign on the left (-3).
// Only the text changes; the stored numbers, and so every calculation, stay the same.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage??={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
const L=await import('../src/lab/statlab.js');
const ST=await import('../src/math/stats.js');

test('a cell shows a negative number in the active writing',()=>{
  assert.equal(L.numIn(-3,true),'−٣');        // logical order: the RTL cell shows it as ٣−
  assert.equal(L.numIn(-2.5,true),'−٢٫٥');
  assert.equal(L.numIn(12,true),'١٢');
  assert.equal(L.numIn(-3,false),'-3');
  assert.equal(L.numIn(-2.5,false),'-2.5');
  assert.equal(L.numIn(0,true),'٠');});

test('typed or pasted numbers are read in either writing, sign before or after',()=>{
  for(const [s,v] of [['-3',-3],['٣−',-3],['−٣',-3],['3-',-3],['-٢٫٥',-2.5],['٢٫٥−',-2.5],['–4',-4],['7',7],['٧',7],[' ٨ ',8]])assert.equal(L.pnum(s),v,s);
  for(const s of ['','-','--3','-3-','٣−−','3-2','abc','1e9'])assert.ok(Number.isNaN(L.pnum(s)),s);});

test('free text (values, pairs) is rewritten number by number; the parsed values do not change',()=>{
  const raw='٧ 8 ٣− -2.5، ١٠\n4 -1';
  const ar=L.locText(raw,true),en=L.locText(raw,false);
  assert.equal(ar,'٧ ٨ −٣ −٢٫٥، ١٠\n٤ −١');
  assert.equal(en,'7 8 -3 -2.5، 10\n4 -1');
  const want=[7,8,-3,-2.5,10,4,-1];
  assert.deepEqual(ST.parseNums(raw),want);
  assert.deepEqual(ST.parseNums(ar),want);
  assert.deepEqual(ST.parseNums(en),want);
  assert.equal(L.locText(L.locText(raw,true),false),en);   // switching languages back and forth is lossless
  assert.equal(L.locText('أ-ب abc',true),'أ-ب abc');});    // words are left alone

test('statistics of negative data are the same whichever writing was used',()=>{
  const a=ST.parseNums('٣− ٥ −١ ٢'),b=ST.parseNums('-3 5 -1 2');
  assert.deepEqual(a,b);const d=ST.describe(a);
  assert.equal(d.min,-3);assert.equal(d.max,5);assert.equal(d.range,8);assert.equal(d.median,0.5);});
