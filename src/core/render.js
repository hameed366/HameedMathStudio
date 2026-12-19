/* Turning a formula into pictures: canvas, PNG (with the formula inside it), JPG and vector SVG. */
import {mathLayout,MED} from './engine.js';
const DPR=()=>Math.min(3,window.devicePixelRatio||1);
let CRC=null;
function crc32(u){if(!CRC){CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0;}}
  let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function chunk(type,data){const o=new Uint8Array(12+data.length),dv=new DataView(o.buffer);dv.setUint32(0,data.length);
  for(let i=0;i<4;i++)o[4+i]=type.charCodeAt(i);o.set(data,8);dv.setUint32(8+data.length,crc32(o.subarray(4,8+data.length)));return o;}
const withDig=(dig,fn)=>{const old=MED.dig;MED.dig=dig||'h';try{return fn();}finally{MED.dig=old;}};
// eq = {tex, rtl, dig}; size in points; dpi decides the pixel density
export function eqCanvas(eq,{pt=16,dpi=300,bg='clear',color='#111111'}={}){return withDig(eq.dig,()=>{
  const k=dpi/72,fs=pt*k,c=document.createElement('canvas'),x=c.getContext('2d'),L=mathLayout(eq.tex,fs,x,eq.rtl),pad=Math.round(fs*.18);
  c.width=Math.max(8,Math.ceil(L.w+pad*2));c.height=Math.max(8,Math.ceil(L.a+L.d+pad*2));
  if(bg!=='clear'){x.fillStyle=bg==='white'?'#fff':bg;x.fillRect(0,0,c.width,c.height);}
  x.fillStyle=color;x.strokeStyle=color;L.draw(pad,pad+L.a);c.hms={a:L.a,d:L.d,pad};return c;});}
export async function eqPng(eq,o={}){const dpi=o.dpi||300,c=eqCanvas(eq,{...o,dpi}),u=new Uint8Array(await (await new Promise(r=>c.toBlob(r,'image/png'))).arrayBuffer());
  const ph=new Uint8Array(9),dv=new DataView(ph.buffer),ppm=Math.round(dpi/.0254);dv.setUint32(0,ppm);dv.setUint32(4,ppm);ph[8]=1;
  const meta=Uint8Array.from('arabic-math-eq\0'+encodeURIComponent(JSON.stringify({tex:eq.tex,rtl:!!eq.rtl,dig:eq.dig||'h',pt:o.pt||16})),ch=>ch.charCodeAt(0));
  return {blob:new Blob([u.subarray(0,33),chunk('pHYs',ph),chunk('tEXt',meta),u.subarray(33)],{type:'image/png'}),w:c.width,h:c.height,dpi};}
export async function eqJpg(eq,o={}){const c=eqCanvas(eq,{...o,bg:'white'});return {blob:await new Promise(r=>c.toBlob(r,'image/jpeg',.95)),w:c.width,h:c.height};}
export async function readPng(file){try{const u=new Uint8Array(await file.arrayBuffer()),dv=new DataView(u.buffer);if(u[1]!==80)return null;let o=8;
  while(o+8<=u.length){const len=dv.getUint32(o),ty=String.fromCharCode(...u.subarray(o+4,o+8));
    if(ty==='tEXt'){const s=String.fromCharCode(...u.subarray(o+8,o+8+len)),z=s.indexOf('\0');if(s.slice(0,z)==='arabic-math-eq')return JSON.parse(decodeURIComponent(s.slice(z+1)));}
    if(ty==='IEND')break;o+=12+len;}}catch(e){}return null;}
// small picture of a formula for buttons and lists
/* a keyboard/catalog template marks the cursor with «|»: in its picture that spot is an empty box, and a script needs a base box.
   Real equations (worksheet items, exam questions, steps, history) are drawn as they are: their «|» is an absolute-value bar (bug B-54) */
