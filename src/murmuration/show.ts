import { PerspectiveCamera, Vector3 } from 'three';
import { drawAtmosphere } from './atmosphere';
import { canvasBirds, webGLBirds, type BirdView } from './bird-view';
import { clamp, createFlock, ease, mix } from './flock';

function mark(canvas: HTMLCanvasElement) {
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

export function mountMurmuration(section: HTMLElement, host: HTMLElement, initiallyMoving: boolean) {
  const stage = host.parentElement!;
  const controller = new AbortController();
  const { signal } = controller;
  const ground = mark(document.createElement('canvas'));
  const atmosphere = drawAtmosphere(ground);
  if (!atmosphere) return;
  const small = matchMedia('(max-width: 720px)').matches;
  let surface = mark(document.createElement('canvas'));
  const gl = surface.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  const flock = createFlock(gl ? (small ? 1460 : 2780) : (small ? 760 : 1480));
  let birds: BirdView;
  if (gl) {
    try { birds = webGLBirds(surface, flock, gl); }
    catch {
      surface = mark(document.createElement('canvas'));
      birds = canvasBirds(surface, flock);
    }
  } else birds = canvasBirds(surface, flock);
  host.replaceChildren(ground, surface);

  const camera = new PerspectiveCamera(43, 1, .15, 450);
  const target = new Vector3();
  const probe = new Vector3();
  const viewPointer = { x:0, y:0 };
  let frame = 0, last = 0, acc = 0, time = 0, progress = 0;
  let width = 0, height = 0, pixelRatio = 0, journey = 1;
  let top = 0, visible = false, moving = initiallyMoving;
  let dirty = true, renderAt = 0, inputCount = 0;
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
      camera.fov = width < 720 ? 48 : 42;
      camera.aspect = width/height;
      camera.updateProjectionMatrix();
      atmosphere?.resize(width,height,pixelRatio);
      birds.resize(width,height,pixelRatio);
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
    visible = scroll < journey+height && scroll > -window.innerHeight;
    schedule();
  }

  function setCamera(u: number) {
    const mobile = width < 720;
    const fly = ease(u);
    camera.position.set(
      mix(-3,10.4,fly)+viewPointer.x*.61,
      mix(3.7,13.6,fly)+viewPointer.y*.23,
      mix(mobile ? 72 : 32,mobile ? 20 : -3.5,fly),
    );
    target.set(
      mix(mobile ? 3.7 : -1.7,mobile ? 7.1 : 3.2,fly)+viewPointer.x*.85,
      mix(9.2,16.3,fly)+viewPointer.y*.35,
      -53,
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  function paint(now: number) {
    frame = 0;
    if (!visible || document.hidden || signal.aborted) return;
    const delta = last ? clamp((now-last)/1000, 0, .073) : 1/60;
    last = now;
    const next = moving ? clamp((scrollY-top)/journey) : 0;
    progress = moving && !dirty ? mix(progress,next,1-Math.exp(-delta*7)) : next;
    if (moving) {
      acc += delta;
      while (acc >= 1/32) {
        flock.step(1/32);
        time += 1/32;
        acc -= 1/32;
      }
    }
    if (dirty || now >= renderAt) {
      setCamera(progress);
      atmosphere?.draw(camera,time,progress);
      birds.paint(camera,time);
      host.dataset.renderer = birds.kind;
      const phase = progress < .16 ? 'distant' : progress < .64 ? 'ascending' : 'close';
      if (host.dataset.view !== phase) host.dataset.view = phase;
      renderAt = now+(birds.kind==='canvas' ? 30 : 12);
      dirty = false;
    }
    if (moving) schedule();
  }

  function wake(
    x = width*.55,
    y = height*.39,
    force = false,
  ) {
    if (!moving) return;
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
    if (hit >= 0) flock.stir(positions[hit],positions[hit+1],positions[hit+2]);
    else if (force) flock.stir();
    else return;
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
      if (!enabled) viewPointer.x=viewPointer.y=0;
      dirty=true;
      schedule();
    },
    stir: () => wake(undefined,undefined,true),
    dispose() {
      controller.abort();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      birds.dispose();
      host.replaceChildren();
      delete host.dataset.renderer;
    },
  };
}
