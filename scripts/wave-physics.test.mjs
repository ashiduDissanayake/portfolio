import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function loadSource(entry) {
  const result=await build({entryPoints:[entry],bundle:true,format:'esm',write:false});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
}

const [waves,shore,ground,flocking,bird,directing,entrance,approach]=await Promise.all([
  loadSource('src/murmuration/wave-physics.ts'),
  loadSource('src/murmuration/shoreline.ts'),
  loadSource('src/murmuration/ground-surface.ts'),
  loadSource('src/murmuration/flock.ts'),
  loadSource('src/murmuration/starling.ts'),
  loadSource('src/murmuration/director.ts'),
  loadSource('src/murmuration/entrance-plan.ts'),
  loadSource('src/murmuration/approach.ts'),
]);

test('entry responds to a forward wheel or upward touch gesture',()=>{
  assert.equal(entrance.acceptWheel(0,48,false),true);
  assert.equal(entrance.acceptWheel(0,-48,false),false);
  assert.equal(entrance.acceptWheel(0,48,true),false);
  assert.equal(entrance.acceptWheel(48,12,false),false);
  assert.equal(entrance.acceptSwipe(4,36),true);
  assert.equal(entrance.acceptSwipe(4,12),false);
  assert.equal(entrance.acceptSwipe(36,12),false);
});

test('a single wheel burst stages the flock and momentum alone cannot start the film',()=>{
  const input=entrance.createEntranceInput();
  const first=input.wheel(920,100);
  assert.ok(first.progress>0&&first.progress<.5);
  assert.equal(first.committed,false);
  let momentum;
  for(let t=116;t<1220;t+=16) momentum=input.wheel(60*Math.exp(-(t-116)/350),t);
  assert.deepEqual(momentum,first);
  const second=input.wheel(480,1510);
  assert.ok(second.progress>first.progress&&second.progress<1);
  assert.equal(second.committed,false);
  assert.deepEqual(input.wheel(160,1910),{progress:1,committed:true});
});

test('successive swipes accumulate and must spend time near the lake before committing',()=>{
  const input=entrance.createEntranceInput();
  for(const now of [100,290,485]) {
    input.startSwipe();
    assert.equal(input.swipe(510,now).committed,false);
  }
  assert.equal(input.swipe(-100,1300).committed,false);
  input.startSwipe();
  assert.deepEqual(input.swipe(38,1400),{progress:1,committed:true});
  input.reset();
  assert.ok(input.wheel(210,1700).progress<.3);
});

test('the reflection carries the lake into a continuous dawn and title reveal',()=>{
  assert.ok(entrance.dreamStart<entrance.approachDuration);
  assert.equal(entrance.rushDuration,entrance.dreamStart+entrance.dreamDuration);
  assert.equal(entrance.dreamFrame(0).opacity,0);
  assert.ok(entrance.dreamFrame(.29).reflection>0);
  const title=(entrance.dreamDuration-entrance.titleOverlap)/entrance.dreamDuration;
  assert.ok(entrance.dreamFrame(title).paper>0);
  let last=entrance.dreamFrame(0);
  for(let i=0;i<=100;i++) {
    const frame=entrance.dreamFrame(i/100);
    for(const key of Object.keys(frame)) assert.ok(frame[key]>=last[key]);
    last=frame;
  }
  assert.equal(last.paper,1);
});

test('the opening matches a recent interaction and can vary on the next visit',()=>{
  const first=entrance.chooseEntrance('water',null,()=>.05);
  const another=entrance.chooseEntrance('water',first.intro.id,()=>.05);
  assert.equal(first.intro.id,'field');
  assert.notEqual(another.intro.id,first.intro.id);
  assert.equal(entrance.chooseEntrance('flock',null,()=>.04).intro.id,'systems');
  assert.equal(entrance.chooseEntrance('watch',null,()=>.04).intro.route,'canopy');
});

