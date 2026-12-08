import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import type { createCompanionScene } from './companion-scene';
import './companion.css';

const home = [
  { id: 'top', label: 'the entrance' },
  { id: 'work', label: 'Work' },
  { id: 'hydrapath', label: 'HydraPath' },
  { id: 'shadow', label: 'Shadow' },
  { id: 'recognition', label: 'Recognition' },
  { id: 'research', label: 'Research' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];
const caseStudy = [
  { id: 'main', label: 'the case study' },
  { id: 'case-notes', label: 'the project notes' },
  { id: 'contact', label: 'Contact' },
];
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (a: number, b: number, t: number) => a + (b-a)*t;
const landing = (t: number) => t*t*(3-2*t);
type Stage = Awaited<ReturnType<typeof createCompanionScene>>;

export default function Companion({ moving, onCase }: { moving: boolean; onCase: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const engine = useRef<Stage | null>(null);
  const enabled = useRef(moving);
  const wake = useRef<() => void>(() => {});
  const stops = onCase ? caseStudy : home;
  const [next, setNext] = useState(stops[1]);

  useEffect(() => {
    enabled.current = moving;
    wake.current();
  }, [moving]);

  useEffect(() => {
    const element = stage.current!;
    const screen = viewport.current!;
    const controller = new AbortController();
    const { signal } = controller;
    document.documentElement.classList.add('companion-live');
    let frame = 0;
    let destination = '', layout = '';
    let at = -1, rendered = -Infinity, updateAt = -Infinity;
    let x = 0, floor = 0, size = 0, lastScroll = scrollY;
    let speed = 0, facing = -.18, headX = 0, headY = 0, stride = 0;
    let lastDirection = 1, arrived = -Infinity, gestured = -Infinity, lastWalk = -Infinity;
    let start = 0;
    let width = 0, height = 0, rail = 0;
    let landmarks: { index: number; top: number }[] = [];
    let started = false;
    let pointer: { x: number; y: number } | null = null;

    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    }
    wake.current = schedule;

    function measure() {
      width = document.documentElement.clientWidth;
      height = document.documentElement.clientHeight;
      rail = parseFloat(getComputedStyle(element).width);
      landmarks = stops.flatMap(({ id }, index) => {
        const stop = document.getElementById(id);
        return stop ? [{ index, top: stop.getBoundingClientRect().top + scrollY }] : [];
      });
      schedule();
    }

    function track(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    }

    function forget() { pointer = null; schedule(); }

    function tick(now: number) {
      frame = 0;
      if (!landmarks.length || document.hidden) return;
      if (start === 0) start = now;
      const dt = clamp((now - updateAt) / 1000, .001, .05);
      updateAt = now;
      const travel = scrollY - lastScroll;
      lastScroll = scrollY;
      if (Math.abs(travel) > .7) {
        lastWalk = now;
        lastDirection = Math.sign(travel);
      }

      if (!started && (onCase || (landmarks[1] && scrollY + height*.88 >= landmarks[1].top))) {
        started = true;
        void startScene();
      }
      const position = scrollY + height*.31;
      const bottom = scrollY + height >= document.documentElement.scrollHeight - 3;
      const index = bottom ? landmarks.length-1 : Math.max(0, landmarks.findLastIndex(l => l.top <= position));
      const chapter = landmarks[index];
      element.hidden = !onCase && chapter.index === 0;
      if (element.hidden) {
        at = -1;
        size = 0;
        return;
      }
      const following = landmarks[index+1];
      const progress = following ? landing(clamp((position-chapter.top)/(following.top-chapter.top))) : 1;
      if (at !== chapter.index) {
        at = chapter.index;
        arrived = now;
        element.dataset.chapter = stops[at].id;
      }
      const nextStop = following ? stops[following.index] : onCase ? { id: '/#work', label: 'Work' } : home[0];
      if (destination !== nextStop.id) {
        destination = nextStop.id;
        setNext(nextStop);
      }
      const mobile = width <= 720;
      const targetX = width - rail * (.47 + Math.sin((at+progress)*1.92) * .117);
      const targetFloor = height*(.75+.084*Math.sin((at+progress)*1.37));
      const targetSize = mobile ? 101 : Math.min(186, rail*1.41);
      const active = enabled.current;
      const smooth = size && active ? 1-Math.exp(-dt*9) : 1;
      x = mix(x, targetX, smooth);
      floor = mix(floor, targetFloor, smooth);
      size = mix(size, targetSize, smooth);
      const targetSpeed = active ? clamp(Math.abs(travel)/Math.max(dt, .01)/355) : 0;
      speed = mix(speed, targetSpeed, 1 - Math.exp(-dt*10));
      if (!active) speed = 0;
      stride += Math.min(8, speed*7.7)*dt;
      let turn = speed > .15 ? .88*lastDirection : -.21 + .10*Math.sin(at*1.9);
      if (pointer && speed < .15) turn += clamp((pointer.x-x)/1250, -.16, .13);
      facing = active ? mix(facing, turn, 1-Math.exp(-dt*8)) : -.12;
      headX = active && pointer ? mix(headX, clamp((pointer.x-x)/550, -.35, .35), .09) : mix(headX, 0, .13);
      headY = active && pointer ? mix(headY, clamp((pointer.y-(floor-size*.62))/560, -.19,.25), .09) : mix(headY, 0, .13);
      const paused = now-lastWalk > 130;
      const poseAge = (now - Math.max(arrived, lastWalk + 105, gestured)) / 1000;
      const expression = active && paused && poseAge >= 0 ? landing(clamp(poseAge/.28))*(1-landing(clamp((poseAge-.78)/.44))) : 0;
      const greeting = at <= 1 || stops[at].id === 'contact' ? expression : 0;
      const point = expression - greeting;
      const walking = String(active && !paused);
      if (element.dataset.walking !== walking) element.dataset.walking = walking;
      const transform = `${x.toFixed(1)} ${floor.toFixed(1)} ${(size/300).toFixed(4)}`;
      if (layout !== transform) {
        layout = transform;
        element.style.setProperty('--walk-x', x.toFixed(1)+'px');
        element.style.setProperty('--walk-y', floor.toFixed(1)+'px');
        element.style.setProperty('--walk-scale', (size/300).toFixed(4));
      }
      if (engine.current && (now-rendered >= (engine.current.kind === 'webgl' ? 32 : (mobile ? 74 : 52)) || !active)) {
        rendered = now;
        engine.current.render({
          time: active ? (now-start)/1000 : 0, stride: active ? stride : 0, walk: speed,
          facing, glanceX: active ? headX : 0, glanceY: active ? headY : 0, greeting, point,
        }, false);
      }
      if (active && (engine.current || !paused || Math.abs(x-targetX) > .25)) schedule();
    }

    async function startScene(software = false) {
      try {
        const { createCompanionScene } = await import('./companion-scene');
        if (signal.aborted) return;
        const scene = await createCompanionScene(screen, signal, software);
        if (signal.aborted) { scene.dispose(); return; }
        engine.current = scene;
        element.dataset.renderer = scene.kind;
        scene.canvas.addEventListener('webglcontextlost', () => {
          scene.dispose();
          engine.current = null;
          element.dataset.renderer = 'still';
          void startScene(true);
        }, { once: true, signal });
        schedule();
      } catch {
        if (!signal.aborted) element.dataset.renderer = 'still';
      }
    }

    function greet() { gestured = performance.now(); schedule(); }

    const resize = new ResizeObserver(measure);
    resize.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true, signal });
    window.addEventListener('resize', measure, { passive: true, signal });
    window.addEventListener('pointermove', track, { passive: true, signal });
    document.addEventListener('pointerleave', forget, { signal });
    document.addEventListener('visibilitychange', schedule, { signal });
    element.addEventListener('pointerenter', greet, { signal });
    element.addEventListener('focusin', greet, { signal });
    measure();
    return () => {
      controller.abort();
      resize.disconnect();
      cancelAnimationFrame(frame);
      engine.current?.dispose();
      engine.current = null;
      document.documentElement.classList.remove('companion-live');
    };
  }, [onCase, stops]);

  const back = next.id === 'top';
  const label = back ? 'Return to the entrance' : 'Walk to ' + next.label;
  const link: ComponentProps<'a'> = {
    href: next.id.startsWith('/') ? next.id : '#' + next.id,
    'aria-label': label,
  };
  return <div ref={stage} className="companion" data-renderer="still" hidden={!onCase}>
    <div className="companion-stage">
      <div className="companion-footprint" aria-hidden="true"/>
      <div className="companion-view" ref={viewport} aria-hidden="true">
        <img src="/media/companion-still.webp" width="384" height="384" loading="lazy" alt=""/>
      </div>
      <a className="companion-target" {...link}>
        <span className="companion-label">{label}</span>
      </a>
    </div>
  </div>;
}
