import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function loadSource(entry) {
  const result=await build({entryPoints:[entry],bundle:true,format:'esm',write:false});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
}

const [waves,shore,ground,eye]=await Promise.all([
  loadSource('src/murmuration/wave-physics.ts'),
  loadSource('src/murmuration/shoreline.ts'),
  loadSource('src/murmuration/ground-surface.ts'),
  loadSource('src/murmuration/eye.ts'),
]);

test('the central interaction zone keeps a neutral view and the sides ease symmetrically',()=>{
  assert.deepEqual(eye.eyeTarget(.42,-1),{center:true,yaw:0,pitch:0});
  assert.deepEqual(eye.eyeTarget(-.42,1),{center:true,yaw:0,pitch:0});
  const right=eye.eyeTarget(1,1);
  const left=eye.eyeTarget(-1,1);
  assert.ok(!right.center && !left.center);
  assert.equal(right.yaw,-left.yaw);
  assert.equal(right.pitch,left.pitch);
  assert.ok(eye.eyeTarget(.43,1).yaw<right.yaw*.002);
  assert.equal(eye.eyeTarget(2,2).pitch,right.pitch);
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
