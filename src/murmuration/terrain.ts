import type { PerspectiveCamera } from 'three';
import { clamp, mix, randomSource } from './flock';
import type { Conditions } from './conditions';

import { bankGrain, leftShore, rightShore, shoreDistance, waterLevel } from './shoreline';
import { bankPath, elevation, makeGroundSurface } from './ground-surface';
import { makeBankPlants } from './bank-plants';

type Rock = {x:number;y:number;z:number;w:number;h:number;a:number;grain:number};
type Grit = {x:number;y:number;z:number;wide:number;tone:number};
type Tree = {x:number;y:number;z:number;size:number;broad:number;hue:number;seed:number};

export function makeTerrain(compact:boolean) {
  const random=randomSource(789233);
  const surface=makeGroundSurface(compact);
  const trees:Tree[]=[];
  for(let i=0;i<(compact?790:1620);i++) {
    const z=-16-random()**.72*305,edge=(random()-.5)*2;
    const x=Math.sign(edge)*(Math.abs(edge)**.61*(89+Math.abs(z)*.45)+8);
    if(shoreDistance(x,z)>-1.9) continue;
    trees.push({x,y:elevation(x,z),z,size:.76+random()**.67*4.85,broad:.28+random()*.23,hue:random(),seed:random()});
  }
  // Colonies on the opposite bank break up the beach and leave open glades.
  for(let group=0;group<(compact?39:57);group++) {
    const baseX=(random()-.5)*260,baseZ=-118-random()*72;
    const radius=3.8+random()*15.0;
    const count=9+Math.floor(random()*16);
    for(let i=0;i<count;i++) {
      const angle=random()*6.283,r=Math.sqrt(random())*radius;
      const x=baseX+Math.cos(angle)*r,z=baseZ+Math.sin(angle)*r*.58;
      const margin=shoreDistance(x,z);
      if(margin>-.58) continue;
      const size=margin> -2.3?.44+random()*.86:1.1+random()**1.35*3.7;
      trees.push({x,y:elevation(x,z),z,size,broad:.27+random()*.26,hue:random(),seed:random()});
    }
  }
  trees.sort((a,b)=>a.z-b.z);

  const rocks:Rock[]=[];
  for(let i=0;i<(compact?950:2200);i++) {
    const z=i%3 ? 42+random()*38 : -43+random()*121;
    const bank=random()<.51 ? leftShore(z) : rightShore(z);
    const x=i%3?(random()-.5)*49:bank+(random()-.5)*12;
    const margin=shoreDistance(x,z);
    if(margin>.12 || (margin<-5 && random()<.68)) continue;
    const radius=.02+random()**4.5*(margin>-3.5?.26:.48)*(z>53?.72:1);
    rocks.push({x,y:Math.max(elevation(x,z),waterLevel-.018),z,w:radius,h:radius*(.2+random()*.61),a:random(),grain:random()});
  }
  for(const [x,z,w] of [[-7.12,55.09,.44],[-6.68,54.7,.28],[-8.51,54.45,.39],[-8.96,51.98,.47],
    [-11.68,45.0,.48],[15.12,39.6,.66],[13.3,47.4,.35],[-3.4,73.0,.42],[1.2,75.5,.55],
    [-6.03,55.85,.14],[-6.67,56.13,.24],[-7.12,55.71,.19],[-4.97,57.06,.063],[-5.14,57.42,.043]]) {
    if(shoreDistance(x,z)<.11) rocks.push({x,y:elevation(x,z),z,w,h:w*.53,a:.21,grain:.52});
  }
  rocks.sort((a,b)=>a.z-b.z);
  const solid=rocks.filter(rock=>rock.w>.12);
  const plants=makeBankPlants(compact,(x,z)=>solid.some(rock=>
    ((x-rock.x)/rock.w)**2+((z-rock.z)/(rock.w*.74))**2<1.06));

  const grit:Grit[]=[];
  for(let i=0;i<(compact?3100:7400);i++) {
    const z=i%4?52+random()*27:17+random()*64;
    const x=i%3?-5+(random()-.5)*19:(random()-.5)*65;
    const margin=shoreDistance(x,z),grain=bankGrain(x,z);
    if(margin>0||margin<-5&&grain<.59&&bankPath(x,z)<.2) continue;
    grit.push({x,y:elevation(x,z)+.001,z,wide:.009+random()**3*.033,tone:Math.floor(random()*5)});
  }

  function render(ctx: CanvasRenderingContext2D,camera:PerspectiveCamera,w:number,h:number,time:number,
    weather:Conditions,daylight:number,warmth:number,haze:number,water:()=>void) {
    const focal=camera.projectionMatrix.elements[5]*h*.5;
    const m=camera.matrixWorldInverse.elements;
    let px=0,py=0,depth=0;
    function project(x:number,y:number,z:number) {
      depth=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
      const scale=focal/Math.max(.85,depth);
      px=w*.5+(m[0]*x+m[4]*y+m[8]*z+m[12])*scale;
      py=h*.5-(m[1]*x+m[5]*y+m[9]*z+m[13])*scale;
    }
    const light=daylight*(1-weather.clouds*.32-weather.rain*.20);
    surface.draw(ctx,camera,w,h,weather,daylight,warmth,haze);
    const treeColors=Array.from({length:40},(_,i)=>{
      const fog=Math.floor(i/4)*.104,tone=i%4;
      const shade=.40+light*(.60+tone*.044);
      return 'rgb('+[Math.round(mix((50+tone*3)*shade+warmth*10,115*daylight+22,fog)),
         Math.round(mix((69+tone*3)*shade+warmth*3,137*daylight+28,fog)),
         Math.round(mix((49+tone*2)*shade,145*daylight+28,fog))].join(',')+')';
    });
    for (const tree of trees) {
      project(tree.x,tree.y-.08,tree.z);
      if(depth<10 || px<-40 || px>w+40 || py>h+140) continue;
      const x=px,y=py,d=depth;
      project(tree.x+Math.sin(time*.63+tree.seed*15)*weather.breeze*.1,tree.y+tree.size,tree.z);
      const lean=px-x, height=y-py, spread=height*tree.broad;
      if(height<1.5 || surface.depth(x,y)+1.5<d) continue;
      ctx.fillStyle=treeColors[Math.min(9,Math.floor(d*(1+haze*.35)/33))*4+Math.min(3,Math.floor(tree.hue*4))];
      ctx.beginPath();
      if(tree.seed>.47) {
        const trunk=Math.max(.3,spread*.09);
        ctx.fillRect(x-trunk*.5,y-height*.48,trunk,height*.48);
        for(let j=0;j<9;j++) {
          const phase=j*2.399963+tree.seed*12;
          const f=j/9;
          const radius=height*(.135+.08*f)*(1+tree.hue*.13);
          const dx=Math.cos(phase)*spread*(.24+f*.91);
          const yy=y-height*(.84-f*.53+Math.sin(phase)*.10);
          ctx.moveTo(x+dx+radius,yy);
          ctx.ellipse(x+dx,yy,radius,radius*(.68+tree.hue*.22),phase*.13,0,Math.PI*2);
        }
        ctx.fill();
        continue;
      }
      ctx.moveTo(x+lean,py);
      for(let j=1;j<=5;j++) {
        const f=j/5, amount=spread*(.24+f*.77);
        ctx.lineTo(x+lean*(1-f)-amount,y-height*(1-f)-height*.11);
        ctx.lineTo(x+lean*(1-f)-amount*.63,y-height*(1-f)-height*.045);
      }
      for(let j=5;j>=1;j--) {
        const f=j/5, amount=spread*(.20+f*.74);
        ctx.lineTo(x+lean*(1-f)+amount*.60,y-height*(1-f)-height*.045);
        ctx.lineTo(x+lean*(1-f)+amount,y-height*(1-f)-height*.11);
      }
      ctx.closePath();
      ctx.fill();
    }

    water();

    const gritColors=['#201d1969','#78634b98','#b4a08497','#b7af9b7a','#6c744b8c'];
    ctx.globalAlpha=.34+.56*light;
    for(let tint=0;tint<gritColors.length;tint++) {
      ctx.fillStyle=gritColors[tint];
      ctx.beginPath();
      for(const p of grit) {
        if(tint!==p.tone||camera.position.z-p.z<1) continue;
        project(p.x,p.y,p.z);
        if(depth<1.26||depth>22||px<0||px>w||py<0||py>h) continue;
        const scale=p.wide*focal/depth;
        if(scale<.55) continue;
        const size=Math.min(7.4,scale);
        ctx.moveTo(px-size,py);ctx.lineTo(px-.27*size,py-size*.31);
        ctx.lineTo(px+size,py+size*.07);ctx.lineTo(px+size*.45,py+size*.21);ctx.closePath();
      }
      ctx.fill();
    }
    ctx.globalAlpha=1;

    for(const rock of rocks) {
      if(camera.position.z-rock.z<.81) continue;
      project(rock.x,rock.y,rock.z);
      if(depth<1.26||depth>58||px<-45||px>w+45||py<-10||py>h+45||surface.depth(px,py)+.76<depth) continue;
      const x=px,y=py,scale=focal/depth;
      const rx=rock.w*scale,ry=rock.h*scale;
      if(rx<.61) continue;
      const l=.42+light*.65,grain=rock.grain,shape=rock.a-.5;
      const wet=1-clamp(Math.abs(shoreDistance(rock.x,rock.z))/1.7);
      const tone=(shade:number)=>'rgb('+[
        Math.round((37+grain*31)*l+warmth*12+shade),
        Math.round((40+grain*19)*l+warmth*5+shade*.97),
        Math.round((38+grain*15+wet*12)*l+shade*.90),
      ].join(',')+')';
      if(rx<2.8) {
        ctx.fillStyle=tone(8+grain*13);
        ctx.beginPath();ctx.ellipse(x,y-ry*.17,rx,Math.max(.45,ry*.59),shape*.31,0,Math.PI*2);ctx.fill();
        continue;
      }
      ctx.fillStyle='rgba(15,22,19,.28)';
      ctx.beginPath();ctx.ellipse(x+rx*.14,y+ry*.114,rx*1.17,Math.max(.5,ry*.41),shape*.15,0,Math.PI*2);ctx.fill();
      const glint=ctx.createLinearGradient(x-rx*.29,y-ry*.98,x+rx*.32,y+ry*.26);
      glint.addColorStop(0,tone(19+16*light+wet*4));
      glint.addColorStop(.43,tone(9+8*light));
      glint.addColorStop(1,tone(-10));
      ctx.fillStyle=glint;
      ctx.beginPath();ctx.moveTo(x-rx,y-ry*.04);
      ctx.bezierCurveTo(x-rx*(.87+shape*.08),y-ry*.41,x-rx*.76,y-ry*.86,x-rx*.25,y-ry*(.99+shape*.22));
      ctx.bezierCurveTo(x+rx*.35,y-ry*(.98-shape*.2),x+rx*.80,y-ry*.64,x+rx*.96,y-ry*.16);
      ctx.quadraticCurveTo(x+rx*1.04,y+ry*.11,x+rx*.63,y+ry*.19);
      ctx.quadraticCurveTo(x-rx*.18,y+ry*.27,x-rx*.79,y+ry*.15);
      ctx.quadraticCurveTo(x-rx*1.05,y+ry*.11,x-rx,y-ry*.04);ctx.fill();
      if(rx>8) {
        ctx.strokeStyle=tone(9+5*light);
        ctx.lineWidth=Math.min(1.1,.27+rx*.007);
        ctx.beginPath();ctx.moveTo(x-rx*.70,y-ry*.25);
        ctx.quadraticCurveTo(x-rx*.37,y-ry*.36,x-rx*.15,y-ry*.27);
        ctx.quadraticCurveTo(x+rx*.31,y-ry*.20,x+rx*.61,y-ry*.27);
        ctx.stroke();
      }
    }
    plants(ctx,camera,w,h,time,weather,daylight,warmth,haze);
  }
  return {render,depth:surface.depth};
}
