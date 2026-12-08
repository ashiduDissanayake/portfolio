import { Vector3, type PerspectiveCamera } from 'three';
import { randomSource, type Flock } from './flock';

// Open strokes leave room for the shape of each bird to read at close range.
const h = [[0,0,0,1],[.56,0,.56,1],[0,.5,.56,.5]];
const e = [[.56,0,0,0],[0,0,0,1],[0,.52,.47,.52],[0,1,.56,1]];
const l = [[0,0,0,1],[0,1,.56,1]];
const o = Array.from({ length:24 }, (_, i) => {
  const a = i*Math.PI/12, b = (i+1)*Math.PI/12;
  return [.28+.29*Math.cos(a),.5+.51*Math.sin(a),.28+.29*Math.cos(b),.5+.51*Math.sin(b)];
});
const letters = [h,e,l,l,o].map(strokes => {
  let length = 0;
  const segments = strokes.map(([x,y,ex,ey]) => {
    const dx=ex-x, dy=ey-y;
    const start=length;
    length+=Math.hypot(dx,dy);
    return { x,y,dx,dy,start,end:length };
  });
  return {length,segments};
});

export function helloTargets(camera: PerspectiveCamera, flock: Flock) {
  const random = randomSource(58031);
  const point = new Vector3(flock.center.x,flock.center.y,flock.center.z).applyMatrix4(camera.matrixWorldInverse);
  const depth = Math.max(24,-point.z);
  const viewHeight = 2*depth/camera.projectionMatrix.elements[5];
  const viewWidth = viewHeight*camera.aspect;
  const scale = Math.min(viewHeight*.19,viewWidth*(camera.aspect < .8 ? .78 : .56)/3.88);
  const targets = new Float32Array(flock.positions.length);
  const order = Array.from({length:flock.total},(_,index) => ({
    index, x:point.fromArray(flock.positions,index*3).applyMatrix4(camera.matrixWorldInverse).x,
  })).sort((a,b) => a.x-b.x);

  for (const [rank,{index}] of order.entries()) {
    const letter = Math.floor(rank*letters.length/order.length);
    const {segments,length} = letters[letter];
    const sample = random()*length;
    const stroke = segments.find(({end}) => sample < end)!;
    const u = (sample-stroke.start)/(stroke.end-stroke.start);
    const x = letter*.79+stroke.x+u*stroke.dx-1.86;
    const y = .5-stroke.y-u*stroke.dy;
    const jitter = (random()-random())*.085;
    point.set((x+jitter)*scale,viewHeight*.116+(y+jitter)*scale,-depth+(random()-.5)*scale*.23);
    point.applyMatrix4(camera.matrixWorld).toArray(targets,index*3);
  }
  return targets;
}
