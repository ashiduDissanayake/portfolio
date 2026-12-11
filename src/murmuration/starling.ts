export type BirdPoint = readonly [number, number, number];

// Coordinates are in half-spans. Positive Z points toward the bill.
export const wingOutline: readonly BirdPoint[] = [
  [.13,.025,.28],[.33,.038,.32],[.57,.020,.23],[.77,-.013,.09],
  [1,-.04,-.19],[.84,-.032,-.22],[.70,-.030,-.25],[.56,-.021,-.29],
  [.40,-.004,-.34],[.26,.011,-.33],[.12,.015,-.29],
];
export const wingRoot:BirdPoint=[.20,.063,.015];
export const bodyRings = [
  [-.46,.043,.040,-.006],[-.31,.114,.096,-.015],[-.10,.176,.151,.005],
  [.10,.172,.151,.015],[.26,.136,.121,.039],[.39,.106,.103,.076],[.49,.069,.065,.073],
] as const;
export const tail:readonly BirdPoint[] = [
  [-.085,-.006,-.31],[-.146,.017,-.55],[-.080,.010,-.585],[0,.010,-.575],
  [.080,.010,-.585],[.146,.017,-.55],[.085,-.006,-.31],
];
export const billTip:BirdPoint=[0,.069,.698];
export const bill:readonly BirdPoint[]=[[-.047,.053,.462],[0,.109,.458],[.047,.053,.462],[0,.018,.463]];

const tau=Math.PI*2;

export function starlingSpan(seed:number) {
  return .155+.045*seed;
}

export function wingCadence(seed:number) {
  return 8.9+1.55*(seed/tau);
}

export function poseWings(time:number, seed:number, out:Float32Array, index:number) {
  const stride=(time*(.78+.24*Math.sin(seed*1.7))+seed*.71)%1;
  // Short glides and partial bounds interrupt independent wingbeat bursts.
  const glide=Math.max(0,Math.min(1,(stride-.68)*24,(.97-stride)*24));
  const fold=glide*(.16+.50*(.5+.5*Math.sin(time*.81+seed*2.7)));
  const stroke=Math.sin(tau*wingCadence(seed)*time+seed);
  const flap=stroke*(.60-.54*glide)+.060+glide*.12;
  out[index]=Math.sin(flap);
  out[index+1]=Math.cos(flap);
  out[index+2]=fold;
}

// Slightly enlarge the distant silhouettes when they occupy only a few CSS pixels.
export function silhouetteGain(distance:number) {
  const u=Math.max(0,Math.min(1,(distance-20)/86));
  return 1.10+.47*u;
}

export function wingPosition(point:BirdPoint,sine:number,cosine:number,fold:number,side:number,out:number[]) {
  const [x,y,z]=point;
  const span=x-.12;
  const sweep=span*(1-.47*fold);
  out[0]=side*(.12+sweep*cosine-y*sine);
  out[1]=y*cosine+sweep*sine;
  out[2]=z-span*(.24*fold+.105*Math.max(0,sine));
}
