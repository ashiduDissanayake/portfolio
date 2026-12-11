export type FlightPattern = 'skim' | 'cross' | 'split';
export type Banking = 'ribbon' | 'fan';
export type FlightCue = {
  pattern:FlightPattern;
  reason:'arrival' | 'return' | 'watching';
  direction:1 | -1;
};

export function createFlightDirector(random:()=>number=Math.random) {
  const patterns:readonly FlightPattern[]=['cross','split','skim'];
  let nextFlight=2.1+random()*1.3;
  let replyUntil=Infinity;
  let lastPattern:FlightPattern|undefined;
  let lastBanking:Banking|undefined;
  let direction:1|-1=random()<.5?1:-1;
  let arrived=false;

  function tap(now:number,density:number):Banking {
    // Dense flocks have room to open a gap. An elongated flock can roll along its length.
    const preference=density+(random()-.5)*.14+(lastBanking==='fan'?-.08:.08);
    lastBanking=preference>=.42?'fan':'ribbon';
    replyUntil=now+3.25;
    nextFlight=Math.max(nextFlight,now+17);
    return lastBanking;
  }

  function cue(now:number,flightActive:boolean,gust:number):FlightCue|undefined {
    if(flightActive) return;
    const responding=now>=replyUntil;
    if(!responding&&now<nextFlight) return;
    const reason:FlightCue['reason']=responding?'return':arrived?'watching':'arrival';
    const choices=patterns.filter(pattern=>pattern!==lastPattern&&(gust<.65||pattern!=='skim'));
    const pattern=responding&&gust<.65?'skim':choices[Math.floor(random()*choices.length)];
    lastPattern=pattern;
    arrived=true;
    replyUntil=Infinity;
    nextFlight=now+22+random()*11;
    direction=direction===1?-1:1;
    return {pattern,reason,direction};
  }

  return {tap,cue};
}
