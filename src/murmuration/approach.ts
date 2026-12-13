import { clamp, ease, mix, type Flock } from './flock';
import type { EntrancePlan } from './entrance-plan';

export function createFlightView(flock: Flock): Flock {
  return {
    ...flock,
    positions: flock.positions.slice(),
    velocity: flock.velocity.slice(),
    poses: flock.poses.slice(),
    get passage() { return flock.passage; },
    get flight() { return flock.flight; },
  };
}

export function followDistance(current: number, target: number, seconds: number) {
  if (Math.abs(current - target) < .0004) return target;
  return mix(current, target, 1 - Math.exp(-seconds * 4.8));
}

export function paintFlightView(
  flock: Flock, view: Flock, distance: number, crossing: number, plan?: EntrancePlan, compact = false,
) {
  view.positions.set(flock.positions);
  view.velocity.set(flock.velocity);
  view.poses.set(flock.poses);
  if (!plan || (distance <= 0 && crossing <= 0)) return;
  const {positions, velocity, poses, center, nearCount, total} = flock;
  const turn = plan.direction * (distance * .17 + crossing * .29);
  const c = Math.cos(turn), s = Math.sin(turn);
  const descent = plan.intro.route === 'canopy' ? 4.2 : 6.8;
  const sweep = plan.intro.route === 'arc' ? 15.4 : 12.6;

  // The landing transforms the live flock as a volume. Individual birds keep
  // their spacing and their own turns even when the visitor releases the wheel.
  for (let i = 0; i < total; i++) {
    const at = i * 3, pose = i * 4;
    const far = i >= nearCount ? .31 : 1;
    const x = positions[at] - center.x;
    const y = positions[at + 1];
    const z = positions[at + 2] - center.z;
    const breadth = 1 + distance * (compact ? -.11 : .065) * far;
    const drop = (distance * 3.4 + crossing * descent) * ease(clamp((y - 2.4) / 17)) * far;
    const curl = Math.sin(x * .058 + z * .046) * crossing * 1.6;
    view.positions[at] = center.x + mix(x, (x * c - z * s) * breadth, far) +
      far * (plan.direction * (distance + crossing * sweep) + distance * plan.offset * 2);
    view.positions[at + 1] = y - drop + curl * far;
    view.positions[at + 2] = center.z + mix(z, x * s + z * c, far) +
      far * (distance * 31.5 - crossing * 10.6);
    view.velocity[at] = mix(velocity[at], velocity[at] * c - velocity[at + 2] * s, far);
    view.velocity[at + 2] = mix(velocity[at + 2], velocity[at] * s + velocity[at + 2] * c, far);
    view.poses[pose + 2] = clamp(poses[pose + 2] + turn * far * .66, -1.16, 1.16);
  }
}