test('a scroll pause holds approach distance while the same flock keeps flying',()=>{
  const flock=flocking.createFlock(900,300);
  const view=approach.createFlightView(flock);
  const plan=entrance.chooseEntrance('flock',null,()=>.05);
  const initial=flock.positions.slice(), headings=flock.velocity.slice(), poses=flock.poses.slice();
  let distance=0;
  for(let i=0;i<118;i++) {
    const reached=approach.followDistance(distance,.84,1/60);
    assert.ok(reached>=distance&&reached<=.84);
    distance=reached;
  }
  assert.equal(distance,.84);
  approach.paintFlightView(flock,view,distance,0,plan);
  assert.deepEqual(flock.positions,initial);
  assert.deepEqual(flock.velocity,headings);
  assert.deepEqual(flock.poses,poses);
  const held=view.positions.slice();
  for(let i=0;i<12;i++) flock.step(1/32);
  approach.paintFlightView(flock,view,distance,0,plan);
  assert.notDeepEqual(view.positions,held);
  assert.notDeepEqual(flock.positions,initial);
  assert.equal(approach.followDistance(distance,.84,1/60),distance);
});

test('the crossing banks the whole flock over open water and keeps it in front of the camera',()=>{
  const flock=flocking.createFlock(900,300);
  const view=approach.createFlightView(flock);
  const plan=entrance.chooseEntrance('flock',null,()=>.68);
  approach.paintFlightView(flock,view,1,0,plan);
  const before=view.positions.slice();
  approach.paintFlightView(flock,view,1,1,plan);
  let sideways=0;
  for(let i=0;i<flock.nearCount*3;i+=3) {
    assert.ok(view.positions[i+1]>shore.waterLevel);
    assert.ok(view.positions[i+2]<35);
    sideways+=(view.positions[i]-before[i])*plan.direction;
  }
  assert.ok(sideways/flock.nearCount>8);
});

test('flight choices can vary across visits and avoid immediately repeating a passive pass',()=>{
  const quiet=directing.createFlightDirector(()=>.05);
  const other=directing.createFlightDirector(()=>.95);
  assert.equal(quiet.cue(1,false,0),undefined);
  assert.equal(quiet.cue(4,false,0).pattern,'cross');
  assert.equal(other.cue(4,false,0).pattern,'skim');
  assert.equal(quiet.cue(35,true,0),undefined);
  assert.equal(quiet.cue(35,false,0).pattern,'split');
  assert.notEqual(other.cue(40,false,.9).pattern,'skim');
});

test('the flock chooses its reply by density and waits for the visitor to stop tapping',()=>{
  const director=directing.createFlightDirector(()=>.5);
  assert.equal(director.tap(1,.15),'ribbon');
  assert.equal(director.tap(3,.75),'fan');
  assert.equal(director.cue(6,false,0),undefined);
  assert.equal(director.cue(7,true,0),undefined);
  const reply=director.cue(7,false,0);
  assert.equal(reply.reason,'return');
  assert.equal(reply.pattern,'skim');
  assert.equal(director.cue(7.5,false,0),undefined);
});

test('a tap winds down an opening pass so the next reply can start',()=>{
  const birds=flocking.createFlock(300,100);
  birds.fly({pattern:'split',reason:'arrival',direction:-1});
  for(let n=0;n<64;n++) birds.step(1/32);
  assert.equal(birds.passage.reason,'arrival');
  assert.equal(birds.stir(),true);
  for(let n=0;n<95;n++) birds.step(1/32);
  assert.equal(birds.passage.reason,'arrival');
  for(let n=0;n<10;n++) birds.step(1/32);
  assert.equal(birds.passage,undefined);
});

test('the starling rig alternates wingbeats with folds and keeps the two wings symmetric',()=>{
  assert.equal(bird.starlingSpan(0)*2,.31);
  assert.equal(bird.starlingSpan(1)*2,.4);
  assert.ok(bird.wingCadence(Math.PI)>=9 && bird.wingCadence(Math.PI)<10);
  const pose=new Float32Array(3);
  const tip=bird.wingOutline[4],left=[0,0,0],right=[0,0,0],open=[0,0,0];
  bird.poseWings(.22,1.5,pose,0);
  assert.equal(pose[2],0);
  bird.poseWings(1.53,2.8,pose,0);
  assert.ok(pose[2]>.16);
  bird.wingPosition(tip,...pose,1,right);
  bird.wingPosition(tip,...pose,-1,left);
  bird.wingPosition(tip,pose[0],pose[1],0,1,open);
  assert.equal(left[0],-right[0]);
  assert.equal(left[1],right[1]);
  assert.ok(right[0]<open[0] && right[2]<open[2]);
});

