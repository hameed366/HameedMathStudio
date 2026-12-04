/* Numerical analysis of y = f(x) on a range: zeros, extrema, intersections, asymptotes, monotony, area, tangent. */
const ok=v=>Number.isFinite(v);
function bisect(g,a,b,it=60){let fa=g(a);for(let i=0;i<it;i++){const m=(a+b)/2,fm=g(m);if(!ok(fm))return null;if((fa<0)===(fm<0)){a=m;fa=fm;}else b=m;}return (a+b)/2;}
function golden(g,a,b,max){const r=(Math.sqrt(5)-1)/2;let c=b-r*(b-a),d=a+r*(b-a);for(let i=0;i<80;i++){const fc=g(c),fd=g(d);if(max?fc>fd:fc<fd){b=d;}else{a=c;}c=b-r*(b-a);d=a+r*(b-a);}return (a+b)/2;}
export function sample(f,x0,x1,n=1200){const xs=[],ys=[];for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;xs.push(x);let y;try{y=f(x);}catch(e){y=NaN;}ys.push(ok(y)?y:NaN);}return {xs,ys};}
const dedupe=(pts,eps)=>{const out=[];for(const p of pts.sort((a,b)=>a[0]-b[0]))if(!out.length||Math.abs(out[out.length-1][0]-p[0])>eps)out.push(p);return out;};
export function zeros(f,x0,x1){const {xs,ys}=sample(f,x0,x1),eps=(x1-x0)*1e-6,out=[],span=Math.max(1e-9,...ys.filter(ok).map(Math.abs));
  for(let i=0;i<xs.length-1;i++){const a=ys[i],b=ys[i+1];if(!ok(a)||!ok(b))continue;
    if(a===0)out.push([xs[i],0]);else if((a<0)!==(b<0)){if(Math.abs(a-b)>span*0.5)continue;const r=bisect(f,xs[i],xs[i+1]);if(r!=null&&Math.abs(f(r))<1e-6*Math.max(1,span))out.push([r,0]);}
    else if(i>0&&ok(ys[i-1])&&Math.abs(a)<Math.abs(ys[i-1])&&Math.abs(a)<Math.abs(b)){const m=golden(x=>Math.abs(f(x)),xs[i-1],xs[i+1],false);if(Math.abs(f(m))<1e-7*Math.max(1,span))out.push([m,0]);}}
  return dedupe(out,Math.max(eps,(x1-x0)/2000));}
export function extrema(f,x0,x1){const {xs,ys}=sample(f,x0,x1),out=[];
  for(let i=1;i<xs.length-1;i++){const a=ys[i-1],b=ys[i],c=ys[i+1];if(![a,b,c].every(ok))continue;
    if(b>a&&b>=c){const x=golden(f,xs[i-1],xs[i+1],true);out.push([x,f(x),'max']);}else if(b<a&&b<=c){const x=golden(f,xs[i-1],xs[i+1],false);out.push([x,f(x),'min']);}}
  return dedupe(out,(x1-x0)/2000).filter(p=>Math.abs(p[0]-x0)>(x1-x0)*1e-3&&Math.abs(p[0]-x1)>(x1-x0)*1e-3);}
export function intersections(f,g,x0,x1){return zeros(x=>f(x)-g(x),x0,x1).map(([x])=>[x,f(x)]);}
export function asymptotes(f,x0,x1){const {xs,ys}=sample(f,x0,x1,2400),v=[],big=1e6;const range=ys.filter(ok).map(Math.abs).sort((a,b)=>a-b),q=range[Math.floor(range.length*.9)]||1;
  for(let i=0;i<xs.length-1;i++){const a=ys[i],b=ys[i+1];
    if((ok(a)&&ok(b)&&(a<0)!==(b<0)&&Math.abs(a-b)>q*4)||(ok(a)!==ok(b)&&Math.abs(ok(a)?a:b)>q*3)){const r=bisect(x=>1/f(x),xs[i],xs[i+1]);const x=r??(xs[i]+xs[i+1])/2;
      const l=f(x-(x1-x0)*1e-7),rr=f(x+(x1-x0)*1e-7);if(Math.abs(l)>q*3||Math.abs(rr)>q*3||!ok(l)||!ok(rr))v.push(x);}}
  const h=[];for(const s of [1,-1]){const a=f(s*1e5),b=f(s*1e7);if(ok(a)&&ok(b)&&Math.abs(a-b)<1e-3*Math.max(1,Math.abs(a))&&Math.abs(b)<big)h.push([s,Math.round(b*1e6)/1e6]);}
  return {vertical:dedupe(v.map(x=>[x]),(x1-x0)/1000).map(p=>p[0]),horizontal:[...new Map(h.map(p=>[p[1],p])).values()]};}
export function monotony(f,x0,x1){const ex=extrema(f,x0,x1).map(p=>p[0]),as=asymptotes(f,x0,x1).vertical,cuts=[x0,...ex,...as,x1].sort((a,b)=>a-b),out=[];
  for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1];if(b-a<(x1-x0)*1e-4)continue;const m=(a+b)/2,h=(b-a)*1e-3,d=(f(m+h)-f(m-h));if(!ok(d))continue;
    const kind=Math.abs(d)<1e-12?'const':d>0?'inc':'dec';if(out.length&&out[out.length-1][2]===kind&&!as.includes(a))out[out.length-1][1]=b;else out.push([a,b,kind]);}
  return out;}
export function integral(f,a,b,n=2000){if(a===b)return 0;const h=(b-a)/n;let s=0;for(let i=0;i<=n;i++){const x=a+i*h,y=f(x);if(!ok(y))return NaN;s+=y*(i===0||i===n?1:i%2?4:2);}return s*h/3;}
export function derivative(f,x){const h=1e-5*Math.max(1,Math.abs(x));return (f(x+h)-f(x-h))/(2*h);}
