(() => {
  const page = document.documentElement;
  const tabList = document.querySelector('.project-tabs');
  const tabs = [...tabList.querySelectorAll('button')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const work = document.querySelector('#work');
  const stage = document.querySelector('.stage');
  const stageForm = stage.querySelector('use');
  const stageTitle = stage.querySelector('.art-name');
  const toggle = document.querySelector('.motion-toggle');
  const canvas = document.querySelector('#murmuration');
  const sky = canvas.getContext('2d');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const landmarks = ['top', 'work', 'about', 'research', 'contact'].map(id => document.getElementById(id));
  const [hero, , about, research, contact] = landmarks;
  const crossing = document.querySelector('.crossing');
  const nav = [...document.querySelectorAll('.mast nav a')];

  const clamp = (value, minimum = 0, maximum = 1) => Math.min(maximum, Math.max(minimum, value));
  const mix = (start, end, t) => start + (end - start) * t;
  function smooth(from, to, value) {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  }

  let active = 0;
  let paused = motionPreference.matches;
  let flight = null;

  function select(index, focus = false) {
    if (index === active && tabs[index].hasAttribute('aria-selected')) return;
    const previous = active;
    active = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === active));
      tab.tabIndex = i === active ? 0 : -1;
      panels[i].hidden = i !== active;
    });
    const key = tabs[index].dataset.project;
    stage.dataset.project = key;
    stageTitle.textContent = panels[index].querySelector('h3').textContent;
    stageForm.setAttribute('href', '#form-' + key);
    if (focus) tabs[index].focus({ preventScroll: true });
    flight?.retarget(previous);
  }

  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-orientation', 'vertical');
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', tab.id);
    panels[i].tabIndex = 0;
    tab.addEventListener('click', () => select(i));
  });
  tabList.addEventListener('keydown', event => {
    let next;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (active + 1) % tabs.length;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (active + tabs.length - 1) % tabs.length;
    else return;
    event.preventDefault();
    select(next, true);
    if (tabs[next].getBoundingClientRect().top < document.querySelector('.mast').offsetHeight) {
      tabs[next].scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  });
  select(0);
  work.classList.add('js-projects');
  work.querySelector('.work-index').hidden = false;
  stage.hidden = false;

  function highlightSection() {
    const threshold = Math.min(innerHeight * .35, 250);
    const atBottom = window.scrollY + innerHeight >= page.scrollHeight - 3;
    const index = landmarks.findLastIndex(node => node.getBoundingClientRect().top <= threshold);
    nav.forEach((link, i) => {
      if ((atBottom ? landmarks.length - 1 : index) === i + 1) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', highlightSection, { passive: true });
  highlightSection();
  if (!sky) return;

  const stencil = document.createElement('canvas');
  stencil.width = 400;
  stencil.height = 320;
  const brush = stencil.getContext('2d', { willReadFrequently: true });
  if (!brush) return;

  let seed = 8287;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const population = 900;
  const birds = Array.from({ length: population }, () => ({
    x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, heading: 0,
    depth: random(), along: random() * 2 - 1, across: random() * 2 - 1,
    wing: random() * Math.PI * 2, group: random(), launch: random(),
    delay: 0
  }));
  const groups = new Int32Array(population);
  const nextBird = new Int32Array(population);
  const colorSets = [
    ['#c2d490', '#eef6c3', '#f9f8e4'],
    ['#b5d2c1', '#e3f7e6', '#f8fbed'],
    ['#c8d79e', '#eef5be', '#f8fbdc'],
    ['#e4c994', '#f9e6c3', '#fff5df'],
    ['#aabde5', '#e7eeff', '#faf9eb'],
    ['#c9d194', '#edf2c3', '#fff8de']
  ];
  const sunlit = ['#333d27bb', '#37452be3', '#222e1aed'];
  const twilight = ['#a9bda6a3', '#deedcbd6', '#f4f2deef'];
  const neutral = ['#6e825bb0', '#d4e3babe', '#eef0d9df'];

  function sampleForm(key) {
    brush.clearRect(0, 0, 400, 320);
    brush.fillStyle = 'white';
    for (const path of document.querySelectorAll('#form-' + key + ' path')) {
      brush.fill(new Path2D(path.getAttribute('d')), path.getAttribute('fill-rule') || 'nonzero');
    }
    const pixels = brush.getImageData(0, 0, 400, 320).data;
    const candidates = [];
    for (let y = 1; y < 319; y += 3) {
      for (let x = 1; x < 399; x += 3) {
        const dx = x + Math.floor(random() * 3);
        const dy = y + Math.floor(random() * 3);
        if (pixels[(dy * 400 + dx) * 4 + 3] > 128) candidates.push({ x: dx, y: dy });
      }
    }
    // A randomized prefix keeps mobile coverage even. Sorting later assigns
    // nearby agents to nearby areas instead of sending them through each other.
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    return candidates;
  }

  const forms = tabs.map(tab => sampleForm(tab.dataset.project));
  if (forms.some(points => points.length === 0)) return;

  let width = 0;
  let height = 0;
  let cols = 0;
  let rows = 0;
  let cells = new Int32Array(0);
  let count = population;
  let mobile = false;
  let frame = 0;
  let last = 0;
  let elapsed = 0;
  let change = -Infinity;
  let initialized = false;
  let stageBox;
  let parallaxAt = NaN;
  let flightDirection = 1;
  let previousY = window.scrollY;
  let workWeight = 0;
  const coarsePointer = matchMedia('(pointer: coarse)');
  const breeze = { x: -2000, y: -2000, time: -Infinity };

  function assignForm(useCurrentPositions) {
    const points = forms[active];
    const slots = Array.from({ length: count }, (_, i) => points[i % points.length]);
    const ordered = birds.slice(0, count);
    const kind = i => Math.floor(i / 24);
    slots.sort((left, right) => kind(left.x) - kind(right.x) || left.y - right.y);
    if (useCurrentPositions) {
      const stageScale = Math.max(stageBox.width / 16, 1);
      ordered.sort((a, b) => Math.floor(a.x / stageScale) - Math.floor(b.x / stageScale) || a.y - b.y);
    } else ordered.sort((a, b) => a.along - b.along);
    ordered.forEach((bird, i) => {
      bird.tx = slots[i].x / 400 - .5;
      bird.ty = slots[i].y / 320 - .5;
    });
  }

  function measure() {
    const nextWidth = document.body.clientWidth;
    const nextHeight = window.innerHeight;
    if (!(nextWidth > 0 && nextHeight > 0)) return;
    const previousWidth = width || nextWidth;
    const previousHeight = height || nextHeight;
    width = nextWidth;
    height = nextHeight;
    mobile = width < 760;
    count = mobile ? 510 : population;
    const ratio = Math.min(devicePixelRatio || 1, mobile ? 1.45 : 1.75);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    sky.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    cols = Math.ceil(width / 38) + 4;
    rows = Math.ceil(height / 38) + 4;
    cells = new Int32Array(cols * rows);
    for (const bird of birds) {
      bird.x *= width / previousWidth;
      bird.y *= height / previousHeight;
    }
    stageBox = stage.getBoundingClientRect();
    assignForm(initialized);
    if (!paused) requestDraw();
  }

  function retarget(previous) {
    if (paused || !initialized) {
      assignForm(false);
      return;
    }
    stageBox = stage.getBoundingClientRect();
    const interrupted = elapsed - change < 1.45;
    flightDirection = active < previous ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const bird = birds[i];
      const edge = clamp(Math.hypot(bird.tx * 2, bird.ty * 2));
      bird.delay = interrupted ? bird.launch * .075 : (1 - edge) * .19 + bird.launch * .13;
      bird.vx += flightDirection * (bird.launch + .2) * 37;
      bird.vy -= 25 + bird.depth * 32;
    }
    assignForm(true);
    change = elapsed;
    requestDraw();
  }

  function sceneFrame() {
    const y = window.scrollY;
    const head = hero.getBoundingClientRect();
    const bank = crossing.getBoundingClientRect();
    const bio = about.getBoundingClientRect();
    const paper = research.getBoundingClientRect();
    const end = contact.getBoundingClientRect();
    const horizon = smooth(height * .77, -height * .1, bank.top);
    const drift = smooth(height, -height * .75, bank.top);
    stageBox = stage.getBoundingClientRect();

    // The flock moves in viewport coordinates, until the work stage becomes
    // its anchor. The envelope reaches either extreme before content leaves.
    const stageMiddle = stageBox.top + stageBox.height / 2;
    const arrive = smooth(height * 1.34, height * .80, stageMiddle);
    const leave = smooth(-height * .18, height * .36, stageMiddle);
    workWeight = arrive * leave;
    const later = smooth(height * .82, height * .23, bio.top);
    const survey = smooth(height * .8, height * .20, paper.top);
    const depart = smooth(height * .8, height * .18, end.top);
    const final = smooth(.25, 1, (height - end.top) / Math.max(end.height, 1));
    let cx = mix(mobile ? .72 : .77, .56, horizon);
    let cy = mix(mobile ? .54 : .28, .59, horizon);
    let angle = mix(-.54, .24, horizon);
    let span = mix(.24, .46, horizon);
    cx = mix(cx, .26, later);
    cy = mix(cy, .66, later);
    angle = mix(angle, .52, later);
    span = mix(span, .25, later);
    cx = mix(cx, .76, survey);
    cy = mix(cy, .36, survey);
    angle = mix(angle, -.21, survey);
    span = mix(span, .31, survey);
    cx = mix(cx, .73 + final * .32, depart);
    cy = mix(cy, .47 - final * .19, depart);
    angle = mix(angle, -.37 - final * .29, depart);
    span = mix(span, .36 - final * .11, depart);
    const artWidth = Math.min(stageBox.width * .69, 480, stageBox.height * .85 * 1.25);
    const part = elapsed - change;
    const offset = y - previousY;
    previousY = y;
    if (y !== parallaxAt) {
      hero.style.setProperty('--photo-drift', Math.min(17, Math.max(0, -head.top * .06)) + 'px');
      crossing.style.setProperty('--land-drift', (drift * 66 - 26) + 'px');
      parallaxAt = y;
    }
    return { cx, cy, angle, span, artWidth, part, offset, direction: flightDirection,
      bioTop: bio.top, paperTop: paper.top, finalTop: end.top, bankTop: bank.top };
  }

  function fillGrid() {
    cells.fill(-1);
    for (let i = 0; i < count; i++) {
      const bird = birds[i];
      const column = clamp(Math.floor(bird.x / 38) + 2, 0, cols - 1);
      const row = clamp(Math.floor(bird.y / 38) + 2, 0, rows - 1);
      const cell = row * cols + column;
      groups[i] = cell;
      nextBird[i] = cells[cell];
      cells[cell] = i;
    }
  }

  function fly(dt, scene) {
    const { cx, cy, angle, span, artWidth, part, offset, direction } = scene;
    const arcTime = elapsed * .92;
    const turn = angle + .32 * Math.sin(arcTime * .65);
    const c = Math.cos(turn), s = Math.sin(turn);
    const reach = Math.min(width, height * (mobile ? .76 : 1.52));
    const stageCX = stageBox.left + stageBox.width * .5;
    const stageCY = stageBox.top + stageBox.height * .5;
    const forming = workWeight > .89 && part > 1.36;
    const nearBreeze = !coarsePointer.matches && elapsed - breeze.time < .65;
    if (!forming && initialized) fillGrid();

    for (let i = 0; i < count; i++) {
      const b = birds[i];
      const wave = Math.sin(b.along * 5.5 - arcTime * 2 + b.depth);
      const band = (b.across + .75 * wave) * reach * (.047 + .02 * b.depth);
      const along = b.along * reach * span;
      const flutter = Math.sin(b.wing + arcTime * 2) * (4 + b.depth * 9);
      const bankX = cx * width + c * along - s * band + flutter;
      const bankY = cy * height + s * along + c * band + flutter * .38;
      const scatter = smooth(0, .45, part - b.delay) * (1 - smooth(.56, 1.17, part - b.delay));
      const arc = smooth(.01, 1.15, part - b.delay);
      const rootX = stageCX + b.tx * artWidth;
      const rootY = stageCY + b.ty * artWidth * .8;
      const ribbon = width < 760 ? 95 : 202;
      const swing = Math.sin(arc * Math.PI * 1.43);
      const travelX = stageCX + (direction * swing * .76 + b.along * .80) * ribbon;
      const travelY = stageCY - scatter * ribbon * (.43 + .28 * wave) +
        (b.across * .23 + b.along * .19 * direction) * ribbon;

      const tx = mix(bankX, mix(rootX, travelX, scatter), workWeight);
      const ty = mix(bankY, mix(rootY, travelY, scatter), workWeight);
      if (!initialized) {
        b.x = tx;
        b.y = ty;
        b.heading = turn + .38;
        continue;
      }

      // The scroll offset translates only the portion attached to the stage.
      // Velocity belongs to the bird and is kept during interrupted transitions.
      b.y -= offset * workWeight;
      const spring = forming ? 107 : 72 + 19 * b.depth;
      let ax = (tx - b.x) * spring;
      let ay = (ty - b.y) * spring;

      if (!forming) {
        const cell = groups[i];
        const cellX = cell % cols, cellY = Math.floor(cell / cols);
        let n = 0, avgVX = 0, avgVY = 0, centerX = 0, centerY = 0;
        for (let line = Math.max(0, cellY - 1); line <= Math.min(rows - 1, cellY + 1); line++) {
          for (let col = Math.max(0, cellX - 1); col <= Math.min(cols - 1, cellX + 1); col++) {
            let j = cells[line * cols + col];
            for (let checked = 0; j !== -1 && checked < 9; checked++, j = nextBird[j]) {
              if (j === i) continue;
              const other = birds[j];
              const dx = b.x - other.x, dy = b.y - other.y;
              const squared = dx * dx + dy * dy;
              if (squared > 1296) continue;
              avgVX += other.vx;
              avgVY += other.vy;
              centerX += other.x;
              centerY += other.y;
              n++;
              if (squared < 93) {
                const separation = 16 * (1 - squared / 93);
                ax += dx * separation;
                ay += dy * separation;
              }
            }
          }
        }
        if (n > 0) {
          ax += (avgVX / n - b.vx) * .83 + (centerX / n - b.x) * 2.2;
          ay += (avgVY / n - b.vy) * .83 + (centerY / n - b.y) * 2.2;
        }
        if (nearBreeze && workWeight < .78) {
          const dx = b.x - breeze.x, dy = b.y - breeze.y;
          const amount = clamp(1 - (dx * dx + dy * dy) / 6800) * 42;
          ax += dx * amount;
          ay += dy * amount;
        }
      }

      const drag = Math.exp(-dt * (forming ? 14.2 : 13.5));
      b.vx = clamp((b.vx + ax * dt) * drag, -1150, 1150);
      b.vy = clamp((b.vy + ay * dt) * drag, -1150, 1150);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const speedSq = b.vx * b.vx + b.vy * b.vy;
      const desired = speedSq > 700 ? Math.atan2(b.vy, b.vx) : turn + .43;
      const delta = Math.atan2(Math.sin(desired - b.heading), Math.cos(desired - b.heading));
      b.heading += delta * (1 - Math.exp(-dt * 10));
    }
    initialized = true;
  }

  function addWing(bird, size) {
    const { x, y, heading } = bird;
    const c = Math.cos(heading) * size, s = Math.sin(heading) * size;
    const beat = Math.sin(bird.wing + elapsed * (13 + bird.depth * 6));
    const sweep = .4 - beat * .42;
    const span = .82 + .45 * Math.abs(beat);
    sky.moveTo(x + 1.08 * c, y + 1.08 * s);
    sky.quadraticCurveTo(x + .08 * c - .37 * s, y + .08 * s + .37 * c, x - sweep * c - span * s, y - sweep * s + span * c);
    sky.quadraticCurveTo(x - .82 * c - .28 * s, y - .82 * s + .28 * c, x - .69 * c, y - .69 * s);
    sky.quadraticCurveTo(x - .81 * c + .28 * s, y - .81 * s - .28 * c, x - sweep * c + span * s, y - sweep * s - span * c);
    sky.quadraticCurveTo(x + .08 * c + .37 * s, y + .08 * s - .37 * c, x + 1.08 * c, y + 1.08 * s);
    sky.closePath();
  }

  function render(scene) {
    sky.clearRect(0, 0, width, height);
    const impact = scene.part > 0 ? Math.sin(clamp(scene.part / 1.36) * Math.PI) : 0;
    const ghost = workWeight >= .9 && scene.part > 1.24 ? '.12' : '.025';
    if (stage.style.getPropertyValue('--ghost') !== ghost) stage.style.setProperty('--ghost', ghost);

    for (let palette = 0; palette < 4; palette++) {
      const colors = [sunlit, twilight, neutral, colorSets[active]][palette];
      for (let layer = 0; layer < 3; layer++) {
        sky.beginPath();
        for (let i = layer; i < count; i += 3) {
          const b = birds[i];
          if (b.x < -8 || b.x > width + 8 || b.y < -8 || b.y > height + 8) continue;
          const overStage = b.x >= stageBox.left && b.x <= stageBox.right && b.y >= stageBox.top && b.y <= stageBox.bottom;
          const overPhoto = b.y < scene.bankTop && (mobile ? b.y > scene.bankTop - width / 1.32 : b.x > width * .51);
          const overLight = b.y < scene.bankTop || b.y >= scene.finalTop || (b.y >= scene.bioTop && b.y < scene.paperTop);
          const tone = overStage ? 3 : overPhoto ? 2 : overLight ? 0 : 1;
          if (tone !== palette) continue;
          const distance = b.depth ** 2;
          const size = (.69 + distance * 2.05) * (mobile ? .82 : 1) *
            (overStage ? 1.2 : 1 + b.group * .21) * (1 + impact * .40 * workWeight);
          addWing(b, size);
        }
        sky.fillStyle = colors[layer];
        sky.fill();
      }
    }
  }

  function tick(now) {
    frame = 0;
    const dt = last ? clamp((now - last) / 1000, .001, .032) : 1 / 60;
    last = now;
    elapsed += dt;
    const scene = sceneFrame();
    fly(dt, scene);
    render(scene);
    requestDraw();
  }

  function requestDraw() {
    if (!paused && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }

  function setMotion(value) {
    paused = value;
    page.classList.toggle('motion-paused', paused);
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Resume flock motion' : 'Pause flock motion');
    stage.toggleAttribute('data-flight', !paused);
    canvas.hidden = paused;
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (paused) {
      initialized = false;
      change = -Infinity;
      hero.style.removeProperty('--photo-drift');
      crossing.style.removeProperty('--land-drift');
      parallaxAt = NaN;
    }
    requestDraw();
  }

  flight = { retarget };
  addEventListener('resize', measure, { passive: true });
  new ResizeObserver(() => {
    stageBox = stage.getBoundingClientRect();
  }).observe(stage);
  addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') {
      breeze.x = event.clientX;
      breeze.y = event.clientY;
      breeze.time = elapsed;
    }
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    } else requestDraw();
  });
  motionPreference.addEventListener('change', event => setMotion(event.matches));
  toggle.addEventListener('click', () => setMotion(!paused));
  toggle.hidden = false;
  measure();
  setMotion(motionPreference.matches);
})();
