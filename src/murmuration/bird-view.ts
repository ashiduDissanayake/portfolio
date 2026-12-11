import {
  BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, Scene, ShaderMaterial, Vector3, WebGLRenderer,
  type PerspectiveCamera,
} from 'three';
import type { Flock } from './flock';

export type BirdView = {
  kind: 'webgl' | 'canvas';
  resize: (width: number, height: number, ratio: number) => void;
  paint: (camera: PerspectiveCamera, time: number, sun: number) => void;
  dispose: () => void;
};

const vertex = `
attribute vec3 birdPosition;
attribute vec3 birdVelocity;
attribute vec4 birdPose;
uniform float time;
varying float sheen;
varying float alarm;
varying float distanceToView;
void main() {
  float phase = time*(13.0+birdPose.x*15.0)+birdPose.y;
  float flap = sin(phase);
  vec3 p = position;
  float wing = max(0.0, abs(p.x)-.15);
  p.y += wing*(.72*flap+sign(p.x)*birdPose.z*.67);
  p.x *= .82+.18*abs(cos(phase));
  p.z -= wing*.20*flap;
  vec3 forward = normalize(birdVelocity + vec3(.20,.015,.12));
  vec3 right = normalize(cross(vec3(.0,1.,.0),forward) + vec3(.0001,0.,0.));
  vec3 up = normalize(cross(forward,right));
  vec3 pos = birdPosition + (right*p.x + up*p.y + forward*p.z)*birdPose.x;
  vec4 eye = viewMatrix*vec4(pos,1.);
  distanceToView = -eye.z;
  sheen = clamp(.24+.55*abs(flap*.38+birdPose.z),0.,1.);
  alarm = smoothstep(.19,.84,birdPose.w);
  gl_Position = projectionMatrix*eye;
}
`;

const fragment = `
uniform float dark;
varying float sheen;
varying float alarm;
varying float distanceToView;
void main() {
  vec3 ink = mix(vec3(.115,.13,.18),vec3(.28,.24,.25),sheen);
  ink = mix(ink,mix(vec3(.21,.28,.34),vec3(.53,.58,.60),sheen),dark);
  ink = mix(ink,mix(vec3(.046,.051,.072),vec3(.17,.22,.27),dark),alarm*.88);
  float focus = 1.0-smoothstep(71.,123.,distanceToView)*.48;
  gl_FragColor = vec4(ink,focus*smoothstep(1.4,4.0,distanceToView));
}
`;

function wings() {
  const vertices = [
    -.16,0,-.32, .16,0,-.32, .12,.035,.38,
    -.16,0,-.32, .12,.035,.38, -.10,.035,.40,
    -.10,.035,.40, .12,.035,.38, .0,.02,.66,
    -.16,0,-.32, .16,0,-.32, .12,0,-.67,
    -.16,0,-.32, .12,0,-.67, -.13,0,-.63,
  ];
  const outline = [[.12,.19],[.40,.22],[.68,.07],[.98,-.32],
    [.86,-.38],[.66,-.48],[.54,-.42],[.36,-.34],[.11,-.35]];
  for (const side of [-1,1]) {
    for (let i = 0; i < outline.length-1; i++) {
      const [a,b] = outline[i], [c,d] = outline[i+1];
      vertices.push(.17*side,.02,-.17,a*side,0,b,c*side,0,d);
    }
  }
  return new BufferAttribute(new Float32Array(vertices), 3);
}

