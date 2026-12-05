import {AR,BIGOP,LIMS,MMIRROR} from './engine.js';
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const INTS=new Set(['∫','∬','∭','∮','∯']);
export const DELIM_CH={'.':'',Vert:'‖','‖':'‖',vert:'|',lvert:'|',rvert:'|',langle:'⟨',rangle:'⟩',lbrace:'{',rbrace:'}',lfloor:'⌊',rfloor:'⌋',lceil:'⌈',rceil:'⌉'};
export const dch=v=>v in DELIM_CH?DELIM_CH[v]:v;
const FA='۰۱۲۳۴۵۶۷۸۹';
export function digits(v,o){if(!o.rtl)return v;const w=v.replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[۰-۹]/g,d=>FA.indexOf(d));v=o.dig==='w'?w:o.dig==='p'?w.replace(/[0-9]/g,d=>FA[d]).replace(/\./g,'٫'):w.replace(/[0-9]/g,d=>AR[d]).replace(/\./g,'٫');return v.replace(/,/g,'،');}
export const mirror=v=>MMIRROR[v]||v;   // follows the Arabic symbol-shape settings
export const isNum=v=>/^[0-9٠-٩.٫]+$/.test(v);
export const ACC_CH={vec:'→',overrightarrow:'→',overleftarrow:'←',bar:'‾',overline:'‾',hat:'^',widehat:'^',tilde:'~',dot:'˙',ddot:'¨',underline:'_'};
export {BIGOP,LIMS};
