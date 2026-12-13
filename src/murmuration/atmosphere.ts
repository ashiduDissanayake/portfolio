import { Vector3, type PerspectiveCamera } from 'three';
import { clamp, ease, mix, randomSource, type Flock } from './flock';
import { type Conditions } from './conditions';
import { makeTerrain } from './terrain';
import { hitLake, makeLake } from './lake';

type Color = [number,number,number];
const blend = (a:Color,b:Color,t:number):Color => [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const color = (rgb:Color,alpha=1) => 'rgba('+rgb.map(Math.round).join(',')+','+alpha.toFixed(3)+')';
const wrap = (n:number,range=1) => (n%range+range)%range;
const far = new Vector3();

const noiseSeed = (x:number,y:number) => {
  const n=Math.imul(x,374761393)+Math.imul(y,668265263);
  const h=Math.imul(n^(n>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
};

function noise(x:number,y:number) {
  const ix=Math.floor(x),iy=Math.floor(y),u=ease(x-ix),v=ease(y-iy);
  return mix(mix(noiseSeed(ix,iy),noiseSeed(ix+1,iy),u),mix(noiseSeed(ix,iy+1),noiseSeed(ix+1,iy+1),u),v);
}

function cloudMap(seed:number,heavy:boolean) {
  const map=document.createElement('canvas');
  const w=map.width=472,h=map.height=143;
  const g=map.getContext('2d')!;
  const img=g.createImageData(w,h);
  function density(u:number,v:number) {
    const p=u*7+seed,q=v*4.2+seed;
    return noise(p,q)*.48+noise(p*2.31,q*2.31)*.24+noise(p*4.65,q*4.65)*.15+
      noise(p*10.1,q*10.1)*.084+noise(p*24,q*24)*.046;
  }
  const field=new Float32Array(w*h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) field[y*w+x]=density(x/w,y/h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const k=y*w+x, idx=k*4,u=x/w,v=y/h;
    const d=field[k];
    const edge=ease(clamp(Math.min(u,1-u)*10))*ease(clamp(Math.min(v,1-v)*5));
    const amount=ease(clamp((d-(heavy?.33:.44))*4.4))*edge;
    const gradient=(d-field[Math.max(0,y-3)*w+Math.max(0,x-2)])*.65;
    const light=clamp(.48+(1-d)*.51+gradient*2.9+(1-v)*.23);
    img.data[idx]=(heavy?117:185)*light;
    img.data[idx+1]=(heavy?136:203)*light;
    img.data[idx+2]=(heavy?169:221)*light;
    img.data[idx+3]=amount*(heavy?237:220);
  }
  g.putImageData(img,0,0);
  return map;
}

export function drawAtmosphere(canvas:HTMLCanvasElement,weatherLayer:HTMLCanvasElement,compact:boolean,initial:Conditions,
  flock:Flock,update:()=>void) {
  const g=canvas.getContext('2d',{alpha:false});
  const effect=weatherLayer.getContext('2d');
  if (!g || !effect) return null;
  const terrain=makeTerrain(compact,update);
  const lake=makeLake(compact,flock);
  const clouds=[cloudMap(2.7,false),cloudMap(5.7,false),cloudMap(17.1,true)];
  const random=randomSource(427817);
  const stars=Array.from({length:compact?120:230},()=>[random(),random(),.36+random()**3*1.4,random()]);
  const particles=Array.from({length:compact?350:660},()=>[random(),random(),.2+.8*random(),random()]);
  let width=1,height=1;
  let current={...initial}, wanted=initial;
  const keys=Object.keys(initial) as Array<keyof Conditions>;
  let travelX=0,last=0;
  let cachedSky:CanvasGradient|undefined;
  let paletteKey='';

  function resize(w:number,h:number,ratio:number) {
    width=w;height=h;
    const res=Math.min(ratio,compact?1:1.15);
    for(const [surface,ctx] of [[canvas,g],[weatherLayer,effect]] as const) {
      surface.width=Math.round(w*res);
      surface.height=Math.round(h*res);
      ctx!.setTransform(res,0,0,res,0,0);
    }
    paletteKey='';
  }

  function setWeather(value:Conditions) { wanted=value; }

  function draw(camera:PerspectiveCamera,time:number,now:number,moving:boolean,dream=0) {
    const delta=last ? clamp((now-last)*.001,0,.13) : 1/30;
    last=now;
    const transition=moving?1-Math.exp(-delta*1.85):1;
    for(const key of keys) {
      const difference=wanted[key]-current[key];
      current[key]+=difference*transition;
    }
    const weather=current;
    const stress=clamp(weather.clouds*.68+weather.rain*.26);
    const daylight=ease(clamp((weather.sun+10)/31));
    const dark=1-ease(clamp((weather.sun+14)/13));
    const golden=(1-ease(clamp(Math.abs(weather.sun-2)/20)))*(1-dark)*(1-stress*.78);
    const heat=clamp((weather.temperature-18)/16);
    const haze=clamp((weather.humidity-.46)*.74+weather.rain*.32+heat*.07);
    const paletteTop=blend(blend(blend([12,22,42],[66+heat*12,114,153],daylight),[75,93,104],stress*daylight),[84,111,120],dream*.43);
    const paletteLow=blend(blend(blend([53,66,82],[178,196,195],daylight),[169,157,146],golden*.43),[159,173,163],dream*.61);
    const horizonColor=blend(blend(blend(blend([46,65,81],[211,213,182],daylight),[239,152,86],golden*.81),[127,149,151],stress*.65),[225,206,173],dream*.65);
    far.set(camera.position.x,0,camera.position.z-390).project(camera);
    const horizon=height*clamp(.5-far.y*.5,.51,.85);
    const skyKey=[Math.round(horizon/3),...paletteTop.map(Math.round),...horizonColor.map(Math.round)].join();
    if(skyKey!==paletteKey || !cachedSky) {
      cachedSky=g!.createLinearGradient(0,0,0,horizon+height*.13);
      cachedSky.addColorStop(0,color(paletteTop));
      cachedSky.addColorStop(.63,color(paletteLow));
      cachedSky.addColorStop(.93,color(horizonColor));
      cachedSky.addColorStop(1,color(blend(horizonColor,[88,106,99],.31)));
      paletteKey=skyKey;
    }
    const ctx=g!;
    ctx.fillStyle=cachedSky;ctx.fillRect(0,0,width,height);
    if(dark>.03) for(const [x,y,r,a] of stars) {
      ctx.fillStyle=color([220,237,255],dark*(.26+a*.56)*(1-stress));
      ctx.beginPath();
      ctx.arc(wrap(x)*width,y*horizon*.86,r,0,Math.PI*2);ctx.fill();
    }

    const sunX=width*(.52+Math.sin((weather.bearing-115)*Math.PI/180)*.43);
    const sunY=horizon-Math.min(height*.82,weather.sun*height/83);
    if(!dark || weather.sun>-16) {
      const glow=Math.max(width,height)*(.29+golden*.19);
      const gradient=ctx.createRadialGradient(sunX,sunY,0,sunX,sunY,glow);
      const strength=(.14+golden*.36)*(1-stress*.87);
      gradient.addColorStop(0,color([255,219-golden*53,149-golden*53],strength));
      gradient.addColorStop(.47,color([255,202,146],strength*.36));
      gradient.addColorStop(1,'rgba(255,202,146,0)');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,width,horizon+height*.07);
      if(weather.sun>0 && sunY>0) {
        ctx.fillStyle=color([255,242,201],(1-stress)*(.43+golden*.4));
        ctx.beginPath();ctx.arc(sunX,sunY,Math.max(5,width*.0075),0,Math.PI*2);ctx.fill();
      }
    }

    if(moving) travelX+=delta*weather.windX*(.0028+weather.breeze*.010);
    for(let i=0;i<3;i++) {
      const band=clouds[i];
      const span=Math.max(width*(i===0?.82:1.23),height*(i===0?.90:1.15));
      const shapeH=horizon*(.24+i*.058+(i===2?.105:0));
      const lateral=wrap(travelX*(i+1)*.87-i*.43-camera.position.x*.0025);
      const left=(lateral-1)*span;
      const y=horizon*(.08+i*.175);
      ctx.globalAlpha=clamp((i===2?stress**1.35:.38+weather.clouds*.48)*(1-dark*.67));
      for(let x=left;x<width;x+=span) ctx.drawImage(band,x,y,span*1.065,shapeH);
    }
    ctx.globalAlpha=1;

    terrain.render(ctx,camera,width,height,time,weather,daylight,golden,haze,()=>{
      lake.draw(ctx,camera,width,height,time,weather,daylight,golden,horizon,terrain.depth,dream);
    });
    const mist=ctx.createLinearGradient(0,horizon-height*.12,0,horizon+height*.25);
    const veil=[...horizonColor] as Color;
    mist.addColorStop(0,color(veil,0));
    mist.addColorStop(.31,color(veil,.07+haze*.23+dream*.25));
    mist.addColorStop(.58,color(veil,.04+haze*.12+dream*.17));
    mist.addColorStop(1,color(veil,0));
    ctx.fillStyle=mist;ctx.fillRect(0,horizon-height*.12,width,height*.37);

    const fore=effect!;
    fore.clearRect(0,0,width,height);
    const wet=weather.rain+weather.snow;
    if (wet<.025) return;
    for(let layer=0;layer<3;layer++) {
      fore.beginPath();
      const count=Math.round(particles.length*clamp(wet)*(.95-layer*.12));
      for(let i=layer;i<count;i+=3) {
        const [startX,startY,speed,seed]=particles[i];
        const falling=weather.snow>weather.rain;
        const rate=falling ? .10+speed*.30 : .65+speed*.85;
        const drift=weather.windX*(.13+weather.breeze*.46);
        const x=wrap(startX+time*drift*speed+Math.sin(time*.6+seed*7)*.015)*width;
        const y=wrap(startY+time*rate)*height;
        if(falling) {
          const radius=(layer+.8)*speed*1.53;
          fore.moveTo(x+radius,y);
          fore.arc(x,y,radius,0,Math.PI*2);
        } else {
          const length=(.013+speed*layer*.012)*height;
          fore.moveTo(x,y);
          fore.lineTo(x+length*drift*1.55,y+length);
        }
      }
      fore.strokeStyle=color([196,216,224],(.16+layer*.075)*clamp(wet*1.4));
      fore.fillStyle=fore.strokeStyle;
      fore.lineWidth=.60+layer*.52;
      if(weather.snow>weather.rain) fore.fill();
      else fore.stroke();
    }
    if(weather.rain>.25) {
      const fine=fore.createLinearGradient(0,height*.44,0,height);
      fine.addColorStop(0,color([162,186,190],0));
      fine.addColorStop(.77,color([162,186,190],weather.rain*.13));
      fine.addColorStop(1,color([162,186,190],0));
      fore.fillStyle=fine;fore.fillRect(0,height*.44,width,height*.56);
    }
  }

  return {
    resize,draw,setWeather,
    touchWater(camera:PerspectiveCamera,x:number,y:number,time:number) {
      const point=hitLake(camera,width,height,x,y);
      if(!point||terrain.depth(x,y)+.055<point.depth) return false;
      lake.impact(point,time,2.8,2.15);
      return true;
    },
    get weather(){return current;},
  };
}
