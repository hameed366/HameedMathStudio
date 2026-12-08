# Notation test cases

| Case | MathML | KaTeX | Check |
|---|---|---|---|
| Fraction | `<mfrac><mn>3</mn><mn>4</mn></mfrac>` | `\frac{3}{4}` | bar width ≥ numerator/denominator |
| Mixed number | `<mn>2</mn><mfrac><mn>1</mn><mn>3</mn></mfrac>` | `2\tfrac{1}{3}` | no visible plus |
| Power | `<msup><mi>x</mi><mn>2</mn></msup>` | `x^{2}` | raised, smaller |
| Negative base | `<msup><mrow><mo>(</mo><mo>−</mo><mn>2</mn><mo>)</mo></mrow><mn>3</mn></msup>` | `(-2)^{3}` | parentheses present |
| Root | `<msqrt><mn>49</mn></msqrt>` | `\sqrt{49}` | vinculum covers radicand |
| n-th root | `<mroot><mn>8</mn><mn>3</mn></mroot>` | `\sqrt[3]{8}` | index top-left |
| Negative number | `<mo>−</mo><mn>5</mn>` | `-5` | U+2212, stays left of 5 in RTL |
| Decimal | `<mn>12.5</mn>` | `12.5` | not reversed |
| Percent | `<mn>25</mn><mo>%</mo>` | `25\%` | |
| Inequality | `<mi>x</mi><mo>≤</mo><mn>3</mn>` | `x \le 3` | not mirrored to ≥ in RTL |
| Interval | `<mo>[</mo><mo>−</mo><mn>3</mn><mo>,</mo><mn>5</mn><mo>)</mo>` | `[-3, 5)` | brackets not mirrored |
| Repeating decimal | `<mn>0.</mn><mover><mn>3</mn><mo>‾</mo></mover>` | `0.\overline{3}` | bar over 3 only |
| Angle | `<mo>∠</mo><mi>A</mi><mi>B</mi><mi>C</mi><mo>=</mo><msup><mn>90</mn><mo>°</mo></msup>` | `\angle ABC = 90^\circ` | degree sign raised |

Arabic notation option (some curricula): variables س، ص and functions written RTL. If used,
the whole expression is RTL-mathematics (MathML `dir="rtl"` on `<math>`), a deliberate
choice recorded in the project brief. Never mix the two conventions in one product.
