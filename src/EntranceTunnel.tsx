import { useEffect, useRef } from 'react';
import { ramp, tunnelDuration, tunnelFrame, tunnelStart, type EntrancePlan } from './murmuration/entrance-plan';
import { makeSilhouette } from './murmuration/silhouette';

const turn = Math.PI * 2;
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

// Stretch the same horizon into the passage, with different travel speeds at the
// edge and along the sightline. The starting frame matches the lake exactly.
function pullLandscape(
  g: CanvasRenderingContext2D, source: HTMLCanvasElement, width: number, height: number,
  distance: number, direction: number,
) {
  const bands = 36;
  const amount = Math.min(1, distance);
  const scale = 1 + distance * .78;
  const cropHeight = source.height / scale;
  for (let i = 0; i < bands; i++) {
    const y = i / bands;
    const relative = y - .52;
    const bend = Math.sin(relative * Math.PI * 1.6);
    const cropWidth = source.width / (scale * (1 + Math.abs(relative) * amount * .84));
    const sx = (source.width - cropWidth) * (.5 + bend * amount * direction * .31);
    const sy = (source.height - cropHeight) * .55 + y * cropHeight;
    const sourceBand = Math.min(cropHeight / bands + 1, source.height - sy);
    g.drawImage(source, sx, sy, cropWidth, sourceBand, 0, y * height, width, height / bands + .8);
  }
}

function projectFrame(image: HTMLImageElement) {
  const frame = document.createElement('canvas');
  frame.width = 980;
  frame.height = 615;
  const g = frame.getContext('2d');
  if (!g || !image.naturalWidth) return;
  const ratio = Math.min(frame.width / image.naturalWidth, frame.height / image.naturalHeight);
  const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio;
  g.drawImage(image, (frame.width - w) / 2, (frame.height - h) / 2, w, h);
  g.globalCompositeOperation = 'destination-in';
  g.setTransform(frame.width / 2, 0, 0, frame.height / 2, frame.width / 2, frame.height / 2);
  const edge = g.createRadialGradient(0, 0, .65, 0, 0, 1.18);
  edge.addColorStop(0, '#fff');
  edge.addColorStop(1, '#fff0');
  g.fillStyle = edge;
  g.fillRect(-1, -1, 2, 2);
  return frame;
}

