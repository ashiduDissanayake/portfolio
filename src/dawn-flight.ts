const phrases = ['welcome', 'hellooo', 'look up'];
const cycleSeconds = 24;
type Point = [number, number];
type Bird = { along: number; branch: number; layer: number; phase: number; delay: number };
const interpolate = (a: number, b: number, u: number) => a+(b-a)*u;
function ease(start: number, end: number, time: number) {
  const u = Math.min(1, Math.max(0, (time-start)/(end-start)));
  return u*u*(3-2*u);
}

function shapeWords() {
  const canvas = document.createElement('canvas');
  canvas.width = 920;
  canvas.height = 190;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.font = '600 157px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  return phrases.map(phrase => {
    ctx.clearRect(0, 0, 920, 190);
    const length = ctx.measureText(phrase).width;
    ctx.fillText(phrase, (920-length)/2, 89);
    const { data } = ctx.getImageData(0, 0, 920, 190);
    const samples: Point[] = [];
    for (let x = 2; x < 918; x += 5) {
      for (let y = 5; y < 185; y += 5) {
        if (data[(y*920+x)*4+3] > 150) samples.push([(x-460)/length, (y-90)/length]);
      }
    }
    return samples;
  });
}

export function createDawnFlight() {
  const words = shapeWords();
  let time = 0, width = 1, sky = 1, top = 0, age = 0, clock = 0, phrase = 0;
  let wordSize = 1, gather = 0, centerX = 0, centerY = 0, radius = 0;
  let wordX = 0, wordY = 0, weight = 0, cameraPan = 0;
  const result = { x: 0, y: 0, z: 0, mingling: 0, presence: 0 };

  return {
    update(delta: number, viewportWidth: number, hero: DOMRect, scroll: number) {
      width = viewportWidth;
      sky = hero.height;
      top = hero.top;
      weight = ease(74, sky*.5, hero.bottom);
      if (weight > .02) time += delta;
      age = time % cycleSeconds;
      phrase = Math.floor(time/cycleSeconds) % phrases.length;
      clock = time*.31;
      gather = ease(2.5, 6.5, age) * (1-ease(11, 15.6, age));
      radius = Math.min(width*.26, sky*.47) * (.88+.17*Math.sin(clock*.89));
      wordSize = Math.min(width * (width < 720 ? .80 : .52), 720);
      wordX = width*.50;
      wordY = top + sky*(width < 720 ? .325 : .365);
      cameraPan = Math.min(20, scroll*.054);
      centerX = width*(.50+.145*Math.sin(clock-.45));
      centerY = top + sky*(.335+.048*Math.sin(clock*.78+.5)) + cameraPan;
      return {
        weight,
        parallax: Math.min(39, scroll * .075),
        phrase: age > 7.2 && age < 11.3 && words.length ? phrases[phrase] : '',
      };
    },

    sample(bird: Bird, index: number, count: number) {
      const { along, branch, layer, phase, delay } = bird;
      const ribbon = along*4.35 - time*1.04 + layer*.85;
      const lift = Math.sin(ribbon);
      const bend = .34*Math.sin(clock + along*.81);
      const span = along*radius;
      const bank = (lift * .26 + branch * (.22 + lift*.08))*radius;
      const driftX = centerX + span*Math.cos(bend) - bank*Math.sin(bend) + Math.cos(phase+time*1.23)*5;
      const driftY = centerY + span*Math.sin(bend) + bank*Math.cos(bend) + Math.sin(phase+time*1.26)*4;
      const text = words[phrase];
      const writing = text && layer > .18;
      const blend = writing ? ease(2.5+delay*3, 6.5+delay*2, age)*(1-ease(10.9+delay*2, 15.6+delay*3, age)) : 0;
      const tail = writing ? 0 : gather;
      const target = writing ? text[Math.floor(index/count*text.length)] : null;
      const shimmer = .9 + wordSize*.0025;
      const letterX = wordX + (target?.[0] ?? 0)*wordSize + Math.sin(phase+time*1.5)*shimmer;
      const letterY = wordY + (target?.[1] ?? 0)*wordSize + Math.cos(phase+time*1.6)*shimmer;
      result.x = interpolate(driftX + tail*radius*.81, letterX, blend);
      result.y = interpolate(driftY + tail*radius*.19, letterY, blend);
      result.z = interpolate((layer-.53)*7.8 + .72*lift, (layer-.56)*3.8, blend);
      result.mingling = blend;
      result.presence = interpolate(.68+.30*layer, .75+.22*layer, blend) * (1-tail*.34);
      return result;
    },
  };
}
