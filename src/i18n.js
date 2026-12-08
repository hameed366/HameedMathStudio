/* Two full interface languages. Switching is instant: every element with data-i / data-ph / data-tt is rewritten. */
import {store} from './core/store.js';
export let lang=store.get('hms-lang','ar');
const D={
 app:['Hameed Math Studio Pro','Hameed Math Studio Pro'],by:['إعداد الأستاذ حميد خلف العجة','By Mr. Hameed Khalaf Al-Ajja'],
 mFile:['ملف','File'],mEdit:['تحرير','Edit'],mView:['عرض','View'],mInsert:['إدراج','Insert'],mTools:['أدوات','Tools'],mHelp:['مساعدة','Help'],
 newProject:['مشروع جديد','New project'],openProject:['فتح مشروع (ملف)','Open project file'],saveProject:['حفظ المشروع كملف','Save project file'],
 importLatex:['استيراد LaTeX أو MathML','Import LaTeX or MathML'],importImg:['فتح صورة معادلة (PNG أو SVG)','Open equation image (PNG or SVG)'],
 exportMenu:['تصدير المعادلة','Export equation'],undo:['تراجع','Undo'],redo:['إعادة','Redo'],copyImg:['نسخ كصورة','Copy as image'],copyTex:['نسخ LaTeX','Copy LaTeX'],
 copyMathML:['نسخ MathML (يلصق في Word معادلة)','Copy MathML (pastes into Word as an equation)'],paste:['لصق','Paste'],selectAll:['تحديد الكل','Select all'],clearEq:['مسح المعادلة','Clear equation'],
 zoomIn:['تكبير','Zoom in'],zoomOut:['تصغير','Zoom out'],zoomReset:['الحجم الطبيعي','Actual size'],fullscreen:['ملء الشاشة','Full screen'],focusMode:['وضع التركيز','Focus mode'],
 toggleLeft:['إظهار/إخفاء المكتبة','Show/hide library'],toggleRight:['إظهار/إخفاء الخصائص','Show/hide properties'],toggleKb:['لوحة المفاتيح الرياضية','Math keyboard'],theme:['الوضع الداكن/الفاتح','Dark / light mode'],
 settings:['الإعدادات','Settings'],shortcuts:['الاختصارات','Shortcuts'],about:['حول التطبيق','About'],fonts:['الخطوط','Fonts'],
 tabEq:['المعادلة','Equation'],tabWs:['ورقة العمل','Worksheet'],fEq:['السؤال','Question'],fAns:['الإجابة (نسخة المعلم)','Answer (teacher copy)'],
 qText:['نص السؤال (اختياري)','Question text (optional)'],qPh:['مثال: حل المعادلة:','e.g. Solve the equation:'],
 pvEmpty:['انقر هنا واكتب المعادلة، أو اختر من الشريط والرموز','Tap here and type the equation, or pick from the ribbon'],
 ansHint:['الإجابة — اكتب القانون أولاً ثم التعويض ثم الحل، وEnter لسطر جديد','Answer — write the law, then substitution, then the solution; Enter for a new line'],
 addWs:['إضافة إلى ورقة العمل','Add to worksheet'],updWs:['حفظ التعديل','Save changes'],cancelEdit:['إلغاء التعديل','Cancel edit'],
 dirAr:['عربية','Arabic'],dirEn:['لاتينية','Latin'],direction:['اتجاه المعادلة','Equation direction'],digits:['الأرقام','Digits'],digH:['هندية ٣','Hindi ٣'],digW:['عربية 3','Arabic 3'],digP:['مشرقية ۳','Eastern ۳'],convertDigits:['تحويل أرقام المعادلة','Convert the equation digits'],
 props:['الخصائص','Properties'],size:['الحجم (نقطة)','Size (pt)'],color:['اللون','Colour'],bg:['الخلفية','Background'],clearBg:['شفافة','Transparent'],white:['بيضاء','White'],dpi:['الدقة','Resolution'],
 code:['الصيغة (LaTeX)','Formula (LaTeX)'],mathmlPrev:['MathML','MathML'],matrixOps:['المصفوفة','Matrix'],rowAbove:['صف فوق','Row above'],rowBelow:['صف تحت','Row below'],colBefore:['عمود قبل','Column before'],colAfter:['عمود بعد','Column after'],delRow:['حذف الصف','Delete row'],delCol:['حذف العمود','Delete column'],
 library:['معادلاتي','My equations'],recent:['الأخيرة','Recent'],projects:['المشروعات','Projects'],libSave:['حفظ المعادلة في معادلاتي','Save equation to My equations'],libEmpty:['لا معادلات محفوظة بعد.','No saved equations yet.'],search:['بحث','Search'],
 projNew:['جديد','New'],projDup:['نسخة','Duplicate'],projRename:['إعادة تسمية','Rename'],projDel:['حذف','Delete'],projUntitled:['مشروع بلا عنوان','Untitled project'],saved:['حُفظ','Saved'],saving:['جارٍ الحفظ…','Saving…'],
 kbSearch:['ابحث عن رمز: جذر، تكامل، pi…','Find a symbol: root, integral, pi…'],kbFav:['المفضلة','Favourites'],kbRecent:['الأخيرة','Recent'],kbFavEdit:['تعديل المفضلة: انقر رمزاً لإضافته أو إزالته','Edit favourites: tap a key to add or remove it'],kbFavEmpty:['لا مفضلة بعد — اضغط ★ ثم اختر رموزاً.','No favourites yet — press ★ and pick keys.'],
 kH:['١٢٣','١٢٣'],kW:['123','123'],kAr:['أ ب ج','أ ب ج'],kEn:['abc','abc'],kGr:['αβγ','αβγ'],kSym:['رموز','Symbols'],kTpl:['قوالب','Templates'],
 suggest:['اقتراحات:','Suggestions:'],
 status:['جاهز','Ready'],caretAt:['الموضع','Position'],zoom:['التكبير','Zoom'],
 exPng:['PNG شفاف','PNG transparent'],exJpg:['JPG','JPG'],exSvg:['SVG متجه','SVG vector'],exTex:['LaTeX','LaTeX'],exMathML:['MathML','MathML'],exDocx:['Word (معادلة قابلة للتحرير)','Word (editable equation)'],exHtml:['HTML','HTML'],exJson:['JSON','JSON'],
 wordArabic:['المعادلات العربية في Word','Arabic equations in Word'],wordEditable:['قابلة للتحرير (ترتيب بصري من اليمين)','Editable (right-to-left visual order)'],wordImage:['صورة مطابقة تماماً','Exact image'],
 wordNote:['يرسم Word المعادلات من اليسار إلى اليمين؛ لذلك تُكتب المعادلة العربية القابلة للتحرير بترتيب بصري (الأس قبل الأساس، والأقواس معكوسة). الجذر لا ينعكس في Word.','Word draws equations left to right, so an editable Arabic equation is written in visual order (exponent before the base, mirrored brackets). Word does not mirror the radical sign.'],
 tCopied:['نُسخت المعادلة كصورة','Equation copied as an image'],tTex:['نُسخت الصيغة','Formula copied'],tMathML:['نُسخ MathML — الصقه في Word ليصير معادلة','MathML copied — paste into Word to get an equation'],tWrite:['اكتب معادلة أولاً','Write an equation first'],
 tSaved:['حُفظت في معادلاتي','Saved to My equations'],tOpened:['فُتحت المعادلة','Equation opened'],tNoEq:['هذا الملف لا يحمل معادلة قابلة للتعديل','This file carries no editable equation'],tFail:['تعذّر ذلك — حاول مرة أخرى','That did not work — try again'],
 tImported:['استُوردت المعادلة','Equation imported'],tBadInput:['لم تُفهم الصيغة','Could not read the formula'],tPasteHint:['استخدم Ctrl+V داخل المعادلة','Use Ctrl+V inside the equation'],tDl:['جارٍ إنشاء الملف…','Building the file…'],
 importT:['استيراد صيغة','Import a formula'],importBtn:['استيراد','Import'],importPh:['الصق LaTeX مثل \\frac{a}{b} أو MathML يبدأ بـ <math>','Paste LaTeX like \\frac{a}{b} or MathML starting with <math>'],
 close:['إغلاق','Close'],save:['حفظ','Save'],cancel:['إلغاء','Cancel'],ok:['موافق','OK'],add:['إضافة','Add'],remove:['حذف','Remove'],
 matrixT:['مصفوفة بحجم مخصص','Custom matrix'],rows:['صفوف','Rows'],cols:['أعمدة','Columns'],mType:['النوع','Type'],insert:['إدراج','Insert'],
 scTitle:['اختصارات الكتابة','Typing shortcuts'],scHint:['اكتب الاختصار داخل المعادلة ثم اضغط مسافة ليتحول.','Type the shortcut inside the equation, then press Space to convert it.'],scTrigger:['الاختصار','Shortcut'],scTex:['يتحول إلى (LaTeX)','Becomes (LaTeX)'],scReset:['استعادة الافتراضي','Restore defaults'],
 keysTitle:['اختصارات لوحة المفاتيح','Keyboard shortcuts'],
 setTitle:['الإعدادات','Settings'],accent:['لون الواجهة','Interface colour'],arFont:['خط الحروف العربية في المعادلات','Arabic letters font in equations'],importFont:['إضافة خطوط من جهازك','Add fonts from your device'],fontAdded:['أُضيف الخط','Font added'],
 qat:['شريط الوصول السريع','Quick access toolbar'],qatHint:['اختر الأزرار التي تظهر في الشريط العلوي.','Choose which buttons appear in the top bar.'],
 aboutBody:['استوديو رياضيات عربي وإنجليزي يعمل في المتصفح: محرر معادلات بصري، ورقة عمل واختبارات بعدة نماذج، وتصدير إلى Word وPDF والصور. هذه المرحلة الأولى من المشروع.','An Arabic and English math studio in the browser: a visual equation editor, worksheets and multi-version tests, and export to Word, PDF and images. This is phase one of the project.'],
 contact:['تواصل','Contact'],copyMail:['نسخ البريد','Copy email'],tMail:['نُسخ البريد','Email copied'],
 symbols:['الرموز','Symbols'],formulas:['القوانين','Formulas'],moreSymbols:['كل الرموز','All symbols'],customMatrix:['حجم مخصص…','Custom size…'],
 more:['المزيد','More'],moreOf:['أدوات أخرى','More tools'],
 clipboardG:['الحافظة','Clipboard'],historyG:['السجل','History'],dirG:['الاتجاه','Direction'],digG:['الأرقام','Digits'],wsG:['ورقة العمل','Worksheet'],libG:['المكتبة','Library'],
 imageG:['صورة','Image'],dataG:['بيانات','Data'],wordG:['Word','Word'],optsG:['الإعدادات','Options'],
 onlineOnly:['يحتاج اتصالاً بالإنترنت للمرة الأولى','Needs internet the first time'],installApp:['تثبيت التطبيق','Install app'],
 unsaved:['تعديلات غير محفوظة','Unsaved changes'],sample:['أسئلة مثال للتجربة — احذفها أو عدّلها.','Sample questions to try — edit or delete them.']
};
export const t=k=>(D[k]||[k,k])[lang==='ar'?0:1];
export function addStrings(o){Object.assign(D,o);}
export function setLang(l){lang=l;store.set('hms-lang',l);apply();}
export function apply(root=document){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  root.querySelectorAll('[data-i]').forEach(e=>{e.textContent=t(e.dataset.i);});
  root.querySelectorAll('[data-ph]').forEach(e=>{e.placeholder=t(e.dataset.ph);});
  root.querySelectorAll('[data-tt]').forEach(e=>{const k=e.dataset.tt,sc=e.dataset.sc;e.title=t(k)+(sc?` (${sc})`:'');e.setAttribute('aria-label',t(k));});}
