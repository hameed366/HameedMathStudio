/* Hameed Math Studio Pro — typesetting engine.
   A LaTeX subset parsed into a tree and laid out on a 2D canvas context, with a real right-to-left
   Arabic layout (exponent on the left, mirrored radical, mirrored brackets, Hindi digits) — no text reversal. */
export const AR='٠١٢٣٤٥٦٧٨٩';
export let FONT='"IBM Plex Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif',FONT_SERIF='"Amiri","Times New Roman",serif',FONT_LAT='"Times New Roman",Times,serif';
// digits and symbols, Arabic letters, Latin letters (each chosen in Settings → Fonts)
export function setFonts(ui,arabic,latin){if(ui)FONT=ui;if(arabic)FONT_SERIF=arabic;if(latin)FONT_LAT=latin;}
// visual-editing state shared with the typesetter: cursor, selection marks, empty boxes, digit style
export const MED={ph:null,on:false,show:true,pos:null,selA:null,selB:null,color:'#1d3fa8',dig:'h',
  // Arabic symbol shapes differ between books; each can be mirrored or kept as is (Settings → Arabic symbol shapes)
  form:{rel:true,arr:false,int:true,root:true,trig:true},_arr:0};
function MCARET(X,Y,fs,x){MED.pos={x:X,y:Y,fs};if(MED.on&&MED.show){x.save();x.fillStyle=MED.color;x.fillRect(X-Math.max(.8,fs*.025),Y-fs*.8,Math.max(1.6,fs*.05),fs*1.04);x.restore();}}
/* ---------- math typesetting: a LaTeX subset drawn on canvas, Arabic right-to-left aware ---------- */
const MCMD={times:'×',div:'÷',pm:'±',mp:'∓',cdot:'·',le:'≤',leq:'≤',ge:'≥',geq:'≥',ne:'≠',neq:'≠',approx:'≈',equiv:'≡',pi:'π',infty:'∞',degree:'°',circ:'°',angle:'∠',
  triangle:'△',perp:'⊥',parallel:'∥',in:'∈',notin:'∉',cup:'∪',cap:'∩',subset:'⊂',cdots:'⋯',ldots:'…',dots:'…',alpha:'α',beta:'β',theta:'θ',gamma:'γ',lambda:'λ',mu:'μ',
  sigma:'σ',Delta:'Δ',to:'→',rightarrow:'→',Rightarrow:'⇒',therefore:'∴',percent:'%','%':'%',quad:' ',qquad:'  ',',':' ',';':' ',' ':' ','{':'{','}':'}',lbrace:'{',rbrace:'}'};
Object.assign(MCMD,{
  // Greek
  delta:'δ',epsilon:'ε',varepsilon:'ε',zeta:'ζ',eta:'η',vartheta:'ϑ',iota:'ι',kappa:'κ',nu:'ν',xi:'ξ',rho:'ρ',varrho:'ϱ',tau:'τ',upsilon:'υ',phi:'φ',varphi:'φ',chi:'χ',psi:'ψ',omega:'ω',varsigma:'ς',
  Gamma:'Γ',Theta:'Θ',Lambda:'Λ',Xi:'Ξ',Pi:'Π',Sigma:'Σ',Upsilon:'Υ',Phi:'Φ',Psi:'Ψ',Omega:'Ω',
  // operations and relations
  ast:'∗',star:'⋆',bullet:'•',oplus:'⊕',ominus:'⊖',otimes:'⊗',odot:'⊙',setminus:'∖',backslash:'∖',mid:'∣',nmid:'∤',
  sim:'∼',simeq:'≃',cong:'≅',ncong:'≇',propto:'∝',ll:'≪',gg:'≫',nless:'≮',ngtr:'≯',doteq:'≐',asymp:'≍',prec:'≺',succ:'≻',
  // sets and logic
  subseteq:'⊆',supset:'⊃',supseteq:'⊇',nsubseteq:'⊈',notsubset:'⊄',ni:'∋',emptyset:'∅',varnothing:'∅',forall:'∀',exists:'∃',nexists:'∄',neg:'¬',lnot:'¬',land:'∧',wedge:'∧',lor:'∨',vee:'∨',
  N:'ℕ',Z:'ℤ',Q:'ℚ',R:'ℝ',C:'ℂ',aleph:'ℵ',
  // arrows
  leftarrow:'←',gets:'←',leftrightarrow:'↔',Leftarrow:'⇐',Leftrightarrow:'⇔',iff:'⇔',implies:'⇒',uparrow:'↑',downarrow:'↓',updownarrow:'↕',mapsto:'↦',nearrow:'↗',searrow:'↘',
  rightleftharpoons:'⇌',leftrightharpoons:'⇋',longrightarrow:'⟶',longleftarrow:'⟵',rightharpoonup:'⇀',
  // calculus
  int:'∫',iint:'∬',iiint:'∭',oint:'∮',sum:'∑',prod:'∏',partial:'∂',nabla:'∇',prime:'′',because:'∵',
  // geometry
  measuredangle:'∡',sphericalangle:'∢',square:'□',Box:'□',bigcirc:'○',diamond:'◇',nparallel:'∦',sim2:'∼',arc:'⌒',overarc:'⌒',
  // physics and misc
  hbar:'ℏ',ell:'ℓ',Re:'ℜ',Im:'ℑ',wp:'℘',angstrom:'Å',AA:'Å',ohm:'Ω',mho:'℧',celsius:'℃',micro:'µ',permil:'‰',dagger:'†',checkmark:'✓',
  lfloor:'⌊',rfloor:'⌋',lceil:'⌈',rceil:'⌉',langle:'⟨',rangle:'⟩',vert:'|',Vert:'‖',lvert:'|',rvert:'|','|':'‖',
  oiint:'∯',bigcup:'⋃',bigcap:'⋂',frown:'⌒',
  '!':'','.':'','&':' ','#':'#','$':'$','_':'_'});
const BIGOP=new Set(['∑','∏','∐','⋃','⋂','∫','∬','∭','∮','∯']),INTS=new Set(['∫','∬','∭','∮','∯']),LIMS=new Set(['lim','نهـا','نها','max','min','sup','inf']);
const MFUNC=['sin','cos','tan','cot','sec','csc','arcsin','arccos','arctan','sinh','cosh','tanh','log','ln','lg','exp','lim','max','min','det','gcd','lcm','mod','deg','dim','arg'];
const MACC=['overleftrightarrow','vec','overrightarrow','overleftarrow','bar','overline','underline','hat','widehat','tilde','dot','ddot'];
const MOPS='+−=<>≤≥≠≈±∓×÷·≡→⇒∈∉⊂∪∩∝∼≃≅≪≫⊆⊃⊇←↔⇐⇔⇌⇋⟶⟵↦∧∨';
const MBR={'(':')',')':'(','[':']',']':'[','{':'}','}':'{'},MREL={'<':'>','>':'<','≤':'≥','≥':'≤','≮':'≯','≯':'≮','≰':'≱','≱':'≰','⊂':'⊃','⊃':'⊂','⊆':'⊇','⊇':'⊆','∈':'∋','∋':'∈'},
  MARR={'→':'←','←':'→','⇒':'⇐','⇐':'⇒','⟶':'⟵','⟵':'⟶','↦':'↤','⟹':'⟸','⟸':'⟹'};
