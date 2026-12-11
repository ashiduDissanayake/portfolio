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
    {moving && <button className="scene-keyboard-action" type="button" onClick={()=>scene.current?.stir()}>Disturb the flock</button>}
  </section>;
}
