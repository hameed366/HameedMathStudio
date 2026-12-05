// regression: damaged saved settings of the wrong shape stopped the app from starting (bug B-31, B-32)
import test from 'node:test';import assert from 'node:assert/strict';
globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};globalThis.window={dispatchEvent(){}};globalThis.CustomEvent=class{};
const {shape,isObj}=await import('../src/core/store.js');
const def={kind:'cuboid',p:{a:5,b:3},view:{yaw:30},list:[1,2],x:null};
test('null or wrong-kind saved value gives the defaults',()=>{for(const v of [null,'x',5,[1],undefined])assert.deepEqual(shape(v,def),def);});
test('nested null object is replaced by its default',()=>{const o=shape({kind:'cone',p:null},def);assert.equal(o.kind,'cone');assert.deepEqual(o.p,{a:5,b:3});});
test('fields of the wrong type fall back, good ones are kept',()=>{const o=shape({p:{a:'big',b:7},list:'no',view:[]},def);assert.deepEqual(o.p,{a:5,b:7});assert.deepEqual(o.list,[1,2]);assert.deepEqual(o.view,{yaw:30});});
test('extra unknown fields are kept',()=>{assert.equal(shape({extra:1},def).extra,1);});
test('isObj',()=>{assert.ok(isObj({}));assert.ok(!isObj([]));assert.ok(!isObj(null));});
