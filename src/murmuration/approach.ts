import { clamp, mix, type Flock } from './flock';
import type { EntrancePlan } from './entrance-plan';

type Position={x:number;y:number;z:number};
type PassingBird=Position & {
  at:number;pose:number;vx:number;vy:number;vz:number;bank:number;
  delay:number;lane:number;endY:number;endZ:number;bend:number;
};

export function createApproach(flock:Flock, eye:Position, plan:EntrancePlan) {
  const {positions,velocity,poses,nearCount}=flock;
  const route=plan.intro.route;
  const visible:PassingBird[]=[];
  const stride=Math.max(5,Math.floor(nearCount/125));

  for(let i=0;i<nearCount;i+=stride) {
    const at=i*3,pose=i*4;
    const seed=poses[pose+1]/(2*Math.PI);
    const line=Math.sin(seed*141.24), height=Math.sin(seed*227.82);
    const side=visible.length%2===0?1:-1;
    const x=positions[at],y=positions[at+1],z=positions[at+2];
    const lane=route==='weave'?side*(1.2+line*.95):plan.direction*(1.5+line*1.75)+side*.62;
    const endY=eye.y+(route==='canopy'?1.7+height*.62:height*1.04);
    visible.push({at,pose,x,y,z,vx:velocity[at],vy:velocity[at+1],vz:velocity[at+2],bank:poses[pose+2],
      delay:seed*.34, lane:eye.x+lane+plan.offset, endY, endZ:eye.z+2.1+seed*7.8,
      bend:(line+(route==='arc'?plan.direction*.7:0))*3.8,
    });
  }

  function draw(progress:number) {
    for(const bird of visible) {
      if(progress<=bird.delay) continue;
      const t=clamp((progress-bird.delay)/.66);
      const lift=Math.sin(t*Math.PI), sweep=t*t;
      positions[bird.at]=mix(bird.x,bird.lane,t)+bird.bend*lift;
      positions[bird.at+1]=mix(bird.y,bird.endY,t)+(route==='canopy'?1.1:.66)*lift;
      positions[bird.at+2]=mix(bird.z,bird.endZ,sweep);
      velocity[bird.at]=bird.lane-bird.x+bird.bend*Math.PI*Math.cos(t*Math.PI);
      velocity[bird.at+1]=bird.endY-bird.y+(route==='canopy'?1.1:.66)*Math.PI*Math.cos(t*Math.PI);
      velocity[bird.at+2]=Math.max(4,2*t*(bird.endZ-bird.z));
      poses[bird.pose+2]=bird.bank*(1-t)+lift*bird.bend*.13;
    }
  }

  function restore() {
    for(const bird of visible) {
      positions.set([bird.x,bird.y,bird.z],bird.at);
      velocity.set([bird.vx,bird.vy,bird.vz],bird.at);
      poses[bird.pose+2]=bird.bank;
    }
  }
  return {draw,restore};
}
