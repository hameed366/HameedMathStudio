# Constructions (compute, then draw)

Place A at the origin and AB on the x-axis; flip y for SVG (`y_svg = H − y`).

- **Triangle SSS (a,b,c)**: B=(c,0); C=( (b²+c²−a²)/(2c), √(b²−x²) ). Check triangle inequality.
- **SAS (b, A, c)**: a² = b² + c² − 2bc·cosA, then SSS.
- **ASA (A, c, B)**: C = 180°−A−B; a = c·sinA/sinC; b = c·sinB/sinC.
- **Right triangle legs p,q**: A=(0,0), B=(p,0), C=(0,q); square mark at A.
- **Isosceles apex angle θ, legs L**: base = 2L·sin(θ/2); apex height = L·cos(θ/2).
- **Regular n-gon radius r**: vertex k = (r·cos(90°+360k/n), r·sin(90°+360k/n)).
- **Circle through 3 points**: circumcentre from perpendicular bisectors; r = abc/(4·Area).
- **Angle arc at vertex V between rays u,v (unit vectors), radius ρ**: start V+ρu, end V+ρv, SVG `A ρ ρ 0 0 sweep`, sweep from sign of u×v.
- **Tick marks for equal sides**: at the midpoint M of the side, short segments perpendicular to it, spaced 4px.
- **Label position**: vertex + 20px·unit(vertex − centroid); edge label: midpoint + 16px·outward normal.

Verification: recompute side lengths with the distance formula and angles with the dot product; angle sum 180°; for coordinate figures check slopes for parallel/perpendicular claims.