test('a disturbance reaches nearby starlings before the far edge and then settles',()=>{
  const birds=flocking.createFlock(1340);
  const x=birds.center.x-13,y=birds.center.y,z=birds.center.z;
  assert.equal(birds.stir(x,y,z),true);
  assert.equal(birds.stir(x,y,z),false);
  function alerted() {
    let near=0,far=0;
    for(let i=0;i<birds.total;i++) {
      if(birds.poses[i*4+3]<.32) continue;
      const k=i*3,distance=Math.hypot(birds.positions[k]-x,(birds.positions[k+1]-y)*.66,birds.positions[k+2]-z);
      if(distance<10) near++;
      if(distance>14) far++;
    }
    return {near,far};
  }
  for(let n=0;n<6;n++) birds.step(1/32);
  assert.ok(alerted().near>50);
  assert.equal(alerted().far,0);
  for(let n=6;n<22;n++) birds.step(1/32);
  assert.ok(alerted().far>50);
  for(let n=22;n<128;n++) birds.step(1/32);
  assert.deepEqual(alerted(),{near:0,far:0});
});

test('a group skims above open water and climbs back into the flock',()=>{
  const main=1340;
  const birds=flocking.createFlock(main,430);
  assert.equal(birds.total,1770);
  assert.equal(birds.flight,'murmuration');
  for(let n=0;n<6*32;n++) birds.step(1/32);
  birds.fly({pattern:'skim',reason:'return',direction:1});
  for(let n=6*32;n<12*32;n++) birds.step(1/32);
  assert.equal(birds.flight,'skimming');
  let low=0;
  for(let k=0;k<birds.positions.length;k+=3) {
    const [x,y,z]=birds.positions.subarray(k,k+3);
    assert.ok(y>shore.waterLevel);
    if(k/3>=main) assert.ok(z<birds.center.z-14 && y>5);
    if(y<5 && shore.shoreDistance(x,z)>0) low++;
  }
  assert.ok(low>70 && low<main*.3);
  for(let n=12*32;n<22*32;n++) birds.step(1/32);
  assert.equal(birds.flight,'murmuration');
  assert.ok(birds.positions.every((altitude,index)=>index%3!==1 || altitude>5));
});

test('the opening faces water from dry ground and depth increases away from the waterline',()=>{
  assert.ok(shore.shoreDistance(-4.8,59)<0);
  assert.ok(shore.shoreDistance(0,47)>0);
  assert.equal(shore.depthFromShore(0),0);
  assert.ok(shore.depthFromShore(.5)<shore.depthFromShore(2));
  assert.ok(shore.depthFromShore(2)<shore.depthFromShore(8));
});

test('the shared terrain stays continuous across both banks',()=>{
  for(const z of [38,15,-36,-70]) {
    for(const [x,inside] of [[shore.leftShore(z),1],[shore.rightShore(z),-1]]) {
      assert.ok(Math.abs(ground.elevation(x,z)-shore.waterLevel)<1e-10);
      const dry=ground.elevation(x-.01*inside,z);
      const wet=ground.elevation(x+.01*inside,z);
      assert.ok(dry>=shore.waterLevel && wet<shore.waterLevel);
      assert.ok(dry-wet<.003);
    }
  }
});

test('the small-wave model disperses and its radial impulse moves outward and weakens',()=>{
  assert.ok(waves.angularFrequency(15,.065)<waves.angularFrequency(15,.85));
  for(const depth of [.065,.22,.85]) {
    for(const k of [12,48,180]) {
      const epsilon=1e-4;
      const derivative=(waves.angularFrequency(k+epsilon,depth)-waves.angularFrequency(k-epsilon,depth))/(2*epsilon);
      assert.ok(Math.abs(derivative-waves.groupVelocity(k,depth))<1e-6);
    }
    assert.equal(waves.rippleSampler(depth,0)(.14),0);
    assert.equal(waves.rippleSampler(depth,.8)(0),0);
    assert.equal(waves.rippleSampler(depth,waves.maxRippleAge)(.14),0);
    assert.equal(waves.rippleSampler(depth,.8)(waves.maxRippleRadius),0);
    const early=strongestWave(waves.rippleSampler(depth,.4));
    const late=strongestWave(waves.rippleSampler(depth,2.1));
    assert.ok(late.radius>early.radius+.25);
    assert.ok(late.amplitude<early.amplitude);
  }
});

function strongestWave(slope) {
  let amplitude=0,radius=0;
  for(let r=.008;r<1;r+=.008) {
    const v=Math.abs(slope(r));
    if(v>amplitude) { amplitude=v; radius=r; }
  }
  return {amplitude,radius};
}
