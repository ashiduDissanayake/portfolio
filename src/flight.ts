import { createDawnFlight } from './dawn-flight';
import {
  BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer,
  DoubleSide, DynamicDrawUsage
} from 'three';

const clamp = (value: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
function smooth(a: number, b: number, n: number) {
  const t = clamp((n - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function generator(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

type Point = [number, number, number];
function formations(count: number) {
  const random = generator(193823);
  const hydra: Point[] = [];
  const shadow: Point[] = [];

  function box(target: Point[], amount: number, cx: number, cy: number, w: number, h: number, depth: number) {
    for (let i = 0; i < amount; i++) {
      const x = random() - .5, y = random() - .5, z = random() - .5;
      if (i % 5 === 0) target.push([cx + Math.sign(x) * w / 2, cy + y * h, z * depth]);
      else if (i % 5 === 1) target.push([cx + x * w, cy + Math.sign(y) * h / 2, z * depth]);
      else target.push([cx + x * w, cy + y * h, Math.sign(z) * depth / 2]);
    }
  }

  function segment(target: Point[], n: number, a: Point, b: Point, spread: number) {
    for (let i = 0; i < n; i++) {
      const u = random();
      target.push([
        mix(a[0], b[0], u) + (random() - .5) * spread,
        mix(a[1], b[1], u) + (random() - .5) * spread,
        mix(a[2], b[2], u) + (random() - .5) * spread
      ]);
    }
  }

  // Three-dimensional housing, stem, transducer and a ground plane.
  box(hydra, 195, .118, -.03, .046, .67, .065);
  box(hydra, 91, .19, -.305, .20, .04, .095);
  box(hydra, 47, .268, -.263, .065, .060, .091);
  box(hydra, 275, -.127, .139, .217, .307, .11);
  box(hydra, 33, -.128, -.027, .15, .043, .10);
  segment(hydra, 155, [-.439, .317, .04], [.42, .317, .039], .025);
  segment(hydra, 82, [-.379, .383, -.02], [.398, .383, -.01], .018);
  for (let i = 0; i < 105; i++) {
    const u = random(), x = mix(-.43, .03, u);
    hydra.push([x, .24 + .028 * Math.sin(u * 24) + (random() - .5) * .021, (random() - .5) * .12]);
  }

  // Broad wearable face, end straps and an illustrative waveform.
  for (let i = 0; i < 680; i++) {
    const u = random() * 4, arc = (u % 1) * Math.PI / 2;
    const side = Math.floor(u), a = arc + side * Math.PI / 2;
    const x = Math.cos(a), y = Math.sin(a);
    if (i % 2 === 0) {
      shadow.push([Math.sign(x) * .26 + x * (.071 + random() * .016), Math.sign(y) * .101 + y * (.071 + random() * .016), (random() - .5) * .16]);
    } else if (i % 4 === 1) {
      shadow.push([(random() - .5) * .53, Math.sign(y) * (.161 + random() * .024), (random() - .5) * .16]);
    } else {
      shadow.push([Math.sign(x) * (.325 + random() * .022), (random() - .5) * .204, (random() - .5) * .16]);
    }
  }
  box(shadow, 80, -.389, 0, .084, .208, .073);
  box(shadow, 75, .389, 0, .084, .208, .073);
  const knots: Point[] = [
    [-.273, .02, .12], [-.155, .02, .12], [-.106, -.033, .12], [-.066, .041, .12],
    [-.012, -.12, .12], [.032, .128, .12], [.08, -.048, .12], [.13, .024, .12], [.27, .024, .12]
  ];
  for (let i = 1; i < knots.length; i++) segment(shadow, 24, knots[i - 1], knots[i], .013);

  function spread(pool: Point[]) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const samples = Array.from({ length: count }, (_, i) => pool[i % pool.length]);
    return samples.sort((a, b) => Math.floor(a[0] * 16) - Math.floor(b[0] * 16) || a[1] - b[1]);
  }
  return [spread(hydra), spread(shadow)];
}

const vertex = `
attribute vec3 birdCenter;
attribute vec4 temperament;
attribute vec2 headingBank;
uniform float time;
varying float sheen;
varying float mode;
varying float fade;

void main() {
  vec3 p = position;
  float phase = temperament.y + time * mix(11.0, 22.0, temperament.x);
  float swing = sin(phase);
  float span = abs(p.y);
  p.z += span * swing * .86;
  p.y *= .70 + .32 * abs(cos(phase));
  p.x -= span * .17 * swing;
  float ch = cos(headingBank.x);
  float sh = sin(headingBank.x);
  float cb = cos(headingBank.y);
  float sb = sin(headingBank.y);
  p = vec3(p.x, p.y * cb - p.z * sb, p.y * sb + p.z * cb);
  p.xy = mat2(ch, sh, -sh, ch) * p.xy;
  sheen = clamp(.43 + .32 * sin(phase*.81 + temperament.y) + .25 * span, .15, 1.);
  mode = floor(temperament.w);
  fade = fract(temperament.w) / .5;
  gl_Position = projectionMatrix * viewMatrix * vec4(birdCenter + p * temperament.z, 1.);
}
`;
const fragment = `
varying float sheen;
varying float mode;
varying float fade;
void main() {
  vec3 sunlit = mix(vec3(.79,.64,.30),vec3(.97,.94,.70),sheen);
  vec3 ink = mix(vec3(.13,.18,.12),vec3(.39,.46,.29),sheen);
  vec3 tracer = mix(vec3(.62,.78,.50),vec3(.96,1.,.83),sheen);
  if (mode > 2.5) tracer = mix(vec3(.52,.80,.81),vec3(.87,1.,.99),sheen);
  vec3 col = mode < .5 ? sunlit : mode < 1.5 ? ink : tracer;
  if (mode > 3.5) col = mix(vec3(.12,.135,.16),vec3(.32,.29,.31),sheen);
  gl_FragColor = vec4(col, fade * (mode < .5 ? .64 + .34 * sheen : .92));
}
`;

function birdGeometry() {
  const base = new BufferGeometry();
  // The pointed bill and tail are separate from the swept primary feathers.
  const triangles = [
    .81,0,0, .47,.095,.02, .47,-.095,.02,
    .55,0,.07, -.31,.12,0, -.31,-.12,0,
    -.23,0,.03, -.73,.14,0, -.69,-.14,0,
  ];
  for (const sign of [1, -1]) {
    const wing = [[.33,.08,0],[.13,.35,.028],[-.13,.63,.026],[-.56,.97,0],
      [-.52,.75,.005],[-.63,.65,.005],[-.51,.55,.014],[-.54,.39,.018],[-.38,.08,.025]];
    for (let i = 0; i < wing.length-1; i++) {
      const [a,b,c] = wing[i], [d,e,f] = wing[i+1];
      triangles.push(-.23, sign*.21, .05, a, sign*b, c, d, sign*e, f);
    }
  }
  base.setAttribute('position', new BufferAttribute(new Float32Array(triangles), 3));
  return base;
}

export function mountFlight(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  const flat = gl ? null : canvas.getContext('2d');
  if (!gl && !flat) return undefined;
  const renderer = gl ? new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: false }) : null;
  const scene = new Scene();
  const camera = new PerspectiveCamera(39, 1, .1, 45);
  camera.position.set(0, 0, 12);
  const viewportCenter = new Vector3();
  const span = 2 * camera.position.z * Math.tan(camera.fov * Math.PI / 360);
  const targets = [...document.querySelectorAll<HTMLElement>('[data-assembly]')];
  const hero = document.querySelector<HTMLElement>('.hero')!;
  const work = document.querySelector<HTMLElement>('#work')!;
  const sky = createDawnFlight();
  let greeting = '', parallax = -1;
  const awards = document.querySelector<HTMLElement>('#recognition')!;
  const research = document.querySelector<HTMLElement>('#research')!;
  const about = document.querySelector<HTMLElement>('#about')!;
  const contact = document.querySelector<HTMLElement>('#contact')!;
  const readable = [...document.querySelectorAll<HTMLElement>('.dawn-signature, .feature-copy, .recognition-spotlights, .recognition-records, .research-paper, .timeline, .contact-links')];
  const random = generator(8074);
  const max = renderer ? 1100 : 840;
  const bases = Array.from({ length: max }, () => ({
    along: random() * 2 - 1, branch: random() * 2 - 1, layer: random(), phase: random() * Math.PI * 2,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0, delay: random() * .22
  }));
  const birds = bases.sort((a, b) => a.along - b.along);
  const positions = new Float32Array(max * 3);
  const looks = new Float32Array(max * 4);
  const headings = new Float32Array(max * 2);
  const base = birdGeometry();
  const shape = new InstancedBufferGeometry();
  shape.setAttribute('position', base.attributes.position);
  base.dispose();
  const positionData = new InstancedBufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  const lookData = new InstancedBufferAttribute(looks, 4).setUsage(DynamicDrawUsage);
  const headingData = new InstancedBufferAttribute(headings, 2).setUsage(DynamicDrawUsage);
  shape.setAttribute('birdCenter', positionData);
  shape.setAttribute('temperament', lookData);
  shape.setAttribute('headingBank', headingData);
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 } }, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: false, side: DoubleSide
  });
  const mesh = new Mesh(shape, material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let width = 1, height = 1, count = max, mobile = false;
  let points = formations(count);
  let frame = 0, last = 0, time = 0, priorScroll = window.scrollY;
  let ready = false, disposed = false, lost = false, selector = -1, changed = -10;
  const pointer = { x: -500, y: -500, at: -3 };

  function resize() {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    mobile = width <= 720;
    const nextCount = mobile ? (renderer ? 570 : 435) : max;
    if (nextCount !== count) {
      count = nextCount;
      points = formations(count);
      ready = false;
    }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const ratio = Math.min(devicePixelRatio, mobile ? 1.3 : 1.65);
    if (renderer) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    } else if (flat) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      flat.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    shape.instanceCount = count;
  }
  const activeBird = (i: number) => birds[Math.floor(i * birds.length / count)];

  function paintWings(ctx: CanvasRenderingContext2D) {
    const tones = ['#d9d496d9', '#3f5638d6', '#dfeabde9', '#d2f0ebe6', '#26303bc6'];
    ctx.clearRect(0, 0, width, height);
    let x = 0, y = 0, c = 0, s = 0;
    const corner = (u: number, v: number) => ctx.lineTo(x + u*c - v*s, y + u*s + v*c);
    const curve = (a: number, b: number, u: number, v: number) =>
      ctx.quadraticCurveTo(x + a*c - b*s, y + a*s + b*c, x + u*c - v*s, y + u*s + v*c);
    for (let tone = 0; tone < tones.length; tone++) {
      ctx.fillStyle = tones[tone];
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const tint = looks[4 * i + 3];
        if (Math.floor(tint) !== tone || tint % 1 < .28) continue;
        const bird = activeBird(i);
        x = bird.x;
        y = bird.y;
        const size = looks[4 * i + 2] * height / span * 1.35 * (1 + bird.z * .085);
        c = Math.cos(bird.heading) * size;
        s = -Math.sin(bird.heading) * size;
        const flap = Math.sin(bird.phase + time * (12 + bird.layer * 8));
        const sweep = -.29 - .17*flap;
        const breadth = .53 + Math.abs(flap)*.50;
        const bank = Math.sin(bird.phase + time*.64)*.14;
        const left = breadth + bank, right = breadth - bank;
        ctx.moveTo(x + .91*c, y + .91*s);
        curve(.66, .14, .28, .13);
        curve(.21, .57*left, sweep, left);
        corner(sweep-.11, .80*left);
        corner(sweep-.24, .71*left);
        curve(-.46, .39*left, -.38, .18);
        corner(-.75, .14);
        corner(-.80, -.12);
        corner(-.38, -.16);
        curve(-.49, -.40*right, sweep-.24, -.70*right);
        corner(sweep-.13, -.83*right);
        corner(sweep, -right);
        curve(.21, -.57*right, .28, -.13);
        curve(.66, -.14, .91, 0);
        ctx.closePath();
      }
      ctx.fill();
    }
  }

  function render(now: number) {
    frame = 0;
    const dt = last ? clamp((now - last) / 1000, .001, .045) : 1 / 60;
    last = now;
    time += dt;
    const yOffset = scrollY - priorScroll;
    priorScroll = scrollY;
    const a = hero.getBoundingClientRect();
    const dawn = sky.update(dt, width, a, scrollY);
    if (greeting !== dawn.phrase) {
      greeting = dawn.phrase;
      canvas.dataset.greeting = greeting;
    }
    if (parallax !== dawn.parallax) {
      parallax = dawn.parallax;
      hero.style.setProperty('--dawn-parallax', parallax.toFixed(2) + 'px');
    }
    const w = work.getBoundingClientRect();
    const award = awards.getBoundingClientRect();
    const r = research.getBoundingClientRect();
    const b = about.getBoundingClientRect();
    const c = contact.getBoundingClientRect();
    const clear = readable.map(el => el.getBoundingClientRect())
      .filter(rect => rect.top < height && rect.bottom > 0);
    const first = targets[0].getBoundingClientRect();
    const second = targets[1].getBoundingClientRect();
    const visibility = (rect: DOMRect) => {
      const cy = rect.top + rect.height * .50;
      return smooth(height * 1.28, height * .76, cy) * smooth(-height * .12, height * .38, cy);
    };
    const va = visibility(first), vb = visibility(second);
    const focus = Math.max(va, vb) > .025 ? Number(vb > va) : -1;
    if (focus !== selector) {
      selector = focus;
      changed = time;
    }
    const weight = Math.max(va, vb);
    const box = focus === 1 ? second : first;
    const aperture = Math.min(box.width * .93, box.height * 1.13, 590);
    const guideX = box.x + box.width * .5;
    const guideY = box.y + box.height * .5;
    const swivel = smooth(height * .78, -height * .20, a.bottom);
    const celebrate = smooth(height * .83, height * .20, award.top);
    const paper = smooth(height * .86, height * .16, r.top);
    const bio = smooth(height * .82, height * .13, b.top);
    const end = smooth(height * .95, height * .12, c.top);
    const depart = smooth(height * .42, -height * .12, c.top);
    let centerX = mix(mobile ? .72 : .78, .83, swivel);
    let centerY = mix(mobile ? .26 : .36, .23, swivel);
    let angle = mix(-.43, .39, swivel) + Math.sin(time * .62) * .21;
    centerX = mix(centerX, .89, celebrate);
    centerY = mix(centerY, .24, celebrate);
    angle = mix(angle, -.31, celebrate);
    centerX = mix(centerX, .48, paper);
    centerY = mix(centerY, .33, paper);
    angle = mix(angle, -.54, paper);
    centerX = mix(centerX, .79, bio);
    centerY = mix(centerY, .23, bio);
    centerX = mix(centerX, .84 + .24 * depart, end);
    centerY = mix(centerY, .54 - .33 * depart, end);
    angle = mix(angle, -.55, end);
    const flightSpan = Math.min(width * .27, height * .61) * (1 + .16 * Math.cos(time * .68));
    const ca = Math.cos(angle), sa = Math.sin(angle);

    for (let i = 0; i < count; i++) {
      const bird = activeBird(i);
      const turn = bird.along * 5.2 - time * 1.93 + bird.layer * 1.13;
      const wave = Math.sin(turn);
      const band = (wave * .56 + bird.branch * (.49 + .31 * wave)) * flightSpan * .30;
      const flutter = Math.sin(bird.phase + time * 2) * 9;
      const along = bird.along * flightSpan;
      const flyX = centerX * width + along * ca - band * sa + flutter;
      const flyY = centerY * height + along * sa + band * ca + flutter * .37;
      const airZ = (bird.layer - .5) * 6.2 + 1.25 * wave;
      const point = points[focus === 1 ? 1 : 0][i];
      const progress = time - changed - bird.delay;
      const sweep = smooth(.02, .34, progress) * (1 - smooth(.45, 1.27, progress));
      const flyArc = Math.sin(smooth(0, 1.3, progress) * Math.PI * 1.5);
      const formX = guideX + point[0] * aperture;
      const formY = guideY + point[1] * aperture;
      const releaseX = guideX + (bird.along * .47 + flyArc * .41) * aperture;
      const releaseY = guideY + (bird.branch * .09 + wave * .065 - .28) * aperture;
      const opening = sky.sample(bird, i, count);
      const destX = mix(mix(flyX, mix(formX, releaseX, sweep), weight), opening.x, dawn.weight);
      const destY = mix(mix(flyY, mix(formY, releaseY, sweep), weight), opening.y, dawn.weight);
      const destZ = mix(mix(airZ, point[2] * 8 + sweep * 2.1, weight), opening.z, dawn.weight);
      if (!ready) {
        bird.x = destX;
        bird.y = destY;
        bird.z = destZ;
      }
      bird.y -= yOffset * (weight * .90);
      let ax = (destX - bird.x) * 53;
      let ay = (destY - bird.y) * 53;
      if (time - pointer.at < .55 && weight < .75 && opening.mingling < .2) {
        const dx = bird.x - pointer.x, dy = bird.y - pointer.y;
        const influence = clamp(1 - Math.hypot(dx, dy) / 94) * mix(50, 15, dawn.weight);
        ax += dx * influence;
        ay += dy * influence;
      }
      const drag = Math.exp(-dt * 12.7);
      bird.vx = (bird.vx + ax * dt) * drag;
      bird.vy = (bird.vy + ay * dt) * drag;
      bird.vz = (bird.vz + (destZ - bird.z) * dt * 46) * drag;
      bird.x += bird.vx * dt;
      bird.y += bird.vy * dt;
      bird.z += bird.vz * dt;
      const face = Math.hypot(bird.vx, bird.vy) > 16 ? Math.atan2(-bird.vy, bird.vx) : -angle + wave * .57;
      bird.heading += Math.atan2(Math.sin(face - bird.heading), Math.cos(face - bird.heading)) * (1 - Math.exp(-dt * 8));
      const z = clamp(bird.z, -4.6, 4.6);
      const view = span * (1 - z / 12);
      viewportCenter.set((bird.x / width - .5) * view * camera.aspect, (.5 - bird.y / height) * view, z);
      viewportCenter.toArray(positions, 3 * i);
      headings[2 * i] = bird.heading;
      headings[2 * i + 1] = .39 * wave + sweep * .6;
      looks[4 * i] = bird.layer;
      looks[4 * i + 1] = bird.phase;
      const near = .012 + Math.pow(bird.layer, 2.7) * (mobile ? .026 : .043);
      const dawnSize = mix(.010 + Math.pow(bird.layer, 2.5)*(mobile ? .021 : .031),
        .0095 + bird.layer * (mobile ? .014 : .018), opening.mingling);
      looks[4 * i + 2] = mix(mix(near, (mobile ? .020 : .021) + bird.layer * .009, weight) * (1 + sweep * .4), dawnSize, dawn.weight);
      const onPlate = (rect: DOMRect) => bird.y >= rect.top && bird.y <= rect.bottom && bird.x >= rect.left && bird.x <= rect.right;
      const tone = dawn.weight > .40 && bird.y < a.bottom ? 4 : onPlate(second) ? 3 : onPlate(first) ? 2 :
        ((bird.y >= w.top && bird.y < award.top) || (bird.y >= b.top && bird.y < c.top)) ? 1 : 0;
      let opacity = tone === 4 ? opening.presence : 1;
      if (tone < 2) {
        for (const rect of clear) {
          const gap = Math.max(rect.left - bird.x, bird.x - rect.right, rect.top - bird.y, bird.y - rect.bottom);
          opacity = Math.min(opacity, smooth(-10, 17, gap));
        }
      }
      looks[4 * i + 3] = tone + opacity * .5;
    }
    ready = true;
    positionData.needsUpdate = true;
    lookData.needsUpdate = true;
    headingData.needsUpdate = true;
    material.uniforms.time.value = time;
    if (renderer) renderer.render(scene, camera);
    else if (flat) paintWings(flat);
    queue();
  }

  function queue() {
    if (!disposed && !lost && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }
  function visibility() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    queue();
  }
  function point(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.at = time;
  }
  function onContextLost(event: Event) {
    event.preventDefault();
    lost = true;
    document.documentElement.classList.remove('flight-live');
    visibility();
  }
  function onContextRestored() {
    lost = false;
    ready = false;
    document.documentElement.classList.add('flight-live');
    queue();
  }
  addEventListener('resize', resize, { passive: true });
  addEventListener('pointermove', point, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  resize();
  document.documentElement.classList.add('flight-live');
  canvas.dataset.renderer = renderer ? 'webgl2' : '2d';
  queue();
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    removeEventListener('resize', resize);
    removeEventListener('pointermove', point);
    document.removeEventListener('visibilitychange', visibility);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    document.documentElement.classList.remove('flight-live');
    shape.dispose();
    material.dispose();
    renderer?.dispose();
    delete canvas.dataset.renderer;
    delete canvas.dataset.greeting;
  };
}