export function thumbTex(tex,ph){tex=String(tex);if(!ph)return tex;tex=tex.replace('|','{}');return /^[\^_]/.test(tex)?'{}'+tex:tex;}
export function thumb(cv,tex,rtl,{fs=20,maxW=260,maxH=0,minW=40,minH=28,dig,color='#111',bg='#fff',pad=8,ph=false}={}){tex=thumbTex(tex,ph);const on=MED.on,sh=MED.show,pc=MED.ph;MED.on=ph;MED.show=false;MED.ph=color;try{withDig(dig,()=>{
  const x=cv.getContext('2d');let L=mathLayout(tex,fs,x,rtl);let k=Math.min(1,(maxW-pad*2)/Math.max(1,L.w));if(maxH)k=Math.min(k,(maxH-pad*1.2)/Math.max(1,L.a+L.d));L=mathLayout(tex,fs*k,x,rtl);
  const W=Math.max(minW,L.w+pad*2),H=Math.max(minH,L.a+L.d+pad*1.2),d=DPR();cv.width=Math.round(W*d);cv.height=Math.round(H*d);cv.style.width=W+'px';cv.style.height=H+'px';
  const c=cv.getContext('2d');c.scale(d,d);if(bg){c.fillStyle=bg;c.fillRect(0,0,W,H);}else c.clearRect(0,0,W,H);c.fillStyle=color;c.strokeStyle=color;
  const L2=mathLayout(tex,fs*k,c,rtl);L2.draw((W-L2.w)/2,(H-(L2.a+L2.d))/2+L2.a);});}finally{MED.on=on;MED.show=sh;MED.ph=pc;}}
