# Kuwaiti Arabic math notation: full reference

Sources: (1) the conventions Hameed established and verified in Hameed Math Studio (README and REPORT.md of hameed366/HameedMathStudio: exponent top-left, mirrored radical and brackets, mixed-number whole part on the left, negative sign attached on the right, raised degree, RTL matrix columns, Arabic comma, Hindi digits, د(س) with ق reserved for measure, دس in integrals, lim and x→a kept LTR); (2) W3C Note "Arabic mathematical notation" (Machrek style: Arabic-Indic digits, Arabic letters for variables, RTL layout); (3) MDN MathML `dir` attribute (RTL layout, glyph mirroring needs a font with `rtlm`). Where Kuwaiti textbooks vary by grade or edition, the rule is marked **(book choice)**: confirm against the student's current book and record it.

## Characters
| Purpose | Character | Code point |
|---|---|---|
| Digits | ٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ | U+0660-0669 |
| Decimal separator | ٫ | U+066B |
| Thousands separator | ٬ | U+066C |
| Arabic comma (lists, pairs) | ، | U+060C |
| Arabic semicolon | ؛ | U+061B |
| Minus | − | U+2212 |
| Multiplication / division | × ÷ | U+00D7 / U+00F7 |
| Prime (derivative) | ′ | U+2032 |
| Degree | ° | U+00B0 |
| Kashida in letters such as جـ | ـ | U+0640 |

## Rules with MathML
| Rule | MathML (Arabic context) | Notes |
|---|---|---|
| RTL equation | `<math dir="rtl"> ... </math>` | First child is drawn on the right. |
| Variable | `<mi mathvariant="normal">س</mi>` | Arabic letters upright (no italic). |
| Exponent top-left | `<msup><mi mathvariant="normal">س</mi><mn>٢</mn></msup>` | `dir="rtl"` puts the script on the left (verified in Chromium 158 by the render probe). |
| Negative number | `<mrow><mo form="prefix">−</mo><mn>٥</mn></mrow>` | Prefix form removes the infix gap; drawn on the right of ٥. |
| Subtraction | `<mn>٣</mn><mo>−</mo><mn>٥</mn>` | Infix spacing. |
| Fraction | `<mfrac><mn>٣</mn><mn>٤</mn></mfrac>` | Never a slash in exercises. |
| Mixed number | `<mrow><mfrac>...</mfrac><mn>٢</mn></mrow>` | Fraction first in source so the whole part is drawn on the left. |
| Decimal | `<mn>٠٫٢٥</mn>` | One token. |
| Repeating decimal | `<mn>٠٫</mn><mover><mn>٣</mn><mo>‾</mo></mover>` | Bar over repeating digits only. |
| Coordinates | `<mi mathvariant="normal">أ</mi><mo>(</mo><mn>٣</mn><mo separator="true">،</mo><mn>٢</mn><mo>)</mo>` | x (السيني) first in source = drawn on the right. |
| Set | `<mo>{</mo><mn>١</mn><mo separator="true">،</mo><mn>٢</mn><mo>}</mo>` | |
| Function | `<mi mathvariant="normal">د</mi><mo>(</mo><mi mathvariant="normal">س</mi><mo>)</mo>` | Derivative: `<msup><mi>د</mi><mo>′</mo></msup>`. |
| Measure | `<mi mathvariant="normal">ق</mi><mo>(</mo><mo>∠</mo><mi mathvariant="normal">أ</mi><mo>)</mo>` | ق = قياس. |
| Trig **(book choice)** | `<mi mathvariant="normal">جا</mi>`, `جتا`, `ظا` | Some books write قا، قتا، ظتا for sec, csc, cot. |
| Square root | `<msqrt>...</msqrt>` | Mirrored radical **(book choice)** needs a math font with `rtlm` (e.g. XITS / STIX Two). Chromium may draw it unmirrored: check the screenshot; the Studio app draws its own mirrored radical. |
| Integral | `<msubsup><mo>∫</mo>...</msubsup> ... <mi mathvariant="normal">دس</mi>` | Mirrored sign **(book choice)**. |
| Limit | `<munder><mi>lim</mi><mrow dir="ltr"><mi>x</mi><mo>→</mo><mn>٢</mn></mrow></munder>` | Studio rule: lim and x→a stay LTR. |
| Degree | `<msup><mn>٦٠</mn><mo>°</mo></msup>` | |
| Units | `<mn>٢٥</mn><mspace width="0.2em"/><msup><mi mathvariant="normal">سم</mi><mn>٢</mn></msup>` | |
| Matrix | `<mtable>` inside `dir="rtl"` | Columns counted from the right. |

## Answer checking (apps)
Normalise before comparing: remove harakat/tatweel/spaces, convert Hindi and Persian digits to Western, ٫ and , to ".", − to "-". `kuwait_notation.py normalize` implements it; port the same mapping to JavaScript:
```js
const norm = (s) => s.replace(/[ً-ْـ\s]/g, '')
  .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x06F0)
  .replace(/[٫,]/g, '.').replace(/٬/g, '').replace(/−/g, '-');
```

## Common errors this skill prevents
- Western digits or Persian digits in Arabic equations; mixing digit systems.
- "٢.٥" with a Latin point; "(٣, ٤)" with a Latin comma.
- Equations reversed by string manipulation instead of `dir="rtl"`.
- Negative sign floating away from its number (`− ٥`) or drawn on the wrong side.
- ق(س) used for a function; dx in an Arabic integral; x and y in Arabic equations.
- Mixed number with the whole part on the right of the fraction.
