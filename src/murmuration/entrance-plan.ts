export const approachDuration=1720;
export type EntranceIntent='flock'|'water'|'watch';
export type FlightRoute='arc'|'canopy'|'weave';

const introductions=[
  {
    id:'systems',route:'weave',
    headline:'I build systems that sense change.',
    description:'Computer Science & Engineering at the University of Moratuwa. I work across software and embedded systems.',
    detail:'From a wearable that reads its own signals to a roadside sensor that helps assess flood conditions.',
  },
  {
    id:'field',route:'arc',
    headline:'I build for questions that start in the field.',
    description:'I study Computer Science & Engineering at the University of Moratuwa and work on flood resilience through HydraPath.',
    detail:'We use water-level and rainfall measurements to help answer whether a road is passable.',
  },
  {
    id:'teaching',route:'canopy',
    headline:'I build hardware and teach people how it works.',
    description:'I study Computer Science & Engineering at the University of Moratuwa and teach embedded systems and robotics at RYSERA.',
    detail:'I’m drawn to the point where a physical signal becomes something a computer can use.',
  },
] as const;

export type EntrancePlan = {
  intro:(typeof introductions)[number];
  direction:1|-1;
  offset:number;
};

export function chooseEntrance(intent:EntranceIntent,previous:string|null,random:()=>number=Math.random):EntrancePlan {
  const preferred=intent==='water'?'field':intent==='flock'?'systems':'teaching';
  const options=introductions.filter(intro=>intro.id!==previous);
  const emphasis=options.find(intro=>intro.id===preferred);
  const intro=emphasis&&random()<.58?emphasis:options[Math.floor(random()*options.length)];
  return {intro,direction:random()<.5?-1:1,offset:(random()-.5)*.9};
}

export function acceptWheel(deltaX:number,deltaY:number,modified:boolean) {
  return !modified&&deltaY>0&&deltaY>Math.abs(deltaX)*1.15;
}

export function acceptSwipe(deltaX:number,deltaY:number) {
  return deltaY>=18&&deltaY>Math.abs(deltaX)*1.2;
}
