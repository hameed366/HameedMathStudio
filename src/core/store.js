/* Local storage for small settings and IndexedDB for projects and fonts. Everything stays on this device. */
export const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}};
let dbp=null;
function db(){return dbp||(dbp=new Promise((res,rej)=>{try{const r=indexedDB.open('hms',2);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('projects'))d.createObjectStore('projects',{keyPath:'id'});if(!d.objectStoreNames.contains('fonts'))d.createObjectStore('fonts',{keyPath:'name'});if(!d.objectStoreNames.contains('bank'))d.createObjectStore('bank',{keyPath:'id'});};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}catch(e){rej(e);}}));}
async function tx(name,mode,fn){const d=await db();return new Promise((res,rej)=>{const t=d.transaction(name,mode),s=t.objectStore(name);const r=fn(s);t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);});}
export const idb={
  all:async name=>{try{return await tx(name,'readonly',s=>s.getAll())||[];}catch(e){return [];}},
  get:async(name,key)=>{try{return await tx(name,'readonly',s=>s.get(key));}catch(e){return null;}},
  put:async(name,val)=>{try{await tx(name,'readwrite',s=>s.put(val));return true;}catch(e){return false;}},
  del:async(name,key)=>{try{await tx(name,'readwrite',s=>s.delete(key));return true;}catch(e){return false;}}};
