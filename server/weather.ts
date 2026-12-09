import { coarse, type Coordinate, type Weather } from '../src/murmuration/conditions.ts';

const forecast = 'https://api.open-meteo.com/v1/forecast';
const variables = [
  'temperature_2m','relative_humidity_2m','cloud_cover','rain','showers','snowfall',
  'wind_speed_10m','wind_gusts_10m','wind_direction_10m','weather_code',
] as const;

export function readCoordinate(input: unknown): Coordinate | undefined {
  if (typeof input !== 'object' || input === null) return;
  const {latitude,longitude} = input as Partial<Coordinate>;
  if (typeof latitude !== 'number' || typeof longitude !== 'number' ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude)>90 || Math.abs(longitude)>180) return;
  return coarse(latitude,longitude);
}

export async function readWeather(point: Coordinate): Promise<Weather> {
  const params = new URLSearchParams({
    latitude:String(point.latitude),longitude:String(point.longitude),current:variables.join(','),
    timezone:'auto',timeformat:'unixtime',forecast_days:'1',
  });
  const response = await fetch(forecast+'?'+params,{signal:AbortSignal.timeout(6500)});
  if (!response.ok) throw new Error('Forecast request failed');
  const data = await response.json() as {
    timezone:string; current:Record<(typeof variables)[number]|'time',number>;
  };
  const current = data.current;
  if (!current || !Number.isFinite(current.time) || !variables.every(key => Number.isFinite(current[key])) ||
      typeof data.timezone !== 'string' || data.timezone.length > 80) throw new Error('Invalid forecast');
  return {
    temperature:current.temperature_2m,humidity:current.relative_humidity_2m,clouds:current.cloud_cover,
    rain:current.rain+current.showers,snow:current.snowfall,wind:current.wind_speed_10m,gusts:current.wind_gusts_10m,
    direction:current.wind_direction_10m,code:current.weather_code,timezone:data.timezone,observed:current.time*1000,
  };
}
