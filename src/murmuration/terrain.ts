import type { PerspectiveCamera } from 'three';
import { clamp, mix, randomSource } from './flock';
import type { Conditions } from './conditions';

import { bankGrain, depthFromShore, leftShore, rightShore, shoreDistance, smooth, waterLevel } from './shoreline';

const ridge = (x:number,z:number) => Math.sin(x*.036+z*.021)*.62+Math.sin(x*.075-z*.013)*.22;
export function elevation(x:number,z:number) {
  const shore=shoreDistance(x,z);
  if(shore>0) return waterLevel-depthFromShore(shore);
  const dry=-shore;
  const distance=clamp((-z-26)/155);
  const mixed=.19*Math.sin(x*.43+z*.37)+.09*Math.cos(z*.71-x*.24);
  const steepness=smooth(0,5.2,dry);
  const ledges=.29+.41*Math.sin(x*.078-z*.039)**2+mixed;
  const valley=1-Math.exp(-((x*.018)**2));
  const hill=distance*(.92+ridge(x,z)*3.6+valley*8.3)+distance**2*6.5*(.52+.48*Math.sin(z*.018+.55));
  return waterLevel+.39*smooth(0,1.8,dry)+steepness*(ledges+hill);
}
type Tile = { x:number; z:number; width:number; depth:number; heights:[number,number,number,number]; tint:number; material:number };
type Stem = { x:number; y:number; z:number; h:number; width:number; sway:number; type:number; tint:number };
type Rock = {x:number;y:number;z:number;w:number;h:number;a:number;grain:number};
type Grit = {x:number;y:number;z:number;wide:number;tone:number};
type Tree = { x:number; y:number; z:number; size:number; broad:number; hue:number; seed:number };
const clearBank = (x:number,z:number) => Math.abs(x+4.8+.67*Math.sin((z-52)*.32))<1.4 && z>51 && z<69;
const groundStyles = Array.from({length:80},(_,i)=>i);
const grassStyles = Array.from({length:8},(_,i)=>i);

