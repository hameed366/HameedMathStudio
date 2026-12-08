# Motion patterns for learning UIs

| Moment | Pattern | Duration | Reduced motion |
|---|---|---|---|
| Correct answer | Check icon scales 0.8→1 + success colour | 200 ms | colour only |
| Wrong answer | 2-cycle horizontal shake (6px) of the input | 240 ms | border colour + message |
| Next exercise | Current fades/slides out toward inline-end, next in from inline-start | 320 ms | instant swap |
| Step-by-step solution | Each line fades in on demand | 200 ms | instant |
| Progress | Bar width via `transform: scaleX()` | 320 ms | instant |
| Geometry construction | SVG stroke-dashoffset draws the line | 400 ms | final figure shown |

```css
.hm-pop { animation: hm-pop var(--hm-motion-base) var(--hm-easing); }
@keyframes hm-pop { from { transform: scale(.8); opacity: 0; } to { transform: none; opacity: 1; } }
[dir="rtl"] .hm-slide-in { --hm-dir: -1; }
.hm-slide-in { animation: hm-slide var(--hm-motion-slow) var(--hm-easing); }
@keyframes hm-slide { from { transform: translateX(calc(24px * var(--hm-dir, 1))); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .hm-pop, .hm-slide-in { animation: none; } }
```
