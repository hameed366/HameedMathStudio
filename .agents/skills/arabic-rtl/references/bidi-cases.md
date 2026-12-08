# Bidi test strings for Arabic math UIs

Render each inside an Arabic paragraph and compare with the expected visual order.

| # | Source (logical order) | Must look like (reading the maths LTR) |
|---|---|---|
| 1 | `ناتج <math>3 − 5</math> هو <math>−2</math>` | ناتج 3 − 5 هو −2 (minus stays before 2) |
| 2 | `الكسر <math>3/4</math> أكبر من <math>2/3</math>` | stacked or 3/4, never 4/3 |
| 3 | `المسافة 12.5 كم` | 12.5 not 5.12 |
| 4 | `النسبة 25%` | 25% (percent on the right of the number in RTL is acceptable per locale; be consistent) |
| 5 | `الفترة [−3, 5)` | brackets not mirrored inside math |
| 6 | `x = −4 أو x = 7` | two separate LTR runs |
| 7 | `اسم الطالب: <bdi>Sara O'Neil</bdi> (12)` | parentheses attach to 12 |
| 8 | Phone/ID `+966 55 123 4567` | stays LTR |
| 9 | Arabic-Indic `٣ − ٥ = −٢` inside `<span class="hm-math">` | same order as Western version |
| 10 | Mixed numbered list `1. ... 2. ...` in RTL | numbers at the inline-start (right) |

Common failures: equation in plain RTL text (operators jump), minus sign moves to the end
(`2-`), parentheses mirrored, `dir="rtl"` numeric input reversing `-4.5`.