// what a right-to-left equation mirrors: brackets always; comparison signs and arrows as chosen in the settings
const MMIRROR=new Proxy({},{get:(_,v)=>MBR[v]||(MED.form.rel&&MREL[v])||((MED.form.arr||MED._arr>0)&&MARR[v])||undefined,has:(_,v)=>!!(MBR[v]||(MED.form.rel&&MREL[v])||((MED.form.arr||MED._arr>0)&&MARR[v]))});
// several lines separated by \\ (used for steps in answers)
function mParse(src){const s=String(src||'');let d=0,st=0;const parts=[];
  for(let j=0;j<s.length;j++){const ch=s[j];
    if(s.startsWith('\\begin{',j)){d++;j=s.indexOf('}',j);if(j<0)break;continue;}if(s.startsWith('\\end{',j)){d--;j=s.indexOf('}',j);if(j<0)break;continue;}
    if(ch==='\\'&&s[j+1]==='\\'&&!d){parts.push(s.slice(st,j));j++;st=j+1;continue;}if(ch==='\\'){j++;continue;}if(ch==='{')d++;else if(ch==='}')d--;}
  if(!parts.length)return mParse1(s);parts.push(s.slice(st));return {t:'lines',rows:parts.map(mParse1)};}
// split at a separator that is not inside braces or a nested environment
export function splitTop(s,sep){const out=[];let d=0,st=0;for(let j=0;j<s.length;j++){
    if(s.startsWith('\\begin{',j)){d++;j=s.indexOf('}',j);if(j<0)break;continue;}if(s.startsWith('\\end{',j)){d--;j=s.indexOf('}',j);if(j<0)break;continue;}
    if(d===0&&s.startsWith(sep,j)&&!(sep==='&'&&s[j-1]==='\\')){out.push(s.slice(st,j));j+=sep.length-1;st=j+1;continue;}
    if(s[j]==='\\'){j++;continue;}if(s[j]==='{')d++;else if(s[j]==='}')d--;}out.push(s.slice(st));return out;}
const ENV_DELIM={pmatrix:['(',')'],bmatrix:['[',']'],Bmatrix:['{','}'],vmatrix:['|','|'],Vmatrix:['Vert','Vert'],cases:['{','.'],rcases:['.','}']};
function buildEnv(env,inner){let rows=splitTop(inner,'\\\\');if(rows.length>1&&!rows[rows.length-1].trim())rows.pop();
  const cells=rows.map(r=>splitTop(r,'&').map(c=>{const p=mParse1(c);if(!p.c.some(k=>k.t!=='caret'&&k.t!=='mark'))p.ph=1;return p;}));
  const g={t:'grid',env,rows:cells,start:env==='cases'||env==='rcases'||env==='aligned'||env==='array'};const dl=ENV_DELIM[env];
  return dl?{t:'delim',l:dl[0],r:dl[1],c:g}:g;}
function mParse1(src){
  const s=String(src||'');let i=0;
  const cmd=()=>{i++;let n='';if(/[a-zA-Z]/.test(s[i]||'')){while(/[a-zA-Z]/.test(s[i]||''))n+=s[i++];}else n=s[i++]||'';return n;};
  // \left( … \right): brackets that grow with what they hold
  const delim=()=>{while(s[i]===' ')i++;if(s[i]==='\\'){i++;let n='';if(/[a-zA-Z]/.test(s[i]||''))while(/[a-zA-Z]/.test(s[i]||''))n+=s[i++];else n=s[i++]||'';return n==='|'?'Vert':n;}return s[i++]||'.';};
  const closeAt=()=>{let d=0;for(let j=i;j<s.length;j++){if(s[j]!=='\\')continue;const nx=s[j+5]||'',ny=s[j+6]||'';
      if(s.startsWith('\\left',j)&&!/[a-zA-Z]/.test(nx))d++;else if(s.startsWith('\\right',j)&&!/[a-zA-Z]/.test(ny)){if(!d)return j;d--;}}return -1;};
  const ph=r=>{if(!r.c.some(k=>k.t!=='caret'&&k.t!=='mark'))r.ph=1;return r;};
  const bname=()=>{while(s[i]===' ')i++;let v='';if(s[i]==='{'){i++;while(i<s.length&&s[i]!=='}')v+=s[i++];i++;}return v.trim();};
  const envEnd=env=>{let d=0;for(let j=i;j<s.length;j++){if(s.startsWith('\\begin{',j))d++;else if(s.startsWith('\\end{',j)){if(!d)return j;d--;}}return -1;};
  const group=()=>{while(s[i]===' ')i++;if(s[i]==='{'){i++;const r=row('}');i++;return ph(r);}return atom()||{t:'row',c:[]};};
  function atom(){
    while(s[i]===' ')i++;const ch=s[i];if(ch==null)return null;
    if(ch==='{'){i++;const r=row('}');i++;return ph(r);}
    if(ch==='\\'){const n=cmd();
      if(n==='caret'){if(s[i]===' ')i++;return {t:'caret'};}
      if(n==='begin'){const env=bname(),j=envEnd(env),inner=s.slice(i,j<0?s.length:j);i=j<0?s.length:j+env.length+6;return buildEnv(env,inner);}
      if(n==='end'){bname();return null;}
      if(n==='operatorname'){while(s[i]===' ')i++;let v='';if(s[i]==='{'){i++;while(i<s.length&&s[i]!=='}')v+=s[i++];i++;}return {t:'txt',v};}if(n==='selA'||n==='selB'){if(s[i]===' ')i++;return {t:'mark',k:n};}
      if(n==='frac'||n==='dfrac'||n==='tfrac'){const a=group(),b=group();return {t:'frac',n:a,d:b};}
      if(n==='sqrt'){let idx=null;while(s[i]===' ')i++;if(s[i]==='['){i++;idx=ph(row(']'));i++;}return {t:'sqrt',c:group(),idx};}
      // a glyph from one of the teacher's symbol fonts: \fglyph{font name}{hex code}
      if(n==='fglyph'){const raw=()=>{while(s[i]===' ')i++;let v='';if(s[i]==='{'){i++;let dep=1;while(i<s.length){if(s[i]==='{')dep++;else if(s[i]==='}'&&!--dep)break;v+=s[i++];}i++;}return v;};const f=raw(),c=parseInt(raw(),16);return {t:'fg',f,c:Number.isFinite(c)?c:0x25A1};}
      if(['text','mathrm','textrm','mbox','textbf'].includes(n)){while(s[i]===' ')i++;let v='';if(s[i]==='{'){i++;let dep=1;while(i<s.length){if(s[i]==='{')dep++;else if(s[i]==='}'&&!--dep)break;v+=s[i++];}i++;}return {t:'txt',v};}
      if(n==='left'){const D=delim(),j=closeAt();const inner=s.slice(i,j<0?s.length:j);i=j<0?s.length:j+6;const R=j<0?'.':delim();return {t:'delim',l:D,r:R,c:ph(mParse1(inner))};}
      if(n==='right'){delim();return null;}
      if(['big','Big','bigg','Bigg','displaystyle','textstyle','limits','nolimits','mathbf','mathit','boldsymbol','mathbb','mathcal','ce'].includes(n))return null;
      if(MFUNC.includes(n))return {t:'txt',v:n};
      if(MACC.includes(n))return {t:'acc',k:n,c:group()};
      if(n==='xrightarrow'||n==='xleftarrow'||n==='xrightleftharpoons'){let lo=null;while(s[i]===' ')i++;if(s[i]==='['){i++;lo=row(']');i++;}return {t:'xarr',k:n,c:group(),lo};}
      if(n==='binom'){const a=group(),b=group();return {t:'binom',n:a,d:b};}
      if(n==='overset'||n==='stackrel'){const a=group(),b=group();return {t:'xarr',k:'over',c:a,base:b};}
      if(n==='underset'){const a=group(),b=group();return {t:'xarr',k:'over',lo:a,c:{t:'row',c:[]},base:b};}
      const v=MCMD[n];if(v!=null)return MOPS.includes(v)?{t:'op',v}:{t:'sym',v};return {t:'sym',v:n};}
    i++;
    if(ch==='-'||ch==='−')return {t:'op',v:'−'};if(ch==='*')return {t:'op',v:'×'};
    if('+=<>×÷±≤≥≠'.includes(ch))return {t:'op',v:ch};
    return {t:'sym',v:ch};
  }
  const NUM=/^[0-9٠-٩.٫]+$/,ARL=/^[\u0621-\u064A]+$/,LAT=/^[a-zA-Z]+$/;
  const joins=(p,a,gap)=>p&&p.t==='sym'&&a.t==='sym'&&((NUM.test(p.v)&&NUM.test(a.v))||(!gap&&ARL.test(p.v)&&ARL.test(a.v))||(!gap&&LAT.test(p.v)&&LAT.test(a.v)));
  function row(end){const c=[];let gap=false,pend=null;
    while(i<s.length&&s[i]!==end){const ch=s[i];
      if(ch===' '){i++;gap=true;continue;}
      if(ch==='^'||ch==='_'){i++;const arg=group();const base=c.pop()||{t:'row',c:[]};
        if(base.t==='script'&&!base[ch==='^'?'sup':'sub']){base[ch==='^'?'sup':'sub']=arg;c.push(base);}
        else c.push(ch==='^'?{t:'script',b:base,sup:arg}:{t:'script',b:base,sub:arg});continue;}
      const a=atom();if(!a){gap=false;continue;}
      let pv=c[c.length-1];
      // a cursor inside a number or an Arabic word stays inside it, so the number is not split while typing
      if(a.t==='caret'&&pv&&pv.t==='sym'&&pv.caretAt==null&&(NUM.test(pv.v)||ARL.test(pv.v)||LAT.test(pv.v))){pend=pv;continue;}
      if(pend){if(pend===pv&&joins(pv,a,gap)){pv.caretAt=pv.v.length;pv.v+=a.v;pend=null;gap=false;continue;}c.push({t:'caret'});pend=null;pv=c[c.length-1];}
      // keep multi-digit numbers together (they read left to right even in Arabic), and join Arabic letters such as نق
      // Latin letters typed together (dx, ab) stay one word, so a right-to-left row does not turn dx into xd
      if(pv&&pv.t==='sym'&&a.t==='sym'&&((NUM.test(pv.v)&&NUM.test(a.v))||(!gap&&ARL.test(pv.v)&&ARL.test(a.v))||(!gap&&LAT.test(pv.v)&&LAT.test(a.v))))pv.v+=a.v;else c.push(a);
      gap=false;}
    if(pend)c.push({t:'caret'});
    // a sign at the start, or after another operator, is a unary sign and sits close to its number
    let prev=null;for(const k of c){if(k.t==='caret'||k.t==='mark')continue;if(k.t==='sym'&&k.v==="'")k.v='′';   // f'(x): the apostrophe is a prime, as in LaTeX
    if(k.t==='op'&&'−+±∓'.includes(k.v)&&(!prev||prev.t==='op'||(prev.t==='sym'&&'([{,،;:'.includes(prev.v))))k.u=1;prev=k;}
    return {t:'row',c};}
  return row(undefined);
}
const FA='۰۱۲۳۴۵۶۷۸۹';
// Arabic mixed number: the whole number sits on the left of the fraction (as in the Kuwaiti books), so in a right-to-left row
// the fraction comes first. Only a number followed by a fraction of plain numbers counts as a mixed number.
const isNumRow=r=>r&&r.t==='row'&&r.c.length>0&&r.c.every(k=>k.t==='caret'||k.t==='mark'||(k.t==='sym'&&/^[0-9٠-٩۰-۹]+$/.test(k.v)));
const isNumOrEmpty=r=>r&&r.t==='row'&&r.c.every(k=>k.t==='caret'||k.t==='mark'||(k.t==='row'&&isNumOrEmpty(k))||(k.t==='sym'&&/^[0-9٠-٩۰-۹]+$/.test(k.v)));
// A repeating decimal (٠٫٣ with a bar over ٣) is one number and reads left to right, so the barred digits stay on its right.
export function mixedOrder(c){const k=[...c];for(let i=0;i+1<k.length;i++){const a=k[i],b=k[i+1];
    if(a.t==='sym'&&/^[0-9٠-٩۰-۹]+$/.test(a.v)&&b.t==='frac'&&isNumRow(b.n)&&isNumRow(b.d)){k[i]=b;k[i+1]=a;i++;continue;}
    if(a.t==='sym'&&/^[0-9٠-٩۰-۹.٫]+$/.test(a.v)&&b.t==='acc'&&(b.k==='overline'||b.k==='bar'||b.k==='dot')&&isNumOrEmpty(b.c)){k[i]=b;k[i+1]=a;i++;}}return k;}