export default function EntranceTunnel({plan, landscape, origin}: {
  plan: EntrancePlan; landscape: HTMLCanvasElement | undefined; origin: number;
}) {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = surface.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    let memory: HTMLCanvasElement | undefined;
    const poster = new Image();
    poster.onload = () => { memory = projectFrame(poster); };
    poster.src = '/media/hydrapath-poster.webp';
    const silhouette = makeSilhouette();
    const count = canvas.clientWidth < 680 ? 110 : 168;
    const birds = Array.from({length: count}, (_, i) => ({
      depth: (i * .61803399) % 1,
      angle: i * 2.399963 + Math.sin(i * .87) * .40,
      width: .41 + .27 * (.5 + .5 * Math.sin(i * 15.69)),
      bank: .9 * Math.sin(i * 2.98),
      seed: (i * 1.487) % turn,
      highlight: i % 9 === 0,
    }));
    const begins = origin + tunnelStart;
    const {direction, offset} = plan;
    let frame = 0;

    function paint(now: number) {
      if (!canvas || !g) return;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const pixels = Math.min(devicePixelRatio, 1.25);
      if (!width || !height) {
        frame = requestAnimationFrame(paint);
        return;
      }
      const pixelWidth = Math.round(width * pixels), pixelHeight = Math.round(height * pixels);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      const p = Math.max(0, Math.min(1, (now - begins) / tunnelDuration));
      const {opacity, lake, work, paper: opening, travel} = tunnelFrame(p);
      const cx = width * (.51 + direction * Math.sin(p * 5.4) * .063 + offset * .082);
      const cy = height * (.47 + Math.sin(p * 4.1) * .062);
      const radius = Math.min(width, height);
      canvas.style.opacity = String(opacity);
      canvas.dataset.memory = memory && work >= lake && work > 0 ? 'hydrapath' : landscape && lake > 0 ? 'lake' : '';
      g.setTransform(pixels, 0, 0, pixels, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = '#142831';
      g.fillRect(0, 0, width, height);

      if (landscape) {
        pullLandscape(g, landscape, width, height, travel * .76, direction);
      }
      const shade = g.createRadialGradient(cx, cy, radius * .03, cx, cy, Math.max(width, height) * .65);
      shade.addColorStop(0, '#9baf9d06');
      shade.addColorStop(.32, '#344b504c');
      shade.addColorStop(.68, '#12261fd9');
      shade.addColorStop(1, '#0c191c');
      g.globalAlpha = .76 + .24 * ramp(p, .2, .55) - lake * .39;
      g.fillStyle = shade;
      g.fillRect(0, 0, width, height);

      if (memory && work > 0) {
        const span = Math.min(width * .93, height * 1.28) * (1 + ramp(p, .39, .8) * .22);
        const rise = span * memory.height / memory.width;
        g.save();
        g.translate(cx + width * direction * (.12 - .22 * ramp(p, .40, .79)), cy - height * .04);
        g.rotate(direction * (.075 - p * .14));
        g.globalAlpha = work;
        g.drawImage(memory, -span / 2, -rise / 2, span, rise);
        g.restore();
      }

      const time = (now - begins) / 1000;
      for (const bird of birds) {
        const t = (3 + bird.depth - travel) % 1;
        const depth = .25 + t * 8.8;
        const edge = ramp(t, .018, .078) * (1 - ramp(t, .86, 1));
        const angle = (p * 2.05 - depth * .34) * direction + bird.angle;
        const reach = radius * bird.width / depth;
        const dx = Math.cos(angle) * reach * (width > height ? 1.24 : .92);
        const dy = Math.sin(angle) * reach;
        const x = cx + dx, y = cy + dy;
        const size = radius * .037 / depth;
        if (x < -size || x > width + size || y < -size || y > height + size) continue;
        if (bird.highlight && size > 1.6) {
          g.strokeStyle = '#d5b991';
          g.globalAlpha = edge * .54;
          g.lineWidth = Math.max(.65, size * .074);
          g.beginPath();
          g.moveTo(x - dx * (.075 + p * .18), y - dy * (.075 + p * .18));
          g.lineTo(x, y);
          g.stroke();
        }
        g.globalAlpha = edge * (bird.highlight ? .86 : .66 + Math.min(.24, size * .041));
        g.fillStyle = bird.highlight ? '#e4cca0' : (depth < 2.8 ? '#111d1e' : '#aebdb0');
        silhouette(g, x, y, size, angle + .65 * direction + bird.bank, time, bird.seed);
      }

      if (opening > 0) {
        // The white surface travels across the frame and clears the moving birds.
        const leading = width * (-.32 + 1.95 * opening);
        const slope = Math.min(height * .31, width * width * .11 / height);
        const wipe = g.createLinearGradient(leading - width * .20, 0, leading + width * .14, slope);
        wipe.addColorStop(0, paper);
        wipe.addColorStop(.54, '#faf9f3ed');
        wipe.addColorStop(1, '#faf9f300');
        g.globalAlpha = 1;
        g.fillStyle = wipe;
        g.fillRect(0, 0, width, height);
      }
      if (p < 1) frame = requestAnimationFrame(paint);
    }

    const launch = window.setTimeout(() => { frame = requestAnimationFrame(paint); }, Math.max(0, begins - performance.now()));
    return () => {
      window.clearTimeout(launch);
      cancelAnimationFrame(frame);
      poster.onload = null;
    };
  }, [landscape, origin, plan]);

  return <canvas className="entrance-tunnel" ref={surface} aria-hidden="true"/>;
}
