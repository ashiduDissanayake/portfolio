import { poseWings, starlingSpan } from './starling';

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const mix = (a: number, b: number, u: number) => a + (b - a)*u;
export const ease = (u: number) => u*u*(3-2*u);

export function randomSource(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

type Tap = { x: number; y: number; z: number; at: number; east: number; north: number };
const cellSize = 3.6;
const grid = { x: 34, y: 16, z: 42 };
const bins = grid.x*grid.y*grid.z;
const nearbyCells = [0];
for (let z=-1; z<=1; z++) for (let y=-1; y<=1; y++) for (let x=-1; x<=1; x++) {
  if (x || y || z) nearbyCells.push(x+grid.x*(y+grid.y*z));
}
const neighborCount=7;
const refreshFrames=6;

export function createFlock(total: number) {
  const random = randomSource(14061);
  const positions = new Float32Array(3*total);
  const velocity = new Float32Array(3*total);
  const poses = new Float32Array(4*total);
  const cells = new Uint16Array(total);
  const heads = new Int32Array(bins);
  const next = new Int32Array(total);
  const nearby = new Int32Array(total*neighborCount).fill(-1);
  const nearestDistances = new Float64Array(neighborCount);
  const nextVelocity = new Float32Array(3*total);
  const signal = new Float32Array(total);
  const alarms = new Float32Array(total);
  const wings = new Float32Array(3*total);
  const lowBirds = new Uint8Array(total);
  const lowOffsets = new Float32Array(3*total);
  const center = { x: 0, y: 0, z: 0 };
  let tap: Tap | undefined;
  let clock = 0, yaw = 0, cos = 1, sin = 0, frame = 0;
  let driftX = 0, driftY = 0, driftZ = 0;
  let width = 18, height = 6, depth = 8;
  const passDuration = 12.5;
  let nextPass = 6, passStart = -Infinity, direction = -1;

  function weather() {
    const x = 6.9*Math.sin(clock*.285-.65) + 2.6*Math.sin(clock*.53+.6);
    const y = 17.9 + 2.15*Math.sin(clock*.31+.62);
    const z = -33.5 + 6.8*Math.sin(clock*.235+.4);
    driftX = 1.9665*Math.cos(clock*.285-.65)+1.378*Math.cos(clock*.53+.6);
    driftY = .6665*Math.cos(clock*.31+.62);
    driftZ = 1.598*Math.cos(clock*.235+.4);
    center.x = x; center.y = y; center.z = z;

    // A slowly turning volume of air shapes the flock. Birds carry their own
    // positions and velocities through it, including after the camera stops.
    yaw = .82*Math.sin(clock*.22+.85) + .39*Math.sin(clock*.49);
    cos = Math.cos(yaw); sin = Math.sin(yaw);
    width = 19.7 + 4.1*Math.sin(clock*.33+.24);
    height = 7.3 + 1.65*Math.sin(clock*.42+1.8);
    depth = 8.1 + 2.2*Math.sin(clock*.28+3.0);
  }

  weather();
  for (let i = 0; i < total; i++) {
    const k = i*3;
    const azimuth = random()*Math.PI*2, pitch = 2*random()-1;
    const radius = Math.cbrt(random())*(.92+random()*.19);
    const along = Math.cos(azimuth)*Math.sqrt(1-pitch*pitch)*radius;
    const cross = Math.sin(azimuth)*Math.sqrt(1-pitch*pitch)*radius;
    positions[k] = center.x + along*width*cos-cross*depth*sin;
    positions[k+1] = center.y + pitch*height*radius + 3.4*Math.sin(along*2.35+.3);
    positions[k+2] = center.z + along*width*sin+cross*depth*cos;
    velocity[k] = 2.9*cos + random()*.8;
    velocity[k+1] = .3;
    velocity[k+2] = 2.9*sin;
    poses[i*4] = starlingSpan(random());
    poses[i*4+1] = random()*Math.PI*2;
  }
  for (let i=0; i<total; i++) {
    const k=i*3,angle=random()*Math.PI*2;
    const radius=Math.sqrt(random());
    lowOffsets[k]=Math.cos(angle)*radius;
    lowOffsets[k+1]=(random()-.5)*1.48;
    lowOffsets[k+2]=Math.sin(angle)*radius;
  }

  function step(dt:number,windX=0,windZ=0,gust=0) {
    clock += dt;
    weather();
    if (tap && clock-tap.at > 3.1) tap = undefined;
    if (clock >= nextPass) {
      passStart = nextPass;
      nextPass += 43;
      direction *= -1;
      // Choose a contiguous group from whichever side leads into the dive.
      for (let i = 0; i < total; i++) {
        const k=i*3;
        lowBirds[i] = Number((positions[k]-center.x)*direction < -.65 && i%3 === 0);
      }
    }
    const passAge = clock-passStart;
    const passing = passAge >= 0 && passAge < passDuration;
    const release = passing ? ease(clamp(passAge/2.8))*ease(clamp((passDuration-passAge)/3.0)) : 0;
    const descent = passing ? ease(clamp((passAge-.8)/4.2))*ease(clamp((11.7-passAge)/3.4)) : 0;
    const passX = direction*mix(-14,15,clamp((passAge-1.7)/8.6));
    const passY = mix(center.y,1.46,descent);
    const passZ = mix(center.z,13.8,descent);
    heads.fill(-1);
    for (let i = 0; i < total; i++) {
      const k = 3*i;
      const gx = clamp(Math.floor(positions[k]/cellSize)+17, 1, grid.x-2);
      const gy = clamp(Math.floor(positions[k+1]/cellSize)+2, 1, grid.y-2);
      const gz = clamp(Math.floor((positions[k+2]+109)/cellSize), 1, grid.z-2);
      const c = gx + grid.x*(gy+grid.y*gz);
      cells[i] = c;
      next[i] = heads[c];
      heads[c] = i;
    }

    // Approximate seven nearest neighbors in nearby grid cells. Stagger searches
    // across frames and read a consistent snapshot for each simulation step.
    for (let i=frame%refreshFrames; i<total; i+=refreshFrames) {
      const k=i*3,base=i*neighborCount,c=cells[i];
      nearestDistances.fill(Infinity);
      nearby.fill(-1,base,base+neighborCount);
      for (const offset of nearbyCells) {
        let candidate=heads[c+offset];
        for (let examined=0; candidate!==-1 && examined<(offset===0?15:6); examined++) {
          if (candidate!==i) {
            const j=candidate*3;
            const dx=positions[k]-positions[j],dy=positions[k+1]-positions[j+1],dz=positions[k+2]-positions[j+2];
            const distance=dx*dx+dy*dy+dz*dz;
            let slot=neighborCount-1;
            if (distance<nearestDistances[slot]) {
              for (;slot>0 && distance<nearestDistances[slot-1];slot--) {
                nearestDistances[slot]=nearestDistances[slot-1];
                nearby[base+slot]=nearby[base+slot-1];
              }
              nearestDistances[slot]=distance;
              nearby[base+slot]=candidate;
            }
          }
          candidate=next[candidate];
        }
      }
    }
    frame++;

    for (let i = 0; i < total; i++) {
      const k = i*3, look = i*4;
      const x = positions[k], y = positions[k+1], z = positions[k+2];
      const vx = velocity[k], vy = velocity[k+1], vz = velocity[k+2];
      const dx = x-center.x, dz = z-center.z;
      const along = (dx*cos+dz*sin)/width;
      const cross = (-dx*sin+dz*cos)/depth;
      const curl = Math.sin(along*2.9-clock*1.12+cross*.48);
      const swell = (3.7+gust*.8)*curl + 1.3*Math.sin(along*5.4+clock*.54);
      const lift = (y-center.y-swell)/height;
      const spread = Math.hypot(along,cross,lift);
      // A soft boundary admits outliers and sets the density without assigning
      // any bird a slot. The volume folds when horizontal and vertical flow meet.
      const restoring = clamp((spread-.83)*1.93,-.18,1.85);
      const ux = 4.5*cross - restoring*along*width + 1.4*Math.cos(clock*.54+lift*2.18);
      const uz = -3.8*along - restoring*cross*depth + .84*Math.sin(clock*.93+lift*3.1);
      const uy = 1.8*Math.cos(along*2.8-clock*1.1) - lift*(.48+restoring*height) + 1.84*cross*curl;
      let ax = 1.22*(driftX+windX*1.75+ux*cos-uz*sin-vx);
      let ay = 1.54*(driftY+uy-vy);
      let az = 1.22*(driftZ+windZ*1.75+ux*sin+uz*cos-vz);

      let count=0,mx=0,my=0,mz=0,change=0;
      for (let n=i*neighborCount;n<(i+1)*neighborCount;n++) {
        const other=nearby[n];
        if (other===-1) break;
        const j=other*3;
        const dx=x-positions[j],dy=y-positions[j+1],dz=z-positions[j+2];
        const distance=dx*dx+dy*dy+dz*dz;
        if (distance>45) continue;
        count++;
        mx+=velocity[j];my+=velocity[j+1];mz+=velocity[j+2];
        change+=signal[other];
        if (distance<.81 && distance>.0001) {
          const repel=(.81-distance)*3.1;
          ax+=repel*dx;ay+=repel*dy;az+=repel*dz;
        }
      }
      if (count) {
        ax+=(mx/count-vx)*.79;
        ay+=(my/count-vy)*.79;
        az+=(mz/count-vz)*.79;
        change/=count;
      }

      if (passing && lowBirds[i]) {
        const phase=poses[look+1];
        const along=lowOffsets[k],cross=lowOffsets[k+2];
        const lead=7.9*along+.55*Math.sin(clock*1.25+phase*4.7);
        const side=6.8*cross-.9*direction*along;
        const foreground=i%17===0?descent:0;
        const lift=poses[look]*2.8+lowOffsets[k+1]+Math.sin(clock*1.6+phase)*.28
          +.77*along*along+.21*cross;
        ax=mix(ax,((passX+lead-x)*2.1+direction*2.8-vx)*2.35,release);
        ay=mix(ay,((passY+lift+foreground*.64-y)*2.65-vy)*2.55,release);
        az=mix(az,((passZ+side+foreground*15.5-z)*1.92-vz)*2.4,release);
      }

      let front = 0;
      if (tap) {
        const tx=x-tap.x, ty=y-tap.y, tz=z-tap.z;
        const forward=tx*tap.east+tz*tap.north;
        const dist=Math.hypot(tx,ty*.66,tz)-forward*.42;
        const age=clock-tap.at;
        // The steep front rolls the wings. The wider wake has enough time
        // to open a gap before ordinary cohesion folds the birds back in.
        const lag=age-dist/22;
        front=ease(clamp(1-Math.abs(lag-.05)/.17))*Math.exp(-age*.38);
        const wake=ease(clamp(1-Math.abs(lag-.28)/.43))*Math.exp(-age*.32);
        const outward=wake*(9.1+7.0*(i%7===0?1:0))/(Math.hypot(tx,ty,tz)+3.5);
        ax+=tx*outward;
        ay+=ty*outward+wake*(i%7===0?6.5:1.65);
        az+=tz*outward;
      }
      const pulse = alarms[i] = Math.max(front,signal[i]*.83,change*.74);
      poses[look+2] = clamp(.58*curl-ax*.047+pulse*1.12,-1.26,1.26);
      poses[look+3] = Math.max(front,pulse*.67);
      nextVelocity[k]=vx+dt*ax;
      nextVelocity[k+1]=vy+dt*ay;
      nextVelocity[k+2]=vz+dt*az;
    }
    signal.set(alarms);
    velocity.set(nextVelocity);
    for(let k=0;k<positions.length;k++) positions[k]+=dt*velocity[k];
  }

  function animate(time:number) {
    for(let i=0;i<total;i++) poseWings(time,poses[i*4+1],wings,i*3);
  }

  function stir(x = center.x, y = center.y, z = center.z) {
    if (tap && clock-tap.at < .68) return false;
    const dx=center.x-x, dz=center.z-z;
    const distance=Math.hypot(dx,dz);
    tap={x,y,z,at:clock,east:distance>.2?dx/distance:1,north:distance>.2?dz/distance:0};
    return true;
  }

  return {positions,velocity,poses,wings,total,center,step,stir,animate,
    get flight() {
      const age=clock-passStart;
      if (age>=4.5 && age<9.6) return 'skimming';
      return age>=0 && age<passDuration ? 'low-pass' : 'murmuration';
    }};
}

export type Flock = ReturnType<typeof createFlock>;
