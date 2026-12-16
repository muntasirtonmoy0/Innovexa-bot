// =========================================================
// INNOVBEXA STUDIO — SHARED INTERACTIVE ENGINE
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFunctionalMode = document.body.classList.contains('functional-mode');

  // 1. Initialize 3D Tubes Cursor Background on non-functional pages
  if (!isFunctionalMode && !prefersReducedMotion) {
    initTubesBackground();
  }

  // 2. Intro Stage & Per-Glyph Hero Reveal (index.html)
  initIntroAndHero(prefersReducedMotion);

  // 3. Scroll Reveal Observer
  initScrollReveals(prefersReducedMotion);

  // 4. Right-Side Scroll Dots (index.html)
  initScrollDots();

  // 5. Four Per-Tile Engine Canvases (index.html)
  if (!prefersReducedMotion) {
    initEngineTiles();
    initSpectrumField();
  }
});

// ---------------------------------------------------------
// 1. 3D INTERACTIVE TUBES BACKGROUND (Adapted from ThreeJS Component)
// ---------------------------------------------------------
async function initTubesBackground() {
  const canvas = document.getElementById('tubes-canvas');
  if (!canvas) return;

  try {
    const module = await import('https://cdn.jsdelivr.net/npm/threejs-components@0.0.19/build/cursors/tubes1.min.js');
    const TubesCursor = module.default;

    // Adapted to Innovbexa Studio's Electric Cyan, Indigo, and Emerald palette
    const app = TubesCursor(canvas, {
      tubes: {
        colors: ['#38bdf8', '#818cf8', '#34d399'],
        lights: {
          intensity: 200,
          colors: ['#38bdf8', '#4f46e5', '#34d399', '#818cf8']
        }
      }
    });

    // Click anywhere on background to cycle neon variations within brand harmony
    const palettes = [
      { tubes: ['#38bdf8', '#818cf8', '#34d399'], lights: ['#38bdf8', '#4f46e5', '#34d399', '#7dd3fc'] },
      { tubes: ['#4f46e5', '#38bdf8', '#a855f7'], lights: ['#818cf8', '#38bdf8', '#6366f1', '#34d399'] },
      { tubes: ['#34d399', '#38bdf8', '#6366f1'], lights: ['#34d399', '#38bdf8', '#4f46e5', '#a5f3fc'] }
    ];
    let pIndex = 0;

    document.addEventListener('click', (e) => {
      // Ignore clicks on interactive controls/links
      if (e.target.closest('a, button, input, select, summary, .glass-card')) return;
      pIndex = (pIndex + 1) % palettes.length;
      if (app?.tubes) {
        app.tubes.setColors(palettes[pIndex].tubes);
        app.tubes.setLightsColors(palettes[pIndex].lights);
      }
    });
  } catch (err) {
    console.warn('3D Tubes background fallback active:', err);
  }
}

// ---------------------------------------------------------
// 2. INTRO STAGE & PER-GLYPH HEADLINE RISE
// ---------------------------------------------------------
function initIntroAndHero(reducedMotion) {
  const introStage = document.getElementById('intro-stage');
  const introWord = document.getElementById('intro-word');
  const heroHeadline = document.getElementById('hero-headline');

  // Split headline text nodes into staggered per-character spans
  if (heroHeadline) {
    let charIndex = 0;
    const processNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        const frag = document.createDocumentFragment();
        for (const ch of text) {
          if (ch === ' ') {
            frag.appendChild(document.createTextNode(' '));
          } else {
            const span = document.createElement('span');
            span.className = 'glyph';
            span.textContent = ch;
            span.style.transitionDelay = `${charIndex * 38}ms`;
            charIndex++;
            frag.appendChild(span);
          }
        }
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'BR') {
        Array.from(node.childNodes).forEach(processNode);
      }
    };
    Array.from(heroHeadline.childNodes).forEach(processNode);
  }

  if (reducedMotion || !introStage) {
    if (heroHeadline) heroHeadline.classList.add('animate-in');
    return;
  }

  setTimeout(() => introWord?.classList.add('show'), 220);
  setTimeout(() => introWord?.classList.add('lift'), 1350);
  setTimeout(() => {
    introStage.classList.add('cleared');
    heroHeadline?.classList.add('animate-in');
  }, 1850);
}

