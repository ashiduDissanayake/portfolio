import { poseWings, wingOutline, wingPosition } from './starling';

export function makeSilhouette() {
  const wings=new Float32Array(3),point=[0,0,0];
  return (g:CanvasRenderingContext2D,x:number,y:number,size:number,roll:number,time:number,seed:number)=>{
    poseWings(time,seed,wings,0);
    g.save();
    g.translate(x,y);
    g.rotate(roll);
    g.scale(size,size);
    g.beginPath();
    for(const side of [-1,1]) {
      g.moveTo(0,-.20);
      for(const tip of wingOutline) {
        wingPosition(tip,wings[0],wings[1],wings[2],side,point);
        g.lineTo(point[0],-point[2]+point[1]*.46);
      }
      g.lineTo(0,.50);
      g.closePath();
    }
    g.fill();
    g.restore();
  };
}
