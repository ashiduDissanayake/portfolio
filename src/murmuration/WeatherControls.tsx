import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { coarse, conditionName, previews, sceneConditions, type Conditions, type Coordinate, type Preview, type Weather } from './conditions';
import { metNorway, openMeteo, weatherBeforeDeadline } from './providers';

type Mode = 'local'|'live'|Preview;
const formatTime = (now:Date,timezone?:string) => {
  const options: Intl.DateTimeFormatOptions={hour:'numeric',minute:'2-digit',timeZone:timezone};
  try { return new Intl.DateTimeFormat(undefined,options).format(now); }
  catch { return new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(now); }
};

export default function WeatherControls({ onConditions }: { onConditions:(weather:Conditions)=>void }) {
  const [open,setOpen]=useState(false);
  const [now,setNow]=useState(()=>new Date());
  const [mode,setMode]=useState<Mode>('local');
  const [weather,setWeather]=useState<Weather>();
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState('');
  const location=useRef<Coordinate>(undefined);
  const request=useRef<AbortController>(undefined);
  const generation=useRef(0);
  const trigger=useRef<HTMLButtonElement>(null);
  const panel=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(new Date()),45_000);
    return ()=>{clearInterval(timer);++generation.current;request.current?.abort();};
  },[]);
  useEffect(()=>{
    onConditions(sceneConditions(now,mode,location.current,weather));
  },[now,mode,weather,onConditions]);
  useEffect(()=>{
    if(mode!=='live') return;
    const timer=window.setInterval(()=>{
      if(!document.hidden && location.current) void load(location.current,generation.current,true);
    },15*60_000);
    return ()=>clearInterval(timer);
  },[mode]);
  useEffect(()=>{
    if(!open) return;
    const onPointer=(event:PointerEvent)=>{
      if(event.target instanceof Node && !panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown',onPointer);
    return ()=>document.removeEventListener('pointerdown',onPointer);
  },[open]);

  async function load(point:Coordinate, id:number, refresh=false) {
    if(id!==generation.current) return;
    request.current?.abort();
    const controller=new AbortController();
    request.current=controller;
    try {
      let result:Weather;
      try {
        result=await weatherBeforeDeadline(async signal=>{
          const response=await fetch('/api/weather',{
            method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(point),signal,
          });
          if(!response.ok) throw new Error('Site weather endpoint unavailable');
          return response.json() as Promise<Weather>;
        },8000,controller.signal);
      } catch (error) {
        if(controller.signal.aborted) throw error;
        result=await Promise.any([
          weatherBeforeDeadline(signal=>openMeteo(point,signal),6100,controller.signal),
          weatherBeforeDeadline(signal=>metNorway(point,signal),6100,controller.signal),
        ]);
      }
      if(id!==generation.current) return;
      location.current=point;
      setNow(new Date());setWeather(result);setMode('live');setNotice('');
    } catch {
      if(id===generation.current && !controller.signal.aborted) {
        setNotice(refresh?'Weather refresh failed. Showing the last reading.':'Nearby weather is unavailable. You can still choose a scene below.');
      }
    } finally {
      if(id===generation.current) setPending(false);
    }
  }

  function locate() {
    if(!navigator.geolocation) {
      setNotice('Location is unavailable in this browser. Choose a scene below.');
      return;
    }
    setPending(true);setNotice('');
    const id=++generation.current;
    navigator.geolocation.getCurrentPosition(
      ({coords})=>void load(coarse(coords.latitude,coords.longitude),id),
      (error)=>{
        if(id!==generation.current) return;
        setPending(false);
        setNotice(error.code===1?'Location access is off. Choose a scene below.':'Your location is unavailable. Choose a scene below.');
      },
      {enableHighAccuracy:false,timeout:8500,maximumAge:15*60_000},
    );
  }

  function choose(next:Mode) {
    ++generation.current;request.current?.abort();
    location.current=undefined;
    setPending(false);setWeather(undefined);setNotice('');setMode(next);
  }

  function escape(event:KeyboardEvent) {
    if(event.key!=='Escape'||!open) return;
    event.stopPropagation();setOpen(false);trigger.current?.focus();
  }

  const summary=mode==='live'&&weather ? conditionName(weather)+' · '+Math.round(weather.temperature)+'°C'
    : mode==='local' ? 'Weather' : previews[mode as Preview];
  return <div className="weather-control" onKeyDown={escape} data-weather-mode={mode}>
    <button ref={trigger} type="button" className="weather-trigger" aria-expanded={open} aria-controls="sky-weather" onClick={()=>setOpen(value=>!value)}>
      <span className="weather-mark" aria-hidden="true"/>{summary}
    </button>
    {open && <div id="sky-weather" className="weather-panel" ref={panel}>
      <div className="weather-heading">
        <h2>{mode==='live'?'Nearby weather':'Scene weather'}</h2>
        <span>{formatTime(now,mode==='live'?weather?.timezone:undefined)}</span>
      </div>
      {mode==='live'&&weather ? <dl className="weather-readings">
        <div><dt>Wind</dt><dd>{Math.round(weather.wind)} km/h</dd></div>
        <div><dt>Humidity</dt><dd>{Math.round(weather.humidity)}%</dd></div>
        <div><dt>Cloud cover</dt><dd>{Math.round(weather.clouds)}%</dd></div>
      </dl> : <p>The light follows your local time. Location adds nearby weather.</p>}
      {mode!=='live' && <button type="button" className="weather-locate" onClick={locate} disabled={pending}>
        {pending?'Finding nearby weather…':'Use my location'}
      </button>}
      {mode==='live' && <button type="button" className="weather-locate" onClick={()=>choose('local')}>Turn off nearby weather</button>}
      <div className="weather-modes" role="group" aria-label="Preview a weather scene">
        {(Object.keys(previews) as Preview[]).map(key=><button key={key} type="button" aria-pressed={mode===key} onClick={()=>choose(key)}>{previews[key]}</button>)}
      </div>
      {mode!=='local'&&mode!=='live'&&<button type="button" className="weather-local" onClick={()=>choose('local')}>Return to local time</button>}
      {notice&&<p role="status">{notice}</p>}
      <p className="weather-note">{mode==='live'&&weather ? <>
        Model data at {formatTime(new Date(weather.observed),weather.timezone)} · {weather.provider==='met-norway' ? <a href="https://www.met.no/en">MET Norway</a> : <a href="https://open-meteo.com/">Open-Meteo</a>}
      </> : 'An approximate location is sent to a weather provider for this visit.'}</p>
    </div>}
  </div>;
}
