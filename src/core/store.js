/* Local storage for small settings and IndexedDB for projects and fonts. Everything stays on this device. */
export const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){failed(e);return false;}}};
// a save that fails (storage full, private mode) is reported to the app, never swallowed silently
const failed=e=>{try{dispatchEvent(new CustomEvent('hms-save-failed',{detail:String(e&&e.name||e)}));}catch(x){}};
let dbp=null;
function db(){return dbp||(dbp=new Promise((res,rej)=>{try{const r=indexedDB.open('hms',2);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('projects'))d.createObjectStore('projects',{keyPath:'id'});if(!d.objectStoreNames.contains('fonts'))d.createObjectStore('fonts',{keyPath:'name'});if(!d.objectStoreNames.contains('bank'))d.createObjectStore('bank',{keyPath:'id'});};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}catch(e){rej(e);}}));}
async function tx(name,mode,fn){const d=await db();return new Promise((res,rej)=>{const t=d.transaction(name,mode),s=t.objectStore(name);const r=fn(s);t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);});}
export const idb={
  all:async name=>{try{return await tx(name,'readonly',s=>s.getAll())||[];}catch(e){return [];}},
  get:async(name,key)=>{try{return await tx(name,'readonly',s=>s.get(key));}catch(e){return null;}},
  put:async(name,val)=>{try{await tx(name,'readwrite',s=>s.put(val));return true;}catch(e){failed(e);return false;}},
  del:async(name,key)=>{try{await tx(name,'readwrite',s=>s.delete(key));return true;}catch(e){return false;}}};
// saved data can be damaged or from an older version: keep each field only if it has the same kind as the default
export const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function shape(v,def){if(!isObj(def))return v;if(!isObj(v))return structuredClone?structuredClone(def):JSON.parse(JSON.stringify(def));const out={...v};
  for(const [k,d] of Object.entries(def)){const x=v[k];if(isObj(d))out[k]=shape(x,d);else if(Array.isArray(d))out[k]=Array.isArray(x)?x:d.slice();else if(d===null)out[k]=x===undefined?null:x;else out[k]=typeof x===typeof d?x:d;}
  return out;}
