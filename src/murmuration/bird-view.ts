import {
  BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, Scene, ShaderMaterial, WebGLRenderer,
  type PerspectiveCamera,
} from 'three';
import type { Flock } from './flock';
import {
  bill, billTip, bodyRings, silhouetteGain, tail, wingOutline, wingPosition, wingRoot, type BirdPoint,
} from './starling';

export type BirdView = {
  kind: 'webgl' | 'canvas';
  resize: (width: number, height: number, ratio: number) => void;
  paint: (camera: PerspectiveCamera, sun: number) => void;
  dispose: () => void;
};

const vertex = `
attribute vec3 birdPosition;
attribute vec3 birdVelocity;
attribute vec4 birdPose;
attribute vec3 wingPose;
attribute float piece;
varying vec3 featherNormal;
varying float feather;
varying float alarm;
varying float distanceToView;
void main() {
  vec3 p = position;
  vec3 n = normal;
  if (piece > .5 && piece < 1.5) {
    float side = sign(p.x);
    float span = abs(p.x)-.12;
    float reach = span*(1.-.47*wingPose.z);
    p = vec3(side*(.12+reach*wingPose.y-p.y*wingPose.x),
             p.y*wingPose.y+reach*wingPose.x,
             p.z-span*(.24*wingPose.z+.105*max(0.,wingPose.x)));
    n = vec3(n.x*wingPose.y-side*n.y*wingPose.x, n.y*wingPose.y+side*n.x*wingPose.x, n.z);
  }
  vec3 forward = normalize(birdVelocity + vec3(.075,.006,.038));
  vec3 right = normalize(cross(vec3(0.,1.,0.),forward) + vec3(.0001,0.,0.));
  vec3 up = normalize(cross(forward,right));
  float s = sin(birdPose.z);
  float c = cos(birdPose.z);
  vec3 bankRight = right*c + up*s;
  vec3 bankUp = up*c - right*s;
  vec4 centerEye = viewMatrix*vec4(birdPosition,1.);
  distanceToView = -centerEye.z;
  float gain = 1.10 + .47*clamp((distanceToView-20.)/86.,0.,1.);
  vec3 pos = birdPosition + (bankRight*p.x+bankUp*p.y+forward*p.z)*birdPose.x*gain;
  featherNormal = bankRight*n.x+bankUp*n.y+forward*n.z;
  feather = piece;
  alarm = smoothstep(.12,.77,birdPose.w);
  gl_Position = projectionMatrix*viewMatrix*vec4(pos,1.);
}
`;

const fragment = `
uniform float dark;
varying vec3 featherNormal;
varying float feather;
varying float alarm;
varying float distanceToView;
void main() {
  vec3 normal = normalize(featherNormal)*(gl_FrontFacing?1.:-1.);
  float light = max(0.,dot(normal,normalize(vec3(.42,.78,.44))));
  float across = abs(normal.z);
  vec3 dayInk = vec3(.074,.085,.102);
  vec3 nightInk = vec3(.36,.43,.50);
  vec3 ink = mix(dayInk, nightInk, dark);
  float closeView = 1.-smoothstep(33.,77.,distanceToView);
  vec3 sheen = mix(vec3(.080,.045,.100),vec3(.039,.095,.078),across);
  ink += sheen*(.20+.80*light)*closeView + light*.026;
  ink = mix(ink,vec3(.52,.44,.27),step(1.5,feather)*closeView*.70*(1.-dark));
  ink = mix(ink,mix(vec3(.033,.040,.054),vec3(.16,.22,.29),dark),alarm*.74);
  float visibility = (1.-smoothstep(105.,165.,distanceToView)*.21)*smoothstep(1.4,4.,distanceToView);
  gl_FragColor = vec4(ink,visibility*.96);
}
`;

function starlingMesh() {
  const points:number[]=[],pieces:number[]=[];
  function triangle(a:BirdPoint,b:BirdPoint,c:BirdPoint,part:number) {
    points.push(...a,...b,...c);
    pieces.push(part,part,part);
  }
  const sides=7;
  const rings=bodyRings.map(([z,width,height,center])=>Array.from({length:sides},(_,i):BirdPoint=>{
    const a=i*2*Math.PI/sides;
    return [Math.cos(a)*width,center+Math.sin(a)*height,z];
  }));
  for(let r=1;r<rings.length;r++) for(let i=0;i<sides;i++) {
    const j=(i+1)%sides;
    triangle(rings[r-1][i],rings[r-1][j],rings[r][i],0);
    triangle(rings[r][i],rings[r-1][j],rings[r][j],0);
  }
  for(const side of [-1,1]) {
    const reflect=([x,y,z]:BirdPoint):BirdPoint=>[side*x,y,z];
    const root=reflect(wingRoot);
    for(let i=0;i<wingOutline.length;i++) {
      triangle(root,reflect(wingOutline[i]),reflect(wingOutline[(i+1)%wingOutline.length]),1);
    }
  }
  const tailRoot:BirdPoint=[0,.015,-.35];
  for(let i=0;i<tail.length;i++) triangle(tailRoot,tail[i],tail[(i+1)%tail.length],0);
  for(let i=0;i<bill.length;i++) triangle(billTip,bill[i],bill[(i+1)%bill.length],2);
  const mesh=new InstancedBufferGeometry();
  mesh.setAttribute('position',new BufferAttribute(new Float32Array(points),3));
  mesh.setAttribute('piece',new BufferAttribute(new Float32Array(pieces),1));
  mesh.computeVertexNormals();
  return mesh;
}

