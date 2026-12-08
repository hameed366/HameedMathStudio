/* The visual editor: the equation is typed directly on its rendered picture.
   The formula string is the model; the cursor is a position in it, drawn by the typesetter itself. */
import {mathLayout,MED,FONT} from '../core/engine.js';
import {toks,pairs,stops,tokAt,tokEndAt,atomEnd,level,inText,isL,isR,isBegin,isEnd,isCmd,envAt} from '../core/tex-tools.js';
export function createEditor(env){
  // env: {canvas, kb, sheet, get(fid)->{tex,rtl,dig}, set(fid,tex), rtl(), dig(), color(), zoom(), t, onChange, onCaret, onSubmit, onPasteImage, shortcuts(), onSuggest}
  let fid='fx',focused=false,blink=true,blinkT=null,map=null,lastFs=40,lastTyped=0;
  const st={fx:{C:0,A:null,h:[],f:[]},fa:{C:0,A:null,h:[],f:[]}};
  const val=()=>env.get(fid),S=()=>st[fid];
  function setVal(v,C,A=null,merge=false){const s=S(),now=Date.now();
    if(!(merge&&now-lastTyped<700&&s.h.length)){s.h.push({v:val(),C:s.C});if(s.h.length>300)s.h.shift();}
    lastTyped=merge?now:0;s.f=[];env.set(fid,v);s.C=Math.max(0,Math.min(C,v.length));s.A=A;map=null;env.onChange&&env.onChange(fid);}
  function snap(){const s=S(),v=val(),ss=stops(v);if(!ss.includes(s.C)){let best=ss[0]||0;for(const p of ss)if(Math.abs(p-s.C)<Math.abs(best-s.C))best=p;s.C=best;}if(s.A!=null&&s.A>v.length)s.A=null;}
  function marks(v,C,A){const ins=[[C,'\\caret ']];if(A!=null&&A!==C)ins.push([Math.min(A,C),'\\selA '],[Math.max(A,C),'\\selB ']);
    ins.sort((p,q)=>q[0]-p[0]||(p[1]==='\\selB '?-1:1));let out=v;for(const [p,m] of ins)out=out.slice(0,p)+m+out.slice(p);return out;}
  function fit(x,W,H,tex){let fs=52*env.zoom(),L=mathLayout(tex,fs,x,env.rtl());const k=Math.min(1,(W-60)/Math.max(1,L.w),(H-30)/Math.max(1,L.a+L.d));return Math.max(10,fs*k);}
  function draw(){const cv=env.canvas,W=cv.clientWidth,H=cv.clientHeight;if(!W)return;const d=Math.min(3,window.devicePixelRatio||1);cv.width=Math.round(W*d);cv.height=Math.round(H*d);
    const x=cv.getContext('2d');x.scale(d,d);const s=S(),v=val(),old=MED.dig;MED.dig=env.dig();
    if(!v.trim()&&!focused){x.fillStyle='#8a93a8';x.font=`15px ${FONT}`;x.textAlign='center';x.direction=env.dirUI();x.fillText(env.t('pvEmpty'),W/2,H/2+5);MED.dig=old;env.onCaret&&env.onCaret(s.C,v.length);return;}
    MED.on=true;MED.show=focused&&blink;MED.selA=MED.selB=null;MED.color='#c9a227';const tex=marks(v,s.C,s.A),fs=fit(x,W,H,tex);lastFs=fs;
    const L=mathLayout(tex,fs,x,env.rtl()),ox=(W-L.w)/2,oy=(H-(L.a+L.d))/2+L.a;
    if(s.A!=null&&s.A!==s.C){MED.show=false;const sc=document.createElement('canvas').getContext('2d');mathLayout(tex,fs,sc,env.rtl()).draw(ox,oy);MED.show=focused&&blink;
      const A=MED.selA,B=MED.selB;if(A&&B&&Math.abs(A.y-B.y)<1){const f=Math.max(A.fs,B.fs);x.fillStyle='rgba(201,162,39,.22)';x.fillRect(Math.min(A.x,B.x),A.y-f*.85,Math.abs(A.x-B.x),f*1.15);}}
    x.fillStyle=env.color();x.strokeStyle=env.color();L.draw(ox,oy);MED.on=false;MED.dig=old;
    if(MED.pos){env.kb.style.left=Math.max(0,Math.min(W-4,MED.pos.x))+'px';env.kb.style.top=Math.max(0,Math.min(H-24,MED.pos.y-20))+'px';}
    env.onCaret&&env.onCaret(s.C,v.length);}
  function positions(){if(map)return map;const cv=env.canvas,W=cv.clientWidth,H=cv.clientHeight,v=val(),sc=document.createElement('canvas').getContext('2d'),old=MED.dig;MED.dig=env.dig();
    MED.on=true;MED.show=false;const out=[];for(const p of stops(v)){MED.pos=null;const tex=marks(v,p,null),L=mathLayout(tex,lastFs,sc,env.rtl());L.draw((W-L.w)/2,(H-(L.a+L.d))/2+L.a);if(MED.pos)out.push({p,x:MED.pos.x,y:MED.pos.y,fs:MED.pos.fs});}
    MED.on=false;MED.dig=old;return map=out;}
  function nearest(px,py,filter){let best=null,bd=1e9;for(const q of positions()){if(filter&&!filter(q))continue;const dd=Math.abs(q.x-px)+1.6*Math.abs(q.y-q.fs*.3-py);if(dd<bd){bd=dd;best=q;}}return best;}
  const selRange=()=>{const s=S();return s.A==null||s.A===s.C?null:[Math.min(s.A,s.C),Math.max(s.A,s.C)];};
  function insert(str,merge){const v=val(),s=S(),r=selRange(),a=r?r[0]:s.C,b=r?r[1]:s.C,sel=v.slice(a,b),at=str.indexOf('|');let ins,pos;
    if(at>=0&&sel){ins=str.replace('|',sel);const rest=ins.slice(at+sel.length),m=rest.search(/\{\}|\[\]|& |\\\\ /);pos=a+(m>=0?at+sel.length+m+1:ins.length);}
    else{ins=str.replace('|','');pos=a+(at>=0?at:ins.length);}
    if(/^[a-zA-Z]/.test(ins)&&/\\[a-zA-Z]+$/.test(v.slice(0,a))){ins=' '+ins;pos++;}
    setVal(v.slice(0,a)+ins+v.slice(b),pos,null,merge);snap();draw();suggest();}
  // the run of letters just typed, for suggestions and typing shortcuts
  function wordBefore(){const v=val(),C=S().C;const m=v.slice(0,C).match(/([a-zA-Zء-ي\-<>=!+]{2,})$/);return m?m[1]:'';}
  function suggest(){if(!env.onSuggest)return;const w=wordBefore();env.onSuggest(w);}
  function applyShortcut(){const w=wordBefore();if(!w)return false;const sc=env.shortcuts();for(let len=Math.min(w.length,12);len>=2;len--){const tail=w.slice(-len),hit=sc.find(s=>s[0]===tail);
      if(hit){dropBefore(len);insert(hit[1]);return true;}}return false;}
  // remove the typed letters, then put the symbol in their place (no wrapping)
  function dropBefore(len){const v=val(),s=S();setVal(v.slice(0,s.C-len)+v.slice(s.C),s.C-len,null,true);}
  function replaceWord(tex){const w=wordBefore();if(w)dropBefore(w.length);insert(tex);}
  function typed(ch){const v=val(),s=S(),r=selRange();
    if(inText(v,s.C)){if(ch==='{'||ch==='}'||ch==='\\')return;return insert(ch,true);}
    switch(ch){
      case '/':{if(r)return insert('\\frac{|}{}');const L=level(v,s.C),i=L.b.indexOf(s.C);
        if(i>0){const a=L.b[i-1],at=v.slice(a,s.C).trim();if(at&&!/^(\\(times|div|pm|mp|cdot|le|ge|ne|approx|to|Rightarrow|in|cup|cap)\s?|[+\-−=<>×÷±≤≥≠,،&]|\\\\)$/.test(at)){s.A=a;return insert('\\frac{|}{}');}}
        return insert('\\frac{|}{}');}
      case '^':case '_':return insert(ch+'{|}');
      case '(':return insert('\\left(|\\right)');case '[':return insert('\\left[|\\right]');case '{':return insert('\\left\\{|\\right\\}');
      case ')':case ']':case '}':{const T=toks(v),k=tokAt(T,s.C);if(k>=0&&isR(T[k].v)&&T[k].v.trim().endsWith(ch)){s.C=T[k].b;s.A=null;snap();draw();return;}return insert(ch==='}'?'\\}':ch,true);}
      case '*':return insert('\\times ');case '%':return insert('\\%',true);
      case '\n':case '\r':{if(envAt(v,s.C))return insert(' \\\\ ');return insert('\\\\ ');}
      case ' ':if(applyShortcut())return;return insert('\\ ',true);
      case '\\':case '$':case '#':case '~':return;
      case '&':if(envAt(v,s.C))return insert(' & ');return;
      default:return insert(ch,true);}}
  function contents(v,T,M,S0,E){const parts=[];let k=tokAt(T,S0);if(k<0)return parts;const head=T[k].v;if(head!=='{'&&head!=='[')k++;
    for(;k<T.length&&T[k].a<E;k++){if((T[k].v==='{'||T[k].v==='[')&&M.has(k)){const c=M.get(k);parts.push(v.slice(T[k].b,T[c].a));k=c;}}return parts;}
  function structFrom(v,T,M,k){let j=k;while(j>0&&(T[j-1].v==='}'||T[j-1].v===']')&&M.has(j-1))j=M.get(j-1);
    const hk=j>0&&(isCmd(T[j-1].v)||T[j-1].v==='^'||T[j-1].v==='_')?j-1:j;return {S:T[hk].a,E:T[atomEnd(v,T,M,hk)].b,hk};}
  function backspace(){const v=val(),s=S(),r=selRange();if(r){setVal(v.slice(0,r[0])+v.slice(r[1]),r[0]);snap();return draw();}if(!s.C)return;
    const T=toks(v),M=pairs(T),k=tokEndAt(T,s.C);if(k<0)return;const tv=T[k].v;
    if(tv===' '&&k>0){setVal(v.slice(0,T[k].a)+v.slice(s.C),T[k].a);return backspace();}
    if(tv==='&'||(tv==='\\\\'&&envAt(v,s.C))){s.C=T[k].a;s.A=null;snap();return draw();}   // cell edges move, they do not break the table
    if(isBegin(tv)&&M.has(k)){const e=M.get(k),inner=v.slice(T[k].b,T[e].a);if(!inner.replace(/[&\\\s]/g,'')){setVal(v.slice(0,T[k].a)+v.slice(T[e].b),T[k].a);snap();return draw();}s.C=T[k].a;s.A=null;snap();return draw();}
    if(isEnd(tv)&&M.has(k)){s.A=T[M.get(k)].a;s.C=T[k].b;return draw();}
    if(tv==='{'||tv==='['){const g=structFrom(v,T,M,k),parts=contents(v,T,M,g.S,g.E);
      if(parts.every(p=>!p.trim()))setVal(v.slice(0,g.S)+v.slice(g.E),g.S);
      else{const keep=T[g.hk].v.trim()==='\\text'?parts.join(''):parts.filter(p=>p.trim()).join(' ');setVal(v.slice(0,g.S)+keep+v.slice(g.E),g.S);}
      snap();return draw();}
    if(isL(tv)&&M.has(k)){const e=M.get(k);setVal(v.slice(0,T[k].a)+v.slice(T[k].b,T[e].a)+v.slice(T[e].b),T[k].a);snap();return draw();}
    if((tv==='}'||tv===']')&&M.has(k)){const g=structFrom(v,T,M,M.get(k));s.A=g.S;s.C=g.E;return draw();}
    if(isR(tv)&&M.has(k)){s.A=T[M.get(k)].a;s.C=T[k].b;return draw();}
    setVal(v.slice(0,T[k].a)+v.slice(s.C),T[k].a,null,true);snap();draw();suggest();}
  function delFwd(){const v=val(),s=S();if(selRange())return backspace();const T=toks(v),k=tokAt(T,s.C);if(k<0)return;const tv=T[k].v;
    if(tv==='{'||tv==='}'||tv==='['||tv===']'||tv==='&'||tv==='\\\\'||isL(tv)||isR(tv)||isBegin(tv)||isEnd(tv)||tv==='^'||tv==='_'||(isCmd(tv)&&T[k+1]&&T[k+1].v==='{'))return move(1,false);
    setVal(v.slice(0,s.C)+v.slice(T[k].b),s.C);snap();draw();}
  function move(dir,shift){const v=val(),s=S();
    if(shift){if(s.A==null)s.A=s.C;const L=level(v,s.A);let i=L.b.indexOf(s.C);if(i<0){i=L.b.findIndex(b=>b>=s.C);if(i<0)i=L.b.length-1;}
      s.C=L.b[Math.max(0,Math.min(L.b.length-1,i+dir))];if(s.C===s.A)s.A=null;return draw();}
    const r=selRange();if(r){s.C=dir>0?r[1]:r[0];s.A=null;snap();return draw();}
    const ss=stops(v),i=ss.indexOf(s.C);s.C=ss[Math.max(0,Math.min(ss.length-1,i+dir))]??0;s.A=null;draw();}
  function vert(dir){const s=S(),cur=positions().find(q=>q.p===s.C);if(!cur)return;const q=nearest(cur.x,cur.y-cur.fs*.3+dir*cur.fs*.9,q=>dir<0?q.y<cur.y-cur.fs*.25:q.y>cur.y+cur.fs*.25);if(q){s.C=q.p;s.A=null;draw();}}
  function tab(dir){const v=val(),s=S(),ss=stops(v);
    const box=p=>{const b=v.slice(Math.max(0,p-12),p);return v[p-1]==='{'||v[p-1]==='['||/& ?$/.test(b)||/\\\\ ?$/.test(b)&&!!envAt(v,p)||/\\begin\{[a-zA-Z]*\}$/.test(v.slice(0,p))||/\\left\S?\s?$/.test(b);};
    const list=dir>0?ss.filter(p=>p>s.C&&box(p)):ss.filter(p=>p<s.C&&box(p)).reverse();s.C=list.length?list[0]:dir>0?v.length:0;s.A=null;snap();draw();}
  function undo(){const s=S();if(!s.h.length)return;s.f.push({v:val(),C:s.C});const h=s.h.pop();env.set(fid,h.v);s.C=h.C;s.A=null;map=null;snap();env.onChange&&env.onChange(fid);draw();}
  function redo(){const s=S();if(!s.f.length)return;s.h.push({v:val(),C:s.C});const h=s.f.pop();env.set(fid,h.v);s.C=h.C;s.A=null;map=null;snap();env.onChange&&env.onChange(fid);draw();}
  const SENT='​​';let composing=false;
  const resetKb=()=>{env.kb.value=SENT;try{env.kb.setSelectionRange(2,2);}catch(e){}};
  function handleInput(){const v=env.kb.value;if(v===SENT)return;if(v.length<SENT.length&&!v.replace(/​/g,''))backspace();else for(const ch of v.replace(/​/g,''))typed(ch);resetKb();}
  function wire(){const kb=env.kb,sh=env.sheet;resetKb();
    kb.addEventListener('focus',()=>{focused=true;sh.classList.add('focus');blink=true;clearInterval(blinkT);blinkT=setInterval(()=>{blink=!blink;draw();},530);draw();env.onFocus&&env.onFocus();});
    kb.addEventListener('blur',()=>{focused=false;sh.classList.remove('focus');clearInterval(blinkT);draw();});
    kb.addEventListener('compositionstart',()=>{composing=true;});kb.addEventListener('compositionend',()=>{composing=false;handleInput();});
    kb.addEventListener('input',()=>{if(!composing)handleInput();});
    kb.addEventListener('keydown',e=>{if(e.isComposing||composing)return;const k=e.key,mod=e.ctrlKey||e.metaKey,s=S(),rtl=env.rtl();
      const fwd=rtl?'ArrowLeft':'ArrowRight',back=rtl?'ArrowRight':'ArrowLeft';let done=true;
      if(mod&&k.toLowerCase()==='z'&&!e.shiftKey)undo();else if(mod&&(k.toLowerCase()==='y'||(k.toLowerCase()==='z'&&e.shiftKey)))redo();
      else if(mod&&k.toLowerCase()==='a'){s.A=0;s.C=val().length;draw();}
      else if(mod&&k==='Enter')env.onSubmit&&env.onSubmit();
      else if(mod)done=false;
      else if(k==='Backspace')backspace();else if(k==='Delete')delFwd();
      else if(k===fwd)move(1,e.shiftKey);else if(k===back)move(-1,e.shiftKey);
      else if(k==='ArrowUp')vert(-1);else if(k==='ArrowDown')vert(1);
      else if(k==='Tab')tab(e.shiftKey?-1:1);
      else if(k==='Home'){s.C=0;s.A=null;draw();}else if(k==='End'){s.C=val().length;s.A=null;draw();}
      else if(k==='Enter')typed('\n');else if(k==='Escape')kb.blur();
      else done=false;
      if(done){e.preventDefault();blink=true;}});
    kb.addEventListener('copy',e=>{const r=selRange();e.clipboardData.setData('text/plain',r?val().slice(r[0],r[1]):val());e.preventDefault();});
    kb.addEventListener('cut',e=>{const r=selRange();if(!r)return;e.clipboardData.setData('text/plain',val().slice(r[0],r[1]));e.preventDefault();backspace();});
    // B-52: an empty paste (nothing on the clipboard) is not cancelled; any real content is inserted by the editor itself
    kb.addEventListener('paste',e=>{const cd=e.clipboardData;if(!cd||!cd.types||!cd.types.length)return;e.preventDefault();const f=[...(cd.files||[])].find(f=>/image\/png|image\/svg/.test(f.type));if(f)return env.onPasteImage&&env.onPasteImage(f);
      let tx=cd.getData('text/plain');if(!tx)return;tx=tx.trim();if(tx.startsWith('<math')||tx.startsWith('<m:math'))return env.onPasteMathML&&env.onPasteMathML(tx);
      tx=tx.replace(/^\$+|\$+$/g,'');if(/[\\{}^_]/.test(tx))insert(tx.replace(/\r?\n/g,' '));else for(const ch of tx)typed(ch);resetKb();});
    sh.addEventListener('pointerdown',e=>{if(e.button>0||e.target.closest('button'))return;e.preventDefault();const r=env.canvas.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
      kb.focus({preventScroll:true});if(!val()){draw();return;}const q=nearest(px,py),s=S();if(q){if(e.shiftKey){if(s.A==null)s.A=s.C;s.C=q.p;}else{s.C=q.p;s.A=null;}}blink=true;draw();});
    sh.addEventListener('dblclick',()=>{const s=S(),v=val(),L=level(v,s.C),i=L.b.findIndex(b=>b>=s.C);if(i>0){s.A=L.b[i-1];s.C=L.b[i];draw();}});}
  return {wire,draw,insert,undo,redo,typed,backspace,move,replaceWord,vert,tab,
    focus(){env.kb.focus({preventScroll:true});},
    get fid(){return fid;},get caret(){return S().C;},
    setField(id){if(id===fid)return;fid=id;map=null;snap();draw();},
    // replace the whole formula (import, library, worksheet editing)
    setValue(v,record=true){if(record)setVal(v,v.length);else{env.set(fid,v);S().C=v.length;S().A=null;map=null;}snap();draw();},
    setCaret(p){S().C=p;S().A=null;snap();draw();},
    reset(){for(const id of ['fx','fa']){st[id].C=env.get(id).length;st[id].A=null;st[id].h=[];st[id].f=[];}map=null;const keep=fid;fid='fx';snap();fid='fa';snap();fid=keep;draw();},
    refresh(){map=null;snap();draw();},
    selection:()=>{const r=selRange();return r?val().slice(r[0],r[1]):'';},
    selectAll(){const s=S();s.A=0;s.C=val().length;draw();}};
}