// ---------------------------------------------------------
// 3. SCROLL REVEAL OBSERVER
// ---------------------------------------------------------
function initScrollReveals(reducedMotion) {
  const reveals = document.querySelectorAll('.reveal');
  if (!reveals.length) return;

  if (reducedMotion) {
    reveals.forEach((el) => el.classList.add('visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14, rootMargin: '0px 0px -6% 0px' }
  );

  reveals.forEach((el) => observer.observe(el));
}

// ---------------------------------------------------------
// 4. RIGHT-SIDE SCROLL INDICATOR DOTS
// ---------------------------------------------------------
function initScrollDots() {
  const dots = document.querySelectorAll('.scroll-dot');
  if (!dots.length) return;

  const sections = Array.from(dots)
    .map((dot) => document.getElementById(dot.dataset.target))
    .filter(Boolean);

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const target = document.getElementById(dot.dataset.target);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  const updateActiveDot = () => {
    const scrollPos = window.scrollY + window.innerHeight * 0.42;
    let activeIdx = 0;
    sections.forEach((sec, i) => {
      if (scrollPos >= sec.offsetTop) activeIdx = i;
    });
    dots.forEach((d, i) => d.classList.toggle('active', i === activeIdx));
  };

  window.addEventListener('scroll', updateActiveDot, { passive: true });
  updateActiveDot();
}

// ---------------------------------------------------------
// 5. FOUR PER-TILE ENGINE CANVASES (index.html)
// ---------------------------------------------------------
function initEngineTiles() {
  const c1 = document.getElementById('canvas-wave');
  const c2 = document.getElementById('canvas-grid');
  const c3 = document.getElementById('canvas-stems');
  const c4 = document.getElementById('canvas-ring');
  if (!c1 || !c2 || !c3 || !c4) return;

  const setupHiDPI = (canvas) => {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = (rect.width || 220) * dpr;
    canvas.height = (rect.height || 74) * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return { ctx, w: rect.width || 220, h: rect.height || 74 };
  };

  let t = 0;
  function animate() {
    t += 0.035;

    // Tile 01: Modulated Gateway Waveform
    {
      const { ctx, w, h } = setupHiDPI(c1);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const env = Math.sin((x / w) * Math.PI);
        const y = h / 2 + Math.sin(x * 0.06 - t * 2) * 20 * env;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Tile 02: AutoMod Denoising Block Matrix
    {
      const { ctx, w, h } = setupHiDPI(c2);
      ctx.clearRect(0, 0, w, h);
      const cols = 10;
      const rows = 2;
      const gap = 5;
      const bw = (w - gap * (cols - 1)) / cols;
      const bh = 22;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const alpha = 0.15 + 0.75 * (0.5 + 0.5 * Math.sin(t * 1.8 + c * 0.7 + r * 2.1));
          ctx.fillStyle = `rgba(129, 140, 248, ${alpha.toFixed(2)})`;
          ctx.fillRect(c * (bw + gap), 12 + r * (bh + gap), bw, bh);
        }
      }
    }

    // Tile 03: Multi-Shard Event Streams
    {
      const { ctx, w, h } = setupHiDPI(c3);
      ctx.clearRect(0, 0, w, h);
      const alphas = [0.22, 0.42, 0.68, 0.95];
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = `rgba(52, 211, 153, ${alphas[i]})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const baseY = 14 + i * 15;
        for (let x = 0; x <= w; x += 4) {
          const y = baseY + Math.sin(x * 0.04 + t * (1.2 + i * 0.35)) * 4;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    // Tile 04: Sweeping Radar Guard Ring
    {
      const { ctx, w, h } = setupHiDPI(c4);
      ctx.clearRect(0, 0, w, h);
      const cx = 38;
      const cy = h / 2;
      const r = 24;
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, t, t + 1.45);
      ctx.stroke();

      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

// ---------------------------------------------------------
// 6. SPECTRUM / PAYLOAD TELEMETRY FIELD (index.html)
// ---------------------------------------------------------
function initSpectrumField() {
  const canvas = document.getElementById('spectrum-canvas');
  const hzReadout = document.getElementById('spectrum-hz');
  if (!canvas) return;

  let isVisible = true;
  const obs = new IntersectionObserver((entries) => {
    isVisible = entries[0].isIntersecting;
  });
  obs.observe(canvas);

  let time = 0;
  function draw() {
    if (isVisible) {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const bars = 72;
      const padX = 24;
      const usableW = w - padX * 2;
      const barStep = usableW / bars;
      const barW = Math.max(2, barStep * 0.55);

      const selStart = Math.floor(bars * 0.18);
      const selEnd = Math.floor(bars * 0.44);

      time += 0.045;

      // Marker Box for Active Decision Payload Band
      const boxX = padX + selStart * barStep - 6;
      const boxW = (selEnd - selStart + 1) * barStep + 8;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(boxX, 24, boxW, h - 68);

      for (let i = 0; i < bars; i++) {
        const norm = i / bars;
        const isSelected = i >= selStart && i <= selEnd;
        const env = Math.sin(norm * Math.PI);
        const osc = 0.5 + 0.5 * Math.sin(i * 0.35 + time) * Math.cos(i * 0.15 - time * 0.7);
        const maxBarH = h - 84;
        const barH = isSelected
          ? maxBarH * (0.62 + 0.34 * osc)
          : maxBarH * env * (0.25 + 0.55 * osc);

        const x = padX + i * barStep;
        const y = h - 46 - barH;

        ctx.fillStyle = isSelected ? '#38bdf8' : 'rgba(255, 255, 255, 0.15)';
        ctx.fillRect(x, y, barW, barH);
      }

      if (hzReadout && Math.floor(time * 20) % 6 === 0) {
        const ping = Math.floor(14 + 6 * Math.sin(time));
        hzReadout.textContent = `SHARD-01 · ${ping}ms / 220-BIT PAYLOAD`;
      }
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
