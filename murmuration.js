(() => {
  const canvas = document.querySelector('.murmuration');
  const toggle = document.querySelector('.motion-toggle');
  const context = canvas.getContext('2d');
  if (!context) return;

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const compactLayout = matchMedia('(max-width: 43rem)');
  let motionEnabled = !motionPreference.matches;
  let inView = true;
  let width = 0;
  let height = 0;
  let count = 0;
  let elapsed = 0;
  let lastFrame = null;
  let animationFrame = null;

  // Starting positions are repeatable, including the reduced-motion frame.
  let seed = 213;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const birds = Array.from({ length: 900 }, () => ({
    along: ((random() + random()) / 2) * 2 - 1,
    across: random() + random() - 1,
    depth: random() + random() - 1,
    rhythm: random() * Math.PI * 2,
    size: .7 + random() * .85,
  }));

  function drawFlock() {
    if (!width || !height) return;

    context.clearRect(0, 0, width, height);

    const compact = compactLayout.matches;
    const phase = 2.5 + elapsed * .24;
    const span = Math.min(width * (compact ? .92 : .46), height * 1.13);
    const centerX = width * (compact ? .51 : .69) + span * .065 * Math.sin(phase * .61);
    const centerY = height * (compact ? .235 : .39) + span * .055 * Math.cos(phase * .89);
    const bank = .32 * Math.sin(phase * .83) - .1;
    const spread = .87 + .18 * Math.cos(phase);
    const tilt = .54 + .27 * Math.sin(phase * .76);
    const wingbeatTime = elapsed * 11;
    const restSize = compact ? 1.1 : 1.55;

    context.beginPath();
    context.fillStyle = 'rgba(12, 17, 22, .84)';

    for (let i = 0; i < count; i++) {
      const bird = birds[i];
      const u = bird.along + .029 * Math.sin(phase * 2 + bird.rhythm);
      const bend = phase + u * 3.45;
      const taper = Math.sqrt(Math.max(0, 1 - u * u));
      const pulse = Math.sin(u * 5.1 - phase * 1.8);
      const thickness = taper * (.135 + .06 * pulse);
      const across = bird.across * thickness;
      const depth = bird.depth * taper;

      // A compression wave travels along the flock as the plume banks.
      const sweepX = u * .47 * spread + .105 * Math.sin(bend) + .09 * depth;
      const sweepY = .118 * Math.sin(bend * tilt) + .077 * Math.cos(u * 4.9 - phase);
      const x = centerX + span * (sweepX + across * Math.cos(bend + bank));
      const y = centerY + span * (sweepY + bank * sweepX + across + .055 * depth);

      const size = restSize * bird.size * (1 + depth * .34);
      const wingbeat = Math.sin(wingbeatTime + bird.rhythm);
      const climb = bank + .3 * Math.cos(bend);
      const rise = size * (.52 + .75 * wingbeat);
      const wing = size * (1.42 - .18 * Math.abs(wingbeat));

      context.moveTo(x - wing, y + climb * wing - rise);
      context.quadraticCurveTo(x - size * .52, y - rise * .55, x, y - size * .27);
      context.quadraticCurveTo(x + size * .52, y - rise * .65, x + wing, y - climb * wing - rise);
      context.quadraticCurveTo(x + size * .42, y + size * .25, x, y + size * .42);
      context.quadraticCurveTo(x - size * .43, y + size * .2, x - wing, y + climb * wing - rise);
      context.closePath();
    }

    context.fill();
  }

  function animate(timestamp) {
    if (lastFrame !== null) {
      elapsed += Math.min((timestamp - lastFrame) / 1000, .06);
    }
    lastFrame = timestamp;
    drawFlock();
    animationFrame = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    toggle.textContent = motionEnabled ? 'Pause motion' : 'Play motion';

    if (motionEnabled && inView && !document.hidden) {
      if (animationFrame === null) animationFrame = requestAnimationFrame(animate);
    } else if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
      lastFrame = null;
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    count = Math.min(birds.length, Math.max(210, Math.round(width * .72)));
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    drawFlock();
  }

  toggle.addEventListener('click', () => {
    motionEnabled = !motionEnabled;
    updatePlayback();
  });

  motionPreference.addEventListener('change', event => {
    motionEnabled = !event.matches;
    updatePlayback();
  });

  document.addEventListener('visibilitychange', updatePlayback);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updatePlayback();
  }).observe(canvas);

  resize();
  toggle.hidden = false;
  updatePlayback();
})();
