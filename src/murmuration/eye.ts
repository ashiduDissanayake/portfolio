export function eyeTarget(x:number, y:number) {
  const middle=.42;
  const distance=Math.abs(x);
  if(distance<=middle) return { center:true, yaw:0, pitch:0 };
  const travel=Math.min(1,(distance-middle)/(1-middle));
  const eased=travel*travel*(3-2*travel);
  return {
    center:false,
    yaw:Math.sign(x)*eased*.2269,
    pitch:Math.max(-1,Math.min(1,y))*eased*.1073,
  };
}
