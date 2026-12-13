import { useEffect, useRef } from 'react';
import { dreamDuration, dreamFrame, dreamStart, type EntrancePlan } from './murmuration/entrance-plan';

const paper = '#faf9f3';

export function captureLakeFrame(host: HTMLDivElement | null) {
  const layers = host?.querySelectorAll<HTMLCanvasElement>('canvas');
  if (!layers?.length || !layers[0].width) return;
  const still = document.createElement('canvas');
  const scale = Math.min(1, 1120 / layers[0].width);
  still.width = Math.round(layers[0].width * scale);
  still.height = Math.round(layers[0].height * scale);
  const context = still.getContext('2d');
  if (!context) return;
  for (const layer of layers) {
    if (layer.width && layer.height) context.drawImage(layer, 0, 0, still.width, still.height);
  }
  return still;
}

// The upper half of the current view becomes the lake's inverted sky.
// Rays broaden as the reflected horizon drifts upward through the image.
function spreadReflection(
  g: CanvasRenderingContext2D, source: HTMLCanvasElement, width: number, height: number,
  depth: number, seconds: number, direction: number,
) {
  const rowHeight = height / 70;
  const edge = height * (.70 - depth * 1.08);
  const reach = height * (.48 + depth * .96);
  const sky = source.height * .58;
  for (let y = Math.max(0, edge); y < height; y += rowHeight) {
    const pastEdge = y - edge;
    const plane = pastEdge / reach;
    const sway = Math.sin(plane * 8.5 - seconds * 1.45);
    const shimmer = Math.sin(plane * 29 + seconds * .68);
    const ratio = (height / source.height) / (1 + .30 * depth + .24 * plane);
    const sourceY = Math.max(0, sky * (1 - plane));
    const widthOverhang = 1 + depth * .18 + plane * .19;
    const slide = width * (.016 + depth * .018) * (sway * .70 + shimmer * .30) * direction;
    g.globalAlpha = depth * Math.min(1, pastEdge / (height * .18));
    g.drawImage(source, 0, sourceY, source.width, rowHeight / ratio + 1,
      (width - width * widthOverhang) * .5 + slide, y, width * widthOverhang, rowHeight + 1);
  }
  g.globalAlpha = 1;
}

export default function EntranceDream({plan, host, landscape, origin}: {
  plan: EntrancePlan; host: HTMLDivElement | null; landscape: HTMLCanvasElement | undefined; origin: number;
}) {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = surface.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const g = context;
    const begins = origin + dreamStart;
    const direction = plan.direction;
    let reflection: HTMLCanvasElement | undefined;
    let frame = 0;
    let painted = 0;

    function paint(now: number) {
      if (!canvas) return;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const p = Math.max(0, Math.min(1, (now - begins) / dreamDuration));
      if (!width || !height || (now - painted < 28 && p < 1)) {
        frame = requestAnimationFrame(paint);
        return;
      }
      painted = now;
      const ratio = Math.min(devicePixelRatio, 1.15);
      const pw = Math.round(width * ratio), ph = Math.round(height * ratio);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      const phase = dreamFrame(p);
      const source = reflection ?? landscape;
      canvas.style.opacity = String(phase.opacity);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = '#263e4a';
      g.fillRect(0, 0, width, height);
      if (source) {
        g.drawImage(source, 0, 0, width, height);
        spreadReflection(g, source, width, height, phase.reflection, p * dreamDuration / 1000, direction);
      }

      const originX = width * (.43 + direction * (.083 - p * .041));
      const originY = height * (.80 - phase.dawn * .43);
      const haze = g.createRadialGradient(originX, originY, 0, originX, originY, Math.max(width, height) * .89);
      haze.addColorStop(0, 'rgba(246,231,197,.88)');
      haze.addColorStop(.32, 'rgba(205,215,205,.72)');
      haze.addColorStop(.66, 'rgba(146,175,174,.63)');
      haze.addColorStop(1, 'rgba(89,111,127,.35)');
      g.fillStyle = haze;
      g.globalAlpha = phase.dawn;
      g.fillRect(0, 0, width, height);

      // Dawn spreads from the reflected horizon. Keep the last frame and the
      // introduction on the same paper color so the handoff has no flash.
      if (phase.paper > 0) {
        const front = height * (1.57 - phase.paper * 2.12);
        const light = g.createLinearGradient(0, front, 0, front + height * .47);
        light.addColorStop(0, '#faf9f300');
        light.addColorStop(.46, '#faf9f3bc');
        light.addColorStop(1, paper);
        g.globalAlpha = 1;
        g.fillStyle = light;
        g.fillRect(0, 0, width, height);
      }
      if (p < 1) frame = requestAnimationFrame(paint);
    }

    const launch = window.setTimeout(() => {
      reflection = captureLakeFrame(host);
      frame = requestAnimationFrame(paint);
    }, Math.max(0, begins - performance.now()));
    return () => {
      window.clearTimeout(launch);
      cancelAnimationFrame(frame);
    };
  }, [host, landscape, origin, plan]);

  return <canvas className="entrance-dream" ref={surface} aria-hidden="true"/>;
}
