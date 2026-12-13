import type { PerspectiveCamera } from 'three';
import { clamp, mix, randomSource, type Flock } from './flock';
import type { Conditions } from './conditions';
import { bankGrain, depthFromShore, hash2, shoreDistance, smooth, waterLevel } from './shoreline';
import { angularFrequency, groupVelocity, maxRippleAge, maxRippleRadius, rippleSampler } from './wave-physics';
import { silhouetteGain } from './starling';

type Point = {x:number;z:number};
type Impact = Point & {at:number;depth:number;power:number;scale:number};
type Wave = {x:number;z:number;omega:number;strength:number};
const sinTable=Float32Array.from({length:2048},(_,i)=>Math.sin(i*2*Math.PI/2048));
function sine(theta:number) {
  const k=theta*(2048/(Math.PI*2)),i=Math.floor(k);
  return mix(sinTable[i&2047],sinTable[(i+1)&2047],k-i);
}

function makeWaves() {
  return [[.77, .63, .40, .012],[-.22,.97,.25,.009],[.46,-.89,.62,.016],[.92,-.39,.122,.006],[.38,.93,1.38,.018],[-.56,.83,2.4,.014]]
    .map(([x,z,length,strength]):Wave=>{
      const k=2*Math.PI/length;
      return {x:x*k,z:z*k,omega:angularFrequency(k,.55),strength};
    });
}

export function hitLake(camera:PerspectiveCamera,w:number,h:number,screenX:number,screenY:number):(Point & {depth:number})|undefined {
  const focal=camera.projectionMatrix.elements[5]*h*.5,m=camera.matrixWorld.elements;
  const u=(screenX-w*.5)/focal,v=(h*.5-screenY)/focal;
  const dy=m[1]*u+m[5]*v-m[9];
  if(dy>=-.0001) return;
  const t=(waterLevel-camera.position.y)/dy;
  if(t<.85||t>210) return;
  const x=camera.position.x+(m[0]*u+m[4]*v-m[8])*t;
  const z=camera.position.z+(m[2]*u+m[6]*v-m[10])*t;
  if(shoreDistance(x,z)<.025) return;
  return {x,z,depth:t};
}

function reflectLowBirds(ctx:CanvasRenderingContext2D,camera:PerspectiveCamera,flock:Flock,
  w:number,h:number,cutoff:number,light:number,dream:number) {
  const {positions,velocity,poses,wings,total}=flock;
  const m=camera.matrixWorld.elements,focal=camera.projectionMatrix.elements[5]*h*.5;
  const eyeY=2*waterLevel-camera.position.y;
  const sx=ctx.canvas.width/w,sy=ctx.canvas.height/cutoff;
  ctx.filter='none';
  ctx.fillStyle=light>.22?'rgba(25,33,41,.78)':'rgba(49,64,80,.63)';
  ctx.beginPath();
  for(let i=0;i<total;i++) {
    const k=i*3,p=i*4,altitude=positions[k+1]-waterLevel;
    if(altitude<=.1||altitude>6.6+dream*17) continue;
    const dx=positions[k]-camera.position.x,dy=positions[k+1]-eyeY,dz=positions[k+2]-camera.position.z;
    const depth=-(m[8]*dx+m[9]*dy+m[10]*dz);
    if(depth<3) continue;
    const projection=focal/depth;
    const x=(w*.5+(m[0]*dx+m[1]*dy+m[2]*dz)*projection)*sx;
    const y=(h*.5-(m[4]*dx+m[5]*dy+m[6]*dz)*projection)*sy;
    if(x< -2||x>ctx.canvas.width+2||y< -2||y>ctx.canvas.height+2) continue;
    const size=projection*poses[p]*silhouetteGain(depth);
    const spread=Math.max(.44,size*sx*wings[k+1]*(1-.45*wings[k+2]));
    const lean=Math.sign(velocity[k])*size*sy*.22;
    const fold=Math.max(.39,size*sy*(.39+.27*Math.abs(wings[k])));
    ctx.moveTo(x-spread,y+lean);ctx.lineTo(x,y-fold);
    ctx.lineTo(x+spread,y-lean);ctx.lineTo(x,y+fold*.34);ctx.closePath();
  }
  ctx.fill();
}

