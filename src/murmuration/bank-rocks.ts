import type { PerspectiveCamera } from 'three';
import { clamp, randomSource } from './flock';

type Point = [number,number,number];
export type Rock = {x:number;y:number;z:number;w:number;h:number;a:number;grain:number};

export function makeBankStones(update:()=>void) {
  const grainMap=new Image();
  grainMap.onload=update;
  grainMap.src='/media/shore/stone-color.webp';

  return function drawBankStone(ctx:CanvasRenderingContext2D,camera:PerspectiveCamera,
    w:number,h:number,rock:Rock,x:number,y:number,scale:number,light:number,warmth:number,wet:number) {
    const rx=rock.w*scale,ry=rock.h*scale;
    const pigment=rock.grain;
    const palette=[48+pigment*36+warmth*16,47+pigment*30+warmth*9,43+pigment*22+wet*7];
    const brightness=(.40+.67*light)*(1-.15*wet);
    const tone=(shade:number)=>'rgb('+palette.map(channel=>Math.round(channel*brightness*shade)).join(',')+')';
    if(rx<2.8) {
      ctx.fillStyle=tone(.96);
      ctx.beginPath();ctx.ellipse(x,y-ry*.17,rx,Math.max(.45,ry*.59),rock.a*.35-.17,0,Math.PI*2);ctx.fill();
      return;
    }

    ctx.save();
    ctx.translate(x+rx*.18,y+ry*.08);ctx.scale(rx*1.22,Math.max(.65,ry*.37));
    const shade=ctx.createRadialGradient(-.13,0,.25,0,0,1);
    shade.addColorStop(0,'rgba(15,20,15,.61)');shade.addColorStop(.65,'rgba(15,20,15,.27)');shade.addColorStop(1,'rgba(15,20,15,0)');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);
    ctx.restore();

    const count=rx>16?13:8;
    const seed=(Math.imul(Math.round(rock.x*1000),13237)^Math.round(rock.z*1000))>>>0;
    const rng=randomSource(seed||1);
    const spin=rock.a*6.28,dz=rock.w*(.61+pigment*.26);
    const top:Point=[rock.w*(rng()-.55)*.43,rock.h*(.91+rng()*.23),dz*(rng()-.5)*.42];
    const rings:Point[][]=[[],[],[]];
    for(let i=0;i<count;i++) {
      const theta=spin+(i+(rng()-.5)*.58)*6.283/count;
      const a=Math.cos(theta)*rock.w,b=Math.sin(theta)*dz;
      const outline=.85+rng()*.22;
      const side=.66+rng()*.30, shoulder=.28+rng()*.31;
      rings[0].push([a*outline,-rock.h*.15,b*outline]);
      rings[1].push([a*side,rock.h*(.23+rng()*.50),b*side]);
      rings[2].push([a*shoulder+top[0]*.50,rock.h*(.67+rng()*.32),b*shoulder+top[2]*.50]);
    }

    const m=camera.matrixWorldInverse.elements,focal=camera.projectionMatrix.elements[5]*h*.5;
    const project=([a,b,c]:Point)=>{
      const px=a+rock.x,py=b+rock.y,pz=c+rock.z;
      const depth=-(m[2]*px+m[6]*py+m[10]*pz+m[14]);
      return [w*.5+(m[0]*px+m[4]*py+m[8]*pz+m[12])*focal/depth,
        h*.5-(m[1]*px+m[5]*py+m[9]*pz+m[13])*focal/depth,depth];
    };
    const projected=rings.map(ring=>ring.map(project)),summit=project(top);
    const faces:{points:number[][];depth:number;shade:number}[]=[];
    function facet(a:Point,b:Point,c:Point,points:number[][]) {
      if((points[1][0]-points[0][0])*(points[2][1]-points[0][1])-
         (points[1][1]-points[0][1])*(points[2][0]-points[0][0])>=0) return;
      const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      const direct=clamp((nx*-.44+ny*.82+nz*-.35)/Math.hypot(nx,ny,nz));
      const shade=.76+direct*(.24+.15*light)+rng()*.075;
      faces.push({points,depth:points.reduce((total,p)=>total+p[2],0)/points.length,shade});
    }
    for(let i=0;i<count;i++) {
      const j=(i+1)%count;
      for(let r=0;r<2;r++) {
        facet(rings[r][i],rings[r+1][i],rings[r][j],
          [projected[r][i],projected[r+1][i],projected[r][j]]);
        facet(rings[r][j],rings[r+1][i],rings[r+1][j],
          [projected[r][j],projected[r+1][i],projected[r+1][j]]);
      }
      facet(rings[2][i],top,rings[2][j],[projected[2][i],summit,projected[2][j]]);
    }
    const outline=new Path2D();
    for(const face of faces.sort((a,b)=>b.depth-a.depth)) {
      ctx.beginPath();ctx.moveTo(face.points[0][0],face.points[0][1]);
      outline.moveTo(face.points[0][0],face.points[0][1]);
      for(const point of face.points.slice(1)) {
        ctx.lineTo(point[0],point[1]);
        outline.lineTo(point[0],point[1]);
      }
      outline.closePath();ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle=tone(face.shade);
      ctx.lineWidth=.52;
      ctx.stroke();ctx.fill();
    }
    if(rx>11&&grainMap.naturalWidth) {
      // A clipped scan contributes the fine mineral grain and erosion detail.
      const span=grainMap.naturalWidth*.56;
      ctx.save();ctx.clip(outline);
      ctx.globalCompositeOperation='soft-light';
      ctx.globalAlpha=.81;
      ctx.drawImage(grainMap,span*rock.a,span*pigment,span,span,
        x-rx*1.35,y-ry*1.55,rx*2.7,ry*2.38);
      ctx.restore();
    }
  };
}
