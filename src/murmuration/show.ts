import { PerspectiveCamera, Vector3 } from 'three';
import { drawAtmosphere } from './atmosphere';
import type { Conditions } from './conditions';
import { canvasBirds, webGLBirds, type BirdView } from './bird-view';
import { clamp, createFlock } from './flock';

function surface() {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  return canvas;
}

export function mountMurmuration(section:HTMLElement,host:HTMLElement,initiallyMoving:boolean,initialWeather:Conditions) {
  const controller=new AbortController();
  const {signal}=controller;
  const compact=matchMedia('(max-width: 720px)').matches;
  const land=surface(),falling=surface();
  let birdCanvas=surface();
  const gl=birdCanvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  const flock=createFlock(gl?(compact?1380:2760):(compact?920:1760));
  const environment=drawAtmosphere(land,falling,compact,initialWeather,flock,()=>{dirty=true;schedule();});
  if(!environment) return;
  const atmosphere=environment;
  let birds:BirdView;
  if(gl) {
    try { birds=webGLBirds(birdCanvas,flock,gl); }
    catch {
      birdCanvas=surface();
      birds=canvasBirds(birdCanvas,flock);
    }
  } else birds=canvasBirds(birdCanvas,flock);
  host.replaceChildren(land,birdCanvas,falling);

  const camera=new PerspectiveCamera(40,1,.15,450);
  const target=new Vector3(),probe=new Vector3();
  let frame=0,last=0,acc=0,time=0;
  let width=0,height=0,pixelRatio=0;
  let visible=false,moving=initiallyMoving,dirty=true,renderAt=0,stirCount=0,waterCount=0;
  let down:{x:number;y:number;id:number}|undefined;

  function schedule() {
    if(!frame&&!document.hidden&&visible) frame=requestAnimationFrame(paint);
  }

  function measure(force=false) {
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
    const ratio=Math.min(devicePixelRatio,w<720?1.15:1.42);
    if(!force&&w===width&&h===height&&ratio===pixelRatio) return;
    width=w;height=h;pixelRatio=ratio;
    const narrow=width<720;
    camera.fov=narrow?50:40;
    camera.aspect=width/height;
    camera.position.set(-4.8,1.52,narrow?64:59);
    const yaw=narrow?.038:.024,pitch=narrow?.075:.064;
    target.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(target.add(camera.position));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    atmosphere.resize(width,height,pixelRatio);
    birds.resize(width,height,pixelRatio);
    dirty=true;
    schedule();
  }

  function paint(now:number) {
    frame=0;
    if(!visible||document.hidden||signal.aborted) return;
    const delta=last?clamp((now-last)/1000,0,.085):1/60;
    last=now;
    if(moving) {
      acc+=delta;
      while(acc>=1/32) {
        const {breeze,gusts,windX,windZ}=atmosphere.weather;
        flock.step(1/32,windX*breeze,windZ*breeze,gusts);
        time+=1/32;
        acc-=1/32;
      }
    }
    if(dirty||now>=renderAt) {
      flock.animate(time);
      atmosphere.draw(camera,time,now,moving);
      birds.paint(camera,atmosphere.weather.sun);
      host.dataset.renderer=birds.kind;
      host.dataset.flight=flock.flight;
      renderAt=now+(compact?42:31);
      dirty=false;
    }
    if(moving) schedule();
  }

  function stir(x?:number,y?:number) {
    if(!moving||!host.dataset.renderer) return;
    if(x!==undefined&&y!==undefined) {
      if(atmosphere.touchWater(camera,x,y,time)) {
        host.dataset.waterTouches=String(++waterCount);
        return;
      }
    }
    let best=-1,nearest=Math.pow(Math.max(54,width*.095),2);
    const {positions,total}=flock;
    if(x!==undefined&&y!==undefined) {
      for(let i=0;i<total;i++) {
        probe.fromArray(positions,i*3).project(camera);
        if(probe.z< -1||probe.z>1) continue;
        const dx=width*(.5+probe.x*.5)-x,dy=height*(.5-probe.y*.5)-y,d=dx*dx+dy*dy;
        if(d<nearest) {nearest=d;best=i*3;}
      }
    }
    if(best>=0?flock.stir(positions[best],positions[best+1],positions[best+2]):flock.stir()) {
      host.dataset.gestures=String(++stirCount);
    }
  }

  host.addEventListener('pointerdown',event=>{
    if(event.isPrimary&&event.button===0) down={x:event.clientX,y:event.clientY,id:event.pointerId};
  },{signal,passive:true});
  host.addEventListener('pointerup',event=>{
    if(!down||event.pointerId!==down.id) return;
    const deliberate=Math.hypot(down.x-event.clientX,down.y-event.clientY)<9;
    down=undefined;
    if(!deliberate) return;
    const rect=host.getBoundingClientRect();
    const x=event.clientX-rect.left,y=event.clientY-rect.top;
    if(x>=0&&x<=width&&y>=0&&y<=height) stir(x,y);
  },{signal,passive:true});
  host.addEventListener('pointercancel',()=>{down=undefined;},{signal});
  host.addEventListener('pointerleave',()=>{down=undefined;},{signal});
  document.addEventListener('visibilitychange',()=>{last=0;schedule();},{signal});
  birdCanvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    birds.dispose();
    const previous=birdCanvas;
    birdCanvas=surface();
    birds=canvasBirds(birdCanvas,flock);
    host.replaceChild(birdCanvas,previous);
    measure(true);
  },{once:true,signal});

  const viewportObserver=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    last=0;
    dirty=true;
    schedule();
  });
  viewportObserver.observe(section);
  const sizeObserver=new ResizeObserver(()=>measure());
  sizeObserver.observe(host);
  measure();

  return {
    setMotion(enabled:boolean) {
      moving=enabled;
      last=0;
      dirty=true;
      schedule();
    },
    setWeather(value:Conditions) {
      atmosphere.setWeather(value);
      dirty=true;
      schedule();
    },
    stir:()=>stir(),
    dispose() {
      controller.abort();
      viewportObserver.disconnect();
      sizeObserver.disconnect();
      cancelAnimationFrame(frame);
      birds.dispose();
      host.replaceChildren();
    },
  };
}