export function makeLake(compact:boolean,flock:Flock) {
  const water=document.createElement('canvas'),render=water.getContext('2d')!;
  const source=document.createElement('canvas'),reflections=source.getContext('2d',{willReadFrequently:true})!;
  source.width=compact?320:640;source.height=compact?269:306;
  const waves=makeWaves(),random=randomSource(38011);
  let buffer:ImageData|undefined;
  let impacts:Impact[]=[];
  let nextDrop=.18,nextAmbient=.62;

  function impact(point:Point,time:number,power:number,scale=1) {
    const depth=depthFromShore(shoreDistance(point.x,point.z));
    impacts.push({...point,at:time,depth,power,scale});
    if(impacts.length>19) impacts.shift();
  }

  function rain(camera:PerspectiveCamera,w:number,h:number,now:number,value:number) {
    if(value>.04 && now>=nextDrop) {
      const point=hitLake(camera,w,h,w*(.05+.90*random()),h*(.56+.31*random()));
      if(point) impact(point,now,.16+.20*random());
      nextDrop=now+.10+(1-value)*.64;
    }
    if(now>=nextAmbient) {
      const point=hitLake(camera,w,h,w*(.33+.39*random()),h*(.625+.075*random()));
      if(point) impact(point,now,.77+.39*random());
      nextAmbient=now+1.6+random()*2.7;
    }
  }

  function draw(ctx:CanvasRenderingContext2D,camera:PerspectiveCamera,w:number,h:number,time:number,
    weather:Conditions,light:number,warm:number,horizon:number,landDepth:(x:number,y:number)=>number,dream:number) {
    const margin=h*.035;
    const start=Math.max(0,Math.floor(horizon-margin));
    const region=h-start;
    if(region<1) return;
    const cols=Math.min(compact?265:552,Math.ceil(w*.67));
    const rows=Math.ceil(region*cols/w);
    if(water.width!==cols||water.height!==rows||!buffer) {
      water.width=cols;water.height=rows;
      buffer=render.createImageData(cols,rows);
    }
    const scaledH=(horizon+h*.045)/h;
    const sx=source.width,sy=source.height;
    // Capture the real sky and far bank already drawn into the scene.
    reflections.filter='blur(.65px)';
    reflections.drawImage(ctx.canvas,0,0,ctx.canvas.width,ctx.canvas.height*scaledH,0,0,sx,sy);
    // Sample birds from below the plane. Their reflection shares the same
    // perturbed ray as the captured sky and far bank.
    if(flock.passage?.pattern==='skim'||dream>.03) {
      reflections.save();
      reflections.globalAlpha=flock.passage?.pattern==='skim'?1:smooth(.03,.65,dream)*.84;
      reflectLowBirds(reflections,camera,flock,w,h,h*scaledH,light,dream);
      reflections.restore();
    }
    const reflection=reflections.getImageData(0,0,sx,sy).data;
    rain(camera,w,h,time,weather.rain);
    impacts=impacts.filter(drop=>time-drop.at<maxRippleAge*Math.sqrt(drop.scale));
    const active=impacts.map(drop=>{
      const age=time-drop.at,k=8.8;
      return {...drop,slope:rippleSampler(drop.depth/drop.scale,age/Math.sqrt(drop.scale)),
        radius2:(maxRippleRadius*drop.scale)**2,
        crest:age*groupVelocity(k,drop.depth),phase:age*angularFrequency(k,drop.depth),
        energy:drop.scale>1 ? .10*smooth(0,.24,age)*(1-smooth(.65,3.8,age)) : 0,
      };
    });
    const pixels=buffer.data;
    const m=camera.matrixWorld.elements,focal=camera.projectionMatrix.elements[5]*h*.5;
    const px=camera.position.x,pz=camera.position.z;
    const deltaY=waterLevel-camera.position.y;
    const dxStep=w/(cols*focal);
    const breeze=.38+weather.breeze*.97;
    const vx=weather.windX*.30,vz=weather.windZ*.30;
    const wx=waves.map((field,i)=>({ ...field,phase:field.omega*time,
      x:field.x-field.z*vx,z:field.z+field.x*vz,strength:field.strength*(i<3?breeze:.33+breeze)}));
    const screenToSampleY=sy/(h*scaledH);
    const waterTint=[22+16*light+warm*9,38+39*light,43+48*light];
    const soil=[32+67*light+warm*10,33+62*light,33+43*light];

    let current=0;
    for(let row=0;row<rows;row++) {
      const screenY=start+(row+.5)*region/rows;
      const v=(h*.5-screenY)/focal;
      const u0=(.5*w/cols-w*.5)/focal;
      const offsetX=m[0]*u0+m[4]*v-m[8],offsetY=m[1]*u0+m[5]*v-m[9],offsetZ=m[2]*u0+m[6]*v-m[10];
      for(let col=0;col<cols;col++) {
        const idx=current; current+=4;
        pixels[idx+3]=0;
        const u=col*dxStep;
        const dx=offsetX+m[0]*u,dy=offsetY+m[1]*u,dz=offsetZ+m[2]*u;
        if(dy>=-.0001) continue;
        const distance=deltaY/dy;
        if(distance<.85||distance>233||landDepth((col+.5)*w/cols,screenY)+.055<distance) continue;
        const x=px+dx*distance,z=pz+dz*distance;
        const margin=shoreDistance(x,z);
        if(margin<-.063) continue;
        const depth=depthFromShore(margin);
        const shoreline=1-smooth(.05,.66,margin);
        const roughness=mix(.44,1,1-shoreline);
        const footprint=distance*distance*region/(rows*focal*Math.abs(deltaY));
        let ax=0,az=0,impactX=0,impactZ=0;
        for(const wave of wx) {
          const phase=wave.x*x+wave.z*z-wave.phase;
          const taper=1/(1+footprint*footprint*(wave.x*wave.x+wave.z*wave.z)*.13);
          const slope=sine(phase)*wave.strength*roughness*taper;
          ax+=slope*wave.x*.057;
          az+=slope*wave.z*.057;
        }
        for(const drop of active) {
          const ox=x-drop.x,oz=z-drop.z,sq=ox*ox+oz*oz;
          if(sq>drop.radius2||sq<1e-8) continue;
          const r=Math.sqrt(sq);
          const gap=r-drop.crest;
          const swell=drop.energy>0&&Math.abs(gap)<.72
            ? drop.energy*smooth(.72,0,Math.abs(gap))*sine(r*8.8-drop.phase)*smooth(0,.1,r)/(1+2.2*footprint*footprint)
            : 0;
          const slope=(swell+drop.power*drop.slope(r/drop.scale)/(1+34*(footprint/drop.scale)**2))*roughness/r;
          impactX+=slope*ox;impactZ+=slope*oz;
        }
        ax+=impactX;az+=impactZ;
        const normal=1/Math.sqrt(1+ax*ax+az*az);
        const ray=1/Math.sqrt(dx*dx+dy*dy+dz*dz);
        const product=(dy-ax*dx-az*dz)*normal;
        const incidence=clamp(-product*ray,0,1);
        const fresnel=.0204+.9796*(1-incidence)**5;
        const twice=2*product*normal;
        const rx=dx+ax*twice,ry=dy-twice,rz=dz+az*twice;
        const rDepth=-(rx*m[8]+ry*m[9]+rz*m[10]);
        const reflectX=w*.5+(rx*m[0]+ry*m[1]+rz*m[2])*focal/Math.max(.1,rDepth);
        const reflectY=h*.5-(rx*m[4]+ry*m[5]+rz*m[6])*focal/Math.max(.1,rDepth);
        const tx=clamp(reflectX*sx/w-.5,0,sx-1.001),ty=clamp(reflectY*screenToSampleY-.5,0,sy-1.001);
        const ix=Math.floor(tx),iy=Math.floor(ty),fx=tx-ix,fy=ty-iy;
        const upper=(iy*sx+ix)*4,lower=upper+sx*4;

        // Approximate the refracted ray's footprint on the same lake bed.
        const bend=.75*depth/Math.max(.66,incidence);
        const floorX=x+(dx*ray+ax)*bend,floorZ=z+(dz*ray+az)*bend;
        const grain=bankGrain(floorX*1.7,floorZ*1.7);
        const cx=Math.floor(floorX*13),cz=Math.floor(floorZ*13);
        const pebble=hash2(cx,cz);
        const gx=floorX*13-cx-.5,gz=floorZ*13-cz-.5;
        const gravel=(gx*gx*1.37+gz*gz<.12+pebble*.08&&pebble>.42) ? 8+pebble*22 : -3;
        const bottom=(grain-.5)*22+gravel*(.97-shoreline*.21)/(1+footprint*17);
        const transmission=Math.exp(-(1.25+weather.rain*.85)*depth/Math.max(.37,incidence));
        const reflectWeight=clamp((fresnel*.91+.075)*(1-weather.rain*.17));
        const rim=shoreline*Math.max(0,ax*.61-az)*38;
        const movingLight=(ax*.56-az*.49)*(7+7*light)+clamp(impactX*.43-impactZ,-.18,.18)*22;
        for(let channel=0;channel<3;channel++) {
          const a=upper+channel,b=lower+channel;
          const color=mix(mix(reflection[a],reflection[a+4],fx),mix(reflection[b],reflection[b+4],fx),fy);
          const reflected=color*(.89+light*.12)+waterTint[channel]*.071;
          const transmitted=mix(waterTint[channel],soil[channel]+bottom,transmission);
          pixels[idx+channel]=mix(transmitted,reflected,reflectWeight)+rim+movingLight;
        }
        pixels[idx+3]=Math.round(smooth(-Math.min(.063,distance*.002),Math.min(.16,distance*.003+.034),margin)*255);
      }
    }
    render.putImageData(buffer,0,0);
    ctx.drawImage(water,0,start,w,region);
  }

  return {draw,impact};
}
