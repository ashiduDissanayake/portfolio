import type { Coordinate, Weather } from './conditions';

const fields = [
  'temperature_2m','relative_humidity_2m','cloud_cover','rain','showers','snowfall',
  'wind_speed_10m','wind_gusts_10m','wind_direction_10m','weather_code',
] as const;
const coordinates = (point:Coordinate) => ({latitude:String(point.latitude),longitude:String(point.longitude)});
const finite = (value:unknown):value is number => typeof value==='number'&&Number.isFinite(value);

export async function openMeteo(point:Coordinate,signal:AbortSignal):Promise<Weather> {
  const params=new URLSearchParams({...coordinates(point),current:fields.join(','),timezone:'auto',timeformat:'unixtime',forecast_days:'1'});
  const upstream=await fetch('https://api.open-meteo.com/v1/forecast?'+params,{signal});
  if(!upstream.ok) throw new Error('Open-Meteo HTTP '+upstream.status);
  const data=await upstream.json() as {timezone:string;current:Record<(typeof fields)[number]|'time',number|null>};
  const c=data.current;
  if(!c || !finite(c.time) || !finite(c.temperature_2m) || !finite(c.relative_humidity_2m) ||
     !finite(c.cloud_cover) || !finite(c.wind_speed_10m) || !finite(c.wind_direction_10m) ||
     typeof data.timezone!=='string' || data.timezone.length>80) throw new Error('Incomplete Open-Meteo response');
  return {
    temperature:c.temperature_2m,humidity:c.relative_humidity_2m,clouds:c.cloud_cover,
    rain:(c.rain??0)+(c.showers??0),snow:c.snowfall??0,wind:c.wind_speed_10m,gusts:c.wind_gusts_10m??c.wind_speed_10m,
    direction:c.wind_direction_10m,code:c.weather_code??0,timezone:data.timezone,observed:c.time*1000,provider:'open-meteo',
  };
}

export async function metNorway(point:Coordinate,signal:AbortSignal,headers?:HeadersInit):Promise<Weather> {
  const params=new URLSearchParams({lat:String(point.latitude),lon:String(point.longitude)});
  const upstream=await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?'+params,{signal,headers});
  if(!upstream.ok) throw new Error('MET Norway HTTP '+upstream.status);
  type Slot = {
    time:string;data:{
      instant:{details:{air_temperature:number;relative_humidity:number;cloud_area_fraction:number;wind_speed:number;wind_speed_of_gust?:number;wind_from_direction:number;}};
      next_1_hours?:{summary:{symbol_code:string};details:{precipitation_amount:number}};
    };
  };
  const payload=await upstream.json() as {properties?:{timeseries?:Slot[]}};
  const series=payload.properties?.timeseries;
  const current=series?.findLast(slot=>Date.parse(slot.time)<=Date.now())??series?.[0];
  const c=current?.data.instant.details;
  const time=Date.parse(current?.time??'');
  if(!c||![time,c.air_temperature,c.relative_humidity,c.cloud_area_fraction,c.wind_speed,c.wind_from_direction].every(finite)) {
    throw new Error('Incomplete MET Norway response');
  }
  const hour=current?.data.next_1_hours;
  const symbol=hour?.summary?.symbol_code??'';
  const precipitation=hour?.details.precipitation_amount??0;
  const snow=symbol.includes('snow') || symbol.includes('sleet');
  const code=symbol.includes('thunder')?95:snow?73:symbol.includes('rain')?61:symbol.includes('fog')?45:0;
  return {
    temperature:c.air_temperature,humidity:c.relative_humidity,clouds:c.cloud_area_fraction,
    rain:snow?0:precipitation,snow:snow?precipitation:0,wind:c.wind_speed*3.6,gusts:(c.wind_speed_of_gust??c.wind_speed)*3.6,
    direction:c.wind_from_direction,code,observed:time,provider:'met-norway',
  };
}

export async function weatherBeforeDeadline<T>(fn:(signal:AbortSignal)=>Promise<T>,ms:number,signal?:AbortSignal):Promise<T> {
  const deadline=new AbortController();
  const cancel=()=>deadline.abort();
  if(signal?.aborted) deadline.abort();
  const timer=setTimeout(cancel,ms);
  signal?.addEventListener('abort',cancel,{once:true});
  try { return await fn(deadline.signal); }
  finally { clearTimeout(timer);signal?.removeEventListener('abort',cancel); }
}