export function webGLBirds(canvas: HTMLCanvasElement, flock: Flock, context: WebGL2RenderingContext): BirdView {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000,0);
  const geometry=starlingMesh();
  const position = new InstancedBufferAttribute(flock.positions,3).setUsage(DynamicDrawUsage);
  const velocity = new InstancedBufferAttribute(flock.velocity,3).setUsage(DynamicDrawUsage);
  const pose = new InstancedBufferAttribute(flock.poses,4).setUsage(DynamicDrawUsage);
  const wings = new InstancedBufferAttribute(flock.wings,3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('birdPosition', position);
  geometry.setAttribute('birdVelocity', velocity);
  geometry.setAttribute('birdPose', pose);
  geometry.setAttribute('wingPose', wings);
  geometry.instanceCount = flock.total;
  const material = new ShaderMaterial({
    uniforms:{dark:{value:0}},vertexShader:vertex,fragmentShader:fragment,
    side:DoubleSide,transparent:true,depthWrite:false,
  });
  const mesh = new Mesh(geometry,material);
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  return {
    kind: 'webgl',
    resize(w,h,ratio) { renderer.setPixelRatio(ratio); renderer.setSize(w,h,false); },
    paint(camera,sun) {
      position.needsUpdate=velocity.needsUpdate=pose.needsUpdate=wings.needsUpdate=true;
      material.uniforms.dark.value=Math.min(1,Math.max(0,(-sun-2)/12));
      renderer.render(scene,camera);
    },
    dispose() { geometry.dispose(); material.dispose(); renderer.dispose(); },
  };
}

const bodyPlan:readonly BirdPoint[]=[
  billTip,[.070,.084,.47],[.103,.087,.38],[.157,.051,.17],[.176,.006,-.10],[.100,-.008,-.36],
  [0,-.011,-.49],[-.100,-.008,-.36],[-.176,.006,-.10],[-.157,.051,.17],[-.103,.087,.38],[-.070,.084,.47],
];
const bodyProfile:readonly BirdPoint[]=[
  billTip,[0,.143,.45],[0,.174,.30],[0,.156,.10],[0,.143,-.16],[0,.057,-.38],
  [0,-.010,-.50],[0,-.077,-.34],[0,-.141,-.08],[0,-.120,.20],[0,.008,.44],
];
const outerWing:readonly BirdPoint[]=[wingOutline[0],wingOutline[2],wingOutline[4],wingOutline[7],wingOutline[10]];
const distantBody:readonly BirdPoint[]=[billTip,[.15,.020,.08],[0,-.008,-.54],[-.15,.020,.08]];
const wingCoverts:readonly BirdPoint[]=[[.19,.048,.22],[.45,.033,.22],[.75,.002,-.065],[.50,.025,-.16],[.23,.047,-.20]];
const billProfile=[bill[0],billTip,bill[2]];

