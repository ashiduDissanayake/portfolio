import { coarse, type Coordinate } from '../src/murmuration/conditions.ts';
import { metNorway, openMeteo, weatherBeforeDeadline } from '../src/murmuration/providers.ts';

export function readCoordinate(input: unknown): Coordinate | undefined {
  if (typeof input !== 'object' || input === null) return;
  const {latitude,longitude} = input as Partial<Coordinate>;
  if (typeof latitude !== 'number' || typeof longitude !== 'number' ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude)>90 || Math.abs(longitude)>180) return;
  return coarse(latitude,longitude);
}

export async function readWeather(point:Coordinate) {
  try {
    return await weatherBeforeDeadline(signal=>openMeteo(point,signal),3800);
  } catch {
    return weatherBeforeDeadline(signal=>metNorway(point,signal,{
      'User-Agent':'AshiduDissanayakePortfolio/1.0 (https://ashidu-dissanayake-portfolio.foldedhazelnut32.chatgpt.site/)',
    }),3800);
  }
}
