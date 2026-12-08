import { useEffect, useRef } from 'react';
import type { mountMurmuration } from './murmuration/show';
import './murmuration-hero.css';

export default function MurmurationHero({ moving }: { moving: boolean }) {
  const section = useRef<HTMLElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountMurmuration>>(undefined);
  const motion = useRef(moving);
  const greetingRequested = useRef(false);

  useEffect(() => {
    motion.current = moving;
    if (!moving) greetingRequested.current = false;
    scene.current?.setMotion(moving);
  }, [moving]);

  useEffect(() => {
    const hero = section.current;
    const host = canvasHost.current;
    if (!hero || !host) return;

    // Deep links can bypass the opening without allocating a graphics context.
    let abandoned = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void import('./murmuration/show').then(({ mountMurmuration }) => {
        if (abandoned) return;
        scene.current = mountMurmuration(hero,host,motion.current);
        if (greetingRequested.current) scene.current?.greet();
      }).catch(() => { /* The title and portfolio links are always present. */ });
    });
    observer.observe(hero);
    return () => {
      abandoned=true;
      observer.disconnect();
      scene.current?.dispose();
      scene.current=undefined;
    };
  }, []);

  return <section id="top" ref={section} className="hero" data-motion={moving ? 'on' : 'off'}>
    <div className="murmuration-stage">
      <div className="murmuration-field" ref={canvasHost} aria-hidden="true"/>
      <div className="murmuration-vignette" aria-hidden="true"/>
      <div className="murmuration-credit">
        <div className="murmuration-identity">
          <h1>Ashidu Dissanayake</h1>
          <a href="#work" className="murmuration-work">Selected work</a>
        </div>
        {moving && <div className="murmuration-controls">
          <button type="button" className="murmuration-greet" onClick={() => {
            if (scene.current) scene.current.greet();
            else greetingRequested.current = true;
          }}>
            Say hello
          </button>
          <p className="murmuration-cue"><span aria-hidden="true"/>Scroll to follow</p>
        </div>}
      </div>
    </div>
  </section>;
}