function mSym(v,rtl){if(rtl){const w=v.replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[۰-۹]/g,d=>FA.indexOf(d));v=MED.dig==='w'?w:MED.dig==='p'?w.replace(/[0-9]/g,d=>FA[d]).replace(/\./g,'٫'):w.replace(/[0-9]/g,d=>AR[d]).replace(/\./g,'٫');v=v.replace(/,/g,'،');if(MMIRROR[v])v=MMIRROR[v];}return v;}
function mLayout(n,fs,x,rtl){
  const none={w:0,a:fs*.5,d:0,draw(){}};if(!n)return none;
  switch(n.t){
    case 'caret':return {w:0,a:fs*.78,d:fs*.24,draw(X,Y){MCARET(X,Y,fs,x);}};
    case 'mark':return {w:0,a:0,d:0,draw(X,Y){MED[n.k]={x:X,y:Y,fs};}};
    case 'lines':{const rs=n.rows.map(r=>mLayout(r,fs,x,rtl)),gap=fs*.42,w=Math.max(...rs.map(r=>r.w));let h=0;rs.forEach((r,k)=>{if(k)h+=r.a+gap;h+=k<rs.length-1?r.d:0;});
      return {w,a:rs[0].a,d:h+rs[rs.length-1].d,draw(X,Y){let y=Y;rs.forEach((r,k)=>{if(k)y+=rs[k-1].d+gap+r.a;r.draw(rtl?X+w-r.w:X,y);});}};}
    case 'row':if(n.ph&&MED.on){const hasC=n.c.some(k=>k.t==='caret'),bw=fs*.6,ba=fs*.7,bd=fs*.1;
        return {w:bw+fs*.08,a:ba,d:bd,draw(X,Y){x.save();x.strokeStyle=hasC?MED.color:(MED.ph||'#8f9ab3');x.globalAlpha=hasC?.9:.85;x.lineWidth=Math.max(1,fs*.035);x.setLineDash([fs*.07,fs*.06]);x.strokeRect(X+fs*.04,Y-ba,bw,ba+bd);x.restore();
          if(hasC)MCARET(rtl?X+bw-fs*.04:X+fs*.12,Y,fs,x);}};}
    {const bs=(rtl?mixedOrder(n.c):n.c).map(k=>mLayout(k,fs,x,rtl));let w=0,a=fs*.5,d=0;for(const b of bs){w+=b.w;a=Math.max(a,b.a);d=Math.max(d,b.d);}
      return {w,a,d,draw(X,Y){let cx=rtl?X+w:X;for(const b of bs){if(rtl){cx-=b.w;b.draw(cx,Y);}else{b.draw(cx,Y);cx+=b.w;}}}};}
    case 'fg':{const ch=String.fromCodePoint(n.c),font=`400 ${fs*1.05}px "${n.f.replace(/"/g,'')}",serif`;x.font=font;const m=x.measureText(ch),w=Math.max(fs*.3,m.width),a=Math.max(fs*.7,m.actualBoundingBoxAscent||0),d=Math.max(fs*.2,m.actualBoundingBoxDescent||0);
      return {w:w+fs*.08,a,d,draw(X,Y){x.font=font;x.textBaseline='alphabetic';x.direction='ltr';x.textAlign='left';x.fillText(ch,X+fs*.04,Y);}};}
    case 'sym':case 'op':case 'txt':{
      const v=n.t==='txt'?n.v:mSym(n.v,rtl),arab=/[\u0600-\u06FF]/.test(v),latinVar=n.t==='sym'&&/^[a-zA-Z]+$/.test(v);
      const font=`${latinVar?'italic ':''}${arab?500:400} ${fs}px ${arab?FONT_SERIF:latinVar?FONT_LAT:FONT}`;
      if(n.t==='sym'&&BIGOP.has(v)){const int=INTS.has(v),f2=fs*(int?1.75:1.45),bf=`400 ${f2}px "Times New Roman",Times,serif`;x.font=bf;const bw=x.measureText(v).width;
        return {w:bw+fs*.16,a:fs*(int?1.12:1.0),d:fs*(int?.62:.42),big:1,int,draw(X,Y){x.font=bf;x.textBaseline='alphabetic';x.direction='ltr';x.textAlign='left';const ty=Y+fs*(int?.42:.3);
          // Arabic: the integral sign is mirrored like the radical
          if(rtl&&int&&MED.form.int){const c=X+(bw+fs*.16)/2;if(x.mirrorText)x.mirrorText(v,X+fs*.08,ty,c);else{x.save();x.translate(2*c,0);x.scale(-1,1);x.fillText(v,X+fs*.08,ty);x.restore();}}
          else x.fillText(v,X+fs*.08,ty);}};}
      if(n.t==='sym'&&(v==='°'||v==='′'||v==='″')){const sf=`400 ${fs*.78}px ${FONT}`;x.font=sf;const dw=x.measureText(v).width;
        return {w:dw+fs*.04,a:fs*.8,d:0,draw(X,Y){x.font=sf;x.textBaseline='alphabetic';x.direction='ltr';x.textAlign='left';x.fillText(v,X+fs*.02,Y-fs*.3);}};}
      x.font=font;const tw=x.measureText(v).width,pad=n.t==='op'?(n.u?-fs*.05:fs*.24):n.t==='txt'?fs*.12:fs*.03,rt=arab&&n.t==='txt';
      return {w:tw+pad*2,a:fs*.74,d:arab?fs*.36:fs*.22,draw(X,Y){x.font=font;x.textBaseline='alphabetic';x.direction=rt?'rtl':'ltr';x.textAlign=rt?'right':'left';x.fillText(v,rt?X+pad+tw:X+pad,Y);
        if(n.caretAt!=null){x.font=font;const k=x.measureText(v.slice(0,n.caretAt)).width;MCARET(/[\u0621-\u064A]/.test(v)?X+pad+tw-k:X+pad+k,Y,fs,x);}}};}
    case 'frac':{const s=Math.max(fs*.82,8),nb=mLayout(n.n,s,x,rtl),db=mLayout(n.d,s,x,rtl);
      const axis=fs*.3,gap=fs*.14,rule=Math.max(1,fs*.06),pad=fs*.14,w=Math.max(nb.w,db.w)+pad*2;
      return {w:w+fs*.1,a:axis+rule/2+gap+nb.d+nb.a,d:Math.max(0,-axis+rule/2+gap+db.a+db.d),draw(X,Y){X+=fs*.05;const ly=Y-axis;
        x.fillRect(X+pad*.35,ly-rule/2,w-pad*.7,rule);nb.draw(X+(w-nb.w)/2,ly-rule/2-gap-nb.d);db.draw(X+(w-db.w)/2,ly+rule/2+gap+db.a);}};}
    case 'script':{const bv=n.b&&(n.b.t==='sym'||n.b.t==='txt')?n.b.v:'',ltr=rtl&&/^[a-z]+$/.test(bv)&&(LIMS.has(bv)||MFUNC.includes(bv));   // English lim keeps "x → a" left to right in Arabic too
      const arL=rtl&&(bv==='نهـا'||bv==='نها');if(arL)MED._arr++;let b,ss,sup,sub;try{b=mLayout(n.b,fs,x,rtl);ss=Math.max(fs*.62,7);sup=n.sup?mLayout(n.sup,ss,x,rtl&&!ltr):null;sub=n.sub?mLayout(n.sub,ss,x,rtl&&!ltr):null;}finally{if(arL)MED._arr--;}   // نهـا س ← ٣: the arrow points to the value
      if((b.big&&!b.int)||LIMS.has(bv)){const g=fs*.1,w=Math.max(b.w,sup?sup.w:0,sub?sub.w:0);   // ∑ ∏ lim: limits above and below
        return {w,a:b.a+(sup?g+sup.a+sup.d:0),d:b.d+(sub?g+sub.a+sub.d:0),draw(X,Y){b.draw(X+(w-b.w)/2,Y);if(sup)sup.draw(X+(w-sup.w)/2,Y-b.a-g-sup.d);if(sub)sub.draw(X+(w-sub.w)/2,Y+b.d+g+sub.a);}};}
      if(b.int){const sw=Math.max(sup?sup.w:0,sub?sub.w:0),g=fs*.02,o=sw?fs*.22:0;   // ∫: limits beside the top and bottom of the sign, then a gap before the integrand
        return {w:b.w+sw+g+o,a:Math.max(b.a,sup?b.a*.75+sup.a:0),d:Math.max(b.d,sub?b.d*.8+sub.d:0),draw(X,Y){X=rtl?X+o:X;const bx=rtl?X+sw+g:X,sx=rtl?X:X+b.w+g;b.draw(bx,Y);
          if(sup)sup.draw(rtl?sx+sw-sup.w:sx,Y-b.a*.75);if(sub)sub.draw(rtl?sx+sw-sub.w:sx,Y+b.d*.8);}};}
      const up=Math.max(fs*.42,b.a-ss*.4),dn=fs*.24,sw=Math.max(sup?sup.w:0,sub?sub.w:0),g=fs*.04;
      return {w:b.w+sw+g,a:Math.max(b.a,sup?up+sup.a:0),d:Math.max(b.d,sub?dn+sub.d:0),draw(X,Y){
        const L=rtl&&!ltr,kx=n.b&&n.b.t==='txt'?fs*.12:0,bx=L?X+sw+g:X,sx=L?X+kx:X+b.w+g-kx;b.draw(bx,Y);   // Arabic: the exponent sits to the left of its base (an English word such as sin keeps it on the right)
        if(sup)sup.draw(L?sx+sw-sup.w:sx,Y-up);if(sub)sub.draw(L?sx+sw-sub.w:sx,Y+dn);}};}
    case 'acc':{const c=mLayout(n.c,fs,x,rtl),k=n.k,under=k==='underline',h=fs*.22,lw=Math.max(1,fs*.055);
      return {w:c.w,a:under?c.a:c.a+h,d:under?c.d+h*.6:c.d,draw(X,Y){c.draw(X,Y);x.save();x.strokeStyle=x.fillStyle;x.lineWidth=lw;x.lineCap='round';x.lineJoin='round';
        const x0=X+fs*.05,x1=X+c.w-fs*.05,y=under?Y+c.d+h*.35:Y-c.a-h*.3,mid=(x0+x1)/2;x.beginPath();
        if(k==='bar'||k==='overline'||under){x.moveTo(x0,y);x.lineTo(x1,y);}
        else if(k==='hat'||k==='widehat'){const hw=Math.min((x1-x0)/2,fs*.5);x.moveTo(mid-hw,y+h*.25);x.lineTo(mid,y-h*.35);x.lineTo(mid+hw,y+h*.25);}
        else if(k==='tilde'){const hw=Math.min((x1-x0)/2,fs*.45);x.moveTo(mid-hw,y+h*.1);x.bezierCurveTo(mid-hw/2,y-h*.5,mid+hw/2,y+h*.5,mid+hw,y-h*.1);}
        else if(k==='dot'||k==='ddot'){x.fillStyle=x.strokeStyle;const r=fs*.055;for(const dx of k==='dot'?[0]:[-fs*.12,fs*.12]){x.moveTo(mid+dx+r,y);x.arc(mid+dx,y,r,0,7);}x.fill();x.restore();return;}
        else{ // vector arrows: in Arabic the arrow points left, as the textbooks draw it
          const left=(k==='overleftarrow')!==!!rtl,tip=left?x0:x1,back=left?1:-1,ah=fs*.14;x.moveTo(x0,y);x.lineTo(x1,y);x.moveTo(tip+back*ah,y-ah*.7);x.lineTo(tip,y);x.lineTo(tip+back*ah,y+ah*.7);
          if(k==='overleftrightarrow'){const t2=left?x1:x0,b2=-back;x.moveTo(t2+b2*ah,y-ah*.7);x.lineTo(t2,y);x.lineTo(t2+b2*ah,y+ah*.7);}}
        x.stroke();x.restore();}};}
    case 'xarr':{const ss=Math.max(fs*.62,7),up=n.c?mLayout(n.c,ss,x,rtl):null,lo=n.lo?mLayout(n.lo,ss,x,rtl):null,base=n.base?mLayout(n.base,fs,x,rtl):null;
      const w=Math.max(base?base.w:fs*1.7,(up?up.w:0)+fs*.7,(lo?lo.w:0)+fs*.7),ax=fs*.3,g=fs*.12,lw=Math.max(1,fs*.055);
      return {w:w+fs*.3,a:Math.max(base?base.a:0,ax+g+(up?up.a+up.d:0)),d:Math.max(base?base.d:0,lo?g+lo.a+lo.d-ax:0),draw(X,Y){X+=fs*.15;const y=Y-ax;
        if(base)base.draw(X+(w-base.w)/2,Y);else{x.save();x.strokeStyle=x.fillStyle;x.lineWidth=lw;x.lineCap='round';x.lineJoin='round';const ah=fs*.16;
          const head=(tip,dir,yy,half)=>{x.moveTo(tip-dir*ah,yy-ah*.7);x.lineTo(tip,yy);if(!half)x.lineTo(tip-dir*ah,yy+ah*.7);};x.beginPath();
          if(n.k==='xrightleftharpoons'){const o=fs*.07;x.moveTo(X,y-o);x.lineTo(X+w,y-o);head(rtl?X:X+w,rtl?-1:1,y-o,true);x.moveTo(X,y+o);x.lineTo(X+w,y+o);x.moveTo(rtl?X+w-ah:X+ah,y+o+ah*.7);x.lineTo(rtl?X+w:X,y+o);}
          else{const right=(n.k==='xrightarrow')!==!!rtl;x.moveTo(X,y);x.lineTo(X+w,y);head(right?X+w:X,right?1:-1,y);}
          x.stroke();x.restore();}
        const top=base?Y-base.a-g:y-g;if(up)up.draw(X+(w-up.w)/2,top-up.d);if(lo)lo.draw(X+(w-lo.w)/2,(base?Y+base.d:y)+g+lo.a);}};}
    case 'grid':{const L=n.rows.map(r=>r.map(c=>mLayout(c,fs,x,rtl))),nc=Math.max(1,...n.rows.map(r=>r.length)),cw=Array(nc).fill(0);
      L.forEach(r=>r.forEach((c,j)=>{cw[j]=Math.max(cw[j],c.w);}));const rh=L.map(r=>({a:Math.max(fs*.72,...r.map(c=>c.a)),d:Math.max(fs*.26,...r.map(c=>c.d))}));
      const cg=fs*(n.start?1.1:.9),rg=fs*.32,pad=fs*.12,W=cw.reduce((p,q)=>p+q,0)+cg*(nc-1)+pad*2,H=rh.reduce((p,q)=>p+q.a+q.d,0)+rg*(L.length-1),axis=fs*.3;
      return {w:W,a:H/2+axis,d:H/2-axis,draw(X,Y){let y=Y-axis-H/2;L.forEach((r,i)=>{y+=rh[i].a;let cx=pad;for(let j=0;j<nc;j++){const c=r[j],colX=rtl?X+W-cx-cw[j]:X+cx;
          if(c){const off=n.start?(rtl?cw[j]-c.w:0):(cw[j]-c.w)/2;c.draw(colX+off,y);}cx+=cw[j]+cg;}y+=rh[i].d+rg;});}};}
    case 'binom':{const s2=Math.max(fs*.82,8),nb=mLayout(n.n,s2,x,rtl),db=mLayout(n.d,s2,x,rtl),w=Math.max(nb.w,db.w),pw=fs*.34,axis=fs*.3,gap=fs*.1;
      return {w:w+pw*2,a:axis+gap+nb.d+nb.a,d:Math.max(0,-axis+gap+db.a+db.d),draw(X,Y){const ly=Y-axis;nb.draw(X+pw+(w-nb.w)/2,ly-gap-nb.d);db.draw(X+pw+(w-db.w)/2,ly+gap+db.a);
        x.save();x.strokeStyle=x.fillStyle;x.lineWidth=Math.max(1,fs*.055);const t=Y-this.a,b=Y+this.d;x.beginPath();x.moveTo(X+pw*.85,t);x.quadraticCurveTo(X+pw*.1,(t+b)/2,X+pw*.85,b);x.moveTo(X+w+pw*1.15,t);x.quadraticCurveTo(X+w+pw*1.9,(t+b)/2,X+w+pw*1.15,b);x.stroke();x.restore();}};}
    case 'delim':{const c=mLayout(n.c,fs,x,rtl),axis=fs*.3,half=Math.max(c.a-axis,c.d+axis,fs*.5)+fs*.08,lw=Math.max(1,fs*.06);
      const kind=v=>({'(':'p',')':'p','[':'b',']':'b','{':'c','}':'c',lbrace:'c',rbrace:'c','|':'v',vert:'v',lvert:'v',rvert:'v',Vert:'V','‖':'V',langle:'a',rangle:'a','<':'a','>':'a',lfloor:'f',rfloor:'f',lceil:'e',rceil:'e'})[v]||'';
      const kl=kind(n.l),kr=kind(n.r),bw=k=>!k?0:k==='v'?fs*.22:k==='V'?fs*.32:Math.min(fs*.55,fs*.28+half*.06);
      const wl=bw(kl),wr=bw(kr),g=fs*.04;
      // in Arabic the opening bracket stands on the right, mirrored, as the textbooks print it
      const shape=(k,o,inn,t,b)=>{const m=(t+b)/2,xm=(o+inn)/2;x.beginPath();
        if(k==='p'){x.moveTo(inn,t);x.quadraticCurveTo(2*o-inn,m,inn,b);}
        else if(k==='b'){x.moveTo(inn,t);x.lineTo(o,t);x.lineTo(o,b);x.lineTo(inn,b);}
        else if(k==='f'){x.moveTo(o,t);x.lineTo(o,b);x.lineTo(inn,b);}
        else if(k==='e'){x.moveTo(inn,t);x.lineTo(o,t);x.lineTo(o,b);}
        else if(k==='a'){x.moveTo(inn,t);x.lineTo(o,m);x.lineTo(inn,b);}
        else if(k==='v'){x.moveTo(xm,t);x.lineTo(xm,b);}
        else if(k==='V'){const d=(inn-o)*.22;x.moveTo(xm-d,t);x.lineTo(xm-d,b);x.moveTo(xm+d,t);x.lineTo(xm+d,b);}
        else if(k==='c'){const q=Math.min(fs*.22,(m-t)/2.2);x.moveTo(inn,t);x.quadraticCurveTo(xm,t,xm,t+q);x.lineTo(xm,m-q);x.quadraticCurveTo(xm,m,o,m);x.quadraticCurveTo(xm,m,xm,m+q);x.lineTo(xm,b-q);x.quadraticCurveTo(xm,b,inn,b);}
        x.stroke();};
      return {w:wl+wr+c.w+g*2,a:axis+half,d:half-axis,draw(X,Y){const t=Y-axis-half,b=Y-axis+half,W=this.w;x.save();x.strokeStyle=x.fillStyle;x.lineWidth=lw;x.lineCap='round';x.lineJoin='round';
        const L=rtl?wr:wl,R=rtl?wl:wr,kL=rtl?kr:kl,kR=rtl?kl:kr,pd=fs*.06;
        // a bracket written facing outward, as in the open interval ]أ، ب[, keeps that facing (also in Arabic)
        const CLOSE=new Set([')',']','}','rbrace','rangle','>','rfloor','rceil']),OPEN=new Set(['(','[','{','lbrace','langle','<','lfloor','lceil']);
        const revl=CLOSE.has(n.l),revr=OPEN.has(n.r),rL=rtl?revr:revl,rR=rtl?revl:revr;
        if(kL){const o=X+pd,i=X+L-pd*.5;rL?shape(kL,i,o,t,b):shape(kL,o,i,t,b);}if(kR){const o=X+W-pd,i=X+W-R+pd*.5;rR?shape(kR,i,o,t,b):shape(kR,o,i,t,b);}x.restore();c.draw(X+L+g,Y);}};}
    case 'sqrt':{const c=mLayout(n.c,fs,x,rtl),ib=n.idx?mLayout(n.idx,Math.max(fs*.5,7),x,rtl):null;
      const sw=fs*.6,g=fs*.12,rule=Math.max(1,fs*.06),top=c.a+g+rule,w=sw+c.w+fs*.14,extra=ib?Math.max(0,ib.w-sw*.45):0;
      return {w:w+extra,a:top+(ib?Math.max(0,fs*.42+ib.a-top):0),d:c.d+fs*.06,draw(X,Y){
        const M=rtl&&MED.form.root,L=M?X:X+extra,mx=v=>M?L+w-v:L+v;   // Arabic: the radical sign is mirrored, opening to the left (unless the book keeps it as is)
        x.save();x.strokeStyle=x.fillStyle;x.lineWidth=rule;x.lineJoin='round';x.lineCap='round';x.beginPath();
        x.moveTo(mx(0),Y-fs*.22);x.lineTo(mx(sw*.22),Y-fs*.3);x.lineTo(mx(sw*.5),Y+c.d+fs*.04);x.lineTo(mx(sw),Y-top+rule/2);x.lineTo(mx(w-fs*.02),Y-top+rule/2);x.stroke();x.restore();
        c.draw(M?L+fs*.07:L+sw+fs*.07,Y);
        if(ib)ib.draw(M?L+w-sw*.55:L+sw*.55-ib.w,Y-fs*.42);}};}
  }
  return none;
}
function mathLayout(tex,fs,ctx,rtl){return mLayout(mParse(tex),fs,ctx,rtl);}
const VMAP={x:'س',y:'ص',z:'ع',n:'ن',m:'م',k:'ك',l:'ل',a:'أ',b:'ب',c:'ج'};
// function names: Kuwaiti Arabic books write جا جتا ظا … and لو; English context keeps sin cos tan … log (setting «form.trig»)
const FN_AR={sin:'جا',cos:'جتا',tan:'ظا',cot:'ظتا',sec:'قا',csc:'قتا',log:'لو'},FN_LAT=Object.fromEntries(Object.entries(FN_AR).map(([a,b])=>[b,a]));
/* Switching the math context (Arabic ↔ Latin) changes letters, digits, the differential and function names, never the structure.
   The text is read token by token so that LaTeX itself is not touched: command names, environment names (\begin{cases}),
   the row break \\, and words in \text{…} stay as they are (bug B-55: matrix and cases environments lost their names) */
