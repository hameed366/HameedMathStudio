// Hameed Math — in-page layout audit. Runs inside the browser via page.evaluate(audit).
// Returns facts only; judgement happens in the report. Shared by visual-critic,
// responsive-design, apple-experience and accessibility (copied into each skill by tools/build.py).

export function audit(opts = {}) {
  const minTarget = opts.minTarget ?? 44;
  const out = { viewport: { w: innerWidth, h: innerHeight }, dir: document.documentElement.dir || getComputedStyle(document.documentElement).direction, lang: document.documentElement.lang || null };
  const doc = document.documentElement;
  out.horizontalOverflow = Math.max(0, doc.scrollWidth - doc.clientWidth);

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  const sel = (el) => el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}${el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : ''}`;

  // Elements sticking out of the viewport (cause of sideways scrolling)
  out.offscreen = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > doc.clientWidth + 1 || r.left < -1) {
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { clipped = true; break; } p = p.parentElement; }
      if (!clipped) out.offscreen.push({ el: sel(el), left: Math.round(r.left), right: Math.round(r.right) });
    }
    if (out.offscreen.length >= 15) break;
  }

  // Touch targets
  out.smallTargets = [];
  for (const el of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [tabindex]:not([tabindex="-1"])')) {
    if (!visible(el)) continue;
    let r = el.getBoundingClientRect();
    // A checkbox/radio inside (or tied to) a <label> is tapped through the whole label: measure that (WCAG 2.5.5/2.5.8).
    if (el.matches('input[type=checkbox], input[type=radio]')) {
      const L = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
      if (L) { const lr = L.getBoundingClientRect(); if (lr.width >= r.width && lr.height >= r.height) r = lr; }
    }
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, li');
    if (!inline && (r.width < minTarget || r.height < minTarget)) out.smallTargets.push({ el: sel(el), label: label(el), w: Math.round(r.width), h: Math.round(r.height) });
  }

  // Clipped text (content wider/taller than its box while overflow hides it)
  out.clippedText = [];
  for (const el of document.querySelectorAll('h1,h2,h3,h4,p,li,button,a,label,td,th,span')) {
    if (!visible(el) || !el.textContent.trim()) continue;
    const s = getComputedStyle(el);
    if ((s.overflow === 'hidden' || s.textOverflow === 'ellipsis' || s.overflowX === 'hidden') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2))
      out.clippedText.push({ el: sel(el), text: label(el) });
  }

  // Text contrast (approximate: solid backgrounds only)
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.9) return c; if (getComputedStyle(e).backgroundImage !== 'none') return null; } return { r: 255, g: 255, b: 255, a: 1 }; };
  out.lowContrast = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('h1,h2,h3,h4,p,li,a,button,label,td,th,span,small,strong,em')) {
    if (!visible(el)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const s = getComputedStyle(el); const fg = parse(s.color); const bg = bgOf(el);
    if (!fg || !bg) continue;
    const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize); const bold = parseInt(s.fontWeight) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    const key = `${s.color}|${bg.r},${bg.g},${bg.b}`;
    if (ratio < need && !seen.has(key)) { seen.add(key); out.lowContrast.push({ el: sel(el), text: label(el), ratio: Math.round(ratio * 100) / 100, need }); }
  }

  // Duplicate ids: a second element with the same id makes querySelector('#id') hit the wrong one (and .remove() deletes a feature)
  const idCount = {};
  for (const el of document.querySelectorAll('[id]')) idCount[el.id] = (idCount[el.id] || 0) + 1;
  out.duplicateIds = Object.entries(idCount).filter(([, n]) => n > 1).map(([id, n]) => `#${id} x${n}`).slice(0, 10);

  // Images, headings, landmarks
  out.imagesWithoutAlt = [...document.querySelectorAll('img:not([alt])')].map(sel).slice(0, 10);
  out.headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => +h.tagName[1]);
  out.headingSkips = out.headings.filter((h, i, a) => i > 0 && h - a[i - 1] > 1).length;
  out.h1Count = out.headings.filter((h) => h === 1).length;
  out.unlabeledControls = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]), select, textarea')]
    .filter((el) => !el.hidden && !el.closest('[hidden]') && el.getClientRects().length) // controls nobody can see or reach (e.g. <input type=file hidden> opened by a button) need no label
    .filter((el) => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.title).map(sel).slice(0, 10);
  out.mathRuns = [...document.querySelectorAll('math, .hm-math, .katex')].map((el) => ({ el: sel(el), direction: getComputedStyle(el).direction, bidi: getComputedStyle(el).unicodeBidi, rtlMath: el.getAttribute('dir') === 'rtl' }));
  // An explicit dir="rtl" on the math element is deliberate Arabic (e.g. Kuwaiti) notation, checked by kuwait-render-probe, not a bidi leak.
  out.mathNotIsolated = out.mathRuns.filter((m) => m.direction !== 'ltr' && !m.rtlMath).map((m) => m.el);
  out.rtlMathRuns = out.mathRuns.filter((m) => m.rtlMath).length;
  // Visual order probe: in an LTR math run, consecutive base-line tokens must advance left→right.
  // Catches reversed/mirrored equations even when CSS direction looks right.
  out.mathOrderErrors = [];
  for (const m of document.querySelectorAll('math, .hm-math')) {
    if (getComputedStyle(m).direction === 'rtl' && m.getAttribute('dir') === 'rtl') continue; // deliberate RTL maths
    let toks;
    if (m.tagName.toLowerCase() === 'math') {
      toks = [...m.querySelectorAll('mn, mi, mo')].filter((t) => !t.closest('mfrac, msup > :not(:first-child), msub > :not(:first-child), msubsup > :not(:first-child), mroot > :not(:first-child), munder, mover'));
      toks = toks.map((t) => ({ t: t.textContent.trim(), x: t.getBoundingClientRect().left }));
    } else {
      const r = document.createRange(); const n = m.firstChild; if (!n || n.nodeType !== 3) continue;
      toks = [];
      for (let i = 0; i < n.textContent.length; i++) { if (!n.textContent[i].trim()) continue; r.setStart(n, i); r.setEnd(n, i + 1); toks.push({ t: n.textContent[i], x: r.getBoundingClientRect().left }); }
    }
    for (let i = 1; i < toks.length; i++) {
      if (toks[i].x + 0.5 < toks[i - 1].x) { out.mathOrderErrors.push({ el: sel(m), text: m.textContent.trim().slice(0, 40), at: `${toks[i - 1].t}→${toks[i].t}` }); break; }
    }
  }
  const vp = document.querySelector('meta[name=viewport]');
  out.viewportMeta = vp ? vp.content : null;
  return out;
}
