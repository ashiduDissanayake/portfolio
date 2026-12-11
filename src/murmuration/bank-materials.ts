import { clamp, mix } from './flock';

type Mip = {width:number; texels:Uint8ClampedArray};
type Material = {color:Mip[]; surface:Mip[]; scale:number};
type Texel = [number,number,number,number,number,number];
type Surface = {red:number;green:number;blue:number;relief:number;sheen:number};

const download = (name:string,layer:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>resolve(image);
  image.onerror=()=>reject(new Error('Shore material unavailable'));
  image.src='/media/shore/'+name+'-'+layer+'.webp';
});

function mipChain(image:HTMLImageElement) {
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  ctx.imageSmoothingQuality='high';
  const mips:Mip[]=[];
  for(let width=image.naturalWidth;width>=16;width/=2) {
    canvas.width=canvas.height=width;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,width,width);
    mips.push({width,texels:ctx.getImageData(0,0,width,width).data});
  }
  return mips;
}

const mipForFootprint=(mips:Mip[], footprint:number)=>{
  const texel=footprint*mips[0].width;
  const index=Math.min(mips.length-1,Math.max(0,Math.floor(Math.log2(Math.max(1,texel)))));
  return mips[index];
};

function read(texel:Mip,u:number,v:number,out:Texel,offset:number) {
  const {width,texels}=texel,mask=width-1;
  const x=u*width,z=v*width,ix=Math.floor(x),iz=Math.floor(z),t=x-ix,s=z-iz;
  const a=((iz&mask)*width+(ix&mask))*4,b=((iz&mask)*width+((ix+1)&mask))*4;
  const c=(((iz+1)&mask)*width+(ix&mask))*4,d=(((iz+1)&mask)*width+((ix+1)&mask))*4;
  for(let channel=0;channel<3;channel++) {
    out[offset+channel]=mix(mix(texels[a+channel],texels[b+channel],t),mix(texels[c+channel],texels[d+channel],t),s);
  }
}

function sampleLayer(asset:Material,x:number,z:number,footprint:number,out:Texel) {
  // Keep the grain in world space as the viewer looks around.
  const u=(x+z*.211)*asset.scale,v=(z-x*.211)*asset.scale;
  const area=Math.max(.001,footprint*asset.scale);
  read(mipForFootprint(asset.color,area),u,v,out,0);
  read(mipForFootprint(asset.surface,area),u,v,out,3);
}

export function makeBankMaterials(update:()=>void) {
  let maps:Material[]|undefined;
  const a:Texel=[0,0,0,0,0,0],b:Texel=[0,0,0,0,0,0];
  const output:Surface={red:0,green:0,blue:0,relief:0,sheen:0};
  void Promise.all([['gravel',.83],['mud',.62],['verge',.58]].map(async ([name,scale])=>{
    const [color,surface]=await Promise.all([download(String(name),'color'),download(String(name),'surface')]);
    return {color:mipChain(color),surface:mipChain(surface),scale:Number(scale)};
  })).then(all=>{maps=all;update();},()=>{ /* The terrain keeps its procedural colors when assets are unavailable. */ });

  function sample(
    x:number,z:number,footprint:number,wet:number,verge:number,lx:number,ly:number,lz:number,hx:number,hy:number,hz:number,rain:number,
  ) {
    const materials=maps!;
    let covered=(1-wet)*(1-verge);
    if(covered>.015) sampleLayer(materials[0],x,z,footprint,a);
    else {covered=0;a.fill(0);}
    if(wet>.015) {
      sampleLayer(materials[1],x,z,footprint,b);
      covered+=wet;
      for(let i=0;i<a.length;i++) a[i]=mix(a[i],b[i],wet/covered);
    }
    const growth=(1-wet)*verge;
    if(growth>.015) {
      sampleLayer(materials[2],x,z,footprint,b);
      covered+=growth;
      for(let i=0;i<a.length;i++) a[i]=mix(a[i],b[i],growth/covered);
    }
    output.red=a[0];output.green=a[1];output.blue=a[2];
    const nx=(a[3]/127.5-1)*.79,nz=-(a[4]/127.5-1)*.79;
    const ny=Math.sqrt(Math.max(.05,1-nx*nx-nz*nz));
    output.relief=Math.max(0, nx*lx+ny*ly+nz*lz)-ly;
    const roughness=clamp(a[5]/255-rain*.24-wet*.13,.19,.98);
    const highlight=Math.max(0,nx*hx+ny*hy+nz*hz);
    const gloss=1-roughness;
    output.sheen=highlight**(7+gloss*77)*gloss*gloss;
    return output;
  }
  return {sample,get ready(){return maps!==undefined;}};
}
