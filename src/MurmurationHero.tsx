import { useEffect, useRef } from 'react';
import type { mountMurmuration } from './murmuration/show';
import './murmuration-hero.css';

export default function MurmurationHero({ moving }: { moving: boolean }) {
  const section = useRef<HTMLElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountMurmuration>>(undefined);
  const motion = useRef(moving);

  useEffect(() => {
    motion.current = moving;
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
        if (!abandoned) scene.current = mountMurmuration(hero,host,motion.current);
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
        <h1>Ashidu Dissanayake</h1>
        <div className="murmuration-controls">
          {moving && <button type="button" className="murmuration-stir" onClick={() => scene.current?.stir()}>
            Stir the flock
          </button>}
          <a href="#work" className="murmuration-work">Selected work</a>
        </div>
      </div>
      {moving && <p className="murmuration-cue"><span aria-hidden="true"/>Scroll to fly closer</p>}
    </div>
  </section>;
}
