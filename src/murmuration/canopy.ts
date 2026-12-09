import { clamp, ease, mix, randomSource } from './flock';
import type { Conditions } from './conditions';

type Point = [number,number,number];
type Bough = { side:number; base:Point; joint:Point; tip:Point; radius:number; tint:number };
type Leaf = { side:number; root:Point; length:number; broad:number; angle:number; curl:number; tint:number; phase:number };

export function makeCanopy(canvas:HTMLCanvasElement,compact:boolean) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  const random=randomSource(81611);
  const wood:Bough[]=[];
  const leaves:Leaf[]=[];
  let width=1,height=1;

  function scatter(side:number,point:Point,spread:number,count:number) {
    for(let i=0;i<count;i++) {
      const angle=random()*Math.PI*2,radius=Math.sqrt(random())*spread;
      const root:Point=[point[0]+Math.cos(angle)*radius,point[1]+Math.sin(angle)*radius*.74,point[2]+(random()-.46)*spread*1.25];
      leaves.push({side,root,length:.16+random()**1.2*.66,broad:.28+random()*.27,angle:random()*6.283,curl:random(),tint:random(),phase:random()*6.28});
    }
  }

  function fork(side:number,base:Point,tip:Point,radius:number,level:number) {
    const joint:Point=[mix(base[0],tip[0],.61)+(random()-.42)*.42,mix(base[1],tip[1],.58)+.18,mix(base[2],tip[2],.61)];
    wood.push({side,base,joint,tip,radius,tint:random()});
    if(level===0) {
      scatter(side,tip,.55+random()*.43,compact?17:28);
      scatter(side,joint,.45,compact?10:15);
      return;
    }
    const candidates=level===2?4:3;
    for(let i=0;i<candidates;i++) {
      const origin:Point=[mix(joint[0],tip[0],i/(candidates+.2)),mix(joint[1],tip[1],i/(candidates+.2)),mix(joint[2],tip[2],i/(candidates+.2))];
      const extend=(level===2?1.27:.79)*(.69+random()*.47);
      const endpoint:Point=[origin[0]-side*extend,origin[1]+(random()-.44)*extend*1.55,origin[2]+(random()-.52)*extend*1.1];
      fork(side,origin,endpoint,radius*.44,level-1);
    }
  }

  for(const side of [-1,1]) {
    for(let i=0;i<5;i++) {
      const z=-i*.52+(side>0?.39:0);
      fork(side,[side*(4.8+i*.19),-2.65+i*1.22,z-.72],
        [side*(2.55+i*.19),-1.46+i*.90+(random()-.5)*.41,z],.15+random()*.23,2);
      scatter(side,[side*4.1,-1.95+i*.96,z+(.46-random())*.44],1.34,compact?18:34);
    }
  }
  const arrangement=[
    ...wood.map(value=>({z:value.joint[2],kind:'wood' as const,value})),
    ...leaves.map(value=>({z:value.root[2],kind:'leaf' as const,value})),
  ].sort((a,b)=>a.z-b.z);

  function resize(w:number,h:number,ratio:number) {
    width=w;height=h;
    const resolution=Math.min(ratio,1.35);
    canvas.width=Math.round(w*resolution);
    canvas.height=Math.round(h*resolution);
    ctx!.setTransform(resolution,0,0,resolution,0,0);
  }

  function paint(progress:number,time:number,weather:Conditions) {
    const g=ctx!;
    g.clearRect(0,0,width,height);
    if(progress>=1) return;
    const opening=ease(clamp((progress-.11)/.89));
    const darkness=1-ease(clamp((progress-.22)/.53));
    g.fillStyle='rgba(10,24,16,'+darkness.toFixed(3)+')';
    g.fillRect(0,0,width,height);
    const daylight=.69+.31*ease(clamp((weather.sun+10)/33));
    const tide=weather.breeze*.70+weather.gusts*.39;
    const light=ease(clamp((progress-.06)/.73));
    const zoom=height*.96;
    const wide=width/height;
    const push=mix(6.34,1.82,opening);
    const shift=mix(-1.42,7.9,opening);
    const leavesPalette=Array.from({length:24},(_,i)=>{
      const t=i/23,l=.67+light*.33;
      return 'rgb('+[Math.round((24+t*69)*l*daylight),Math.round((44+t*79)*l*daylight),Math.round((23+t*45)*l*daylight)].join(',')+')';
    });
    const boughPalette=['#192717','#26331b','#333b22','#43442a','#4e4d2e'];
    let x=0,y=0,radius=0;
    function project(point:Point,side:number,flex=0) {
      const depth=push-point[2]+Math.abs(point[0])*.036;
      radius=zoom/Math.max(1.18,depth);
      const sway=Math.sin(point[1]*1.29+time*1.8+point[2])*tide*.26+flex;
      x=width*.5+(point[0]+side*shift+sway)*radius*wide*.87;
      y=height*.51-(point[1]+opening*(.36+side*.34))*radius;
    }
    for(const item of arrangement) {
      if(item.kind==='wood') {
        const {side,base,joint,tip,tint}=item.value;
        project(base,side);
        const x0=x,y0=y,weight=radius*item.value.radius;
        project(joint,side);
        const xm=x,ym=y;
        project(tip,side);
        g.strokeStyle=boughPalette[Math.floor(tint*5)];
        g.lineCap='round';
        g.lineWidth=Math.max(.72,weight);
        g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(xm,ym,x,y);g.stroke();
        if(weight>3) {
          g.lineWidth=weight*.14;g.strokeStyle='rgba(211,202,130,.18)';
          g.beginPath();g.moveTo(x0-1,y0-weight*.23);g.quadraticCurveTo(xm,ym-weight*.18,x,y);g.stroke();
        }
      } else {
        const {side,root,length,broad,angle,curl,tint,phase}=item.value;
        const ripple=Math.sin(time*(1.8+curl*3)+phase)*(.12+tide*.57);
        project(root,side,ripple*length*.16);
        const lengthPx=radius*length*(.59+curl*.46);
        if(x<-lengthPx*1.1||x>width+lengthPx*1.1||y<-lengthPx||y>height+lengthPx) continue;
        const tx=Math.cos(angle+ripple)*lengthPx,ty=Math.sin(angle+ripple)*lengthPx;
        const silhouette=broad*(.69+.29*Math.cos(phase+time*.81+opening*2.2));
        const nx=-ty*silhouette,ny=tx*silhouette;
        const tone=Math.min(23,Math.floor((tint*.85+.10)*24));
        g.fillStyle=leavesPalette[tone];
        g.beginPath();
        g.moveTo(x,y);
        g.bezierCurveTo(x+tx*.15+nx*.77,y+ty*.15+ny*.77,x+tx*.34+nx*1.3,y+ty*.34+ny*1.3,x+tx*.64+nx*.69,y+ty*.64+ny*.69);
        g.quadraticCurveTo(x+tx*.86+nx*.48,y+ty*.86+ny*.48,x+tx,y+ty);
        g.bezierCurveTo(x+tx*.78-nx*.47,y+ty*.78-ny*.47,x+tx*.61-nx*1.18,y+ty*.61-ny*1.18,x+tx*.31-nx*.77,y+ty*.31-ny*.77);
        g.quadraticCurveTo(x+tx*.12-nx*.52,y+ty*.12-ny*.52,x,y);
        g.closePath();g.fill();
        if(lengthPx<9) continue;
        g.fillStyle=leavesPalette[Math.max(0,tone-5)];
        g.beginPath();g.moveTo(x,y);g.lineTo(x+tx,y+ty);
        g.bezierCurveTo(x+tx*.78-nx*.47,y+ty*.78-ny*.47,x+tx*.61-nx*1.18,y+ty*.61-ny*1.18,x+tx*.31-nx*.77,y+ty*.31-ny*.77);
        g.quadraticCurveTo(x+tx*.12-nx*.52,y+ty*.12-ny*.52,x,y);g.closePath();g.fill();
        g.strokeStyle='rgba(218,220,156,.21)';
        g.lineWidth=lengthPx*.017;
        g.beginPath();g.moveTo(x,y);g.lineTo(x+tx*.96,y+ty*.96);
        if(lengthPx>24) {
          for(let v=.24;v<.73;v+=.16) {
            g.moveTo(x+tx*v,y+ty*v);
            g.lineTo(x+tx*(v+.09)+nx*(1-v)*.75,y+ty*(v+.09)+ny*(1-v)*.75);
          }
        }
        g.stroke();
      }
    }
  }

  return {resize,paint};
}
