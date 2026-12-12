import { useEffect, useRef } from 'react';
import { tunnelDuration, tunnelFrame, tunnelStart, type EntrancePlan } from './murmuration/entrance-plan';
import { makeSilhouette } from './murmuration/silhouette';

const turn=Math.PI*2;
const warm='#dfc696';
const paper='#fdfcf9';

export function captureLakeFrame(host:HTMLDivElement|null) {
  const layers=host?.querySelectorAll<HTMLCanvasElement>('canvas');
  if(!layers?.length||!layers[0].width) return;
  const still=document.createElement('canvas');
  const scale=Math.min(1,940/layers[0].width);
  still.width=Math.round(layers[0].width*scale);
  still.height=Math.round(layers[0].height*scale);
  const context=still.getContext('2d');
  if(!context) return;
  for(const layer of layers) {
    if(layer.width&&layer.height) context.drawImage(layer,0,0,still.width,still.height);
  }
  return still;
}

function softenMemory(source:HTMLCanvasElement|HTMLImageElement,poster=false) {
  if(!source.width||!source.height) return;
  const matte=document.createElement('canvas');
  matte.width=900;
  matte.height=590;
  const {width,height}=matte;
  const g=matte.getContext('2d');
  if(!g) return;
  const fit=poster?Math.min:Math.max;
  const scale=fit(width/source.width,height/source.height)*(poster ? .84 : 1);
  const iw=source.width*scale,ih=source.height*scale;
  g.drawImage(source,(width-iw)*.5,(height-ih)*.5,iw,ih);
  g.globalCompositeOperation='destination-in';
  g.setTransform(width*.5,.04*height,.10*width,height*.5,width*.49,height*.49);
  const mask=g.createRadialGradient(0,0,poster ? .58 : .26,0,0,1);
  mask.addColorStop(0,'#fff');
  mask.addColorStop(.64,'#fffe');
  mask.addColorStop(1,'#fff0');
  g.fillStyle=mask;
  g.fillRect(-1.3,-1.3,2.6,2.6);
  return matte;
}

function memory(
  g:CanvasRenderingContext2D,source:HTMLCanvasElement|undefined,
  opacity:number,width:number,height:number,direction:number,poster=false,
) {
  if(opacity<=0||!source) return;
  const span=Math.min(width*(poster ? .98 : 1.12),height*1.42);
  const vertical=span*source.height/source.width;
  g.save();
  g.translate(width*(.5+direction*.054*(poster?-1:1)),height*(poster ? .51 : .465));
  g.rotate(direction*(poster ? .024 : -.064));
  g.scale(1+opacity*.09,1+opacity*.09);
  g.globalAlpha=opacity;
  g.drawImage(source,-span*.5,-vertical*.5,span,vertical);
  g.restore();
}

