import { useEffect, useRef } from 'react';
import { tunnelDuration, tunnelFrame, tunnelStart, type EntrancePlan } from './murmuration/entrance-plan';
import { makeSilhouette } from './murmuration/silhouette';

const turn=Math.PI*2;
const warm='#dfc696';
const paper='#fdfcf9';

function lakeFrame(host:HTMLDivElement|null) {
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

function memory(
  g:CanvasRenderingContext2D,source:HTMLCanvasElement|HTMLImageElement|undefined,
  opacity:number,width:number,height:number,direction:number,poster:boolean,
) {
  if(opacity<=0||!source?.width||!source.height) return;
  const cardWidth=Math.min(width*.73, height*1.06,650);
  const cardHeight=cardWidth*(poster ? .64 : .56);
  const x=(width-cardWidth)*.5+direction*width*.055*(poster?-1:1);
  const y=(height-cardHeight)*.5+(poster ? .012 : -.055)*height;
  const zoom=1+(1-opacity)*.045;
  g.save();
  g.translate(x+cardWidth*.5,y+cardHeight*.5);
  g.rotate(direction*(poster ? .048 : -.043));
  g.scale(zoom,zoom);
  g.globalAlpha=opacity;
  g.fillStyle=poster?'#cbc8b9':'#263c37';
  g.fillRect(-cardWidth/2,-cardHeight/2,cardWidth,cardHeight);
  const fit=poster?Math.min:Math.max;
  const scale=fit(cardWidth/source.width,cardHeight/source.height);
  const imageWidth=source.width*scale,imageHeight=source.height*scale;
  g.save();
  g.beginPath();
  g.rect(-cardWidth/2,-cardHeight/2,cardWidth,cardHeight);
  g.clip();
  g.drawImage(source,-imageWidth/2,-imageHeight/2,imageWidth,imageHeight);
  g.restore();
  g.strokeStyle='#f5eed18c';
  g.lineWidth=1;
  g.strokeRect(-cardWidth/2,-cardHeight/2,cardWidth,cardHeight);
  g.restore();
}

export default function EntranceTunnel({plan,host,origin}:{
  plan:EntrancePlan;host:HTMLDivElement|null;origin:number;
}) {
  const surface=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=surface.current;
    const g=canvas?.getContext('2d');
    if(!canvas||!g) return;
    const lake=lakeFrame(host);
    const poster=new Image();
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
      const workReady=poster.complete&&poster.naturalWidth>0;
      canvas.style.opacity=String(timing.opacity);
      canvas.dataset.memory=timing.lake>0&&lake?'lake':timing.work>0&&workReady?'hydrapath':'';
      g.setTransform(pixels,0,0,pixels,0,0);
      const background=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(width,height)*.68);
      background.addColorStop(0,'#576a60');
      background.addColorStop(.23,'#334941');
      background.addColorStop(.65,'#182c29');
      background.addColorStop(1,'#0d1d1f');
      g.fillStyle=background;
      g.fillRect(0,0,width,height);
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
      memory(g,lake,timing.lake,width,height,direction,false);
      if(workReady) memory(g,poster,timing.work,width,height,direction,true);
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
    };
  },[host,origin,plan]);

  return <canvas className="entrance-tunnel" ref={surface} aria-hidden="true"/>;
}
