// regressions found by the visual review of composite equations (Dec 2026): B-54 … B-56
import test from 'node:test';import assert from 'node:assert/strict';
globalThis.window=globalThis.window||{devicePixelRatio:1};
const E=await import('../src/core/engine.js');
const {thumbTex}=await import('../src/core/render.js');
const ar=t=>E.convertDir(t,true),la=t=>E.convertDir(t,false);
test('B-54 a real equation keeps its first absolute-value bar in pictures; a template marks its cursor box',()=>{
  assert.equal(thumbTex('\\left|x-3\\right|<5',false),'\\left|x-3\\right|<5');assert.equal(thumbTex('|x|',false),'|x|');
  assert.equal(thumbTex('\\frac{|}{}',true),'\\frac{{}}{}');assert.equal(thumbTex('^{|}',true),'{}^{{}}');});
test('B-55 switching context never touches LaTeX: environments, row breaks, text',()=>{
  assert.equal(ar('\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}'),'\\begin{pmatrix}١&٢\\\\٣&٤\\end{pmatrix}');
  assert.equal(ar('\\begin{cases}x+y=5\\\\x-y=1\\end{cases}'),'\\begin{cases}س+ص=٥\\\\س-ص=١\\end{cases}');
  assert.equal(ar('5\\text{ cm}'),'٥\\text{ cm}');
  for(const t of ['\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}','\\left|x-3\\right|<5','\\lim_{x\\to2}\\frac{x^{2}-4}{x-2}','\\int_{0}^{1}x^{2}dx','\\sum_{n=1}^{10}n','\\{1,2,3\\}\\cup\\left]2,5\\right]'])
    assert.equal(la(ar(t)),t,'round trip '+t);
  assert.ok(!/[\u0600-\u06FF]/.test(ar('\\begin{pmatrix}x\\end{pmatrix}').replace(/\{[^}]*\}$/,'').match(/\\begin\{[^}]*\}/)[0]));});
test('B-55 derivative and function names follow the context (Kuwaiti books: د′(س), جا, جتا, ظا, لو)',()=>{
  assert.equal(ar("f'(x)=2"),"د'(س)=٢");assert.equal(la("د'(س)=٢"),"f'(x)=2");
  assert.equal(ar('\\sin^{2}x+\\cos^{2}x=1'),'\\text{جا}^{٢}س+\\text{جتا}^{٢}س=١');assert.equal(la(ar('\\sin^{2}x+\\cos^{2}x=1')),'\\sin^{2}x+\\cos^{2}x=1');
  assert.equal(ar('\\log_{2}8'),'\\text{لو}_{٢}٨');
  E.MED.form.trig=false;try{assert.equal(ar('\\sin x'),'\\sin س');}finally{E.MED.form.trig=true;}
  assert.equal(ar('\\lim_{x\\to2}x'),'\\lim_{س\\to٢}س','lim stays English (studio rule)');});
test('B-56 a sign after a comma or an opening bracket belongs to the number; an apostrophe is a prime',()=>{
  const k=t=>E.mParse(t).c;
  assert.equal(k('(3,-2)')[3].u,1,'A(3, −2)');assert.equal(k('(٣،-٢)')[3].u,1,'أ(٣، −٢)');
  assert.equal(k('3-2')[1].u,undefined,'binary minus stays binary');
  assert.equal(k("f'(x)")[1].v,'′');});