export function webGLBirds(canvas: HTMLCanvasElement, flock: Flock, context: WebGL2RenderingContext): BirdView {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000,0);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', wings());
  const position = new InstancedBufferAttribute(flock.positions,3).setUsage(DynamicDrawUsage);
  const velocity = new InstancedBufferAttribute(flock.velocity,3).setUsage(DynamicDrawUsage);
  const pose = new InstancedBufferAttribute(flock.poses,4).setUsage(DynamicDrawUsage);
  geometry.setAttribute('birdPosition', position);
  geometry.setAttribute('birdVelocity', velocity);
  geometry.setAttribute('birdPose', pose);
  geometry.instanceCount = flock.total;
  const material = new ShaderMaterial({
    uniforms: { time: {value:0}, dark:{value:0} }, vertexShader: vertex, fragmentShader: fragment,
    side:DoubleSide, transparent:true, depthWrite:false,
  });
  const mesh = new Mesh(geometry,material);
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  return {
    kind: 'webgl',
    resize(w,h,ratio) { renderer.setPixelRatio(ratio); renderer.setSize(w,h,false); },
    paint(camera,time,sun) {
      position.needsUpdate = velocity.needsUpdate = pose.needsUpdate = true;
      material.uniforms.time.value = time;
      material.uniforms.dark.value = Math.min(1,Math.max(0,-sun/15));
      renderer.render(scene,camera);
    },
    dispose() { geometry.dispose(); material.dispose(); renderer.dispose(); },
  };
}

export function canvasBirds(canvas: HTMLCanvasElement, flock: Flock): BirdView {
  const g = canvas.getContext('2d')!;
  if (!g) throw new Error('Canvas is unavailable');
  const p = new Vector3(), heading = new Vector3();
  let width = 1, height = 1;
  let x = 0, y = 0, c = 0, s = 0;
  const move = (u: number, v: number) => g.moveTo(x+u*c-v*s, y+u*s+v*c);
  const line = (u: number, v: number) => g.lineTo(x+u*c-v*s, y+u*s+v*c);
  return {
    kind: 'canvas',
    resize(w,h,ratio) {
      width=w; height=h;
      canvas.width=Math.round(w*ratio); canvas.height=Math.round(h*ratio);
      g.setTransform(ratio,0,0,ratio,0,0);
    },
    paint(camera,time,sun) {
      g.clearRect(0,0,width,height);
      const focal = camera.projectionMatrix.elements[5]*height*.5;
      const {positions,velocity,poses,total} = flock;
      const palette = sun<-9 ? ['#89979fa0','#657785cc','#435565e5','#253648ef'] : ['#302c37b8','#35313fd8','#232635eb','#101721f4'];
      for (let group = 0; group < palette.length; group++) {
        g.fillStyle = palette[group];
        g.beginPath();
        for (let i = 0; i < total; i++) {
          const ix=i*3, pose=i*4;
          if ((poses[pose+3]>.35?3:i%3) !== group) continue;
          p.fromArray(positions,ix).applyMatrix4(camera.matrixWorldInverse);
          const depth=-p.z;
          if (depth < 2) continue;
          const scale=focal/depth;
          x=width*.5+p.x*scale; y=height*.5-p.y*scale;
          if (x < -30 || x > width+30 || y < -30 || y > height+30) continue;
          // Reconstruct heading in camera space so banks keep their apparent direction.
          heading.set(
            positions[ix]+velocity[ix]*.13+.10,
            positions[ix+1]+velocity[ix+1]*.13,
            positions[ix+2]+velocity[ix+2]*.13+.05,
          ).applyMatrix4(camera.matrixWorldInverse);
          const hScale=focal/Math.max(2,-heading.z);
          const angle=Math.atan2(height*.5-heading.y*hScale-y,width*.5+heading.x*hScale-x);
          const size=Math.min(10.8,Math.max(.70,scale*poses[pose]));
          c=Math.cos(angle)*size; s=Math.sin(angle)*size;
          const flap=Math.sin(time*(13+poses[pose]*15)+poses[pose+1]);
          const bank=poses[pose+2]*.23;
          const wingspan=.49+Math.abs(flap)*.50;
          const a=wingspan+bank, b=wingspan-bank, sweep=-.23+flap*.22;
          move(.71,0);
          line(.31,.13); line(.13,a*.48); line(sweep,a);
          line(sweep-.19,a*.68); line(-.36,a*.23);
          line(-.66,.11); line(-.68,-.10);
          line(-.36,-b*.23); line(sweep-.19,-b*.68); line(sweep,-b);
          line(.13,-b*.48); line(.31,-.13);
          g.closePath();
        }
        g.fill();
      }
    },
    dispose() { g.clearRect(0,0,width,height); },
  };
}
