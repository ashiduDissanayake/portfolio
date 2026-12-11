const gravity=9.80665;
const surfaceTension=.0728;
const density=998.2;
const kinematicViscosity=1.004e-6;

export function angularFrequency(k:number,depth:number) {
  return Math.sqrt((gravity*k+surfaceTension/density*k*k*k)*Math.tanh(k*depth));
}

export function groupVelocity(k:number,depth:number) {
  const linear=gravity*k+surfaceTension/density*k*k*k,t=Math.tanh(k*depth);
  return ((gravity+3*surfaceTension/density*k*k)*t+linear*depth*(1-t*t))/(2*angularFrequency(k,depth));
}

// dJ₀(x)/dx = -J₁(x). The series covers the near field and the
// large-argument expansion avoids cancellation farther from the impact.
function besselOne(x:number) {
  if(x<12) {
    let term=x*.5,sum=term;
    for(let i=1;i<24;i++) {
      term*=-x*x/(4*i*(i+1));
      sum+=term;
      if(Math.abs(term)<1e-12) break;
    }
    return sum;
  }
  const phase=x-3*Math.PI/4;
  return Math.sqrt(2/(Math.PI*x))*(Math.cos(phase)*(1+15/(128*x*x))-Math.sin(phase)*3/(8*x));
}

const radialStep=.008;
const timeStep=1/60;
const radialSamples=273;
const timeSamples=265;
export const maxRippleRadius=(radialSamples-1)*radialStep;
export const maxRippleAge=(timeSamples-1)*timeStep;
const bands=[.065,.22,.85];
const modes=176;
const step=1.4;
let kernel:Float32Array | undefined;
const tables=new Map<number,Float32Array>();

export function rippleDepth(depth:number) {
  return depth<.135?bands[0]:depth<.48?bands[1]:bands[2];
}

function response(depth:number) {
  const found=tables.get(depth);
  if(found) return found;
  if(!kernel) {
    kernel=new Float32Array(radialSamples*modes);
    for(let r=1;r<radialSamples;r++) for(let f=0;f<modes;f++) {
      const k=(f+.5)*step;
      kernel[r*modes+f]=-k*besselOne(k*r*radialStep);
    }
  }
  const result=new Float32Array(radialSamples*timeSamples);
  const timeModes=new Float32Array(modes);
  const frequencies=Array.from({length:modes},(_,i)=>{
    const k=(i+.5)*step;
    const omega=angularFrequency(k,depth);
    // A Gaussian normal-pressure impulse gives vertical motion proportional
    // to k*tanh(kh). The additional k is the polar wavenumber measure.
    const strength=k*k*Math.tanh(k*depth)*Math.exp(-.5*(k*.013)**2)/omega*step*6.8e-7;
    return {omega,strength,attenuation:2*kinematicViscosity*k*k};
  });
  for(let t=1;t<timeSamples;t++) {
    const age=t*timeStep;
    for(let f=0;f<modes;f++) {
      const {omega,strength,attenuation}=frequencies[f];
      timeModes[f]=strength*Math.sin(omega*age)*Math.exp(-attenuation*age);
    }
    for(let r=1;r<radialSamples;r++) {
      let sum=0;
      const offset=r*modes;
      for(let f=0;f<modes;f++) sum+=kernel[offset+f]*timeModes[f];
      result[t*radialSamples+r]=sum;
    }
  }
  tables.set(depth,result);
  return result;
}

export function rippleSampler(depth:number,age:number) {
  const data=response(rippleDepth(depth));
  const t=Math.min(timeSamples-2,Math.floor(age/timeStep));
  const timeFraction=age/timeStep-t;
  const t0=t*radialSamples,t1=t0+radialSamples;
  return (radius:number) => {
    if(radius>=maxRippleRadius || radius<=0 || age<0 || age>=maxRippleAge) return 0;
    const position=radius/radialStep,r=Math.floor(position),u=position-r;
    const start=data[t0+r]+(data[t0+r+1]-data[t0+r])*u;
    const end=data[t1+r]+(data[t1+r+1]-data[t1+r])*u;
    // Fade only at the edge of the sampled footprint.
    const fade=Math.min(1,(maxRippleRadius-radius)*5,(maxRippleAge-age)*2.5);
    return (start+(end-start)*timeFraction)*fade;
  };
}
