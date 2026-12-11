import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Conditions } from './murmuration/conditions';
import type { mountMurmuration } from './murmuration/show';
import { acceptSwipe, acceptWheel, approachDuration, chooseEntrance, type EntrancePlan } from './murmuration/entrance-plan';
import './murmuration-hero.css';
import './entrance.css';

type Transition = {
  phase:'rush'|'intro'|'settling';
  plan:EntrancePlan;
  still:boolean;
  keyboard:boolean;
  start:number;
};

const readingTime=4850;
const fadeTime=620;
const previousChapter='portfolio.entrance.chapter';

export default function MurmurationHero({moving,weather}:{moving:boolean;weather:Conditions}) {
  const section=useRef<HTMLElement>(null);
  const canvasHost=useRef<HTMLDivElement>(null);
  const scene=useRef<ReturnType<typeof mountMurmuration>>(undefined);
  const current=useRef({moving,weather});
  const active=useRef<Transition|null>(null);
  const done=useRef(false);
  const timer=useRef(0);
  const title=useRef<HTMLHeadingElement>(null);
  const continueButton=useRef<HTMLButtonElement>(null);
  const cover=useRef<HTMLDivElement>(null);
  const [transition,setTransition]=useState<Transition|null>(null);

  function change(value:Transition|null) {
    active.current=value;
    setTransition(value);
  }

  function finish() {
    const running=active.current;
    if(!running||running.phase==='settling') return;
    window.clearTimeout(timer.current);
    const hero=section.current;
    scene.current?.endEntrance();
    done.current=true;
    document.documentElement.classList.remove('entrance-locked');
    if(hero) window.scrollTo({top:window.scrollY+hero.getBoundingClientRect().bottom,behavior:'instant'});
    const fade=running.phase==='intro'&&!running.still;
    change(fade?{...running,phase:'settling'}:null);
    timer.current=window.setTimeout(()=>{
      change(null);
      document.getElementById('main')?.focus({preventScroll:true});
    },fade?fadeTime:0);
  }

  function reveal(running:Transition) {
    scene.current?.endEntrance();
    change({...running,phase:'intro'});
    if(!running.keyboard) timer.current=window.setTimeout(()=>{
      if(!continueButton.current?.matches(':focus')) finish();
    },readingTime);
  }

  function start(keyboard=false) {
    if(done.current||active.current) return;
    const host=canvasHost.current;
    const intent=host?.dataset.gestures?'flock':host?.dataset.waterTouches?'water':'watch';
    let previous:string|null=null;
    try {previous=sessionStorage.getItem(previousChapter);} catch { /* A private session may disable storage. */ }
    const plan=chooseEntrance(intent,previous);
    try {sessionStorage.setItem(previousChapter,plan.intro.id);} catch { /* Use the current choice for this visit. */ }
    const running:Transition={phase:'rush',plan,still:!current.current.moving,keyboard,start:performance.now()};
    document.documentElement.classList.add('entrance-locked');
    window.scrollTo({top:0,behavior:'instant'});
    if(running.still) {
      reveal(running);
    } else {
      change(running);
      scene.current?.beginEntrance(plan,running.start);
      timer.current=window.setTimeout(()=>reveal(running),approachDuration);
    }
  }

  useEffect(()=>{
    current.current={moving,weather};
    scene.current?.setWeather(weather);
    scene.current?.setMotion(moving);
    if(!moving&&active.current?.phase==='rush') {
      window.clearTimeout(timer.current);
      reveal({...active.current,still:true});
    }
  },[moving,weather]);

  useEffect(()=>{
    const hero=section.current,host=canvasHost.current;
    if(!hero||!host) return;
    let gone=false;
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting) return;
      observer.disconnect();
      void import('./murmuration/show').then(({mountMurmuration})=>{
        if(gone) return;
        scene.current=mountMurmuration(hero,host,current.current.moving,current.current.weather);
        const running=active.current;
        if(running?.phase==='rush') scene.current?.beginEntrance(running.plan,running.start);
      }).catch(()=>{ /* The introduction and portfolio can run without the lake renderer. */ });
    });
    observer.observe(hero);

    const controller=new AbortController();
    const {signal}=controller;
    let touch:{x:number;y:number}|undefined;
    let wheelDistance=0,lastWheel=0;
    const atOpening=()=>!done.current&&window.scrollY<9&&(!location.hash||location.hash==='#top');

    window.addEventListener('wheel',event=>{
      if(event.ctrlKey||event.metaKey) return;
      if(active.current) {
        const card=cover.current;
        const readsInPlace=active.current.phase==='intro'&&card&&card.scrollHeight>card.clientHeight;
        if(!readsInPlace) event.preventDefault();
        return;
      }
      if(!atOpening()||!acceptWheel(event.deltaX,event.deltaY,event.shiftKey||event.altKey)) return;
      event.preventDefault();
      if(event.timeStamp-lastWheel>240) wheelDistance=0;
      lastWheel=event.timeStamp;
      wheelDistance+=event.deltaY*(event.deltaMode===0?1:24);
      if(wheelDistance>=10) start();
    },{passive:false,signal});

    hero.addEventListener('touchstart',event=>{
      const finger=event.touches[0];
      touch=atOpening()&&event.touches.length===1?{x:finger.clientX,y:finger.clientY}:undefined;
    },{passive:true,signal});
    hero.addEventListener('touchmove',event=>{
      if(!touch||event.touches.length!==1||!atOpening()||active.current) return;
      const finger=event.touches[0];
      if(!acceptSwipe(finger.clientX-touch.x,touch.y-finger.clientY)) return;
      touch=undefined;
      event.preventDefault();
      start();
    },{passive:false,signal});
    hero.addEventListener('touchcancel',()=>{touch=undefined;},{signal});
    hero.addEventListener('touchend',()=>{touch=undefined;},{signal});

    window.addEventListener('keydown',event=>{
      if(active.current) {
        if(event.key==='Escape') {event.preventDefault();finish();}
        else if(event.key==='Tab'&&active.current.phase==='intro') {
          event.preventDefault();
          continueButton.current?.focus();
        }
        return;
      }
      const input=event.target instanceof Element&&event.target.closest('a,button,input,textarea,select,[contenteditable]');
      if(input||!atOpening()||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey) return;
      if(['ArrowDown','PageDown',' '].includes(event.key)) {event.preventDefault();start(true);}
    },{signal});

    return ()=>{
      gone=true;
      observer.disconnect();
      controller.abort();
      window.clearTimeout(timer.current);
      document.documentElement.classList.remove('entrance-locked');
      scene.current?.dispose();
      scene.current=undefined;
    };
  },[]);

  useEffect(()=>{
    if(transition?.phase==='intro') title.current?.focus({preventScroll:true});
  },[transition]);

  return <>
    <section id="top" ref={section} className="hero" data-entrance={done.current?'seen':'waiting'} aria-label="Starlings over a lake">
      <div className="murmuration-field" ref={canvasHost} aria-hidden="true"/>
      {moving && <button className="scene-keyboard-action" type="button" aria-label="Disturb the flock" onClick={()=>scene.current?.stir()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M3 8c4 0 7 1 9 5 2-4 5-5 9-5M7 17l2 2m6 0 2-2" strokeLinecap="round"/>
        </svg>
      </button>}
      {!done.current&&!transition&&<button className="scene-keyboard-action scene-enter-action" type="button" onClick={()=>start(true)}>Enter the portfolio</button>}
    </section>
    {transition&&createPortal(
      <div ref={cover} className="entrance-cover" data-phase={transition.phase} data-chapter={transition.plan.intro.id}
        data-still={transition.still||undefined} aria-hidden={transition.phase!=='intro'}>
        <div className="entrance-wash" aria-hidden="true"/>
        {transition.phase!=='rush'&&<section className="entrance-card" role="dialog" aria-modal="true" aria-labelledby="entrance-name">
          <div className="entrance-lead">
            <h2 id="entrance-name" ref={title} tabIndex={-1}><span>Ashidu</span><span>Dissanayake</span></h2>
            <p className="entrance-role">{transition.plan.intro.headline}</p>
          </div>
          <div className="entrance-detail">
            <p>{transition.plan.intro.description}</p>
            <p>{transition.plan.intro.detail}</p>
            <button type="button" ref={continueButton} onClick={finish}>Continue to portfolio</button>
          </div>
        </section>}
      </div>,document.body
    )}
  </>;
}
