export const waterLevel = .32;

const squared = (x:number) => x*x;
const saturate = (x:number) => Math.max(0,Math.min(1,x));
export const smooth = (lo:number,hi:number,x:number) => {
  const f=saturate((x-lo)/(hi-lo));
  return f*f*(3-2*f);
};

export function leftShore(z:number) {
  return -12.7+2.9*Math.sin(z*.12+1.2)+1.16*Math.sin(z*.39)
    -.66*Math.max(0,55-z)+9.7*smooth(32,60,z);
}

export function rightShore(z:number) {
  return 13.4+3.3*Math.sin(z*.10-.7)+1.2*Math.cos(z*.31)
    +.72*Math.max(0,55-z);
}

function nearShore(x:number) {
  return 74.7+1.5*Math.sin(x*.46)+.76*Math.sin(x*1.31)
    -21.0*Math.exp(-squared((x+6.15)/3.7));
}

// A positive margin is submerged. Smooth joins between banks create coves.
export function shoreDistance(x:number,z:number) {
  const left=x-leftShore(z),right=rightShore(z)-x;
  const near=nearShore(x)-z,far=z+111+6*Math.sin(x*.041)+2*Math.sin(x*.16);
  return Math.min(left,right,near,far);
}

export function depthFromShore(distance:number) {
  return distance>0 ? .15*distance/(1+distance*.43)+1.26*smooth(.9,14,distance) : 0;
}

export function bankGrain(x:number,z:number) {
  return .49+.19*Math.sin(x*1.47+z*1.14)+.16*Math.cos(x*2.84-z*1.32)
    +.08*Math.sin(x*5.29+z*3.81)+.07*Math.cos(x*8.12-z*7.27);
}

export function hash2(x:number,z:number) {
  const n=Math.imul(x,374761393)+Math.imul(z,668265263);
  const h=Math.imul(n^(n>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
