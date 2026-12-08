export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const mix = (a: number, b: number, u: number) => a + (b - a)*u;
export const ease = (u: number) => u*u*(3-2*u);

export function randomSource(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

type Tap = { x: number; y: number; z: number; at: number };
type Temperament = { along: number; ring: number; side: number; depth: number; phase: number; size: number };
const cellSize = 3.6;
const grid = { x: 32, y: 14, z: 24 };
const bins = grid.x*grid.y*grid.z;
const cell = (x: number, y: number, z: number) => x + grid.x*(y+grid.y*z);
const neighbors = [-1, 1, -grid.x, grid.x, -grid.x*grid.y, grid.x*grid.y];

export function createFlock(total: number) {
  const random = randomSource(14061);
  const temperaments: Temperament[] = Array.from({ length: total }, (_, i) => {
    const angle = random()*Math.PI*2;
    return {
      along: (i + random())/total*2-1,
      ring: Math.sqrt(random()), side: Math.cos(angle), depth: Math.sin(angle),
      phase: random()*Math.PI*2, size: .19+random()*.26,
    };
  });
  const positions = new Float32Array(3*total);
  const velocity = new Float32Array(3*total);
  const poses = new Float32Array(4*total);
  const cells = new Uint16Array(total);
  const heads = new Int32Array(bins);
  const next = new Int32Array(total);
  const population = new Uint16Array(bins);
  const motion = new Float32Array(bins*3);
  const signal = new Float32Array(total);
  const influence = new Float32Array(bins);
  const springs = new Float32Array(3);
  const center = { x: 0, y: 0, z: 0 };
  let taps: Tap[] = [];
  let clock = 0, turnCos = 1, turnSin = 0;

  function flow(t: number) {
    center.x = 5.5*Math.sin(t*.207+.65) + 2.3*Math.sin(t*.51);
    center.y = 16 + 1.45*Math.sin(t*.39+.2);
    center.z = -49 + 3.7*Math.sin(t*.21+.25);
    const turn = .69*Math.sin(t*.24+.12) + .19*Math.sin(t*.57-.22);
    turnCos = Math.cos(turn);
    turnSin = Math.sin(turn);
  }

  function pocket(bird: Temperament, t: number) {
    const u = clamp(bird.along+.028*Math.sin(t*.81+bird.phase), -1, 1);
    const arc = u*3.05 - t*.67;
    const curl = Math.sin(arc);
    const compact = .68 + .30*Math.sin(t*.32+1.1);
    const taper = Math.sqrt(1-.96*u*u);
    const round = bird.ring*(.68+.32*compact)*taper;
    const ride = bird.side*round;
    const thickness = bird.depth*round;
    const bank = .48*Math.sin(arc-.38) + .52*Math.sin(t*.36-.7);
    const cross = Math.cos(bank)*ride-Math.sin(bank)*thickness;
    const behind = Math.sin(bank)*ride+Math.cos(bank)*thickness;
    const length = u*(15.2+6.8*compact) + 3.8*Math.sin(arc*.84+.5) + ride*2.5;
    const depth = 7.7*Math.cos(arc*.79) + u*5.9*Math.sin(t*.43-.4) + behind*7.4;
    springs[0] = center.x + turnCos*length - turnSin*depth;
    springs[1] = center.y + curl*(3.1+2.4*compact) - 1.45*Math.sin(arc*1.9) + cross*(3.8+2.3*compact);
    springs[2] = center.z + turnSin*length + turnCos*depth;
  }

  flow(0);
  for (let i = 0; i < total; i++) {
    pocket(temperaments[i], 0);
    const k = i*3;
    positions.set(springs, k);
    velocity[k] = .8 + Math.cos(temperaments[i].phase)*1.5;
    velocity[k+1] = .2;
    velocity[k+2] = -.6;
    poses[i*4] = temperaments[i].size;
    poses[i*4+1] = temperaments[i].phase;
  }

  function step(dt: number) {
    clock += dt;
    flow(clock);
    taps = taps.filter(tap => clock-tap.at < 2.6);
    heads.fill(-1);
    population.fill(0);
    motion.fill(0);
    influence.fill(0);
    for (let i = 0; i < total; i++) {
      const k = 3*i;
      const gx = clamp(Math.floor(positions[k]/cellSize)+16, 1, grid.x-2);
      const gy = clamp(Math.floor(positions[k+1]/cellSize)+1, 1, grid.y-2);
      const gz = clamp(Math.floor((positions[k+2]+91)/cellSize), 1, grid.z-2);
      const c = cell(gx, gy, gz);
      cells[i] = c;
      next[i] = heads[c];
      heads[c] = i;
      population[c]++;
      motion[c*3] += velocity[k];
      motion[c*3+1] += velocity[k+1];
      motion[c*3+2] += velocity[k+2];
      influence[c] += signal[i];
    }

    const damping = Math.exp(-dt*1.50);
    for (let i = 0; i < total; i++) {
      const k = i*3, look = i*4, c = cells[i];
      const bird = temperaments[i];
      const x = positions[k], y = positions[k+1], z = positions[k+2];
      const vx = velocity[k], vy = velocity[k+1], vz = velocity[k+2];
      pocket(bird, clock);
      let ax = 2.22*(springs[0]-x), ay = 2.22*(springs[1]-y), az = 2.22*(springs[2]-z);
      let count = population[c], mx = motion[c*3], my = motion[c*3+1], mz = motion[c*3+2];
      let change = influence[c];
      for (const offset of neighbors) {
        const near = c+offset, v = near*3;
        count += population[near];
        mx += motion[v];
        my += motion[v+1];
        mz += motion[v+2];
        change += influence[near];
      }
      ax += (mx/count-vx)*.51;
      ay += (my/count-vy)*.51;
      az += (mz/count-vz)*.51;

      let other = heads[c], visited = 0;
      while (other !== -1 && visited < 10) {
        if (other !== i) {
          const j = other*3;
          const dx = x-positions[j], dy = y-positions[j+1], dz = z-positions[j+2];
          const d = dx*dx+dy*dy+dz*dz;
          if (d < .81 && d > .0001) {
            const repel = (.81-d)*1.5;
            ax += repel*dx; ay += repel*dy; az += repel*dz;
          }
        }
        other = next[other];
        visited++;
      }
      let ripple = 0;
      for (const tap of taps) {
        const dx = x-tap.x, dy = y-tap.y, dz = z-tap.z;
        const dist = Math.hypot(dx,dy,dz);
        const age = clock-tap.at;
        const wave = clamp(1-Math.abs(dist-(2+age*29))/7.2) * Math.exp(-age*.74);
        const spread = wave*6.5/(dist+1);
        ax += dx*spread;
        ay += dy*spread + wave*(4.2+.65*bird.side);
        az += dz*spread;
        ripple = Math.max(ripple, wave);
      }
      const pulse = signal[i] = Math.max(ripple, signal[i]*.90, change/count*.91);
      poses[look+2] = clamp(.48*Math.sin(bird.along*3.4-clock*.67) - ax*.045 + pulse*.75, -.99, .99);
      poses[look+3] = pulse;
      velocity[k] = (vx+dt*ax)*damping;
      velocity[k+1] = (vy+dt*ay)*damping;
      velocity[k+2] = (vz+dt*az)*damping;
      positions[k] = x+dt*velocity[k];
      positions[k+1] = y+dt*velocity[k+1];
      positions[k+2] = z+dt*velocity[k+2];
    }
  }

  function stir(x = center.x, y = center.y, z = center.z) {
    taps = [...taps.slice(-2), { x, y, z, at: clock }];
  }

  return { positions, velocity, poses, total, center, step, stir };
}

export type Flock = ReturnType<typeof createFlock>;
