import { CatmullRomCurve3, PerspectiveCamera, Vector3 } from 'three';
import { drawAtmosphere } from './atmosphere';
import { makeCanopy } from './canopy';
import type { Conditions } from './conditions';
import { canvasBirds, webGLBirds, type BirdView } from './bird-view';
import { clamp, createFlock, ease, mix } from './flock';
import { helloTargets } from './greeting';

function mark(canvas: HTMLCanvasElement) {
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

export function mountMurmuration(section: HTMLElement, host: HTMLElement, initiallyMoving: boolean, initialWeather: Conditions, enter: boolean) {
  const stage = host.parentElement!;
  const controller = new AbortController();
  const { signal } = controller;
  const small = matchMedia('(max-width: 720px)').matches;
  const ground = mark(document.createElement('canvas'));
  const falling = mark(document.createElement('canvas'));
  const branches = mark(document.createElement('canvas'));
  const environment = drawAtmosphere(ground,falling,small,initialWeather);
  const canopy = makeCanopy(branches,small);
  if (!environment) return;
  const atmosphere=environment;
  let surface = mark(document.createElement('canvas'));
  const gl = surface.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  const flock = createFlock(gl ? (small ? 2400 : 5600) : (small ? 1340 : 2950));
  let birds: BirdView;
  if (gl) {
    try { birds = webGLBirds(surface, flock, gl); }
    catch {
      surface = mark(document.createElement('canvas'));
      birds = canvasBirds(surface, flock);
    }
  } else birds = canvasBirds(surface, flock);
  host.replaceChildren(ground,surface,falling,branches);

  const camera = new PerspectiveCamera(40,1,.15,450);
  const arc = new CatmullRomCurve3([
    new Vector3(-4.8,1.52,59),
    new Vector3(-10.8,6.2,27),
    new Vector3(-4.3,13.2,-11.9),
    new Vector3(4.1,17.7,-39.6),
  ]);
  const target = new Vector3();
  const probe = new Vector3();
  const viewPointer = { x:0, y:0 };
  let frame = 0, last = 0, acc = 0, time = 0, progress = 0;
  let width = 0, height = 0, pixelRatio = 0, journey = 1;
  let top = 0, visible = false, moving = initiallyMoving;
  let dirty = true, renderAt = 0, inputCount = 0;
  let greetingScroll = 0;
  let waterInputs=0;
  let opening = enter && initiallyMoving && canopy ? 0 : 1;
  let enteredAt:number|undefined;
  let ambientAt = 0;
  if(opening<1) section.dataset.entrance='closing';
  let down: { x: number; y: number; id: number } | undefined;

  function schedule() {
    if (!frame && !document.hidden && visible) frame = requestAnimationFrame(paint);
  }

  function measure(force = false) {
    const nextWidth = Math.max(1,stage.clientWidth);
    const nextHeight = Math.max(1,stage.clientHeight);
    const nextRatio = Math.min(devicePixelRatio, nextWidth < 720 ? 1.15 : 1.42);
    const rect = section.getBoundingClientRect();
    top = rect.top+scrollY;
    journey = Math.max(1,rect.height-nextHeight);
    visible = rect.bottom > 0 && rect.top < window.innerHeight;
    const sizeChanged = nextWidth !== width || nextHeight !== height || nextRatio !== pixelRatio;
    if (force || sizeChanged) {
      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextRatio;
      camera.fov = width < 720 ? 50 : 40;
      camera.aspect = width/height;
      camera.updateProjectionMatrix();
      atmosphere?.resize(width,height,pixelRatio);
      birds.resize(width,height,pixelRatio);
      canopy?.resize(width,height,pixelRatio);
      if (visible && !document.hidden) {
        cancelAnimationFrame(frame);
        dirty = true;
        paint(performance.now());
        return;
      }
    }
    dirty = true;
    schedule();
  }

  function catchScroll() {
    const scroll = scrollY-top;
    if (scroll>32 && opening<1) finishEntrance();
    visible = scroll < journey+height && scroll > -window.innerHeight;
    schedule();
  }

  function setCamera(u: number) {
    const mobile = width < 720;
    const fly = ease(u);
    arc.getPoint(fly,camera.position);
    camera.position.x += viewPointer.x*.64;
    camera.position.y += viewPointer.y*.22;
    camera.position.z += (1-opening)*4.2;
    if (mobile) camera.position.z += mix(17,6,fly);
    target.set(
      mix(mobile ? flock.center.x*.83 : -2.2,flock.center.x*.63,fly)+viewPointer.x*.85,
      mix(9.5,flock.center.y+.75,fly)+viewPointer.y*.31,
      mix(-61,flock.center.z-7,fly),
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  function paint(now: number) {
    frame = 0;
    if (!visible || document.hidden || signal.aborted) return;
    const delta = last ? clamp((now-last)/1000, 0, .073) : 1/60;
    last = now;
    if (opening<1) {
      if(enteredAt===undefined) enteredAt=now;
      opening=clamp((now-enteredAt)/2400);
      if(opening===1) finishEntrance();
      else if(opening>.13) section.dataset.entrance='opening';
    }
    const next = moving ? clamp((scrollY-top)/journey) : 0;
    progress = moving && !dirty ? mix(progress,next,1-Math.exp(-delta*7)) : next;
    if (flock.greeting && Math.abs(progress-greetingScroll) > .16) flock.flight();
    if (moving) {
      acc += delta;
      while (acc >= 1/32) {
        const {breeze,gusts,windX,windZ}=atmosphere.weather;
        flock.step(1/32,windX*breeze,windZ*breeze,gusts);
        time += 1/32;
        acc -= 1/32;
      }
    }
    if (dirty || now >= renderAt) {
      setCamera(progress);
      if (dirty || now>=ambientAt) {
        atmosphere.draw(camera,time,progress,now,moving);
        ambientAt=now+(small?48:36);
      }
      birds.paint(camera,time,atmosphere.weather.sun);
      if (!branches.hidden) canopy?.paint(opening,time,atmosphere.weather);
      host.dataset.renderer = birds.kind;
      const phase = progress < .16 ? 'distant' : progress < .64 ? 'ascending' : 'close';
      if (host.dataset.view !== phase) host.dataset.view = phase;
      const greeting = flock.greeting;
      if (greeting) {
        if (host.dataset.greeting !== greeting) host.dataset.greeting = greeting;
      } else if (host.dataset.greeting) delete host.dataset.greeting;
      renderAt = now+(birds.kind==='canvas' ? 30 : 12);
      dirty = false;
    }
    if (moving) schedule();
  }

  function finishEntrance() {
    opening=1;
    branches.hidden=true;
    delete section.dataset.entrance;
    dirty=true;
    schedule();
  }

  function wake(x: number,y: number) {
    if (!moving || opening<1) return;
    if(atmosphere.touchWater(camera,x,y,time)) {
      host.dataset.waterTouches=String(++waterInputs);
      schedule();
      return;
    }
    let hit = -1;
    let min = Math.pow(Math.max(27,width*.033),2);
    const { positions, total } = flock;
    for (let i = 0; i < total; i++) {
      probe.fromArray(positions,i*3).project(camera);
      if (probe.z < -1 || probe.z > 1) continue;
      const dx = width*(.5+probe.x*.5)-x, dy = height*(.5-probe.y*.5)-y;
      const distance = dx*dx+dy*dy;
      if (distance < min) { min=distance; hit=i*3; }
    }
    if (hit < 0) return;
    flock.stir(positions[hit],positions[hit+1],positions[hit+2]);
    host.dataset.gestures = String(++inputCount);
    schedule();
  }

  function onDown(event: PointerEvent) {
    if (event.isPrimary && event.button === 0) down = { x:event.clientX, y:event.clientY, id:event.pointerId };
  }
  function onUp(event: PointerEvent) {
    if (!down || event.pointerId !== down.id) return;
    const click = Math.hypot(down.x-event.clientX,down.y-event.clientY) < 10;
    down = undefined;
    if (!click) return;
    const rect = host.getBoundingClientRect();
    wake(event.clientX-rect.left,event.clientY-rect.top);
  }
  function track(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !moving) return;
    const rect = host.getBoundingClientRect();
    viewPointer.x = (event.clientX-rect.left)/width-.5;
    viewPointer.y = .5-(event.clientY-rect.top)/height;
  }

  branches.hidden=opening>=1;
  surface.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    birds.dispose();
    const old = surface;
    surface = mark(document.createElement('canvas'));
    birds = canvasBirds(surface,flock);
    host.replaceChild(surface,old);
    measure(true);
  }, { once:true, signal });

  host.addEventListener('pointerdown', onDown, { signal, passive:true });
  host.addEventListener('pointerup', onUp, { signal, passive:true });
  host.addEventListener('pointercancel', () => { down=undefined; }, {signal});
  host.addEventListener('pointermove', track, { signal, passive:true });
  host.addEventListener('pointerleave', () => { viewPointer.x=viewPointer.y=0; }, { signal });
  window.addEventListener('scroll',catchScroll,{ signal,passive:true });
  document.addEventListener('visibilitychange',() => { last=0; schedule(); },{signal});
  const sizes = new ResizeObserver(() => measure());
  sizes.observe(section);
  sizes.observe(stage);
  measure();

  return {
    setMotion(enabled: boolean) {
      moving=enabled;
      last=0;
      if (!enabled) {
        viewPointer.x=viewPointer.y=0;
        finishEntrance();
        flock.flight();
      }
      dirty=true;
      schedule();
    },
    setWeather(value:Conditions) {
      atmosphere.setWeather(value);
      dirty=true;
      schedule();
    },
    skipEntrance: finishEntrance,
    greet() {
      if (!moving || flock.greeting) return;
      if (opening<1) finishEntrance();
      greetingScroll=progress;
      flock.greet(helloTargets(camera,flock));
      schedule();
    },
    dispose() {
      controller.abort();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      birds.dispose();
      host.replaceChildren();
      delete host.dataset.renderer;
      delete host.dataset.waterTouches;
      delete section.dataset.entrance;
    },
  };
}
