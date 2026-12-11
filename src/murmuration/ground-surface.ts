import type { PerspectiveCamera } from 'three';
import type { Conditions } from './conditions';
import { clamp, mix } from './flock';
import { makeBankMaterials } from './bank-materials';
import { bankGrain, depthFromShore, hash2, shoreDistance, smooth, waterLevel } from './shoreline';

export const bankPath = (x:number,z:number) =>
  (1-smooth(.45,1.62,Math.abs(x+4.8+.67*Math.sin((z-52)*.32))))*
  smooth(49,55,z)*(1-smooth(65,72,z));

export function elevation(x:number,z:number) {
  const margin=shoreDistance(x,z);
  if(margin>0) return waterLevel-depthFromShore(margin);
  const dry=-margin;
  const distant=smooth(18,190,-z);
  const ridge=.57*Math.sin(x*.035+z*.027)+.27*Math.sin(x*.067-z*.016)+.10*Math.cos(x*.135+z*.038);
  const scatter=.13*Math.sin(x*.31+z*.37)+.08*Math.cos(z*.52-x*.38);
  const rise=.47+.65*(1-Math.exp(-((x*.025)**2)))+ridge*.54;
  const hummocks=.39*Math.sin(x*.172+z*.14)+.24*Math.cos(x*.27-z*.215);
  const meadow=rise+distant*(3.3+5.5*ridge+hummocks)+distant*distant*5.4*(.69+.31*Math.sin(z*.018));
  return waterLevel+.27*smooth(0,2.65,dry)+smooth(0,10.7+distant*5,dry)*(meadow+scatter);
}

function material(x:number,z:number) {
  const dry=-shoreDistance(x,z);
  const texture=bankGrain(x*.54,z*.54);
  const scrub=.52+.24*Math.sin(x*.105+z*.097)+.17*Math.cos(x*.201-z*.084)+.065*Math.sin(x*.38+z*.41);
  const deck=dry+(texture-.5)*.95;
  const sand=smooth(-.45,1.72,deck);
  const patches=.46*Math.sin(x*.55+z*.76)+.32*Math.cos(z*.67-x*.77)+.22*Math.sin(z*1.15-x*.29);
  const turf=Math.max(smooth(1.2,5.2,deck+scrub*.54),smooth(.15,.72,patches)*.71*sand)*(1-bankPath(x,z)*.83);
  const base=[
    mix(mix(51,128,sand),mix(63,88,scrub),turf),
    mix(mix(57,111,sand),mix(82,105,scrub),turf),
    mix(mix(47,82,sand),mix(47,62,scrub),turf),
  ];
  return [...base.map(value=>value+(texture-.5)*14),(1-sand)*.94,turf];
}

function axis(low:number,high:number,step:(value:number)=>number) {
  const points:number[]=[];
  for(let p=low;p<high;p+=step(p)) points.push(p);
  points.push(high);
  return points;
}

function makeGravel() {
  const map=new Float32Array(128*128);
  for(let z=0;z<128;z++) for(let x=0;x<128;x++) {
    const grain=hash2(x+891,z+123);
    const rough=hash2((x>>2)+672,(z>>2)+923)-.5;
    const dust=hash2((x>>4)+411,(z>>4)+71)-.5;
    map[z*128+x]=(grain-.5)*16+rough*15+dust*22+(grain>.92?8:0);
  }
  return map;
}

