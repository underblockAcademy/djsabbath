/* =========================================================
   DJ Sabbath — motion engine
   - Pointer (desktop) and device tilt (phones) drive parallax
   - Scroll speed drives the marquee and the "energy" meter
   - Fully respects prefers-reduced-motion + a manual toggle
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Contact config: edit here ---------- */
  const WHATSAPP_NUMBER = '2349121982158'; // international format, digits only
  const WHATSAPP_MESSAGES = {               // picked by the link's data-book value
    default: 'Hi DJ Sabbath, I’d like to book you for an event.',
    photo: 'Hi, I’d like to book a photography session.',
  };

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const STORAGE_KEY = 'djsabbath:motion';

  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqCoarse = window.matchMedia('(pointer: coarse)');

  /* ---------- Booking links ---------- */
  $$('[data-book]').forEach((a) => {
    const msg = WHATSAPP_MESSAGES[a.dataset.book] || WHATSAPP_MESSAGES.default;
    a.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  });

  const year = $('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  /* =========================================================
     Motion preference
     ========================================================= */
  const readSaved = () => { try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; } };
  const save = (v) => { try { localStorage.setItem(STORAGE_KEY, v); } catch (e) { /* private mode */ } };

  let motionOn = root.getAttribute('data-motion') !== 'off';
  const toggleBtn = $('[data-motion-toggle]');
  const toggleLabel = $('[data-motion-label]');
  const tiltBtn = $('[data-tilt-permission]');

  function setMotion(on, persist) {
    motionOn = on;
    root.setAttribute('data-motion', on ? 'on' : 'off');
    if (persist) save(on ? 'on' : 'off');
    syncUI();
    if (on) start(); else stop();
  }

  function syncUI() {
    if (typeof syncHeroVideo === 'function') syncHeroVideo();
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', String(motionOn));
    if (toggleLabel) toggleLabel.textContent = motionOn ? 'on' : 'off';
    if (tiltBtn) {
      tiltBtn.hidden = !(motionOn && tilt.offerPrompt && tilt.needsPermission && !tilt.active && mqCoarse.matches);
    }
  }

  if (toggleBtn) toggleBtn.addEventListener('click', () => setMotion(!motionOn, true));

  // Follow the OS setting live, unless the visitor has made their own choice.
  const onReduceChange = (e) => { if (!readSaved()) setMotion(!e.matches, false); };
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduceChange);
  else if (mqReduce.addListener) mqReduce.addListener(onReduceChange);

  /* =========================================================
     Shared motion state
     ========================================================= */
  const state = {
    tx: 0, ty: 0,           // target deflection (-1..1)
    x: 0, y: 0,             // smoothed deflection
    tpx: window.innerWidth * 0.7, tpy: window.innerHeight * 0.3, // spotlight target
    px: window.innerWidth * 0.7, py: window.innerHeight * 0.3,
    energy: 0,
    scrollV: 0,             // px/s, signed
  };
  const written = {};
  const setVar = (name, value) => {
    if (written[name] === value) return;
    written[name] = value;
    root.style.setProperty(name, value);
  };

  /* ---------- Pointer (mouse / pen) ---------- */
  let lastPX = null, lastPY = null;
  window.addEventListener('pointermove', (e) => {
    if (!motionOn || e.pointerType === 'touch') return;
    const w = window.innerWidth, h = window.innerHeight;
    state.tx = (e.clientX / w) * 2 - 1;
    state.ty = (e.clientY / h) * 2 - 1;
    state.tpx = e.clientX; state.tpy = e.clientY;
    if (lastPX !== null) {
      const d = Math.hypot(e.clientX - lastPX, e.clientY - lastPY);
      state.energy = Math.min(1, state.energy + d / 900);
    }
    lastPX = e.clientX; lastPY = e.clientY;
    wake();
  }, { passive: true });

  // Cursor left the window: drift back to centre
  window.addEventListener('mouseout', (e) => {
    if (e.relatedTarget) return;
    state.tx = 0; state.ty = 0; lastPX = null; wake();
  });

  /* ---------- Device tilt (phones / tablets) ---------- */
  const tilt = {
    needsPermission: typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission === 'function',
    listening: false,
    active: false,        // true once real readings arrive
    offerPrompt: false,   // only offer the iOS prompt if no readings show up on their own
    base: null,
    last: null,
  };

  function screenAngle() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
    return typeof window.orientation === 'number' ? window.orientation : 0;
  }

  function onOrientation(e) {
    if (e.beta == null || e.gamma == null) return;
    if (!tilt.active) { tilt.active = true; syncUI(); }
    if (!motionOn) return;

    let x = e.gamma, y = e.beta;
    const a = screenAngle();
    if (a === 90) { x = e.beta; y = -e.gamma; }
    else if (a === -90 || a === 270) { x = -e.beta; y = e.gamma; }
    else if (a === 180) { x = -e.gamma; y = -e.beta; }

    // The neutral position slowly follows how the phone is being held,
    // so only *changes* in tilt move the page.
    if (!tilt.base) tilt.base = { x, y };
    tilt.base.x += (x - tilt.base.x) * 0.004;
    tilt.base.y += (y - tilt.base.y) * 0.004;

    const RANGE = 16; // degrees for full deflection
    state.tx = clamp((x - tilt.base.x) / RANGE, -1, 1);
    state.ty = clamp((y - tilt.base.y) / RANGE, -1, 1);
    state.tpx = window.innerWidth * (0.5 + state.tx * 0.4);
    state.tpy = window.innerHeight * (0.35 + state.ty * 0.3);

    if (tilt.last) {
      const d = Math.abs(x - tilt.last.x) + Math.abs(y - tilt.last.y);
      state.energy = Math.min(1, state.energy + d / 60);
    }
    tilt.last = { x, y };
    wake();
  }

  function listenTilt() {
    if (tilt.listening || !('DeviceOrientationEvent' in window)) return;
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    tilt.listening = true;
  }

  if (mqCoarse.matches) {
    listenTilt(); // on iOS this only yields data once permission is granted
    setTimeout(() => { tilt.offerPrompt = true; syncUI(); }, 1500);
  }

  if (tiltBtn) {
    tiltBtn.addEventListener('click', async () => {
      try {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res === 'granted') listenTilt();
      } catch (err) { /* dismissed or unsupported */ }
      tilt.needsPermission = false; // don't keep nagging this visit
      syncUI();
    });
  }

  /* ---------- Scroll ---------- */
  const header = $('[data-header]');
  const hero = $('[data-hero]');
  const motionUI = $('.motion-ui');
  let lastY = window.scrollY, lastT = performance.now(), untuck = 0;

  // The motion pill steps aside while you scroll down, and returns when you pause or scroll up.
  function tuckControls(y, prev) {
    if (!motionUI) return;
    if (y > prev + 2 && y > 160) motionUI.classList.add('is-tucked');
    else if (y < prev - 2) motionUI.classList.remove('is-tucked');
    clearTimeout(untuck);
    untuck = setTimeout(() => motionUI.classList.remove('is-tucked'), 1400);
  }

  function onScroll() {
    const y = window.scrollY, now = performance.now();
    const dt = Math.max(8, now - lastT);
    const v = ((y - lastY) / dt) * 1000;
    state.scrollV = state.scrollV * 0.5 + v * 0.5;
    if (motionOn) state.energy = Math.min(1, state.energy + Math.abs(y - lastY) / 2500);
    tuckControls(y, lastY);
    lastY = y; lastT = now;

    if (header) header.classList.toggle('is-scrolled', y > 24);
    if (hero && motionOn) {
      const h = hero.offsetHeight || 1;
      setVar('--hero-p', clamp(y / h, 0, 1).toFixed(4));
    }
    wake();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);

  /* ---------- Marquee ---------- */
  const marquee = $('[data-marquee]');
  const track = $('[data-marquee-track]');
  let mqX = 0, mqDir = -1, mqHalf = 0, mqVisible = true;
  const measureMarquee = () => { if (track) mqHalf = track.scrollWidth / 2; };
  measureMarquee();
  window.addEventListener('resize', measureMarquee);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureMarquee);
  if (marquee && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { mqVisible = en.isIntersecting; if (mqVisible) wake(); }).observe(marquee);
  }

  /* ---------- Hero clip: the same shot, alive ---------- */
  // Autoplays muted while it is in view, steps aside for the motion toggle,
  // and hands the drawn deck back whenever it is paused.
  const heroVideo = $('[data-hero-video]');
  const stageUI = $('[data-stage-ui]');
  const playBtn = $('[data-video-toggle]');
  const playLabel = $('[data-video-toggle-label]');
  const soundBtn = $('[data-video-sound]');
  const soundLabel = $('[data-video-sound-label]');
  var heroVideoReady = false; // hoisted: syncUI can fire before this block runs
  let videoWanted = true;   // the visitor has not asked for a pause
  let videoInView = true;
  let blocked = false;      // the browser refused to autoplay

  function labelPlayState() {
    if (!playBtn) return;
    const running = videoWanted && motionOn && !blocked;
    playBtn.setAttribute('aria-pressed', String(running));
    if (playLabel) playLabel.textContent = running ? 'Pause the set' : 'Play the set';
  }

  // Ask the browser to play whenever the set is wanted and on screen. Never
  // gate this on readyState: with preload="metadata" a browser can sit at
  // HAVE_METADATA forever until something asks it to play.
  function syncHeroVideo() {
    if (!heroVideoReady || !heroVideo || !hero) return;
    const wants = videoWanted && motionOn && videoInView && !document.hidden;
    if (wants) {
      const p = heroVideo.play();
      if (p && p.catch) {
        p.catch(() => {
          // Autoplay refused (iOS Low Power Mode, a strict autoplay setting):
          // keep the photo and let the pill offer a tap to start it.
          blocked = true;
          hero.classList.remove('is-live');
          labelPlayState();
        });
      }
    } else if (!heroVideo.paused) {
      heroVideo.pause();
    }
    labelPlayState();
  }

  if (heroVideo) {
    heroVideoReady = true;
    heroVideo.muted = true;
    if (stageUI) stageUI.hidden = false;

    // The clip fades in only once frames are actually running.
    heroVideo.addEventListener('playing', () => {
      blocked = false;
      hero.classList.add('is-live');
      labelPlayState();
    });
    heroVideo.addEventListener('pause', () => {
      hero.classList.remove('is-live');
      labelPlayState();
    });
    heroVideo.addEventListener('loadeddata', syncHeroVideo);
    heroVideo.addEventListener('error', () => {
      // The file is missing or the browser cannot decode it: hide the
      // controls and leave the photo in place.
      if (stageUI) stageUI.hidden = true;
      hero.classList.remove('is-live');
    });

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        const running = videoWanted && motionOn && !blocked;
        videoWanted = !running;
        blocked = false;                       // a click is a user gesture
        if (videoWanted && !motionOn) setMotion(true, true);
        else syncHeroVideo();
      });
    }

    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        heroVideo.muted = !heroVideo.muted;
        soundBtn.setAttribute('aria-pressed', String(!heroVideo.muted));
        if (soundLabel) soundLabel.textContent = heroVideo.muted ? 'Sound on' : 'Sound off';
        if (!heroVideo.muted) { videoWanted = true; blocked = false; syncHeroVideo(); }
      });
    }

    if (hero && 'IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => {
        videoInView = en.isIntersecting;
        syncHeroVideo();
      }, { threshold: 0.12 }).observe(hero);
    }

    document.addEventListener('visibilitychange', syncHeroVideo);
    syncHeroVideo();
  }

  /* ---------- Live deck: jog wheel, level meters ---------- */
  const jog = $('[data-jog]');
  const disc = $('[data-jog-disc]');
  const vus = $$('[data-vu]');
  const BEAT = 60 / 124;          // seconds per beat (124 BPM, matches --beat in CSS)
  const SPIN = 200;               // 33⅓ rpm = 200°/s
  const deck = {
    visible: true, angle: 0, speed: SPIN,
    grab: false, lastA: 0, lastT: 0, dragV: 0,
    levels: vus.map(() => 0.4),
  };
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { deck.visible = en.isIntersecting; if (deck.visible) wake(); }).observe(hero);
  }

  // Angle of the pointer around the jog's centre, undoing the perspective squash.
  function jogAngle(e) {
    const r = jog.getBoundingClientRect();
    const k = r.height / r.width || 1;
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / k;
    return Math.atan2(dy, dx) * 180 / Math.PI;
  }

  if (jog && disc) {
    jog.addEventListener('pointerdown', (e) => {
      if (!motionOn) return;
      deck.grab = true; deck.lastA = jogAngle(e); deck.lastT = performance.now(); deck.dragV = 0;
      jog.classList.add('is-grabbing');
      jog.setPointerCapture(e.pointerId);
      e.preventDefault();
      wake();
    });
    jog.addEventListener('pointermove', (e) => {
      if (!deck.grab) return;
      const a = jogAngle(e), now = performance.now();
      let d = a - deck.lastA;
      if (d > 180) d -= 360; else if (d < -180) d += 360;
      deck.angle += d;
      deck.dragV = d / Math.max(0.008, (now - deck.lastT) / 1000);
      state.energy = Math.min(1, state.energy + Math.abs(d) / 240);
      deck.lastA = a; deck.lastT = now;
      wake();
    });
    const release = () => {
      if (!deck.grab) return;
      deck.grab = false;
      jog.classList.remove('is-grabbing');
      // let go: carry the flick, then the motor pulls it back to 33⅓
      deck.speed = clamp(deck.dragV, -2400, 2400);
    };
    jog.addEventListener('pointerup', release);
    jog.addEventListener('pointercancel', release);
    jog.addEventListener('lostpointercapture', release);
  }

  function runDeck(t, dt) {
    if (!disc || !deck.visible) return false;
    if (!deck.grab) {
      // scrolling scratches the record: forward when you scroll down, rewind when you scroll up
      const target = SPIN + clamp(state.scrollV * 0.45, -1800, 1800);
      deck.speed += (target - deck.speed) * (1 - Math.pow(0.002, dt));
      deck.angle += deck.speed * dt;
    } else if (performance.now() - deck.lastT > 60) {
      deck.dragV *= 0.5; // hand resting on the platter
    }
    deck.angle %= 360;
    disc.style.transform = `rotate(${deck.angle.toFixed(2)}deg)`;

    // meters: punch on every beat, ride higher with energy and scratching
    const phase = ((t / 1000) / BEAT) % 1;
    const hit = Math.exp(-phase * 5);
    const scratch = Math.min(1, Math.abs(deck.speed - SPIN) / 1200);
    vus.forEach((el, i) => {
      const goal = clamp(0.28 + 0.42 * hit + 0.3 * state.energy + 0.25 * scratch + (Math.random() - 0.5) * 0.12 + i * 0.04, 0.08, 1);
      const cur = deck.levels[i];
      deck.levels[i] = goal > cur ? cur + (goal - cur) * 0.6 : cur + (goal - cur) * (1 - Math.pow(0.02, dt));
      el.style.transform = `scaleX(${deck.levels[i].toFixed(3)})`;
    });
    return true;
  }

  /* =========================================================
     Animation loop — runs only while something is moving
     ========================================================= */
  let raf = 0, lastFrame = 0, running = false;

  function wake() {
    if (!motionOn || raf || document.hidden) return;
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(0.064, (t - lastFrame) / 1000) || 0.016;
    lastFrame = t;

    const k = 1 - Math.pow(0.002, dt);    // pointer smoothing
    const ks = 1 - Math.pow(0.0005, dt);  // spotlight smoothing
    state.x += (state.tx - state.x) * k;
    state.y += (state.ty - state.y) * k;
    state.px += (state.tpx - state.px) * ks;
    state.py += (state.tpy - state.py) * ks;
    state.energy *= Math.pow(0.18, dt);
    state.scrollV *= Math.pow(0.04, dt);

    setVar('--mx', state.x.toFixed(4));
    setVar('--my', state.y.toFixed(4));
    setVar('--px', `${state.px.toFixed(1)}px`);
    setVar('--py', `${state.py.toFixed(1)}px`);
    setVar('--energy', state.energy.toFixed(3));

    let marqueeActive = false;
    if (track && mqHalf && mqVisible) {
      if (Math.abs(state.scrollV) > 30) mqDir = state.scrollV > 0 ? -1 : 1;
      const speed = 45 + Math.min(1600, Math.abs(state.scrollV) * 0.9);
      mqX += mqDir * speed * dt;
      if (mqX <= -mqHalf) mqX += mqHalf;
      if (mqX > 0) mqX -= mqHalf;
      const skew = clamp(state.scrollV * -0.006, -10, 10);
      track.style.transform = `translate3d(${mqX.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
      marqueeActive = true;
    }

    const deckActive = runDeck(t, dt);

    const settling =
      Math.abs(state.tx - state.x) > 0.0005 || Math.abs(state.ty - state.y) > 0.0005 ||
      Math.abs(state.tpx - state.px) > 0.5 || Math.abs(state.tpy - state.py) > 0.5 ||
      state.energy > 0.002;

    if (motionOn && !document.hidden && (settling || marqueeActive || deckActive)) {
      raf = requestAnimationFrame(frame);
    }
  }

  function start() {
    if (running) return;
    running = true;
    onScroll();
    wake();
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    Object.assign(state, { tx: 0, ty: 0, x: 0, y: 0, energy: 0, scrollV: 0 });
    ['--mx', '--my', '--px', '--py', '--energy', '--hero-p'].forEach((n) => {
      root.style.removeProperty(n); delete written[n];
    });
    if (track) track.style.transform = '';
    if (disc) disc.style.transform = '';
    vus.forEach((el) => { el.style.transform = ''; });
    deck.grab = false; deck.speed = SPIN;
    $$('[data-magnetic], [data-tilt]').forEach((el) => {
      ['--tx', '--ty', '--rx', '--ry'].forEach((n) => el.style.removeProperty(n));
    });
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  /* =========================================================
     Hover interactions (mouse only)
     ========================================================= */
  const isMouse = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';

  // Magnetic buttons lean toward the cursor
  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      if (!motionOn || !isMouse(e)) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.setProperty('--tx', `${(dx * 0.28).toFixed(1)}px`);
      el.style.setProperty('--ty', `${(dy * 0.38).toFixed(1)}px`);
    });
    el.addEventListener('pointerleave', () => {
      el.style.removeProperty('--tx');
      el.style.removeProperty('--ty');
    });
  });

  // Service cards tilt under the cursor
  $$('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      if (!isMouse(e)) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      if (!motionOn) return;
      el.style.setProperty('--ry', `${((px - 0.5) * 16).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${((0.5 - py) * 16).toFixed(2)}deg`);
    });
    el.addEventListener('pointerleave', () => {
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
    });
  });

  /* =========================================================
     Scroll reveal + active nav
     ========================================================= */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));

    const links = new Map($$('[data-nav]').map((a) => [a.dataset.nav, a]));
    const navIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => { a.classList.remove('is-active'); a.removeAttribute('aria-current'); });
        const a = links.get(en.target.dataset.section);
        if (a) { a.classList.add('is-active'); a.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('[data-section]').forEach((s) => navIO.observe(s));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Go ---------- */
  syncUI();
  if (motionOn) start();
})();
