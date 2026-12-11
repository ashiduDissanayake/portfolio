import { clamp, mix, type Flock } from './flock';
import type { EntrancePlan } from './entrance-plan';

type Point={x:number;y:number;z:number};
type PassingBird={
  at:number;pose:number;origin:Point;heading:Point;bank:number;
  lead:boolean;delay:number;side:number;near:Point;pass:Point;exit:Point;bend:number;lift:number;
};

export function createApproach(flock:Flock, eye:Point, plan:EntrancePlan) {
  const {positions,velocity,poses,nearCount}=flock;
  const route=plan.intro.route;
  const groupSize=Math.min(420,Math.ceil(nearCount*.24));
  const group:PassingBird[]=[];

  function position(at:number) {
    return {x:positions[at],y:positions[at+1],z:positions[at+2]};
  }

  for(let i=0;i<groupSize;i++) {
    const index=Math.floor(i*nearCount/groupSize),at=index*3,pose=index*4;
    const seed=poses[pose+1]/(2*Math.PI);
    const line=Math.sin(seed*141.24), height=Math.sin(seed*227.82);
    const side=(i%2?1:-1)*plan.direction;
    const lead=i%4===0||i%4===1&&i%5===1;
    const nearX=side*(.75+.63*seed)+line*.72+plan.offset;
    group.push({
      at,pose,origin:position(at),heading:{x:velocity[at],y:velocity[at+1],z:velocity[at+2]},bank:poses[pose+2],
      lead,side,delay:lead?seed*.13:.07+seed*.25,
      near:{x:eye.x+nearX,y:eye.y+.56+height*1.04,z:eye.z-(5.4+seed*7.8)},
      pass:{x:eye.x+side*(.48+seed*1.95)+plan.offset*.4,
        y:eye.y+(route==='canopy'?.92:.49)+height*.65,z:eye.z-(3.7+seed*4.3)},
      exit:{x:eye.x+side*(2.35+seed*5.4)+plan.offset+(route==='arc'?plan.direction*1.7:0),
        y:eye.y+height*1.3+(route==='canopy'?2.25:.6),z:eye.z+8.8+seed*26},
      bend:side*(.85+seed*3.4)+(route==='arc'?plan.direction*2.2:line*1.5),
      lift:(route==='canopy'?1.8:.92)+seed*.85,
    });
  }

  function write(bird:PassingBird,from:Point,to:Point,t:number,bend:number,lift:number) {
    const rise=Math.sin(t*Math.PI),slope=Math.PI*Math.cos(t*Math.PI);
    const {at,pose}=bird;
    positions[at]=mix(from.x,to.x,t)+bend*rise;
    positions[at+1]=mix(from.y,to.y,t)+lift*rise;
    positions[at+2]=mix(from.z,to.z,t);
    velocity[at]=to.x-from.x+bend*slope;
    velocity[at+1]=to.y-from.y+lift*slope;
    velocity[at+2]=to.z-from.z;
    poses[pose+2]=bird.bank*(1-t)+rise*bird.side*.48;
  }

  function preview(progress:number) {
    for(const bird of group) {
      if(!bird.lead) continue;
      const t=clamp((progress-bird.delay)/(1-bird.delay));
      if(t>0) write(bird,bird.origin,bird.near,Math.pow(t,.82),bird.bend*.7,bird.lift*.55);
    }
  }

  function commit() {
    const positionsAtCommit=group.map(bird=>position(bird.at));
    return (progress:number)=>{
      group.forEach((bird,i)=>{
        const t=clamp((progress-bird.delay)/(.81-bird.delay*.43));
        const passAt=.69;
        if(t<=0) return;
        if(t<=passAt) {
          const approach=t/passAt;
          write(bird,positionsAtCommit[i],bird.pass,1-Math.pow(1-approach,1.65),bird.bend*.46,bird.lift*.63);
        } else {
          const flyPast=(t-passAt)/(1-passAt);
          write(bird,bird.pass,bird.exit,flyPast*flyPast,bird.bend*.12,bird.lift*.18);
        }
      });
    };
  }

  function restore() {
    for(const {at,pose,origin,heading,bank} of group) {
      positions.set([origin.x,origin.y,origin.z],at);
      velocity.set([heading.x,heading.y,heading.z],at);
      poses[pose+2]=bank;
    }
  }

  return {preview,commit,restore};
}