function convertDir(tex,toRtl){const inv=Object.fromEntries(Object.entries(VMAP).map(([a,b])=>[b,a]));
  // the differential d (dx, dy, d/dx, d²y) becomes د and back, so ∫ … dx turns into ∫ … دس; f(x) and f′(x) ↔ د(س) and د′(س)
  let t0=String(tex||'');t0=toRtl?t0.replace(/(^|[^a-zA-Z\\])d(?=[xyztnmk]|\^|\})/g,'$1د').replace(/(^|[^a-zA-Z\\])f(?=\(|\\left\(|\\prime|'|′)/g,'$1د'):t0.replace(/د(?=[سصعنمكت]|\^|\})/g,'d').replace(/د(?=\(|\\left\(|\\prime|'|′)/g,'f');
  return t0.replace(/\\\\|\\(?:begin|end)\{[^}]*\}|\\(?:text|mathrm|textrm|operatorname|mbox)\{[^}]*\}|\\[a-zA-Z]+|\\.|[0-9٠-٩]|[a-zA-Z]|[\u0600-\u06FF]/g,t=>{
    if(t[0]==='\\'){const fn=t.slice(1);
      if(toRtl&&MED.form.trig&&FN_AR[fn])return `\\text{${FN_AR[fn]}}`;
      const m=t.match(/^\\text\{(.*)\}$/);if(!toRtl&&m&&FN_LAT[m[1]])return '\\'+FN_LAT[m[1]];
      return t;}
    if(toRtl)return /[0-9]/.test(t)?AR[t]:VMAP[t]||t;
    return /[٠-٩]/.test(t)?String(AR.indexOf(t)):inv[t]||t;});}
