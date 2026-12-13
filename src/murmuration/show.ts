import { PerspectiveCamera, Vector3 } from 'three';
import { drawAtmosphere } from './atmosphere';
import type { Conditions } from './conditions';
import { canvasBirds, webGLBirds, type BirdView } from './bird-view';
import { clamp, createFlock } from './flock';
import { createFlightDirector } from './director';
import { approachDuration, ramp, type EntrancePlan } from './entrance-plan';
import { createFlightView, followDistance, paintFlightView } from './approach';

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
  const flock=createFlock(gl?(compact?1380:2760):(compact?920:1760),compact?350:920);
  const view=createFlightView(flock);
  const director=createFlightDirector();
  const environment=drawAtmosphere(land,falling,compact,initialWeather,view,()=>{dirty=true;schedule();});
  if(!environment) return;
  const atmosphere=environment;
  let birds:BirdView;
  if(gl) {
    try { birds=webGLBirds(birdCanvas,view,gl); }
    catch {
      birdCanvas=surface();
      birds=canvasBirds(birdCanvas,view);
    }
  } else birds=canvasBirds(birdCanvas,view);
  host.replaceChildren(land,birdCanvas,falling);

  const camera=new PerspectiveCamera(40,1,.15,450);
  const target=new Vector3(),probe=new Vector3();
  let frame=0,last=0,acc=0,time=0;
  let width=0,height=0,pixelRatio=0;
  let visible=false,moving=initiallyMoving,dirty=true,renderAt=0,landAt=0,stirCount=0,waterCount=0;
  let down:{x:number;y:number;id:number}|undefined;
  let hover:{x:number;y:number;at:number;heard:boolean}|undefined;
  let nextGlance=0;
  let approach:{plan:EntrancePlan;target:number;shown:number;start?:number}|undefined;
  host.dataset.birdCount=String(flock.total);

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
    const delta=last?clamp((now-last)/1000,0,.068):1/60;
    last=now;
    if(moving) {
      acc+=delta;
      while(acc>=1/32) {
        const {breeze,gusts,windX,windZ}=atmosphere.weather;
        flock.step(1/32,windX*breeze,windZ*breeze,gusts);
        time+=1/32;
        const cue=!approach&&director.cue(time,!!flock.passage,gusts);
        if(cue) flock.fly(cue);
        acc-=1/32;
      }
      if(approach) approach.shown=followDistance(approach.shown,approach.target,delta);
    }
    if(dirty||now>=renderAt) {
      if(moving&&!approach&&hover&&!hover.heard&&now-hover.at>=360&&now>=nextGlance) {
        const target=nearestBird(hover.x,hover.y,29);
        if(target) {
          flock.acknowledge(flock.positions[target.index],flock.positions[target.index+1],flock.positions[target.index+2]);
          hover.heard=true;
          nextGlance=now+2700;
          host.dataset.response='glance';
        }
      }
      const crossing=approach?.start===undefined?0:ramp(now-approach.start,0,approachDuration);
      if(approach) host.dataset.entranceProgress=approach.shown.toFixed(3);
      flock.animate(time);
      paintFlightView(flock,view,approach?.shown??0,crossing,approach?.plan,compact);
      if(dirty||now>=landAt) {
        const started=performance.now();
        atmosphere.draw(camera,time,now,moving,crossing);
        const cost=performance.now()-started;
        // Water shading can dominate a software frame. Leave time for the
        // birds and wheel input between reflection updates on slower devices.
        landAt=now+clamp(cost*2.45,compact?54:45,150);
      }
      birds.paint(camera,atmosphere.weather.sun);
      host.dataset.renderer=birds.kind;
      host.dataset.flight=flock.flight;
      host.dataset.passage=flock.passage?.pattern??'';
      host.dataset.flightReason=flock.passage?.reason??'';
      renderAt=now+(compact?42:31);
      dirty=false;
    }
    if(moving) schedule();
  }

  function nearestBird(x:number,y:number,range:number) {
    let index=-1,squared=range*range;
    const {positions,total}=flock;
    for(let i=0;i<total;i++) {
      probe.fromArray(positions,i*3).project(camera);
      if(probe.z< -1||probe.z>1||Math.abs(probe.x)>1.04||Math.abs(probe.y)>1.04) continue;
      const dx=width*(.5+probe.x*.5)-x,dy=height*(.5-probe.y*.5)-y,d=dx*dx+dy*dy;
      if(d<squared) {squared=d;index=i*3;}
    }
    return index>=0?{index,squared}:undefined;
  }

  function stir(x?:number,y?:number) {
    if(approach||!moving||!host.dataset.renderer) return;
    let bird=flock.center;
    if(x!==undefined&&y!==undefined) {
      const target=nearestBird(x,y,compact?46:39);
      if((!target||target.squared>13*13)&&atmosphere.touchWater(camera,x,y,time)) {
        host.dataset.waterTouches=String(++waterCount);
        return;
      }
      if(!target) return;
      const {positions}=flock;
      bird={x:positions[target.index],y:positions[target.index+1],z:positions[target.index+2]};
    }
    if(!flock.canStir()) return;
    const reply=director.tap(time,flock.densityAround(bird.x,bird.y,bird.z));
    flock.stir(bird.x,bird.y,bird.z,reply);
    if(hover) hover.heard=true;
    host.dataset.response=reply;
    host.dataset.gestures=String(++stirCount);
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
  host.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||!moving) return;
    const rect=host.getBoundingClientRect();
    const x=event.clientX-rect.left,y=event.clientY-rect.top;
    if(!hover||Math.hypot(x-hover.x,y-hover.y)>9) hover={x,y,at:performance.now(),heard:false};
  },{signal,passive:true});
  host.addEventListener('pointerleave',()=>{down=undefined;hover=undefined;},{signal});
  document.addEventListener('visibilitychange',()=>{last=0;schedule();},{signal});
  birdCanvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    birds.dispose();
    const previous=birdCanvas;
    birdCanvas=surface();
    birds=canvasBirds(birdCanvas,view);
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

  function approachFor(plan:EntrancePlan) {
    if(!approach) {
      hover=undefined;
      approach={plan,target:0,shown:0};
    }
    return approach;
  }

  return {
    setMotion(enabled:boolean) {
      moving=enabled;
      if(!enabled) hover=undefined;
      last=0;
      dirty=true;
      schedule();
    },
    setWeather(value:Conditions) {
      atmosphere.setWeather(value);
      dirty=true;
      schedule();
    },
    stageEntrance(plan:EntrancePlan,progress:number) {
      if(!moving) return;
      const current=approachFor(plan);
      current.target=progress;
      schedule();
    },
    beginEntrance(plan:EntrancePlan,start:number) {
      if(!moving||approach?.start!==undefined) return;
      const current=approachFor(plan);
      current.start=start;
      current.target=1;
      host.dataset.entranceFlight=plan.intro.route;
      dirty=true;
      schedule();
    },
    endEntrance() {
      approach=undefined;
      delete host.dataset.entranceFlight;
      delete host.dataset.entranceProgress;
      last=0;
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
