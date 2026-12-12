import { useEffect, useRef } from 'react';
import type { EntranceBeat, EntrancePlan } from './murmuration/entrance-plan';
import { makeSilhouette } from './murmuration/silhouette';

type Props={plan:EntrancePlan;beat:EntranceBeat;still:boolean;landscape:HTMLCanvasElement|undefined};

function LandscapeStrip({landscape}:{landscape:HTMLCanvasElement}) {
  const surface=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    surface.current?.getContext('2d')?.drawImage(landscape,0,0);
  },[landscape]);
  return <canvas className="entrance-landscape" ref={surface} width={landscape.width} height={landscape.height} aria-hidden="true"/>;
}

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
    const silhouette=makeSilhouette();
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
        g.fillStyle='#263c32';
        g.globalAlpha=(.23+i%7*.064)*Math.sin(p*Math.PI);
        silhouette(g,x,y,size,direction*(1.13-sideY*.58)+spread*.48,elapsed*.83,seed);
      }
      frame=requestAnimationFrame(paint);
    }

    frame=requestAnimationFrame(paint);
    return ()=>cancelAnimationFrame(frame);
  },[direction,offset,climbing]);
  return <canvas ref={surface} className="entrance-cut" aria-hidden="true"/>;
}

export default function EntranceFilm({plan,beat,still,landscape}:Props) {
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
      <div className="entrance-detail">
        <p>{intro.description}</p><p>{intro.detail}</p>
        {intro.id==='field'&&<figure className="entrance-project">
          <img src="/media/hydrapath-poster.webp" width="1150" height="653" alt="HydraPath’s research poster on road accessibility during floods"/>
        </figure>}
      </div>
    </div>:<>
      {landscape&&<LandscapeStrip landscape={landscape}/>}
      <div className="entrance-frame entrance-welcome" data-frame="welcome" data-landscape={!!landscape||undefined}>
        <h2><span>Welcome to</span><em>my portfolio.</em></h2>
      </div>
    </>}
    <FlockCut direction={beat==='profile'?direction:-direction} offset={offset} climbing={beat==='welcome'}/>
  </>;
}