// each entry: [what the button shows, LaTeX for an equation, plain characters for text]  — «|» marks where the cursor lands
const SYM_TABS=[
 ['أساسي',[['كسر','\\frac{|}{}','/'],['أس','^{|}','^'],['سفلي','_{|}','_'],['√','\\sqrt{|}','√'],['∛','\\sqrt[3]{|}','∛'],['ⁿ√','\\sqrt[|]{}','√'],['×','\\times ','×'],['÷','\\div ','÷'],['±','\\pm ','±'],['∓','\\mp ','∓'],['·','\\cdot ','·'],['=','=','='],['≠','\\ne ','≠'],['≈','\\approx ','≈'],['<','<','<'],['>','>','>'],['≤','\\le ','≤'],['≥','\\ge ','≥'],['( )','(|)','()'],['[ ]','[|]','[]'],['| |','\\vert |\\vert ','||'],['( ) ممتد','\\left(|\\right)','()'],['[ ] ممتد','\\left[|\\right]','[]'],['{ } ممتد','\\left\\{|\\right\\}','{}'],['| | ممتد','\\left\\vert |\\right\\vert ','||'],['%','\\%','%'],['‰','\\permil ','‰'],['π','\\pi ','π'],['∞','\\infty ','∞'],['°','\\degree ','°'],['!','!','!'],['نص','\\text{|}','']]],
 ['يوناني',[...'αβγδεζηθικλμνξπρστυφχψω'].map(c=>[c,null,c]).concat([...'ΓΔΘΛΞΠΣΦΨΩ'].map(c=>[c,null,c]))],
 ['علاقات وأسهم',[['≡','\\equiv ','≡'],['∼','\\sim ','∼'],['≃','\\simeq ','≃'],['≅','\\cong ','≅'],['∝','\\propto ','∝'],['≪','\\ll ','≪'],['≫','\\gg ','≫'],['→','\\to ','→'],['←','\\leftarrow ','←'],['↔','\\leftrightarrow ','↔'],['⇒','\\Rightarrow ','⇒'],['⇐','\\Leftarrow ','⇐'],['⇔','\\Leftrightarrow ','⇔'],['↑','\\uparrow ','↑'],['↓','\\downarrow ','↓'],['↦','\\mapsto ','↦'],['∴','\\therefore ','∴'],['∵','\\because ','∵'],['⋯','\\cdots ','⋯'],['…','\\ldots ','…']]],
 ['مجموعات ومنطق',[['∈','\\in ','∈'],['∉','\\notin ','∉'],['∋','\\ni ','∋'],['⊂','\\subset ','⊂'],['⊆','\\subseteq ','⊆'],['⊄','\\notsubset ','⊄'],['⊃','\\supset ','⊃'],['⊇','\\supseteq ','⊇'],['∪','\\cup ','∪'],['∩','\\cap ','∩'],['∖','\\setminus ','∖'],['∅','\\emptyset ','∅'],['{ }','\\{|\\}','{}'],['ℕ','\\N ','ℕ'],['ℤ','\\Z ','ℤ'],['ℚ','\\Q ','ℚ'],['ℝ','\\R ','ℝ'],['ℂ','\\C ','ℂ'],['∀','\\forall ','∀'],['∃','\\exists ','∃'],['∄','\\nexists ','∄'],['¬','\\neg ','¬'],['∧','\\land ','∧'],['∨','\\lor ','∨'],['⊕','\\oplus ','⊕'],['ط','\\text{ط}','ط'],['ص','\\text{ص}','ص'],['ن','\\text{ن}','ن'],['ح','\\text{ح}','ح']]],
 ['دوال وتفاضل',[['sin','\\sin ','sin'],['cos','\\cos ','cos'],['tan','\\tan ','tan'],['جا','\\text{جا}','جا'],['جتا','\\text{جتا}','جتا'],['ظا','\\text{ظا}','ظا'],['ظتا','\\text{ظتا}','ظتا'],['قا','\\text{قا}','قا'],['قتا','\\text{قتا}','قتا'],['sin⁻¹','\\sin^{-1}','sin⁻¹'],['log','\\log ','log'],['logₐ','\\log_{|}','log'],['ln','\\ln ','ln'],['لو','\\text{لو}','لو'],['eˣ','e^{|}','e^'],['lim','\\lim_{|\\to }','lim'],['نهـا','\\text{نهـا}_{|\\to }','نهـا'],['∑','\\sum_{|}^{}','∑'],['∏','\\prod_{|}^{}','∏'],['∫','\\int ','∫'],['∫ₐᵇ','\\int_{|}^{}','∫'],['∬','\\iint ','∬'],['∮','\\oint ','∮'],['d/dx','\\frac{d}{dx}','d/dx'],['dy/dx','\\frac{dy}{dx}','dy/dx'],['∂','\\partial ','∂'],['∇','\\nabla ','∇'],['f′','f\\prime ','f′'],['Δ','\\Delta ','Δ'],['|x|','\\vert |\\vert ','|x|'],['(ⁿᵣ)','\\binom{|}{}','C'],['ⁿPᵣ','{}^{|}P_{}','P'],['x̄','\\bar{|}','x̄'],['→ فوق','\\vec{|}','⃗'],['^','\\hat{|}','̂'],['⌊ ⌋','\\lfloor |\\rfloor ','⌊⌋'],['⌈ ⌉','\\lceil |\\rceil ','⌈⌉']]],
 ['هندسة',[['∠','\\angle ','∠'],['∡','\\measuredangle ','∡'],['△','\\triangle ','△'],['□','\\square ','□'],['○','\\bigcirc ','○'],['⊥','\\perp ','⊥'],['∥','\\parallel ','∥'],['∦','\\nparallel ','∦'],['≅','\\cong ','≅'],['∼','\\sim ','∼'],['°','\\degree ','°'],['′','\\prime ','′'],['″','\\prime\\prime ','″'],['قطعة','\\overline{|}','̅'],['شعاع','\\overrightarrow{|}','⃗'],['قوس','\\overset{\\arc}{|}','⌒'],['π','\\pi ','π'],['نق','\\text{نق}','نق'],['ق','\\text{ق}','ق'],['م','\\text{م}','م'],['سم','\\text{سم}','سم'],['سم²','\\text{سم}^{2}','سم²'],['سم³','\\text{سم}^{3}','سم³'],['م²','\\text{م}^{2}','م²'],['م³','\\text{م}^{3}','م³'],['rad','\\text{rad}','rad']]],
 ['فيزياء',[['Δ','\\Delta ','Δ'],['λ','\\lambda ','λ'],['ρ','\\rho ','ρ'],['ω','\\omega ','ω'],['θ','\\theta ','θ'],['μ','\\mu ','μ'],['ε₀','\\varepsilon_{0}','ε₀'],['μ₀','\\mu_{0}','μ₀'],['ℏ','\\hbar ','ℏ'],['Ω','\\Omega ','Ω'],['Å','\\angstrom ','Å'],['℃','\\celsius ','℃'],['متجه','\\vec{|}','⃗'],['∝','\\propto ','∝'],['×10ⁿ','\\times10^{|}','×10^'],['v₀','v_{0}','v₀'],['m/s','\\ \\text{m/s}',' m/s'],['m/s²','\\ \\text{m/s²}',' m/s²'],['km/h','\\ \\text{km/h}',' km/h'],['kg','\\ \\text{kg}',' kg'],['g','\\ \\text{g}',' g'],['N','\\ \\text{N}',' N'],['J','\\ \\text{J}',' J'],['W','\\ \\text{W}',' W'],['Pa','\\ \\text{Pa}',' Pa'],['Hz','\\ \\text{Hz}',' Hz'],['C','\\ \\text{C}',' C'],['V','\\ \\text{V}',' V'],['A','\\ \\text{A}',' A'],['Ω','\\ \\Omega ',' Ω'],['F','\\ \\text{F}',' F'],['T','\\ \\text{T}',' T'],['Wb','\\ \\text{Wb}',' Wb'],['H','\\ \\text{H}',' H'],['K','\\ \\text{K}',' K'],['°C','\\ \\text{°C}',' °C'],['eV','\\ \\text{eV}',' eV'],['kW·h','\\ \\text{kW·h}',' kW·h'],['N·m','\\ \\text{N·m}',' N·m'],['N/m','\\ \\text{N/m}',' N/m'],['N/C','\\ \\text{N/C}',' N/C'],['kg/m³','\\ \\text{kg/m³}',' kg/m³'],['J/kg·K','\\ \\text{J/kg·K}',' J/kg·K'],['kg·m/s','\\ \\text{kg·m/s}',' kg·m/s'],['m','\\ \\text{m}',' m'],['cm','\\ \\text{cm}',' cm'],['mm','\\ \\text{mm}',' mm'],['km','\\ \\text{km}',' km'],['nm','\\ \\text{nm}',' nm'],['μm','\\ \\text{μm}',' μm'],['s','\\ \\text{s}',' s'],['ms','\\ \\text{ms}',' ms'],['mol','\\ \\text{mol}',' mol'],['cd','\\ \\text{cd}',' cd'],['dB','\\ \\text{dB}',' dB']]],
 ['كيمياء',[['→','\\to ','→'],['⇌','\\rightleftharpoons ','⇌'],['Δ→','\\xrightarrow{\\Delta}','→'],['شرط→','\\xrightarrow{\\text{|}}','→'],['↑','\\uparrow ','↑'],['↓','\\downarrow ','↓'],['(s)','\\text{(s)}','(s)'],['(l)','\\text{(l)}','(l)'],['(g)','\\text{(g)}','(g)'],['(aq)','\\text{(aq)}','(aq)'],['₂','_{2}','₂'],['₃','_{3}','₃'],['₄','_{4}','₄'],['ₙ','_{|}','ₙ'],['⁺','^{+}','⁺'],['⁻','^{-}','⁻'],['²⁺','^{2+}','²⁺'],['³⁺','^{3+}','³⁺'],['²⁻','^{2-}','²⁻'],['³⁻','^{3-}','³⁻'],['e⁻','e^{-}','e⁻'],['H⁺','\\text{H}^{+}','H⁺'],['OH⁻','\\text{OH}^{-}','OH⁻'],['H₂O','\\text{H}_{2}\\text{O}','H₂O'],['CO₂','\\text{CO}_{2}','CO₂'],['O₂','\\text{O}_{2}','O₂'],['H₂','\\text{H}_{2}','H₂'],['N₂','\\text{N}_{2}','N₂'],['NaCl','\\text{NaCl}','NaCl'],['HCl','\\text{HCl}','HCl'],['NaOH','\\text{NaOH}','NaOH'],['H₂SO₄','\\text{H}_{2}\\text{SO}_{4}','H₂SO₄'],['HNO₃','\\text{HNO}_{3}','HNO₃'],['NH₃','\\text{NH}_{3}','NH₃'],['CH₄','\\text{CH}_{4}','CH₄'],['CaCO₃','\\text{CaCO}_{3}','CaCO₃'],['C₆H₁₂O₆','\\text{C}_{6}\\text{H}_{12}\\text{O}_{6}','C₆H₁₂O₆'],['SO₄²⁻','\\text{SO}_{4}^{2-}','SO₄²⁻'],['NO₃⁻','\\text{NO}_{3}^{-}','NO₃⁻'],['CO₃²⁻','\\text{CO}_{3}^{2-}','CO₃²⁻'],['NH₄⁺','\\text{NH}_{4}^{+}','NH₄⁺'],['PO₄³⁻','\\text{PO}_{4}^{3-}','PO₄³⁻'],['ΔH','\\Delta H','ΔH'],['pH','\\text{pH}','pH'],['[ ]','[|]','[]'],['mol','\\ \\text{mol}',' mol'],['mol/L','\\ \\text{mol/L}',' mol/L'],['M','\\ \\text{M}',' M'],['g/mol','\\ \\text{g/mol}',' g/mol'],['L','\\ \\text{L}',' L'],['mL','\\ \\text{mL}',' mL'],['atm','\\ \\text{atm}',' atm'],['kJ/mol','\\ \\text{kJ/mol}',' kJ/mol'],['°C','\\ \\text{°C}',' °C'],['نسّق الصيغة','@chem','@chem']]],
 ['العناصر','H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ').map((e,i)=>[e,'\\text{'+e+'}',e,i+1])],
 ['الثوابت',null]];