// The world grid shares every edge. Each triangle writes a depth and
// smoothly interpolates its vertex lighting and world-space material.
export function makeGroundSurface(compact:boolean,update:()=>void) {
  const scanned=makeBankMaterials(update);
  const xs=axis(-373,373,x=>Math.abs(x+3)<18?.47:Math.abs(x+3)<75?1.54:Math.abs(x+3)<173?3.25:7.1);
  const zs=axis(-398,84,z=>z<-154?4.65:z<-39?2.38:z<35?1.26:.53);
  const stride=11,projection=11;
  const vertices=new Float32Array(xs.length*zs.length*stride);
  for(let iz=0;iz<zs.length;iz++) for(let ix=0;ix<xs.length;ix++) {
    const x=xs[ix],z=zs[iz],y=elevation(x,z);
    const dx=(elevation(x+.36,z)-elevation(x-.36,z))/.72;
    const dz=(elevation(x,z+.36)-elevation(x,z-.36))/.72;
    const normal=1/Math.hypot(dx,1,dz);
    vertices.set([x,y,z,...material(x,z),-dx*normal,normal,-dz*normal],(iz*xs.length+ix)*stride);
  }
  const projected=new Float32Array(xs.length*zs.length*projection);
  const gravel=makeGravel();
  const surface=document.createElement('canvas'),ctx=surface.getContext('2d')!;
  let frame:ImageData|undefined;
  let depth=new Float32Array();
  let width=1,height=1,start=0,w=1,h=1;
  let previous: number[]=[];

  function draw(output:CanvasRenderingContext2D,camera:PerspectiveCamera,screenWidth:number,screenHeight:number,
    weather:Conditions,daylight:number,golden:number,haze:number) {
    width=screenWidth;height=screenHeight;
    start=Math.floor(height*.355);
    const region=height-start;
    w=Math.min(compact?395:962,Math.ceil(width*.86));
    h=Math.ceil(region*w/width);
    if(surface.width!==w||surface.height!==h||!frame) {
      surface.width=w;surface.height=h;
      frame=ctx.createImageData(w,h);
      depth=new Float32Array(w*h);
    }
    const data=frame.data;
    const m=camera.matrixWorldInverse.elements;
    const cameraX=camera.position.x,cameraY=camera.position.y,cameraZ=camera.position.z;
    const fx=w/width,fy=h/region,focal=camera.projectionMatrix.elements[5]*height*.5;
    const weatherLight=daylight*(1-weather.clouds*.33-weather.rain*.19);
    const wet=.10+weather.rain*.35;
    const heading=(weather.bearing-12)*Math.PI/180;
    const elevationAngle=Math.max(.04,weather.sun)*Math.PI/180;
    const sx=Math.sin(heading)*Math.cos(elevationAngle),sy=Math.sin(elevationAngle),sz=-Math.cos(heading)*Math.cos(elevationAngle);
    const fogR=39+92*daylight,fogG=51+103*daylight,fogB=55+105*daylight;
    const fogRate=(1+haze*.53)/252;
    const key=[width,height,...m,Math.round(weatherLight*200),Math.round(wet*120),
      Math.round(golden*100),Math.round(fogRate*15500),Math.round(sx*150),Math.round(sy*150),scanned.ready?1:0];
    if(key.length===previous.length&&key.every((value,index)=>Math.abs(value-previous[index])<.000095)) {
      output.drawImage(surface,0,start,width,region);
      return;
    }
    previous=key;
    output.canvas.dataset.groundMaterial=scanned.ready?'scanned':'procedural';
    data.fill(0);depth.fill(0);

    // Cull entire rows from the camera's forward range before projecting.
    let first=0,last=zs.length-1;
    while(first<last&&zs[first]<camera.position.z-468) first++;
    while(last>first&&zs[last]>camera.position.z+6) last--;
    for(let i=first*xs.length;i<=(last+1)*xs.length-1;i++) {
      const k=i*stride,j=i*projection;
      const x=vertices[k],y=vertices[k+1],z=vertices[k+2];
      const d=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
      if(d<.25) {projected[j+2]=0;continue;}
      const inverse=1/d;
      const illumination=Math.max(0,vertices[k+8]*sx+vertices[k+9]*sy+vertices[k+10]*sz);
      const light=(.37+weatherLight*(.55+illumination*.27))*(1-wet*.37);
      const fog=clamp((1-Math.exp(-d*fogRate))*.90);
      projected[j]=(width*.5+(m[0]*x+m[4]*y+m[8]*z+m[12])*focal*inverse)*fx;
      projected[j+1]=(height*.5-start-(m[1]*x+m[5]*y+m[9]*z+m[13])*focal*inverse)*fy;
      projected[j+2]=inverse;
      projected[j+3]=mix(vertices[k+3]*light+golden*19,fogR,fog)*inverse;
      projected[j+4]=mix(vertices[k+4]*light+golden*6,fogG,fog)*inverse;
      projected[j+5]=mix(vertices[k+5]*light,fogB,fog)*inverse;
      projected[j+6]=x*inverse;
      projected[j+7]=z*inverse;
      projected[j+8]=vertices[k+6]*inverse;
      projected[j+9]=vertices[k+7]*inverse;
      projected[j+10]=light*inverse;
    }

    function triangle(a:number,b:number,c:number) {
      const pa=a*projection,pb=b*projection,pc=c*projection;
      const za=projected[pa+2],zb=projected[pb+2],zc=projected[pc+2];
      if(!za||!zb||!zc) return;
      const ax=projected[pa],ay=projected[pa+1],bx=projected[pb],by=projected[pb+1],cx=projected[pc],cy=projected[pc+1];
      const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
      const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
      if(x0>x1||y0>y1) return;
      const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(Math.abs(area)<.001) return;
      const ux=(by-cy)/area,uy=(cx-bx)/area,vx=(cy-ay)/area,vy=(ax-cx)/area;
      for(let y=y0;y<=y1;y++) {
        let u=ux*(x0+.5-cx)+uy*(y+.5-cy);
        let v=vx*(x0+.5-cx)+vy*(y+.5-cy);
        for(let x=x0;x<=x1;x++,u+=ux,v+=vx) {
          const q=1-u-v;
          if(u<-.00001||v<-.00001||q<-.00001) continue;
          const i=y*w+x,reciprocal=u*za+v*zb+q*zc;
          if(reciprocal<=depth[i]) continue;
          depth[i]=reciprocal;
          const d=1/reciprocal;
          const tx=(u*projected[pa+6]+v*projected[pb+6]+q*projected[pc+6])*d;
          const tz=(u*projected[pa+7]+v*projected[pb+7]+q*projected[pc+7])*d;
          const offset=i*4;
          const red=(u*projected[pa+3]+v*projected[pb+3]+q*projected[pc+3])*d;
          const green=(u*projected[pa+4]+v*projected[pb+4]+q*projected[pc+4])*d;
          const blue=(u*projected[pa+5]+v*projected[pb+5]+q*projected[pc+5])*d;
          if(scanned.ready&&d<44) {
            const damp=(u*projected[pa+8]+v*projected[pb+8]+q*projected[pc+8])*d;
            const grass=(u*projected[pa+9]+v*projected[pb+9]+q*projected[pc+9])*d;
            const direct=(u*projected[pa+10]+v*projected[pb+10]+q*projected[pc+10])*d;
            const ex=cameraX-tx,ez=cameraZ-tz,ey=cameraY-.5;
            const invView=1/Math.hypot(ex,ey,ez);
            const hx=sx+ex*invView,hy=sy+ey*invView,hz=sz+ez*invView;
            const half=1/(Math.hypot(hx,hy,hz)||1);
            const footprint=Math.max(d/(focal*fx),d*d/(focal*fy*Math.max(.85,ey)));
            const detail=scanned.sample(tx,tz,footprint,damp,grass,sx,sy,sz,hx*half,hy*half,hz*half,weather.rain);
            const influence=1-smooth(13,44,d);
            const shade=(.10+direct*.96+detail.relief*.37*weatherLight)*(1-weather.rain*.21);
            const gloss=detail.sheen*weatherLight*(18+weather.rain*29);
            data[offset]=mix(red,detail.red*shade+gloss+golden*15,influence*.83);
            data[offset+1]=mix(green,detail.green*shade+gloss+golden*8,influence*.83);
            data[offset+2]=mix(blue,detail.blue*shade+gloss*1.06,influence*.83);
          } else {
            const gx=tx*16,gz=tz*16,sx=Math.floor(gx),sz=Math.floor(gz),u0=gx-sx,v0=gz-sz;
            const ix=sx&127,nx=(sx+1)&127,iz=(sz&127)*128,nz=((sz+1)&127)*128;
            const sample=mix(mix(gravel[iz+ix],gravel[iz+nx],u0),mix(gravel[nz+ix],gravel[nz+nx],u0),v0);
            const texture=sample*(.44+weatherLight*.62)/(1+d*.055);
            data[offset]=red+texture;data[offset+1]=green+texture*.84;data[offset+2]=blue+texture*.69;
          }
          data[offset+3]=255;
        }
      }
    }
    for(let row=last-1;row>=first;row--) {
      for(let i=row*xs.length;i<(row+1)*xs.length-1;i++) {
        triangle(i,i+1,i+xs.length);
        triangle(i+1,i+xs.length+1,i+xs.length);
      }
    }
    ctx.putImageData(frame,0,0);
    output.drawImage(surface,0,start,width,region);
  }

  function surfaceDepth(x:number,y:number) {
    const row=Math.floor((y-start)*h/(height-start)),col=Math.floor(x*w/width);
    if(row<0||row>=h||col<0||col>=w) return Infinity;
    return 1/depth[row*w+col];
  }
  return {draw,depth:surfaceDepth};
}