export function canvasBirds(canvas: HTMLCanvasElement, flock: Flock): BirdView {
  const g = canvas.getContext('2d')!;
  if (!g) throw new Error('Canvas is unavailable');
  const bent=[0,0,0];
  const planeX=new Float64Array(bodyPlan.length),planeY=new Float64Array(bodyPlan.length);
  let width=1,height=1;
  let x=0,y=0,rx=0,ry=0,ux=0,uy=0,fx=0,fy=0;
  function point(index:number,right:number,up:number,forward:number) {
    planeX[index]=rx*right+ux*up+fx*forward;
    planeY[index]=ry*right+uy*up+fy*forward;
  }
  function polygon(path:Path2D,count:number) {
    // Give both wings and body the same winding so overlapping outlines join.
    let area=0;
    for(let i=0,j=count-1;i<count;j=i++) area+=planeX[j]*planeY[i]-planeX[i]*planeY[j];
    path.moveTo(x+planeX[0],y+planeY[0]);
    for(let i=1;i<count;i++) {
      const index=area<0?count-i:i;
      path.lineTo(x+planeX[index],y+planeY[index]);
    }
    path.closePath();
  }
  function shape(path:Path2D,outline:readonly BirdPoint[]) {
    for(let i=0;i<outline.length;i++) point(i,...outline[i]);
    polygon(path,outline.length);
  }
  function wing(path:Path2D,outline:readonly BirdPoint[],s:number,c:number,fold:number,side:number) {
    for(let i=0;i<outline.length;i++) {
      wingPosition(outline[i],s,c,fold,side,bent);
      point(i,bent[0],bent[1],bent[2]);
    }
    polygon(path,outline.length);
  }

  return {
    kind:'canvas',
    resize(w,h,ratio) {
      width=w;height=h;
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      g.setTransform(ratio,0,0,ratio,0,0);
    },
    paint(camera,sun) {
      g.clearRect(0,0,width,height);
      const focal=camera.projectionMatrix.elements[5]*height*.5;
      const m=camera.matrixWorldInverse.elements;
      const {positions,velocity,poses,wings,total,nearCount}=flock;
      const dark=Math.max(0,Math.min(1,(-sun-2)/12));
      const paths=[new Path2D(),new Path2D(),new Path2D(),new Path2D()];
      const highlights=[new Path2D(),new Path2D()],bills=new Path2D();
      for(let i=0;i<total;i++) {
        const k=i*3,a=i*4,px=positions[k],py=positions[k+1],pz=positions[k+2];
        const depth=-(m[2]*px+m[6]*py+m[10]*pz+m[14]);
        if(depth<3) continue;
        const projection=focal/depth;
        x=width*.5+(m[0]*px+m[4]*py+m[8]*pz+m[12])*projection;
        y=height*.5-(m[1]*px+m[5]*py+m[9]*pz+m[13])*projection;
        if(x< -28||x>width+28||y< -28||y>height+28) continue;

        const vx=velocity[k]+.075,vy=velocity[k+1]+.006,vz=velocity[k+2]+.038;
        const speed=Math.hypot(vx,vy,vz)||1,horizontal=Math.hypot(vx,vz)||1;
        const nx=vx/speed,ny=vy/speed,nz=vz/speed;
        const eastX=vz/horizontal,eastZ=-vx/horizontal;
        const upX=ny*eastZ,upY=nz*eastX-nx*eastZ,upZ=-ny*eastX;
        const bank=poses[a+2],s=Math.sin(bank),c=Math.cos(bank);
        const size=projection*poses[a]*silhouetteGain(depth);
        const rightX=eastX*c+upX*s,rightY=upY*s,rightZ=eastZ*c+upZ*s;
        const headX=upX*c-eastX*s,headY=upY*c,headZ=upZ*c-eastZ*s;
        rx=(m[0]*rightX+m[4]*rightY+m[8]*rightZ)*size;
        ry=-(m[1]*rightX+m[5]*rightY+m[9]*rightZ)*size;
        ux=(m[0]*headX+m[4]*headY+m[8]*headZ)*size;
        uy=-(m[1]*headX+m[5]*headY+m[9]*headZ)*size;
        fx=(m[0]*nx+m[4]*ny+m[8]*nz)*size;
        fy=-(m[1]*nx+m[5]*ny+m[9]*nz)*size;

        const tone=poses[a+3]>.32?3:(i%5===0?1:i%5===3?2:0);
        const ink=paths[tone];
        const distant=i>=nearCount;
        const outline=!distant&&size>3.65?wingOutline:outerWing;
        const sine=wings[k],cosine=wings[k+1],fold=wings[k+2];
        wing(ink,outline,sine,cosine,fold,1);
        wing(ink,outline,sine,cosine,fold,-1);
        shape(ink,distant?distantBody:bodyPlan);
        if(!distant&&size>2.2) shape(ink,bodyProfile);
        if(!distant&&size>3.0) shape(ink,tail);
        if(!distant&&size>5.4&&tone<3) {
          const light=highlights[i%2];
          wing(light,wingCoverts,sine,cosine,fold,s>.04?-1:1);
          if(size>7.2) shape(bills,billProfile);
        }
      }
      const shades=[[20,23,30],[31,34,44],[23,30,35],[10,14,20]];
      const lit=[[106,119,136],[128,142,163],[106,124,139],[68,89,109]];
      for(let group=0;group<paths.length;group++) {
        const shade=shades[group].map((channel,i)=>Math.round(channel+(lit[group][i]-channel)*dark));
        g.fillStyle='rgba('+shade.join(',')+','+(group===3?.98:.94)+')';
        g.fill(paths[group]);
      }
      g.fillStyle='rgba(95,106,128,.24)';g.fill(highlights[0]);
      g.fillStyle='rgba(72,107,104,.30)';g.fill(highlights[1]);
      g.fillStyle=dark>.5?'rgba(117,126,134,.52)':'rgba(158,139,96,.72)';
      g.fill(bills);
    },
    dispose(){g.clearRect(0,0,width,height);},
  };
}
