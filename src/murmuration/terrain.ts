import type { PerspectiveCamera } from 'three';
import { clamp, mix, randomSource } from './flock';
import type { Conditions } from './conditions';

const ridge = (x: number,z: number) => Math.sin(x*.036+z*.021)*.62+Math.sin(x*.075-z*.013)*.22;
export function elevation(x: number,z: number) {
  const distance = clamp((-z-25)/157);
  const valley = 1-Math.exp(-((x*.018)**2));
  return (.27+.20*Math.sin(x*.46+z*.39)+.12*Math.cos(z*.77-x*.24))*Math.max(.28,1-distance) +
    distance*(1.1+ridge(x,z)*3.8+valley*8.8) + distance**2*6.5*(.52+.48*Math.sin(z*.018+.55));
}
type Tile = { x:number; z:number; width:number; depth:number; heights:[number,number,number,number]; tint:number };
type Stem = { x:number; y:number; z:number; h:number; width:number; sway:number; type:number; tint:number };
type Tree = { x:number; y:number; z:number; size:number; broad:number; hue:number; seed:number };
const groundStyles = Array.from({length:20},(_,i)=>i);
const grassStyles = Array.from({length:8},(_,i)=>i);

export function makeTerrain(compact: boolean) {
  const random = randomSource(789233);
  const rows: Tile[][] = [];
  for (let z=-385;z<62;) {
    const depth=z<-150 ? 9 : z<-65 ? 5 : 2.0;
    const row:Tile[]=[];
    const span=z<-150 ? 390 : z<-65 ? 209 : 91;
    const width=z<-150 ? 13 : z<-65 ? 8 : 3.3;
    for(let x=-span;x<span;x+=width) {
      const left=elevation(x,z),right=elevation(x+width,z);
      const nearLeft=elevation(x,z+depth),nearRight=elevation(x+width,z+depth);
      const slope=(right-left)/width+(nearLeft-left)/depth;
      const patch=.50+.19*Math.sin(x*.12+z*.07)+.11*Math.sin(x*.23-z*.13);
      const tint=Math.min(4,Math.floor(clamp(patch+(random()-.5)*.12-slope*.5)*5));
      row.push({x,z,width,depth,heights:[left,right,nearRight,nearLeft],tint});
    }
    rows.push(row);
    z+=depth;
  }
  const trees: Tree[]=Array.from({length:compact ? 420 : 880},()=>{
    const z=-21-random()**.63*300;
    const edge=(random()-.5)*2;
    const x=Math.sign(edge)*(Math.abs(edge)**.47*(83+Math.abs(z)*.42)+6);
    return {x,y:elevation(x,z),z,size:.76+random()**.67*4.1,broad:.28+random()*.23,hue:random(),seed:random()};
  }).sort((a,b)=>a.z-b.z);
  const stems: Stem[]=Array.from({length:compact ? 2400 : 5850},(_,i)=>{
    const z=i%3 ? 34+random()*25 : -51+random()*108;
    const x=(random()-.5)*(i%3?49:124);

    const type=random();
    return {x,y:elevation(x,z),z,h:.08+random()**3.1*1.07,width:.008+random()*.025,sway:random()*6.283,type,tint:random()};
  }).sort((a,b)=>a.z-b.z);

  function render(ctx: CanvasRenderingContext2D,camera:PerspectiveCamera,w:number,h:number,time:number,
    weather:Conditions,daylight:number,warmth:number,haze:number) {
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
      const fog=Math.floor(i/5)/3;
      const variation=i%5;
      return 'rgb('+[
        mix(21+32*light+variation*1.8+warmth*28,49+77*daylight,fog),
        mix(30+42*light+variation*2.1-wet*5,62+79*daylight,fog),
        mix(24+19*light+variation*1.25,66+85*daylight,fog),
      ].map(Math.round).join(',')+')';
    });
    const grasses=grassStyles.map(i=>'rgb('+[
      24+light*(23+i*9)+warmth*29,36+light*(29+i*10),24+light*(10+i*4),
    ].map(Math.round).join(',')+')');
    project(0,0,camera.position.z-360);
    ctx.fillStyle=groundPalette[7];
    ctx.fillRect(0,py+2,w,h);

    for (const row of rows) {
      const z=row[0].z, distance=camera.position.z-z;
      if (distance<4 || distance>463) continue;
      const fogBand=Math.min(3,Math.floor(clamp(distance/360*(.92+haze*.47))*4));
      for (const tile of row) {
        const {x,width,depth:dz}=tile;
        const [a,b,c,d]=tile.heights;
        project(x+width*.5,(a+b+c+d)*.25,z+dz*.5);
        if(px<-w*.22 || px>w*1.22 || depth<1.1 || py>h*1.42) continue;
        ctx.fillStyle=ctx.strokeStyle=groundPalette[fogBand*5+tile.tint];
        ctx.lineWidth=.52;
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
      ctx.fillStyle=groundPalette[Math.min(3,Math.floor(d*(1+haze*.35)/86))*5+(tree.hue>.68?2:0)];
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

    for (const stem of stems) {
      const margin=camera.position.z-stem.z;
      if(margin<.75||margin>(stem.h<.28?34:88)) continue;
      project(stem.x,stem.y,stem.z);
      if (depth<1.20 || px<-80 || px>w+80 || py>h+140 || py<h*.44) continue;
      const x=px,y=py,d=depth, scale=focal/d;
      const gust=Math.sin(time*(1.24+weather.gusts)+stem.z*.19+stem.x*.16)*(.11+weather.gusts*.45);
      const bend=(.13+.52*weather.breeze+gust)*stem.h;
      const lean=Math.sin(stem.sway)*stem.h*.31+weather.windX*bend;
      project(stem.x+lean,stem.y+stem.h,stem.z+weather.windZ*bend);
      const tx=px,ty=py,dx=tx-x,dy=ty-y;
      const blade=Math.max(.28,stem.width*scale);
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
          const spread=Math.min(41,scale*stem.h*.29)*Math.sin(f*Math.PI)*direction;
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