export default function EntranceTunnel({plan,landscape,origin}:{
  plan:EntrancePlan;landscape:HTMLCanvasElement|undefined;origin:number;
}) {
  const surface=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=surface.current;
    const g=canvas?.getContext('2d');
    if(!canvas||!g) return;
    const lake=landscape&&softenMemory(landscape);
    let project:HTMLCanvasElement|undefined;
    const poster=new Image();
    poster.onload=()=>{project=softenMemory(poster,true);};
    poster.src='/media/hydrapath-poster.webp';
    const silhouette=makeSilhouette();
    const count=canvas.clientWidth<680?78:132;
    const birds=Array.from({length:count},(_,i)=>({
      angle:(i%7)/7*turn +.25*Math.sin(i*2.05),
      depth:(i*.61803399)%1,
      orbit:.69+.34*(.5+.5*Math.sin(i*10.21)),
      roll:.53*Math.sin(i*2.4),
      seed:(i*2.39996)%turn,
      sheen:i%8===0||i%11===0,
    }));
    const begins=origin+tunnelStart;
    const {direction,offset}=plan;
    let frame=0;

    function paint(now:number) {
      if(!canvas||!g) return;
      const width=canvas.clientWidth,height=canvas.clientHeight,pixels=Math.min(devicePixelRatio,1.35);
      if(!width||!height) {
        frame=requestAnimationFrame(paint);
        return;
      }
      if(canvas.width!==Math.round(width*pixels)||canvas.height!==Math.round(height*pixels)) {
        canvas.width=Math.round(width*pixels);
        canvas.height=Math.round(height*pixels);
      }
      const p=Math.max(0,Math.min(1,(now-begins)/tunnelDuration));
      const timing=tunnelFrame(p);
      const cx=width*(.5+.037*Math.sin(p*4)*direction+offset*.065);
      const cy=height*(.475+.045*Math.sin(3.2*p));
      const radius=Math.min(width,height);
      const depthTravel=p*(.87+p*1.82);
      canvas.style.opacity=String(timing.opacity);
      canvas.dataset.memory=timing.lake>0&&lake?'lake':timing.work>0&&project?'hydrapath':'';
      g.setTransform(pixels,0,0,pixels,0,0);
      const background=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(width,height)*.68);
      background.addColorStop(0,'#576a60');
      background.addColorStop(.23,'#334941');
      background.addColorStop(.65,'#182c29');
      background.addColorStop(1,'#0d1d1f');
      g.fillStyle=background;
      g.fillRect(0,0,width,height);
      for(let section=0;section<6;section++) {
        const depth=(1+section/6-depthTravel*.63%1)%1;
        const arc=radius/(1.05+depth*6.3);
        const angle=(p*3.8-section*.69)*direction;
        g.beginPath();
        g.ellipse(cx,cy,arc*1.37,arc,.42*direction,angle,angle+4.15);
        g.strokeStyle=section%3===0?warm:'#a7bb9f';
        g.globalAlpha=.20*Math.sin(depth*Math.PI);
        g.lineWidth=1.2+(1-depth)*1.45;
        g.stroke();
      }
      g.globalAlpha=1;
      memory(g,lake,timing.lake,width,height,direction);
      memory(g,project,timing.work,width,height,direction,true);
      for(const bird of birds) {
        const depth=(2+bird.depth-depthTravel%1)%1;
        const angle=bird.angle+(p*3.35-depth*2.15)*direction;
        const reach=radius*bird.orbit/(.94+depth*12.5);
        const dx=Math.cos(angle)*reach,dy=Math.sin(angle)*reach;
        const x=cx+dx*(width>height?1.13:1),y=cy+dy;
        if(x < -70||x > width+70||y < -70||y > height+70) continue;
        const size=radius*(.004+.072*Math.pow(1-depth,6));
        if(bird.sheen) {
          g.globalAlpha=.22+.33*(1-depth);
          g.strokeStyle=warm;
          g.lineWidth=Math.max(.65,size*.046);
          g.beginPath();
          g.moveTo(x-dx*(.04+p*.14),y-dy*(.04+p*.14));
          g.lineTo(x,y);
          g.stroke();
        }
        g.globalAlpha=.36+(1-depth)*.62;
        g.fillStyle=bird.sheen?warm:depth<.38?'#0d1f1f':'#a3b9a5';
        silhouette(g,x,y,size,angle+direction*.76+bird.roll,p*2.2,bird.seed);
      }
      g.globalAlpha=1;
      if(timing.bloom>0) {
        g.globalAlpha=timing.bloom;
        const light=g.createRadialGradient(cx,cy,0,cx,cy,radius*.84);
        light.addColorStop(0,paper);
        light.addColorStop(1,timing.bloom>.73?paper:'#e5d9bc');
        g.fillStyle=light;
        g.fillRect(0,0,width,height);
        g.globalAlpha=1;
      }
      if(p<1) frame=requestAnimationFrame(paint);
    }
    const launch=window.setTimeout(()=>{frame=requestAnimationFrame(paint);},Math.max(0,begins-performance.now()));
    return ()=>{
      window.clearTimeout(launch);
      cancelAnimationFrame(frame);
      poster.onload=null;
    };
  },[landscape,origin,plan]);

  return <canvas className="entrance-tunnel" ref={surface} aria-hidden="true"/>;
}