/* SVG: the layout draws onto a recording context that writes vector shapes and text */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function parseFont(f){const m=String(f).match(/^\s*(italic\s+)?(\d{3}|bold|normal)?\s*([\d.]+)px\s+(.+)$/);return m?{style:m[1]?'italic':'normal',weight:m[2]||'400',size:+m[3],family:m[4]}:{style:'normal',weight:'400',size:16,family:'sans-serif'};}
export function svgContext(measure){const out=[];let d='';const st={fillStyle:'#000',strokeStyle:'#000',lineWidth:1,font:'16px sans-serif',textAlign:'left',direction:'ltr',textBaseline:'alphabetic',globalAlpha:1,lineCap:'butt',lineJoin:'miter',dash:[]};
  const stack=[];const n=v=>Math.round(v*100)/100;let _cx=0,_cy=0;
  const style=(fill)=>fill?`fill="${st.fillStyle}"${st.globalAlpha<1?` fill-opacity="${st.globalAlpha}"`:''}`:`fill="none" stroke="${st.strokeStyle}" stroke-width="${n(st.lineWidth)}" stroke-linecap="${st.lineCap}" stroke-linejoin="${st.lineJoin}"${st.dash.length?` stroke-dasharray="${st.dash.map(n).join(' ')}"`:''}${st.globalAlpha<1?` stroke-opacity="${st.globalAlpha}"`:''}`;
  const ctx={save(){stack.push({...st,dash:[...st.dash]});},restore(){const s=stack.pop();if(s)Object.assign(st,s);},
    measureText(t){measure.font=st.font;return measure.measureText(t);},
    fillText(t,X,Y){const f=parseFont(st.font);let anchor=st.textAlign==='center'?'middle':(st.textAlign==='right'||st.textAlign==='end')?'end':'start';
      if(st.direction==='rtl'&&anchor!=='middle')anchor=anchor==='end'?'start':'end';
      out.push(`<text x="${n(X)}" y="${n(Y)}" font-family="${esc(f.family)}" font-size="${n(f.size)}" font-weight="${f.weight}" font-style="${f.style}" direction="${st.direction}" text-anchor="${anchor}" dominant-baseline="${st.textBaseline==='middle'?'central':'auto'}" ${style(true)}>${esc(t)}</text>`);},
    strokeText(t,X,Y){const f=parseFont(st.font);let anchor=st.textAlign==='center'?'middle':(st.textAlign==='right'||st.textAlign==='end')?'end':'start';if(st.direction==='rtl'&&anchor!=='middle')anchor=anchor==='end'?'start':'end';
      out.push(`<text x="${n(X)}" y="${n(Y)}" font-family="${esc(f.family)}" font-size="${n(f.size)}" font-weight="${f.weight}" direction="${st.direction}" text-anchor="${anchor}" dominant-baseline="${st.textBaseline==='middle'?'central':'auto'}" fill="none" stroke="${st.strokeStyle}" stroke-width="${n(st.lineWidth)}" stroke-linejoin="round">${esc(t)}</text>`);},
    mirrorText(t,X,Y,c){const f=parseFont(st.font);out.push(`<text transform="translate(${n(2*c)} 0) scale(-1 1)" x="${n(X)}" y="${n(Y)}" font-family="${esc(f.family)}" font-size="${n(f.size)}" font-weight="${f.weight}" ${style(true)}>${esc(t)}</text>`);},
    fillRect(X,Y,W,H){out.push(`<rect x="${n(X)}" y="${n(Y)}" width="${n(W)}" height="${n(H)}" ${style(true)}/>`);},
    strokeRect(X,Y,W,H){out.push(`<rect x="${n(X)}" y="${n(Y)}" width="${n(W)}" height="${n(H)}" ${style(false)}/>`);},
    clearRect(){},beginPath(){d='';},closePath(){d+='Z';},
    moveTo(X,Y){d+=`M${n(X)} ${n(Y)}`;_cx=X;_cy=Y;},lineTo(X,Y){d+=`L${n(X)} ${n(Y)}`;_cx=X;_cy=Y;},
    quadraticCurveTo(a,b,X,Y){d+=`Q${n(a)} ${n(b)} ${n(X)} ${n(Y)}`;_cx=X;_cy=Y;},
    bezierCurveTo(a,b,c2,d2,X,Y){d+=`C${n(a)} ${n(b)} ${n(c2)} ${n(d2)} ${n(X)} ${n(Y)}`;_cx=X;_cy=Y;},
    arc(X,Y,r,a0,a1){const full=Math.abs(a1-a0)>=Math.PI*2-1e-6;const p=(a)=>[X+r*Math.cos(a),Y+r*Math.sin(a)];const [sx,sy]=p(a0);d+=(d?'L':'M')+`${n(sx)} ${n(sy)}`;
      if(full){const [mx,my]=p(a0+Math.PI);d+=`A${n(r)} ${n(r)} 0 1 1 ${n(mx)} ${n(my)}A${n(r)} ${n(r)} 0 1 1 ${n(sx)} ${n(sy)}`;}
      else{const [ex,ey]=p(a1);d+=`A${n(r)} ${n(r)} 0 ${Math.abs(a1-a0)>Math.PI?1:0} 1 ${n(ex)} ${n(ey)}`;}},
    rect(X,Y,W,H){d+=`M${n(X)} ${n(Y)}h${n(W)}v${n(H)}h${n(-W)}Z`;},roundRect(X,Y,W,H){this.rect(X,Y,W,H);},
    stroke(){if(d)out.push(`<path d="${d}" ${style(false)}/>`);},fill(){if(d)out.push(`<path d="${d}" ${style(true)}/>`);},
    setLineDash(a){st.dash=a||[];},clip(){},translate(){},scale(){},setTransform(){},rotate(){},
    get svg(){return out.join('');}};
  for(const k of Object.keys(st))if(k!=='dash')Object.defineProperty(ctx,k,{get:()=>st[k],set:v=>{st[k]=v;}});
  return ctx;}
export function eqSvg(eq,{pt=16,color='#111111',bg='clear'}={}){return withDig(eq.dig,()=>{const m=document.createElement('canvas').getContext('2d'),fs=pt*96/72,x=svgContext(m),L=mathLayout(eq.tex,fs,x,eq.rtl),pad=Math.round(fs*.18);
  x.fillStyle=color;x.strokeStyle=color;L.draw(pad,pad+L.a);const W=Math.ceil(L.w+pad*2),H=Math.ceil(L.a+L.d+pad*2);
  const meta=esc(JSON.stringify({tex:eq.tex,rtl:!!eq.rtl,dig:eq.dig||'h'}));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><metadata>${meta}</metadata>${bg==='white'?`<rect width="${W}" height="${H}" fill="#fff"/>`:''}${x.svg}</svg>`;});}
export function readSvg(text){const m=String(text).match(/<metadata>([\s\S]*?)<\/metadata>/);if(!m)return null;try{const t=m[1].replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');const d=JSON.parse(t);return typeof d.tex==='string'?d:null;}catch(e){return null;}}
