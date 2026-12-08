import { Vector3, type PerspectiveCamera } from 'three';
import { clamp, ease, mix, randomSource } from './flock';

function skyTexture() {
  const texture = document.createElement('canvas');
  texture.width = 460;
  texture.height = 325;
  const context = texture.getContext('2d')!;
  const { width, height } = texture;
  const haze = context.createImageData(width, height);
  const random = randomSource(64101);
  const pattern = new Float32Array(48*48).map(() => random());
  const field = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const u = ease(x-ix), v = ease(y-iy);
    const i = (ix % 48) + (iy % 48)*48;
    return mix(mix(pattern[i], pattern[i+1], u), mix(pattern[i+48], pattern[i+49], u), v);
  };
  for (let y = 0; y < height; y++) {
    const v = y/(height-1);
    const blueHour = ease(clamp((v-.04)/.71));
    for (let x = 0; x < width; x++) {
      const u = x/(width-1), k = 4*(x+y*width);
      const glow = Math.exp(-((u-.76)**2*8+(v-.64)**2*27));
      const band = .36+.68*Math.sin(v*7+.6)**2;
      const wisps = 23*(field(u*3.1+.5,v*23+.5)-.5)
        + 9*(field(u*6+.5,v*43+.5)-.5) + 2.6*(random()-.5);
      haze.data[k] = mix(24,161,blueHour) + glow*56 + wisps*band;
      haze.data[k+1] = mix(42,128,blueHour) + glow*33 + wisps*band;
      haze.data[k+2] = mix(67,131,blueHour) + glow*14 + wisps*band;
      haze.data[k+3] = 255;
    }
  }
  context.putImageData(haze, 0, 0);
  return texture;
}

export function drawAtmosphere(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return null;
  const ctx = context;
  const point = new Vector3();
  const sky = skyTexture();
  const random = randomSource(22081);
  const ridges = [
    { depth: -212, lift: 4.9, tint: '#72778b', light:'#8d828d', phase: -1.3, span: 162, samples: 136 },
    { depth: -156, lift: 3.3, tint: '#626d81', light:'#7e7480', phase: -.5, span: 142, samples: 128 },
    { depth: -103, lift: 2.3, tint: '#4b596c', light:'#646775', phase: 1.7, span: 123, samples: 126 },
    { depth: -72, lift: 1.75, tint: '#3a4959', light:'#545a66', phase: .5, span: 104, samples: 110 },
    { depth: -45, lift: 1.05, tint: '#283848', light:'#374654', phase: 1.4, span: 99, samples: 115 },
  ].map(ridge => ({
    ...ridge,
    line: Array.from({length:ridge.samples}, (_, i) => {
      const x = ridge.span*(i/(ridge.samples-1)*2-1);
      const phase = ridge.phase;
      const ridgeY = .54 + .37*Math.sin(x*.047+phase)
        + .19*Math.sin(x*.105+phase*2) + .055*Math.cos(x*.31-phase) + random()*.041;
      return [x, ridge.lift*ridgeY, ridge.depth+2.4*Math.sin(x*.073+phase)];
    }),
  }));
  const stems = Array.from({ length: 330 }, () => {
    const distance = 7+random()*44;
    return {
      x:(random()-.5)*(10+distance*1.72), z: 24-distance,
      h:.19+random()**2*.85, lean:(random()-.4)*.27, phase:random()*6.3,
    };
  });
  let width = 1, height = 1;
  let groundShade: CanvasGradient | undefined;
  let ridgeShades: CanvasGradient[] = [];

  function resize(w: number, h: number, ratio: number) {
    width = w; height = h;
    canvas.width = Math.round(w*ratio);
    canvas.height = Math.round(h*ratio);
    ctx!.setTransform(ratio,0,0,ratio,0,0);
    groundShade = ctx!.createLinearGradient(0,height*.43,0,height);
    groundShade.addColorStop(0,'#10191e00');
    groundShade.addColorStop(1,'#10191ed0');
    ridgeShades = ridges.map(({tint,light}) => {
      const shade = ctx.createLinearGradient(0,0,width,0);
      shade.addColorStop(0,tint);
      shade.addColorStop(.76,light);
      shade.addColorStop(1,tint);
      return shade;
    });
  }

  function draw(camera: PerspectiveCamera, time: number, approach: number) {
    const g = ctx!;
    g.drawImage(sky,-width*(.025+approach*.047),-height*.02,width*1.10,height*1.06);
    for (const [index,ridge] of ridges.entries()) {
      g.beginPath();
      g.moveTo(-10,height+4);
      for (const [x,y,z] of ridge.line) {
        point.set(x,y,z).project(camera);
        g.lineTo(width*(.5+point.x*.5),height*(.5-point.y*.5));
      }
      g.lineTo(width+10,height+4);
      g.closePath();
      g.fillStyle = ridgeShades[index] ?? ridge.tint;
      g.fill();
    }
    g.beginPath();
    g.strokeStyle = '#17232dd8';
    g.lineWidth = width < 720 ? .85 : 1.2;
    for (const stem of stems) {
      if (stem.z > camera.position.z-2.1) continue;
      point.set(stem.x,0,stem.z).project(camera);
      const x = width*(.5+point.x*.5), y = height*(.5-point.y*.5);
      if (x < -30 || x > width+30 || y < height*.57 || y > height+90) continue;
      point.set(stem.x+stem.lean+Math.sin(time*1.2+stem.phase)*.055,stem.h,stem.z).project(camera);
      const tx = width*(.5+point.x*.5), ty = height*(.5-point.y*.5);
      g.moveTo(x,y);
      g.quadraticCurveTo(x+(tx-x)*.3,y+(ty-y)*.58,tx,ty);
    }
    g.stroke();
    if (groundShade) {
      g.fillStyle = groundShade;
      g.fillRect(0,height*.43,width,height*.57);
    }
  }

  return { resize, draw };
}