export function makeTerrain(compact: boolean) {
  const random = randomSource(789233);
  const rows: Tile[][] = [];
  for (let z=-385;z<80;) {
    const depth=z<-140 ? 9 : z<-50 ? 4 : z<38?1.75:.75;
    const row:Tile[]=[];
    const span=z<-145 ? 390 : z<-55 ? 209 : z<35?95:47;
    const width=z<-150 ? 12 : z<-65 ? 6 : z<35?2.6:.90;
    for(let x=-span;x<span;x+=width) {
      const left=elevation(x,z),right=elevation(x+width,z);
      const nearLeft=elevation(x,z+depth),nearRight=elevation(x+width,z+depth);
      const slope=(right-left)/width+(nearLeft-left)/depth;
      const centerX=x+width*.5,centerZ=z+depth*.5;
      const margin=shoreDistance(centerX,centerZ);
      if(margin>Math.max(width,depth)*1.52) continue;
      const grain=bankGrain(centerX,centerZ);
      const tint=Math.min(4,Math.floor(clamp(grain-slope*.4)*5));
      const material=margin>-.38?0:margin>-1.35-grain*.58?1:margin>-3.5-grain*1.2||clearBank(centerX,centerZ)?2:3;
      row.push({x,z,width,depth,heights:[left,right,nearRight,nearLeft],tint,material});
    }
    rows.push(row);
    z+=depth;
  }
  const trees:Tree[]=[];
  for(let i=0;i<(compact?790:1620);i++) {
    const z=-16-random()**.72*305,edge=(random()-.5)*2;
    const x=Math.sign(edge)*(Math.abs(edge)**.61*(89+Math.abs(z)*.45)+8);
    if(shoreDistance(x,z)>-1.9) continue;
    trees.push({x,y:elevation(x,z),z,size:.76+random()**.67*4.85,broad:.28+random()*.23,hue:random(),seed:random()});
  }
  trees.sort((a,b)=>a.z-b.z);

  const stems:Stem[]=[];
  for(let i=0;i<(compact?5200:10700);i++) {
    const z=i%3?48+random()*32:-79+random()*157;
    const side=random()<.68?-1:1,bank=side<0?leftShore(z):rightShore(z);
    const x=i%4===1?bank+side*random()*5:(random()-.5)*(i%3?36:125);
    const margin=shoreDistance(x,z),type=random(),cluster=bankGrain(x*.72,z*.72);
    if(margin>.11 || (margin>-1.15 && cluster<.48) || (margin>-4.5 && type<.25) ||
       (clearBank(x,z) && type<.87)) continue;
    const reed=margin>-.46 && type>.44;
    stems.push({x,y:Math.max(elevation(x,z),waterLevel-.018),z,
      h:reed?.26+random()*.51:.045+random()**3.5*.61,width:reed?.012:.005+random()*.019,
      sway:random()*6.283,type:reed?1:type,tint:random()});
  }
  stems.sort((a,b)=>a.z-b.z);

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

  const grit:Grit[]=[];
  for(let i=0;i<(compact?3100:7400);i++) {
    const z=i%4?52+random()*27:17+random()*64;
    const x=i%3?-5+(random()-.5)*19:(random()-.5)*65;
    const margin=shoreDistance(x,z),grain=bankGrain(x,z);
    if(margin>0||margin<-5&&grain<.59&&!clearBank(x,z)) continue;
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
    function vertex(x:number,y:number,z:number,start=false) {
      project(x,y,z);
      if(start) ctx.moveTo(px,py);
      else ctx.lineTo(px,py);
    }
    const light=daylight*(1-weather.clouds*.38-weather.rain*.16);
    const wet=weather.rain*.55+weather.humidity*.09;
    const groundPalette=groundStyles.map(i=>{
      const fog=Math.floor(i/20)/3;
      const tone=Math.floor(i/5)%4;
      const d=(i%5-2)*2.65;
      const base = [[70,67,53],[106,92,69],[97,88,64],[62,79,49]][tone];
      const wetness=tone===0?.27:tone===1?.18:tone===2?.06:0;
      const lightScale=(.35+.65*light)*(1-wetness-wet*.24);
      return 'rgb('+[
        mix((base[0]+d)*lightScale+warmth*20,45+74*daylight,fog),
        mix((base[1]+d)*lightScale+warmth*6,65+73*daylight,fog),
        mix((base[2]+d)*lightScale+wetness*9,69+86*daylight,fog),
      ].map(Math.round).join(',')+')';
    });
    const grasses=grassStyles.map(i=>'rgb('+[
      24+light*(23+i*9)+warmth*29,36+light*(29+i*10),24+light*(10+i*4),
    ].map(Math.round).join(',')+')');
    project(0,0,camera.position.z-360);
    ctx.fillStyle=groundPalette[17];
    ctx.fillRect(0,py+2,w,h);

    for (const row of rows) {
      if(!row.length) continue;
      const z=row[0].z, distance=camera.position.z-z;
      if (distance<1.85 || distance>463) continue;
      const fogBand=Math.min(3,Math.floor(clamp(distance/360*(.92+haze*.47))*4));
      for (const tile of row) {
        const {x,width,depth:dz}=tile;
        const [a,b,c,d]=tile.heights;
        project(x+width*.5,(a+b+c+d)*.25,z+dz*.5);
        if(px<-w*.22 || px>w*1.22 || depth<1.1 || py>h*1.42) continue;
        ctx.fillStyle=ctx.strokeStyle=groundPalette[fogBand*20+tile.material*5+tile.tint];
        ctx.lineWidth=.81;
        ctx.beginPath();
        vertex(x,a,z,true);
        vertex(x+width,b,z);
        vertex(x+width,c,z+dz);
        vertex(x,d,z+dz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    for (const tree of trees) {
      project(tree.x,tree.y-.08,tree.z);
      if(depth<10 || px<-40 || px>w+40 || py>h+140) continue;
      const x=px,y=py,d=depth;
      project(tree.x+Math.sin(time*.63+tree.seed*15)*weather.breeze*.1,tree.y+tree.size,tree.z);
      const lean=px-x, height=y-py, spread=height*tree.broad;
      if(height<2) continue;
      ctx.fillStyle=groundPalette[Math.min(3,Math.floor(d*(1+haze*.35)/86))*20+15+(tree.hue>.68?2:0)];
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

    const stones=grassStyles.map(i=>{
      const tone=i%4,illumination=.37+.63*light;
      return 'rgb('+[36+(tone*9+18*(i>3?1:0))*illumination+warmth*12,
        37+(tone*8+20*(i>3?1:0))*illumination+warmth*6,
        35+(tone*7+21*(i>3?1:0))*illumination].map(Math.round).join(',')+')';
    });
    for(const rock of rocks) {
      if(camera.position.z-rock.z<.8) continue;
      project(rock.x,rock.y,rock.z);
      if(depth<1.15||depth>65||px<-30||px>w+30||py<-10||py>h+45) continue;
      const x=px,y=py,scale=focal/depth;
      const rx=rock.w*scale,ry=rock.h*scale;
      if(rx<.55) continue;
      const tint=Math.floor(rock.grain*4);
      ctx.fillStyle='rgba(16,21,20,.30)';
      ctx.beginPath();
      ctx.ellipse(x+rx*.13,y+ry*.18,rx*1.16,Math.max(.5,ry*.38),0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=stones[tint];
      ctx.beginPath();ctx.moveTo(x-rx,y);ctx.lineTo(x-rx*.75,y-ry*.59);
      ctx.lineTo(x-rx*.28,y-ry);ctx.lineTo(x+rx*.4,y-ry*(.86+rock.a*.11));
      ctx.lineTo(x+rx*.86,y-ry*.45);ctx.lineTo(x+rx,y-ry*.08);ctx.lineTo(x+rx*.57,y+ry*.17);
      ctx.lineTo(x-rx*.42,y+ry*.22);ctx.closePath();ctx.fill();
      if(rx<2.3) continue;
      ctx.fillStyle=stones[tint+4];
      ctx.beginPath();ctx.moveTo(x-rx*.75,y-ry*.59);ctx.lineTo(x-rx*.28,y-ry);
      ctx.lineTo(x+rx*.4,y-ry*(.86+rock.a*.11));ctx.lineTo(x+rx*.69,y-ry*.57);
      ctx.lineTo(x+rx*.18,y-ry*.36);ctx.lineTo(x-rx*.35,y-ry*.38);ctx.closePath();ctx.fill();
    }

    for (const stem of stems) {
      const margin=camera.position.z-stem.z;
      if(margin<.75||margin>(stem.h<.28?34:88)) continue;
      project(stem.x,stem.y,stem.z);
      if (depth<1.20 || px<-80 || px>w+80 || py>h+140 || py<h*.44) continue;
      const x=px,y=py,d=depth, scale=focal/d;
      const height=stem.h*mix(.21,1,smooth(1.2,7.8,d));
      const gust=Math.sin(time*(1.24+weather.gusts)+stem.z*.19+stem.x*.16)*(.11+weather.gusts*.45);
      const bend=(.13+.52*weather.breeze+gust)*height;
      const lean=Math.sin(stem.sway)*height*.31+weather.windX*bend;
      project(stem.x+lean,stem.y+height,stem.z+weather.windZ*bend);
      const tx=px,ty=py,dx=tx-x,dy=ty-y;
      const blade=clamp(stem.width*scale,.28,5.9);
      ctx.fillStyle=grasses[Math.floor(stem.tint*8)];
      ctx.beginPath();
      ctx.moveTo(x-blade,y);
      ctx.quadraticCurveTo(x+dx*.22-blade,y+dy*.70,tx,ty);
      ctx.quadraticCurveTo(x+dx*.29+blade,y+dy*.64,x+blade,y);
      ctx.fill();
      if (stem.type>.88 && d<26 && stem.h>.29) {
        const shade=grasses[Math.floor(stem.tint*8)];
        ctx.fillStyle=shade;
        for(let leaf=1;leaf<6;leaf++) {
          const f=leaf/6,direction=leaf%2?1:-1;
          const lx=x+dx*f*f,ly=y+dy*f;
          const spread=Math.min(41,scale*height*.29)*Math.sin(f*Math.PI)*direction;
          ctx.beginPath();ctx.moveTo(lx,ly);
          ctx.quadraticCurveTo(lx+spread*.58,ly+dy*.09,lx+spread,ly+dy*.16);
          ctx.quadraticCurveTo(lx+spread*.26,ly+dy*.026,lx,ly);
          ctx.fill();
        }
      }
      if (stem.type>.79 && d<32 && stem.h>.21) {
        ctx.fillStyle=grasses[7];
        for(let seed=0;seed<3;seed++) {
          ctx.beginPath();
          ctx.ellipse(tx+(seed%2-.5)*blade*2,ty+seed*blade,blade*.58,blade*1.6,.31+(seed%2)*.67,0,Math.PI*2);
          ctx.fill();
        }
      }
    }
  }
  return render;
}