// physical, chemical and mathematical constants: [symbol, Arabic name, value as LaTeX, value as text]
const CONSTS=[
 ['c','سرعة الضوء في الفراغ','c = 3\\times10^{8}\\ \\text{m/s}','c = 3×10⁸ m/s'],
 ['g','عجلة الجاذبية الأرضية','g = 9.8\\ \\text{m/s²}','g = 9.8 m/s²'],
 ['G','ثابت الجذب العام','G = 6.67\\times10^{-11}\\ \\text{N·m²/kg²}','G = 6.67×10⁻¹¹ N·m²/kg²'],
 ['h','ثابت بلانك','h = 6.626\\times10^{-34}\\ \\text{J·s}','h = 6.626×10⁻³⁴ J·s'],
 ['e','شحنة الإلكترون (الشحنة الأولية)','e = 1.6\\times10^{-19}\\ \\text{C}','e = 1.6×10⁻¹⁹ C'],
 ['mₑ','كتلة الإلكترون','m_{e} = 9.11\\times10^{-31}\\ \\text{kg}','mₑ = 9.11×10⁻³¹ kg'],
 ['mₚ','كتلة البروتون','m_{p} = 1.673\\times10^{-27}\\ \\text{kg}','mₚ = 1.673×10⁻²⁷ kg'],
 ['mₙ','كتلة النيوترون','m_{n} = 1.675\\times10^{-27}\\ \\text{kg}','mₙ = 1.675×10⁻²⁷ kg'],
 ['k','ثابت كولوم','k = 9\\times10^{9}\\ \\text{N·m²/C²}','k = 9×10⁹ N·m²/C²'],
 ['ε₀','سماحية الفراغ','\\varepsilon_{0} = 8.85\\times10^{-12}\\ \\text{C²/N·m²}','ε₀ = 8.85×10⁻¹² C²/N·m²'],
 ['μ₀','نفاذية الفراغ','\\mu_{0} = 4\\pi\\times10^{-7}\\ \\text{T·m/A}','μ₀ = 4π×10⁻⁷ T·m/A'],
 ['Nₐ','عدد أفوجادرو','N_{A} = 6.022\\times10^{23}\\ \\text{mol⁻¹}','Nₐ = 6.022×10²³ mol⁻¹'],
 ['R','ثابت الغازات العام','R = 8.314\\ \\text{J/mol·K}','R = 8.314 J/mol·K'],
 ['R','ثابت الغازات (باللتر والضغط الجوي)','R = 0.0821\\ \\text{L·atm/mol·K}','R = 0.0821 L·atm/mol·K'],
 ['k_B','ثابت بولتزمان','k_{B} = 1.38\\times10^{-23}\\ \\text{J/K}','k_B = 1.38×10⁻²³ J/K'],
 ['σ','ثابت ستيفان – بولتزمان','\\sigma = 5.67\\times10^{-8}\\ \\text{W/m²·K⁴}','σ = 5.67×10⁻⁸ W/m²·K⁴'],
 ['F','ثابت فاراداي','F = 96485\\ \\text{C/mol}','F = 96485 C/mol'],
 ['u','وحدة الكتل الذرية','u = 1.66\\times10^{-27}\\ \\text{kg}','u = 1.66×10⁻²⁷ kg'],
 ['R_H','ثابت ريدبرج','R_{H} = 1.097\\times10^{7}\\ \\text{m⁻¹}','R_H = 1.097×10⁷ m⁻¹'],
 ['eV','الإلكترون فولت','1\\ \\text{eV} = 1.6\\times10^{-19}\\ \\text{J}','1 eV = 1.6×10⁻¹⁹ J'],
 ['atm','الضغط الجوي المعياري','1\\ \\text{atm} = 1.013\\times10^{5}\\ \\text{Pa}','1 atm = 1.013×10⁵ Pa'],
 ['Vₘ','الحجم المولي للغاز (STP)','V_{m} = 22.4\\ \\text{L/mol}','Vₘ = 22.4 L/mol'],
 ['K_w','ثابت تأين الماء عند 25°C','K_{w} = 1\\times10^{-14}','K_w = 1×10⁻¹⁴'],
 ['0 K','الصفر المطلق','0\\ \\text{K} = -273.15\\ \\text{°C}','0 K = −273.15 °C'],
 ['ρ','كثافة الماء','\\rho = 1000\\ \\text{kg/m³}','ρ = 1000 kg/m³'],
 ['c','الحرارة النوعية للماء','c = 4186\\ \\text{J/kg·K}','c = 4186 J/kg·K'],
 ['v','سرعة الصوت في الهواء (20°C)','v = 343\\ \\text{m/s}','v = 343 m/s'],
 ['R_E','نصف قطر الأرض','R_{E} = 6.37\\times10^{6}\\ \\text{m}','R_E = 6.37×10⁶ m'],
 ['M_E','كتلة الأرض','M_{E} = 5.97\\times10^{24}\\ \\text{kg}','M_E = 5.97×10²⁴ kg'],
 ['π','النسبة التقريبية','\\pi \\approx 3.14159','π ≈ 3.14159'],
 ['e','العدد النيبيري (أساس اللوغاريتم الطبيعي)','e \\approx 2.71828','e ≈ 2.71828'],
 ['√2','الجذر التربيعي للعدد ٢','\\sqrt{2} \\approx 1.414','√2 ≈ 1.414'],
 ['√3','الجذر التربيعي للعدد ٣','\\sqrt{3} \\approx 1.732','√3 ≈ 1.732'],
 ['φ','النسبة الذهبية','\\varphi \\approx 1.618','φ ≈ 1.618']];
const GREEK_TEX={α:'alpha',β:'beta',γ:'gamma',δ:'delta',ε:'epsilon',ζ:'zeta',η:'eta',θ:'theta',ι:'iota',κ:'kappa',λ:'lambda',μ:'mu',ν:'nu',ξ:'xi',π:'pi',ρ:'rho',σ:'sigma',τ:'tau',υ:'upsilon',φ:'phi',χ:'chi',ψ:'psi',ω:'omega',Γ:'Gamma',Δ:'Delta',Θ:'Theta',Λ:'Lambda',Ξ:'Xi',Π:'Pi',Σ:'Sigma',Φ:'Phi',Ψ:'Psi',Ω:'Omega'};
export {mParse,mParse1,mLayout,mathLayout,convertDir,VMAP,SYM_TABS,CONSTS,GREEK_TEX,MCMD,MMIRROR,BIGOP,LIMS};
