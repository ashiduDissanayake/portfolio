import { useEffect, useRef } from 'react';
import type { EntranceBeat, EntrancePlan } from './murmuration/entrance-plan';
import { poseWings, wingOutline, wingPosition } from './murmuration/starling';

type Props={plan:EntrancePlan;beat:EntranceBeat;still:boolean};

function FlockCut({direction,offset,climbing}:{direction:number;offset:number;climbing:boolean}) {
  const surface=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=surface.current;
    const g=canvas?.getContext('2d');
    if(!canvas||!g) return;
    const width=canvas.clientWidth,height=canvas.clientHeight,pixels=Math.min(devicePixelRatio,1.5);
    canvas.width=width*pixels;
    canvas.height=height*pixels;
    g.scale(pixels,pixels);
    const wings=new Float32Array(3),point=[0,0,0];
    const length=980,start=performance.now();
    let frame=0;

    function paint(now:number) {
      if(!g) return;
      const elapsed=Math.min(1,(now-start)/length);
      g.clearRect(0,0,width,height);
      if(elapsed>=1) return;
      const sideY=climbing?-1:1;
      for(let i=0;i<36;i++) {
        const seed=(i*2.39996)%(Math.PI*2), spread=Math.sin(seed*3.47);
        const p=(elapsed-(i/36)*.44)*1.76;
        if(p<=0||p>=1) continue;
        const x=width*(.5+direction*(p-.5)*1.22);
        const y=height*(.49+offset*.22+sideY*(p-.5)*.63+spread*.120*Math.sin(p*Math.PI));
        const size=(3.2+i%8*1.15+(i%7===0?13:0))*Math.sin(p*Math.PI);
        poseWings(elapsed*.83,seed,wings,0);
        g.save();
        g.translate(x,y);
        g.rotate(direction*(1.13-sideY*.58)+spread*.48);
        g.scale(size,size);
        g.fillStyle='#263c32';
        g.globalAlpha=(.23+i%7*.064)*Math.sin(p*Math.PI);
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
      }
      frame=requestAnimationFrame(paint);
    }

    frame=requestAnimationFrame(paint);
    return ()=>cancelAnimationFrame(frame);
  },[direction,offset,climbing]);
  return <canvas ref={surface} className="entrance-cut" aria-hidden="true"/>;
}

export default function EntranceFilm({plan,beat,still}:Props) {
  const {intro,direction,offset}=plan;
  if(still||beat==='hello') return <div className="entrance-frame entrance-hello" data-frame="hello">
    <div className="entrance-name">
      <p className="entrance-greeting">Hi, I’m</p>
      <h2><span>Ashidu</span><span>Dissanayake</span></h2>
    </div>
    {still&&<div className="entrance-detail">
      <p>{intro.headline}</p>
      <p>{intro.description}</p>
      <p>Welcome to my portfolio.</p>
    </div>}
  </div>;

  return <>
    {beat==='profile'?<div className="entrance-frame entrance-profile" data-frame="profile">
      <h2>{intro.headline}</h2>
      <div className="entrance-detail"><p>{intro.description}</p><p>{intro.detail}</p></div>
    </div>:<div className="entrance-frame entrance-welcome" data-frame="welcome">
      <h2><span>Welcome to</span><em>my portfolio.</em></h2>
    </div>}
    <FlockCut direction={beat==='profile'?direction:-direction} offset={offset} climbing={beat==='welcome'}/>
  </>;
}
