/* =========================================================
   Technical Photography page
   - Loupe: inspect the portrait at full resolution with a live
     pixel readout (position + colour under the crosshair)
   - Palette swatches jump the loupe to where each colour was measured
   - On phones, tilting nudges the loupe (motion engine in script.js)
   ========================================================= */
(() => {
  'use strict';

  const SRC_W = 852, SRC_H = 1280;
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const motionOn = () => root.getAttribute('data-motion') !== 'off';
  const coarse = window.matchMedia('(pointer: coarse)');

  // Viewfinder hint matches the device
  const rec = $('.viewfinder__rec');
  const hint = $('[data-loupe-hint]');
  if (coarse.matches) {
    if (rec) rec.textContent = 'Key light · tilt to relight';
    if (hint) hint.textContent = 'Tap the photo to inspect it at full resolution, tilt your phone to move the lens — or pick a colour below to jump to where it was measured.';
  }

  const stage = $('[data-loupe]');
  if (!stage) return;
  const img = $('[data-loupe-img]', stage);
  const lens = $('[data-loupe-lens]', stage);
  const chip = $('[data-loupe-chip]', stage);
  const text = $('[data-loupe-text]', stage);
  const readout = $('[data-loupe-readout]', stage);
  const swatches = $$('[data-sample]');

  const pos = { x: 466 / SRC_W, y: 515 / SRC_H };   // start on the eyes
  const base = { x: pos.x, y: pos.y };
  let box = { w: 1, h: 1 }, lensSize = 160, bgW = 1, bgH = 1;
  let pixels = null;

  const pad4 = (n) => String(n).padStart(4, '0');
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

  function readPixels() {
    try {
      const c = document.createElement('canvas');
      c.width = SRC_W; c.height = SRC_H;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, SRC_W, SRC_H);
      pixels = ctx.getImageData(0, 0, SRC_W, SRC_H).data;
    } catch (e) { pixels = null; /* e.g. opened from file:// */ }
  }

  function sample(sx, sy) {
    if (!pixels) return null;
    let r = 0, g = 0, b = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = clamp(sx + dx, 0, SRC_W - 1), y = clamp(sy + dy, 0, SRC_H - 1);
        const i = (y * SRC_W + x) * 4;
        r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; n++;
      }
    }
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  }

  function layout() {
    const r = stage.getBoundingClientRect();
    box = { w: r.width || 1, h: r.height || 1 };
    lensSize = lens.offsetWidth || 160;
    const zoom = clamp((SRC_W / box.w) * 1.3, 2, 4);
    bgW = box.w * zoom; bgH = box.h * zoom;
    lens.style.backgroundSize = `${bgW.toFixed(1)}px ${bgH.toFixed(1)}px`;
    place(pos.x, pos.y);
  }

  function place(nx, ny) {
    pos.x = clamp(nx, 0, 1); pos.y = clamp(ny, 0, 1);
    const px = pos.x * box.w, py = pos.y * box.h;
    lens.style.setProperty('--lx', `${px.toFixed(1)}px`);
    lens.style.setProperty('--ly', `${py.toFixed(1)}px`);
    lens.style.backgroundPosition =
      `${(lensSize / 2 - pos.x * bgW).toFixed(1)}px ${(lensSize / 2 - pos.y * bgH).toFixed(1)}px`;

    // readout sits under the lens, or above it near the bottom edge
    let ry = py + lensSize / 2 + 10;
    if (ry + 34 > box.h) ry = py - lensSize / 2 - 40;
    const rx = clamp(px, 92, box.w - 92);
    readout.style.setProperty('--rx', `${rx.toFixed(1)}px`);
    readout.style.setProperty('--ry', `${ry.toFixed(1)}px`);

    const sx = Math.round(pos.x * (SRC_W - 1)), sy = Math.round(pos.y * (SRC_H - 1));
    const c = sample(sx, sy);
    text.textContent = `X ${pad4(sx)} · Y ${pad4(sy)}` + (c ? ` · ${hex(...c)}` : '');
    if (c) chip.style.setProperty('--sc', `rgb(${c.join(',')})`);
  }

  let jumpTimer = 0;
  function jumpTo(nx, ny) {
    if (motionOn()) {
      stage.classList.add('is-jumping');
      clearTimeout(jumpTimer);
      jumpTimer = setTimeout(() => stage.classList.remove('is-jumping'), 720);
    }
    base.x = nx; base.y = ny;
    place(nx, ny);
  }

  function fromEvent(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }

  // Mouse / pen: the lens follows the pointer
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    stage.classList.remove('is-jumping');
    const p = fromEvent(e);
    base.x = p.x; base.y = p.y;
    place(p.x, p.y);
    swatches.forEach((s) => s.classList.remove('is-active'));
  });
  // Touch: tap to place the lens
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const p = fromEvent(e);
    jumpTo(p.x, p.y);
    swatches.forEach((s) => s.classList.remove('is-active'));
  });

  // Palette: jump to where each colour was measured
  swatches.forEach((btn) => {
    const [sx, sy] = btn.dataset.sample.split(',').map(Number);
    const go = () => {
      swatches.forEach((s) => s.classList.toggle('is-active', s === btn));
      jumpTo(sx / SRC_W, sy / SRC_H);
    };
    btn.addEventListener('click', go);
    btn.addEventListener('focus', go);
    btn.addEventListener('mouseenter', go);
  });

  // Phones: tilting nudges the lens around its resting point
  let visible = false, raf = 0;
  function tiltLoop() {
    raf = 0;
    if (!visible || !coarse.matches || !motionOn()) return;
    const mx = parseFloat(root.style.getPropertyValue('--mx')) || 0;
    const my = parseFloat(root.style.getPropertyValue('--my')) || 0;
    if (!stage.classList.contains('is-jumping') && (mx || my)) {
      const nx = clamp(base.x + mx * 0.22, 0, 1), ny = clamp(base.y + my * 0.16, 0, 1);
      if (Math.abs(nx - pos.x) > 0.001 || Math.abs(ny - pos.y) > 0.001) place(nx, ny);
    }
    raf = requestAnimationFrame(tiltLoop);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tiltLoop);
    }).observe(stage);
  }

  function init() {
    lens.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
    readPixels();
    layout();
  }
  if (img.complete && img.naturalWidth) init();
  else img.addEventListener('load', init, { once: true });
  window.addEventListener('resize', layout);
})();
