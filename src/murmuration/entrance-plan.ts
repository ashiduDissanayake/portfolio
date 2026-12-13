export const approachDuration=3350;
export const tunnelStart=approachDuration-1080;
export const tunnelDuration=3260;
export const rushDuration=tunnelStart+tunnelDuration;
export const titleOverlap=540;
export const settleDuration=680;
export const entranceBeats=[
  {id:'hello',duration:1270},
  {id:'profile',duration:4560},
  {id:'welcome',duration:1800},
] as const;
export type EntranceBeat=(typeof entranceBeats)[number]['id'];
export type EntranceIntent='flock'|'water'|'watch';
export type FlightRoute='arc'|'canopy'|'weave';

export function ramp(value:number,start:number,end:number) {
  const t=Math.max(0,Math.min(1,(value-start)/(end-start)));
  return t*t*(3-2*t);
}

export function tunnelFrame(progress:number) {
  const envelope=(start:number,hold:number,release:number,end:number)=>
    ramp(progress,start,hold)*(1-ramp(progress,release,end));
  return {
    opacity:ramp(progress,0,.21),
    lake:envelope(.10,.21,.32,.43),
    work:envelope(.37,.51,.65,.79),
    paper:ramp(progress,.73,1),
    travel:progress*(.38+progress*(2.44-progress*.78)),
  };
}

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
  return deltaY>=14&&deltaY>Math.abs(deltaX)*1.2;
}

const commitDistance=860;
const gestureLimit=360;
const gestureGap=175;
const minimumLeadIn=950;

export function createEntranceInput() {
  let distance=0, first:number|undefined, previousWheel=-Infinity, gestureDistance=0;
  let wheelStarted=-Infinity, previousDelta=0;

  function add(delta:number,now:number) {
    if(delta<=0) return {progress:distance/commitDistance,committed:false};
    first??=now;
    const accepted=Math.min(delta,gestureLimit-gestureDistance);
    gestureDistance+=accepted;
    distance=Math.min(commitDistance,distance+accepted);
    return {progress:distance/commitDistance,committed:accepted>0&&distance>=commitDistance&&now-first>=minimumLeadIn};
  }

  return {
    wheel(delta:number,now:number) {
      const gap=now-previousWheel;
      const renewed=delta>=55&&delta>previousDelta*2.4&&now-wheelStarted>=240;
      const notches=gap>=65&&delta>=40&&delta===previousDelta&&now-wheelStarted>=420;
      if(gap>=gestureGap||renewed||notches) {
        gestureDistance=0;
        wheelStarted=now;
      }
      previousWheel=now;
      previousDelta=delta;
      return add(delta,now);
    },
    startSwipe() {gestureDistance=0;previousWheel=-Infinity;},
    swipe:add,
    reset() {
      gestureDistance=0;
      distance=0;
      first=undefined;
      previousWheel=-Infinity;
      previousDelta=0;
    },
  };
}
