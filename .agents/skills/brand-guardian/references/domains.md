# Domain presets — education, math, admin, games, notes

A domain preset sets density, base size and the components that domain needs. It does not set colour:
pick a personality separately. Data: `domains.json`; CSS: `themes.css` (`data-hm-domain`).

```html
<html lang="ar" dir="rtl" data-hm-personality="ledger" data-hm-domain="admin">
<link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="themes.css"><link rel="stylesheet" href="components.css">
```

| Domain | Suggested personalities | Density / base size | Key components | Must have | Avoid |
|---|---|---|---|---|---|
| Education (تعليم) | manuscript, chalk, exam-paper, abacus, zellige | comfortable, 18 px | exercise, answer line, feedback, progress, hint, stepper | visible objective, feedback with the reason, offline, print | shaming leaderboards, default timers, dashboards |
| Math tools (رياضيات) | blueprint, manuscript, observatory, ledger | regular, 17 px | math, keypad, adaptive toolbar, segmented, table | MathML/KaTeX, Kuwaiti notation, caret kept, export | string reversal, equation images without text |
| Admin (إدارة) | ledger, core, blueprint | compact (touch stays 44), 16 px | table, stat, filter bar, badge, dialog, toast, empty | tabular numerals, aria-sort, bulk + undo, export | KPI card walls, charts without numbers |
| Games (ألعاب) | arcade, abacus, zellige | comfortable, 20 px | score, badge, progress, dialog, toast | pause/resume, sound toggle, ≤3 flashes/s, number + icon score | dark patterns, time pressure for young children |
| Notes (ملاحظات) | notebook, core, manuscript | regular, 17 px | note, chip, toolbar, empty, toast, segmented | autosave state, search, isolated math, export | modals while writing, losing the caret |

## Choosing
1. Domain from the product's primary task (not its audience).
2. Personality from the domain's list, or a new one written with the template in PERSONALITIES.md.
3. Two products in one portfolio never share a personality.
4. Write both in PROJECT-BRIEF.md before coding; build one representative screen; capture + critique; then extend.
