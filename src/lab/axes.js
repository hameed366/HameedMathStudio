/* Shared coordinate grid for the plotter and the geometry lab.
   Numbers sit clearly away from the axes; in Arabic they use Hindi digits with the minus on the right. */
import {fmtNum,vis} from '../math/expr.js';
export const toS=(v,W,H)=>[(x)=>W/2+(x-v.cx)*v.s,(y)=>H/2-(y-v.cy)*v.s];
export const toW=(v,W,H)=>[(X)=>v.cx+(X-W/2)/v.s,(Y)=>v.cy-(Y-H/2)/v.s];
export function niceStep(raw){const p=Math.pow(10,Math.floor(Math.log10(raw))),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p;}
export function drawAxes(x,v,W,H,o={}){const [sx,sy]=toS(v,W,H),[wx,wy]=toW(v,W,H),ar=!!o.ar,ink=o.ink||'#14203a',font=o.font||'"IBM Plex Sans Arabic",Tahoma,sans-serif';
  const step=o.step||niceStep(70/v.s),minor=step/(String(step)[0]==='2'?4:5);
  const xa=wx(0),xb=wx(W),ya=wy(H),yb=wy(0);
  if(o.grid!==false){x.lineWidth=1;x.strokeStyle='#eef1f7';x.beginPath();for(let gx=Math.ceil(xa/minor)*minor;gx<=xb;gx+=minor){const X=Math.round(sx(gx))+.5;x.moveTo(X,0);x.lineTo(X,H);}
      for(let gy=Math.ceil(ya/minor)*minor;gy<=yb;gy+=minor){const Y=Math.round(sy(gy))+.5;x.moveTo(0,Y);x.lineTo(W,Y);}x.stroke();
    x.strokeStyle='#d9dfeb';x.beginPath();for(let gx=Math.ceil(xa/step)*step;gx<=xb;gx+=step){const X=Math.round(sx(gx))+.5;x.moveTo(X,0);x.lineTo(X,H);}
      for(let gy=Math.ceil(ya/step)*step;gy<=yb;gy+=step){const Y=Math.round(sy(gy))+.5;x.moveTo(0,Y);x.lineTo(W,Y);}x.stroke();}
  if(o.axes===false)return step;
  const X0=Math.min(W-1,Math.max(0,sx(0))),Y0=Math.min(H-1,Math.max(0,sy(0)));
  x.strokeStyle=ink;x.fillStyle=ink;x.lineWidth=1.4;x.beginPath();x.moveTo(0,Y0);x.lineTo(W,Y0);x.moveTo(X0,0);x.lineTo(X0,H);x.stroke();
  // arrow heads at the positive ends
  x.beginPath();x.moveTo(W-1,Y0);x.lineTo(W-10,Y0-4.5);x.lineTo(W-10,Y0+4.5);x.closePath();x.fill();x.beginPath();x.moveTo(X0,1);x.lineTo(X0-4.5,10);x.lineTo(X0+4.5,10);x.closePath();x.fill();
  x.font=`500 12px ${font}`;x.textBaseline='middle';x.direction='ltr';
  const fmt=n=>fmtNum(Math.round(n/step)*step,{ar,dig:o.dig,dp:Math.max(0,-Math.floor(Math.log10(step))+1)});
  const halo=(s,X,Y,al)=>{s=vis(s);x.textAlign=al;x.save();x.lineWidth=3.5;x.strokeStyle='#ffffff';x.lineJoin='round';x.strokeText?x.strokeText(s,X,Y):0;x.restore();x.fillStyle=o.mute||'#5d6885';x.fillText(s,X,Y);};
  const below=Y0+15>H-6?Y0-14:Y0+15;
  for(let gx=Math.ceil(xa/step)*step;gx<=xb;gx+=step){if(Math.abs(gx)<step/2)continue;const X=sx(gx);if(X<12||X>W-34)continue;x.strokeStyle=ink;x.beginPath();x.moveTo(X,Y0-3.5);x.lineTo(X,Y0+3.5);x.stroke();halo(fmt(gx),X,below,'center');}
  // y numbers: on the left of the axis in English, on the right in Arabic; always a clear gap from the axis
  const side=ar?1:-1,gap=9,al=ar?'left':'right',lx=Math.min(W-30,Math.max(30,X0+side*gap));
  for(let gy=Math.ceil(ya/step)*step;gy<=yb;gy+=step){if(Math.abs(gy)<step/2)continue;const Y=sy(gy);if(Y<14||Y>H-12)continue;x.strokeStyle=ink;x.beginPath();x.moveTo(X0-3.5,Y);x.lineTo(X0+3.5,Y);x.stroke();halo(fmt(gy),lx,Y,al);}
  halo(ar?'٠':'0',X0+side*gap,below,al);
  x.font=`600 14px ${font}`;x.fillStyle=ink;const nx=o.xName||(ar?'س':'x'),ny=o.yName||(ar?'ص':'y');
  x.textAlign='right';x.fillText(nx,W-6,Y0+(Y0+30>H?-18:18));x.textAlign=ar?'left':'right';x.fillText(ny,X0+side*14,12);
  return step;}
