export const WS_HTML=`
<section class="wcard">
  <div class="grid2">
    <label class="fld"><span data-i="school">المدرسة</span><input id="hSchool" dir="auto"></label>
    <label class="fld"><span data-i="subject">المادة</span><input id="hSubject" dir="auto"></label>
    <label class="fld"><span data-i="grade">الصف</span><input id="hGrade" dir="auto"></label>
    <label class="fld"><span data-i="title">عنوان الورقة</span><input id="hTitle" dir="auto"></label>
  </div>
  <div class="opts">
    <span><span class="lab" data-i="pageDir">اتجاه الورقة</span><span class="seg" id="pdSeg"><button data-v="rtl" data-i="dirAr">عربية</button><button data-v="ltr" data-i="dirEn">لاتينية</button></span></span>
    <span><span class="lab" data-i="versions">عدد النماذج</span><span class="seg" id="verSeg"></span></span>
    <span><span class="lab" data-i="lines">أسطر الحل</span><span class="seg" id="lineSeg"></span></span>
    <label class="chk"><input type="checkbox" id="optShuf"><span data-i="shuffle">ترتيب مختلف للأسئلة في كل نموذج</span></label>
    <label class="chk"><input type="checkbox" id="optKey"><span data-i="keyOpt">إضافة نسخة المعلم عند التصدير</span></label>
  </div>
  <div class="opts">
    <span><span class="lab" data-i="wordEq">معادلات Word</span><span class="seg" id="wmSeg"><button data-v="omml" data-i="wordOmml">قابلة للتحرير</button><button data-v="image" data-i="wordImg">صور</button></span></span>
    <span><span class="lab" data-i="wordArabic">المعادلات العربية في Word</span><span class="seg" id="waSeg"><button data-v="omml" data-i="wordEditableS">قابلة للتحرير</button><button data-v="image" data-i="wordImageS">صورة مطابقة</button></span></span>
    <p class="note" data-i="wordNote" style="flex-basis:100%"></p>
  </div>
  <div class="acts"><button class="btn sm" id="addDraw" data-i="addDraw">رسم حر</button><button class="btn sm" id="addImg" data-i="addImg">صورة</button><button class="btn sm" id="addBreak" data-i="addBreak">فاصل صفحة</button>
    <button class="btn sm" id="impBtn" data-i="imp">استيراد Word أو PDF</button>
    <label class="fld" style="flex-direction:row;align-items:center;gap:8px"><span data-i="tpl">قالب</span><select id="tplSel" style="width:auto;min-height:34px;padding:4px 8px"></select></label></div>
  <p class="note" data-i="sample" id="sampleNote"></p>
  <div class="items" id="items"></div>
  <div class="vtabs"><span class="seg" id="vSeg"></span><span class="seg" id="tSeg"><button data-v="s" data-i="student">نسخة الطالب</button><button data-v="t" data-i="teacher">نسخة المعلم</button></span><small id="wsCount" class="note"></small></div>
  <div class="pages" id="pages"></div>
  <div class="acts">
    <button class="btn pri" id="exPdf">PDF</button><button class="btn" id="exDocx">Word</button>
    <button class="btn" id="wsUndoB" data-i="undo">تراجع</button><button class="btn" id="wsRedoB" data-i="redo">إعادة</button>
    <button class="btn dng" id="clrWs" data-i="clrWs">ورقة جديدة</button>
  </div>
  <p class="note" data-i="exHint"></p>
</section>
<input type="file" id="filePic" accept="image/*" hidden>
<input type="file" id="fileImp" accept=".docx,.pdf,application/pdf" hidden>
<div class="ov hidden" id="drawOv"><div class="dlg">
  <h3 data-i="drawT">رسم حر</h3>
  <label class="fld"><span data-i="qText">نص السؤال (اختياري)</span><input id="dq" dir="auto"></label>
  <div class="acts"><span class="seg" id="dTool"><button data-v="pen" data-i="tPen">قلم</button><button data-v="line" data-i="dLine">خط مستقيم</button><button data-v="circle" data-i="dCircle">دائرة</button><button data-v="erase" data-i="dErase">ممحاة</button></span>
    <span class="sw" id="dCol"></span><span class="seg" id="dW"><button data-v="2" data-i="thin">رفيع</button><button data-v="4" data-i="mid">متوسط</button><button data-v="7" data-i="thick">عريض</button></span>
    <label class="chk"><input type="checkbox" id="dGrid" checked><span data-i="grid">شبكة مربعات</span></label></div>
  <div class="pad" id="pad"><canvas id="padC"></canvas></div>
  <div class="acts"><button class="btn pri" id="dSave" data-i="dSave">حفظ في الورقة</button><button class="btn" id="dUndo" data-i="dUndo">تراجع</button><button class="btn" id="dClear" data-i="dClear">مسح الكل</button><button class="btn ghost" id="dCancel" data-i="close">إغلاق</button></div>
</div></div>
<div class="ov hidden" id="impOv"><div class="dlg">
  <h3 data-i="impT">استيراد ملف PDF</h3><p class="note" data-i="impHint"></p>
  <div class="acts"><button class="btn pri" id="impText" data-i="impText">نصوص</button><button class="btn" id="impPages" data-i="impPages">صفحات</button><button class="btn ghost" id="impCancel" data-i="close">إغلاق</button></div>
</div></div>`;
