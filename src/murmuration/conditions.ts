export type Coordinate = { latitude: number; longitude: number };
export type Weather = {
  temperature: number;
  humidity: number;
  clouds: number;
  rain: number;
  snow: number;
  wind: number;
  gusts: number;
  direction: number;
  code: number;
  timezone?: string;
  provider: 'open-meteo'|'met-norway';
  observed: number;
};

export type Conditions = {
  sun: number;
  bearing: number;
  temperature: number;
  humidity: number;
  clouds: number;
  rain: number;
  snow: number;
  breeze: number;
  gusts: number;
  windX: number;
  windZ: number;
};

export type Preview = 'dawn' | 'day' | 'rain' | 'night';
export const previews = { dawn:'Dawn', day:'Daylight', rain:'Rain', night:'Night' } satisfies Record<Preview,string>;
const baseline: Conditions = {
  sun:11, bearing:112, temperature:21, humidity:.68, clouds:.39, rain:0, snow:0,
  breeze:.22, gusts:.12, windX:.85, windZ:.52,
};
const sample: Record<Preview,Partial<Conditions>> = {
  dawn: { sun:3, bearing:111, temperature:17, humidity:.83, clouds:.35 },
  day: { sun:36, bearing:129, temperature:25, humidity:.54, clouds:.43 },
  rain: { sun:20, temperature:18, humidity:.97, clouds:.97, rain:.82, breeze:.77, gusts:.57 },
  night: { sun:-22, temperature:12, humidity:.78, clouds:.22, breeze:.14 },
};

const radians = Math.PI/180;
const unit = (n: number) => Math.min(1, Math.max(0,n));
export function coarse(latitude: number, longitude: number): Coordinate {
  return { latitude: Math.round(latitude*10)/10, longitude: Math.round(longitude*10)/10 };
}

export function solarPosition(date: Date, {latitude,longitude}: Coordinate) {
  const hour = date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
  const yearStart = Date.UTC(date.getUTCFullYear(),0,1);
  const days = (Date.UTC(date.getUTCFullYear()+1,0,1)-yearStart)/86400000;
  const angle = 2*Math.PI/days * ((date.getTime()-yearStart)/86400000-.5);
  const declination = .006918-.399912*Math.cos(angle)+.070257*Math.sin(angle)
    -.006758*Math.cos(2*angle)+.000907*Math.sin(2*angle)-.002697*Math.cos(3*angle)+.00148*Math.sin(3*angle);
  const equation = 229.18*(.000075+.001868*Math.cos(angle)-.032077*Math.sin(angle)
    -.014615*Math.cos(2*angle)-.040849*Math.sin(2*angle));
  const hourAngle = ((hour*60+longitude*4+equation)/4-180)*radians;
  const lat = latitude*radians;
  const sun = Math.asin(Math.sin(lat)*Math.sin(declination)+Math.cos(lat)*Math.cos(declination)*Math.cos(hourAngle))/radians;
  const bearing = (Math.atan2(Math.sin(hourAngle),Math.cos(hourAngle)*Math.sin(lat)-Math.tan(declination)*Math.cos(lat))/radians+180)%360;
  return { sun, bearing };
}

export function sceneConditions(date: Date, mode: 'local'|Preview|'live', coordinates?: Coordinate, weather?: Weather): Conditions {
  if (mode !== 'local' && mode !== 'live') return {...baseline,...sample[mode]};
  if (coordinates && weather && mode === 'live') {
    return {
      ...solarPosition(date,coordinates),
      temperature:weather.temperature, humidity:unit(weather.humidity/100), clouds:unit(weather.clouds/100),
      rain:weather.rain > 0 ? unit(.13+Math.sqrt(weather.rain)*.54) : weather.code>=51 && weather.code<=67 ? .23 : 0,
      snow:weather.snow>0 ? unit(.15+Math.sqrt(weather.snow)*.45) : 0,
      breeze:unit(weather.wind/45), gusts:unit((weather.gusts-weather.wind)/34),
      windX:-Math.sin(weather.direction*radians), windZ:Math.cos(weather.direction*radians),
    };
  }
  const hour=date.getHours()+date.getMinutes()/60;
  return {...baseline,sun:Math.sin((hour-6)*Math.PI/12)*46,bearing:(hour*15)%360};
}

export function conditionName(weather: Weather) {
  if (weather.code >= 95) return 'Thunderstorm';
  if (weather.snow > 0 || [71,73,75,77,85,86].includes(weather.code)) return 'Snow';
  if (weather.rain > 0 || weather.code >= 51) return 'Rain';
  if ([45,48].includes(weather.code)) return 'Fog';
  if (weather.clouds >= 81) return 'Overcast';
  return weather.clouds > 30 ? 'Partly cloudy' : 'Clear';
}
