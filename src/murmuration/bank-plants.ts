import type { PerspectiveCamera } from 'three';
import type { Conditions } from './conditions';
import { clamp, mix, randomSource } from './flock';
import { bankPath, elevation } from './ground-surface';
import { bankGrain, leftShore, rightShore, shoreDistance, smooth, waterLevel } from './shoreline';

type Blade = {angle:number;length:number;spread:number;width:number;tint:number;offset:number;phase:number};
type Tuft = {x:number;y:number;z:number;size:number;phase:number;kind:'grass'|'sedge'|'rush'; blades:Blade[]};

export function makeBankPlants(compact:boolean,blocked:(x:number,z:number)=>boolean) {
  const random=randomSource(243321);
  const tufts:Tuft[]=[];
  function plant(x:number,z:number,seed:number) {
    const margin=shoreDistance(x,z),path=bankPath(x,z);
    if(margin>.42||path>.46||margin>-.33&&seed<.52||blocked(x,z)) return;
    const kind=margin>-.86?(seed>.77?'rush':'sedge'):'grass';
    const size=(kind==='grass'?.105+seed**1.5*.24:kind==='sedge'?.23+seed*.34:.38+seed*.25);
    const count=kind==='rush'?8:10+Math.floor(seed*11);
    const yaw=random()*Math.PI*2;
    const blades=Array.from({length:count},(_,i)=>{
      const tall=kind==='rush'&&i<3;
      return {angle:yaw+i*2.39996, length:tall?.83+random()*.28:.43+random()*.62,
        spread:tall?.09+random()*.12:.22+random()*.68,
        width:tall?.006:(kind==='grass'?.009:.015)*(.51+random()*.76),
        tint:Math.floor(random()*8),offset:.018+random()*.071,phase:random()*Math.PI*2};
    });
    tufts.push({x,y:Math.max(waterLevel-.028,elevation(x,z)),z,size,phase:random()*Math.PI*2,kind,blades});
  }
  for(let i=0;i<(compact?1900:3300);i++) {
    const z=i%4?39+random()*43:-89+random()*171;
    const side=random()<.58?-1:1;
    const bank=side<0?leftShore(z):rightShore(z);
    const x=i%3?-3.85+(random()-.5)*(i%4?28:158):bank+side*(random()**1.42*10-.43);
    const grain=bankGrain(x*.42,z*.43),seed=random();
    if(grain*.61+random()*.39<.39 || (i%4===0&&seed<.38)) continue;
    plant(x,z,seed);
  }
  for(const [x,z] of [[-8.1,55.35],[-7.65,55.47],[-7.21,55.52],[-6.94,55.21],[-7.67,54.82],
    [-9.25,51.08],[-9.44,51.43],[-9.78,50.81],[.15,56.81],[.57,56.99],[.78,55.86],
    [-8.3,71.75],[-7.93,72.19],[-7.37,71.37],[2.31,75.02],[2.72,75.19]]) {
    plant(x,z,.65+random()*.34);
  }
  tufts.sort((a,b)=>a.z-b.z);

  return function draw(ctx:CanvasRenderingContext2D,camera:PerspectiveCamera,w:number,h:number,time:number,
    weather:Conditions,daylight:number,warmth:number,haze:number) {
    const focal=camera.projectionMatrix.elements[5]*h*.5,m=camera.matrixWorldInverse.elements;
    let x=0,y=0,z=0;
    function project(a:number,b:number,c:number) {
      z=-(m[2]*a+m[6]*b+m[10]*c+m[14]);
      const scale=focal/Math.max(.42,z);
      x=w*.5+(m[0]*a+m[4]*b+m[8]*c+m[12])*scale;
      y=h*.5-(m[1]*a+m[5]*b+m[9]*c+m[13])*scale;
    }
    const day=daylight*(1-weather.clouds*.31-weather.rain*.23);
    const colors=Array.from({length:48},(_,j)=>{
      const i=j%8,d=Math.floor(j/8)/5,dry=i===7||i===4;
      const rgb=dry?[99+i*5,95+i*3,54+i*3]:[43+i*5,71+i*6,35+i*2];
      return 'rgb('+[Math.round(mix(13+rgb[0]*(.27+day*.74)+warmth*14,58+56*daylight,d)),
        Math.round(mix(16+rgb[1]*(.27+day*.78)+warmth*4,66+64*daylight,d)),
        Math.round(mix(14+rgb[2]*(.26+day*.70),62+70*daylight,d))].join(',')+')';
    });
    for(const plant of tufts) {
      if(camera.position.z-plant.z<.67||camera.position.z-plant.z>83) continue;
      project(plant.x,plant.y,plant.z);
      const depth=z,scale=focal/depth,footX=x,footY=y;
      if(depth<1.05||x<-55||x>w+55||y>h+50||y<h*.40) continue;
      const height=plant.size*mix(.42,1,smooth(1.25,5.25,depth));
      if(height*scale<1.10) continue;
      const visibility=Math.floor(clamp(depth/115*(1+haze*.42))*5);
      const offset=visibility*8;
      const gust=(.10+weather.breeze*.59)*
        Math.sin(time*(1.1+weather.breeze*.52)+plant.x*.22+plant.z*.17+plant.phase*.11)
        +weather.gusts*.27*Math.sin(time*2.43+plant.z*.09);
      const fan=height*(.11+weather.breeze*.53+gust*.49);
      if(height*scale>11) {
        ctx.fillStyle='rgba(22,28,19,.19)';
        ctx.beginPath();
        ctx.ellipse(footX+height*scale*.058,footY,Math.max(.65,height*scale*.255),Math.max(.38,height*scale*.043),0,0,Math.PI*2);
        ctx.fill();
      }
      if(height*scale<6) {
        const spread=height*scale*.38;
        ctx.fillStyle=colors[offset+3];
        ctx.beginPath();ctx.moveTo(footX-spread,footY);ctx.lineTo(footX+spread*.11,footY-height*scale*.78);
        ctx.lineTo(footX+spread,footY);ctx.fill();
        continue;
      }
      for(let i=0;i<plant.blades.length;i++) {
        const blade=plant.blades[i];
        if(depth>30&&i%2!==0) continue;
        const tall=plant.kind==='rush'&&i<3;
        const east=Math.cos(blade.angle),north=Math.sin(blade.angle);
        const baseX=plant.x+east*blade.offset,baseZ=plant.z+north*blade.offset;
        const dx=east*blade.spread*height*(.69+east*.14)+weather.windX*fan;
        const dz=north*blade.spread*height+weather.windZ*fan;
        const flutter=Math.sin(time*3.4+blade.phase)*height*(.023+weather.breeze*.077);
        const tipY=height*(blade.length-blade.spread*.20);
        project(baseX,plant.y,baseZ);
        const x0=x,y0=y;
        project(baseX+dx*.224,plant.y+tipY*.69,baseZ+dz*.224);
        const xm=x,ym=y;
        project(baseX+dx+east*flutter,plant.y+tipY,baseZ+dz+north*flutter);
        const tx=x,ty=y;
        const profile=.33+.67*Math.abs(east*.66+north*.74);
        const bladeWidth=clamp(blade.width*scale*profile,.24,tall?1.6:3.7);
        if(tall) {
          ctx.strokeStyle=colors[offset+Math.max(2,blade.tint)];
          ctx.lineWidth=Math.max(.55,bladeWidth*.66);
          ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(xm,ym,tx,ty);ctx.stroke();
          if((y0-ty)>9) {
            const lean=Math.atan2(tx-xm,ym-ty);
            ctx.fillStyle=day>.36?'#6c4831':'#4d3b2c';
            ctx.beginPath();
            ctx.ellipse(tx,ty+bladeWidth*1.3,Math.max(.7,bladeWidth*.85),Math.max(2.0,bladeWidth*3.0),lean,0,Math.PI*2);
            ctx.fill();
          }
          continue;
        }
        ctx.fillStyle=colors[offset+blade.tint];
        ctx.beginPath();ctx.moveTo(x0-bladeWidth*.52,y0);
        ctx.quadraticCurveTo(xm-bladeWidth*1.08,ym-bladeWidth*.79,tx,ty);
        ctx.quadraticCurveTo(xm+bladeWidth*.91,ym+bladeWidth*.82,x0+bladeWidth*.52,y0);
        ctx.fill();
        if(depth<13&&bladeWidth>1.01&&i%3===0) {
          ctx.strokeStyle=colors[offset+Math.min(7,blade.tint+2)];
          ctx.lineWidth=Math.max(.32,bladeWidth*.17);
          ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(xm,ym,tx,ty);ctx.stroke();
        }
      }
    }
  };
}
