import { Vector3, type PerspectiveCamera } from 'three';
import { clamp, mix, randomSource } from './flock';

export function drawAtmosphere(canvas: HTMLCanvasElement, compact: boolean, signal: AbortSignal, update: () => void) {
  const g = canvas.getContext('2d', {alpha:false});
  if (!g) return null;
  const p = new Vector3();
  const plate = new Image();
  plate.addEventListener('load', update, { signal, once:true });
  plate.src = compact ? '/media/open-sky-mobile.webp' : '/media/open-sky.webp';
  const random = randomSource(4815);
  const grasses = Array.from({ length: compact ? 310 : 620 }, () => {
    const z = -46+random()*84;
    return {
      x: (random()-.5)*107, z,
      height:.12 + random()**1.9*.98,
      angle:random()*6.283,
      lean:.04+random()*.29,
      stalk: random()>.72,
      phase:random()*6.283,
    };
  });
  let width=1, height=1;
  let sky: CanvasGradient | undefined;
  let land: CanvasGradient | undefined;

  function resize(w: number,h: number,ratio: number) {
    width=w; height=h;
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    g!.setTransform(ratio,0,0,ratio,0,0);
    sky = g!.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#273c51');
    sky.addColorStop(.63,'#90808a');
    sky.addColorStop(.78,'#bc957e');
    sky.addColorStop(1,'#262426');
    land = g!.createLinearGradient(0,height*.45,0,height);
    land.addColorStop(0,'#27202900');
    land.addColorStop(.69,'#29242c16');
    land.addColorStop(1,'#14151ae8');
  }

  function draw(camera: PerspectiveCamera,time: number,approach: number) {
    const ctx = g!;
    if (sky) {
      ctx.fillStyle=sky;
      ctx.fillRect(0,0,width,height);
    }
    p.set(camera.position.x,0,camera.position.z-390).project(camera);
    const horizon = height*clamp(.595-p.y*.5,.52,.82);
    if (plate.naturalWidth) {
      const aspect=plate.naturalWidth/plate.naturalHeight;
      const dh=Math.max(height*1.15,width*1.08/aspect);
      const dw=dh*aspect;
      const left=(width-dw)*(.62+.105*approach);
      const top=horizon-.806*dh;
      ctx.drawImage(plate,left,top,dw,dh);

      const fadeAt=Math.min(height,top+dh);
      if(fadeAt<height) {
        const gradient = ctx.createLinearGradient(0,fadeAt-75,0,fadeAt+8);
        gradient.addColorStop(0,'#191c2300');
        gradient.addColorStop(1,'#191c23');
        ctx.fillStyle=gradient;
        ctx.fillRect(0,fadeAt-75,width,height-fadeAt+75);
      }
    }

    // Close grass is placed in the same world as the camera, so it drops
    // below the frame as the viewpoint lifts toward the distant birds.
    for (let layer=0;layer<2;layer++) {
      ctx.beginPath();
      for (const stem of grasses) {
        const d=camera.position.z-stem.z;
        if (d<1.5 || (layer===0)!==(d>14)) continue;
        const lift=.05+.09*Math.cos(stem.x*.29+stem.z*.31);
        p.set(stem.x,lift,stem.z).project(camera);
        const x=width*(.5+p.x*.5), y=height*(.5-p.y*.5);
        if (x< -30 || x>width+30 || y<horizon+7 || y>height+90) continue;
        const sway = stem.lean+(Math.sin(time*1.32+stem.phase)+.26)*.065;
        p.set(stem.x+Math.cos(stem.angle)*sway,lift+stem.height,stem.z+Math.sin(stem.angle)*sway).project(camera);
        const tx=width*(.5+p.x*.5), ty=height*(.5-p.y*.5);
        ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+(tx-x)*.22,y+(ty-y)*.65,tx,ty);
        if (stem.stalk) {
          ctx.moveTo(tx-.36,ty+2);
          ctx.lineTo(tx+1.5,ty-5);
        }
      }
      ctx.strokeStyle=layer===0 ? '#2820287d' : '#19181bd1';
      ctx.lineWidth=layer===0 ? .8 : 1.44;
      ctx.stroke();
    }
    if (land) {
      ctx.fillStyle=land;
      ctx.fillRect(0,height*.45,width,height*.55);
    }
  }

  return { resize,draw };
}
