import { useEffect, useRef } from 'react';
import type { Conditions } from './murmuration/conditions';
import type { mountMurmuration } from './murmuration/show';
import './murmuration-hero.css';

export default function MurmurationHero({ moving,weather }: { moving:boolean;weather:Conditions }) {
  const section=useRef<HTMLElement>(null);
  const canvasHost=useRef<HTMLDivElement>(null);
  const scene=useRef<ReturnType<typeof mountMurmuration>>(undefined);
  const current=useRef({moving,weather});

  useEffect(()=>{
    current.current={moving,weather};
    scene.current?.setWeather(weather);
    scene.current?.setMotion(moving);
  },[moving,weather]);

  useEffect(()=>{
    const hero=section.current,host=canvasHost.current;
    if(!hero||!host) return;
    let gone=false;
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting) return;
      observer.disconnect();
      void import('./murmuration/show').then(({mountMurmuration})=>{
        if(!gone) scene.current=mountMurmuration(hero,host,current.current.moving,current.current.weather);
      }).catch(()=>{ /* The rest of the page remains available. */ });
    });
    observer.observe(hero);
    return ()=>{gone=true;observer.disconnect();scene.current?.dispose();scene.current=undefined;};
  },[]);

  return <section id="top" ref={section} className="hero" aria-label="Starlings over a lake">
    <div className="murmuration-field" ref={canvasHost} aria-hidden="true"/>
    {moving && <button className="scene-keyboard-action" type="button" aria-label="Disturb the flock" onClick={()=>scene.current?.stir()}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M3 8c4 0 7 1 9 5 2-4 5-5 9-5M7 17l2 2m6 0 2-2" strokeLinecap="round"/>
      </svg>
    </button>}
  </section>;
}
