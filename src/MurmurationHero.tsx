import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import EntranceFilm from './EntranceFilm';
import EntranceDream, { captureLakeFrame } from './EntranceDream';
import type { Conditions } from './murmuration/conditions';
import type { mountMurmuration } from './murmuration/show';
import {
  acceptSwipe, acceptWheel, chooseEntrance, createEntranceInput, dreamCoverTime, entranceBeats,
  rushDuration, settleDuration, titleOverlap, type EntranceBeat, type EntrancePlan,
} from './murmuration/entrance-plan';
import './murmuration-hero.css';
import './entrance.css';

type Transition = {
  phase:'rush'|'settling'|EntranceBeat;
  plan:EntrancePlan;
  still:boolean;
  manual:boolean;
  start:number;
  exitBeat?:EntranceBeat;
};

const previousChapter='portfolio.entrance.chapter';

export default function MurmurationHero({moving,weather}:{moving:boolean;weather:Conditions}) {
  const section=useRef<HTMLElement>(null);
  const canvasHost=useRef<HTMLDivElement>(null);
  const landscape=useRef<HTMLCanvasElement|undefined>(undefined);
  const scene=useRef<ReturnType<typeof mountMurmuration>>(undefined);
  const current=useRef({moving,weather});
  const staged=useRef<{plan:EntrancePlan;progress:number}|null>(null);
  const active=useRef<Transition|null>(null);
  const done=useRef(false);
  const dialog=useRef<HTMLElement>(null);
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
    const hero=section.current;
    scene.current?.endEntrance();
    scene.current?.setMotion(current.current.moving);
    done.current=true;
    if(running.phase==='rush'||running.still) landscape.current=undefined;
    change(running.phase!=='rush'&&!running.still?{...running,phase:'settling',exitBeat:running.phase}:null);
    document.documentElement.classList.remove('entrance-locked');
    if(hero) window.scrollTo({top:window.scrollY+hero.getBoundingClientRect().bottom,behavior:'instant'});
    document.getElementById('main')?.focus({preventScroll:true});
  }

  function advance() {
    const running=active.current;
    if(!running) return;
    if(running.phase==='rush') {
      scene.current?.setMotion(false);
      scene.current?.endEntrance();
      change({...running,phase:'hello'});
    } else if(running.phase==='hello'&&!running.still) {
      change({...running,phase:'profile'});
    } else if(running.phase==='profile') {
      change({...running,phase:'welcome'});
    } else {
      finish();
    }
  }

  function newPlan() {
    const host=canvasHost.current;
    const intent=host?.dataset.gestures?'flock':host?.dataset.waterTouches?'water':'watch';
    let previous:string|null=null;
    try {previous=sessionStorage.getItem(previousChapter);} catch { /* Storage may be unavailable. */ }
    return chooseEntrance(intent,previous);
  }

  function start(manual=false) {
    if(done.current||active.current) return;
    const plan=staged.current?.plan??newPlan();
    staged.current=null;
    try {sessionStorage.setItem(previousChapter,plan.intro.id);} catch { /* Use this choice for the current visit. */ }
    const still=!current.current.moving;
    landscape.current=still?undefined:captureLakeFrame(canvasHost.current);
    const running:Transition={phase:still?'hello':'rush',plan,still,manual,start:performance.now()};
    document.documentElement.classList.add('entrance-locked');
    window.scrollTo({top:0,behavior:'instant'});
    change(running);
    if(!still) scene.current?.beginEntrance(plan,running.start);
  }

  function stage(input:{progress:number;committed:boolean}) {
    if(!input.progress) return;
    if(input.committed) {
      start();
      return;
    }
    if(staged.current?.progress===input.progress) return;
    const plan=staged.current?.plan??newPlan();
    staged.current={plan,progress:input.progress};
    scene.current?.stageEntrance(plan,input.progress);
  }

  useEffect(()=>{
    if(!transition) return;
    let timer:number|undefined, stopBackground:number|undefined;
    if(transition.phase==='settling') {
      timer=window.setTimeout(()=>{
        landscape.current=undefined;
        change(null);
      },settleDuration);
    } else if(transition.phase==='rush') {
      const elapsed=performance.now()-transition.start;
      stopBackground=window.setTimeout(()=>scene.current?.setMotion(false),Math.max(0,dreamCoverTime-elapsed));
      timer=window.setTimeout(advance,Math.max(0,rushDuration-elapsed));
    } else if(!transition.manual&&!transition.still) {
      const beat=entranceBeats.find(item=>item.id===transition.phase);
      if(beat) timer=window.setTimeout(advance,beat.duration);
    }
    return ()=>{
      window.clearTimeout(timer);
      window.clearTimeout(stopBackground);
    };
  },[transition]);

  useEffect(()=>{
    current.current={moving,weather};
    scene.current?.setWeather(weather);
    const running=active.current;
    scene.current?.setMotion(moving&&(!running||running.phase==='settling'||
      running.phase==='rush'&&performance.now()-running.start<dreamCoverTime));
    if(!moving) {
      scene.current?.endEntrance();
      landscape.current=undefined;
      if(running&&running.phase!=='settling') change({...running,phase:'hello',still:true});
    } else if(!running&&staged.current) {
      scene.current?.stageEntrance(staged.current.plan,staged.current.progress);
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
        if(running?.phase==='rush'&&performance.now()-running.start<dreamCoverTime) {
          scene.current?.beginEntrance(running.plan,running.start);
        } else if(running&&running.phase!=='settling') {
          scene.current?.setMotion(false);
        }
        else if(!running&&staged.current) scene.current?.stageEntrance(staged.current.plan,staged.current.progress);
      }).catch(()=>{ /* The introduction and portfolio still work without a renderer. */ });
    });
    observer.observe(hero);

    const controller=new AbortController();
    const {signal}=controller;
    const input=createEntranceInput();
    let touch:{x:number;y:number;lastY:number;swiping:boolean}|undefined;
    const atOpening=()=>!done.current&&window.scrollY<12&&(!location.hash||location.hash==='#top');

    window.addEventListener('wheel',event=>{
      if(event.ctrlKey||event.metaKey) return;
      if(active.current&&active.current.phase!=='settling') {
        const card=cover.current;
        if(!card||card.scrollHeight<=card.clientHeight) event.preventDefault();
        return;
      }
      if(!atOpening()||!acceptWheel(event.deltaX,event.deltaY,event.shiftKey||event.altKey)) return;
      event.preventDefault();
      const unit=event.deltaMode===1?20:event.deltaMode===2?window.innerHeight:1;
      stage(input.wheel(event.deltaY*unit,performance.now()));
    },{passive:false,signal});

    hero.addEventListener('touchstart',event=>{
      const finger=event.touches[0];
      touch=atOpening()&&!active.current&&event.touches.length===1
        ?{x:finger.clientX,y:finger.clientY,lastY:finger.clientY,swiping:false}:undefined;
      if(touch) input.startSwipe();
    },{passive:true,signal});
    hero.addEventListener('touchmove',event=>{
      if(!touch||event.touches.length!==1||!atOpening()||active.current) return;
      const finger=event.touches[0];
      if(!touch.swiping&&!acceptSwipe(finger.clientX-touch.x,touch.y-finger.clientY)) return;
      touch.swiping=true;
      event.preventDefault();
      const travel=touch.lastY-finger.clientY;
      touch.lastY=finger.clientY;
      stage(input.swipe(travel,performance.now()));
    },{passive:false,signal});
    hero.addEventListener('touchcancel',()=>{touch=undefined;},{signal});
    hero.addEventListener('touchend',()=>{touch=undefined;},{signal});
    window.addEventListener('hashchange',()=>{
      if(!atOpening()&&!active.current&&staged.current) {
        staged.current=null;
        input.reset();
        scene.current?.endEntrance();
      }
    },{signal});

    window.addEventListener('keydown',event=>{
      const running=active.current;
      if(running&&running.phase!=='settling') {
        if(event.key==='Escape') {event.preventDefault();finish();}
        else if(event.key==='Tab') {
          event.preventDefault();
          if(running.phase!=='rush') {
            if(!running.manual&&!running.still) change({...running,manual:true});
            continueButton.current?.focus();
          }
        }
        return;
      }
      const inControl=event.target instanceof Element&&event.target.closest('a,button,input,textarea,select,[contenteditable]');
      if(inControl||!atOpening()||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey) return;
      if(['ArrowDown','PageDown',' '].includes(event.key)) {event.preventDefault();start(true);}
    },{signal});

    return ()=>{
      gone=true;
      observer.disconnect();
      controller.abort();
      document.documentElement.classList.remove('entrance-locked');
      scene.current?.dispose();
      scene.current=undefined;
    };
  },[]);

  const filmOpen=!!transition&&transition.phase!=='rush'&&transition.phase!=='settling';
  useEffect(()=>{
    if(filmOpen) dialog.current?.focus({preventScroll:true});
  },[filmOpen]);

  const beat=transition?.phase==='profile'||transition?.phase==='welcome'?transition.phase:transition?.exitBeat??'hello';

  return <>
    <section id="top" ref={section} className="hero" data-entrance={done.current?'seen':'waiting'} aria-label="Starlings over a lake">
      <div className="murmuration-field" ref={canvasHost} aria-hidden="true"/>
      {moving&&!transition&&<button className="scene-keyboard-action" type="button" aria-label="Disturb the flock" onClick={()=>scene.current?.stir()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M3 8c4 0 7 1 9 5 2-4 5-5 9-5M7 17l2 2m6 0 2-2" strokeLinecap="round"/>
        </svg>
      </button>}
      {!done.current&&!transition&&<button className="scene-keyboard-action scene-enter-action" type="button" onClick={()=>start(true)}>Enter the portfolio</button>}
    </section>
    {transition&&createPortal(
      <div ref={cover} className="entrance-cover" data-phase={transition.phase} data-chapter={transition.plan.intro.id}
        data-still={transition.still||undefined} aria-hidden={!filmOpen}
        style={{
          '--rush-time':rushDuration+'ms','--settle-time':settleDuration+'ms',
          '--title-delay':rushDuration-titleOverlap+'ms','--title-overlap':titleOverlap+'ms',
        } as CSSProperties}>
        <div className="entrance-wash" aria-hidden="true"/>
        {transition.phase==='rush'&&<EntranceDream host={canvasHost.current} landscape={landscape.current} origin={transition.start} plan={transition.plan}/>}
        <section ref={dialog} className="entrance-dialog" role="dialog"
          aria-modal={filmOpen||undefined} aria-label="Portfolio introduction" tabIndex={-1}>
          <EntranceFilm plan={transition.plan} beat={beat} still={transition.still} landscape={landscape.current}/>
          {filmOpen&&<button className="entrance-continue" type="button" ref={continueButton}
            onClick={transition.manual&&!transition.still?advance:finish}>
            {transition.still||transition.manual&&beat==='welcome'?'Enter portfolio':transition.manual?'Continue':'Skip introduction'}
          </button>}
        </section>
      </div>,document.body
    )}
  </>;
}
