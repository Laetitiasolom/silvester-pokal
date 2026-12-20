/**
 * Lightweight canvas confetti with entry burst & finale presets.
 * Respects prefers-reduced-motion and caps particle counts for smooth iPhone performance.
 */

const COLORS = ["#E2B842", "#FAE28C", "#F8FAFC", "#EF233C"];

function isReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function runConfetti({ count, durationMs, originXRatio = 0.5, originYRatio = 0.5, spread = 1 }) {
  if (isReducedMotion()) return;

  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:200;";
  document.body.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const originX = w * originXRatio;
  const originY = h * originYRatio;

  const particles = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * spread;
    const speed = 4 + Math.random() * 9;
    return {
      x: originX + (Math.random() - 0.5) * 40,
      y: originY + (Math.random() - 0.5) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      size: 6 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      gravity: 0.24 + Math.random() * 0.08
    };
  });

  const start = performance.now();
  let rafId = 0;

  const frame = (now) => {
    const elapsed = now - start;
    const progress = Math.min(1, elapsed / durationMs);
    ctx.clearRect(0, 0, w, h);

    const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
    ctx.globalAlpha = Math.max(0, alpha);

    for (const p of particles) {
      p.vy += p.gravity;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vRot;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
      ctx.restore();
    }

    if (elapsed < durationMs) {
      rafId = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(rafId);
      canvas.remove();
    }
  };

  rafId = requestAnimationFrame(frame);
}

/**
 * Short gold/cream/red burst centered on the ticket.
 */
export function burstEntry(anchorEl) {
  let yRatio = 0.52;
  if (anchorEl) {
    const rect = anchorEl.getBoundingClientRect();
    yRatio = Math.max(0.2, Math.min(0.8, (rect.top + rect.height * 0.55) / window.innerHeight));
  }
  runConfetti({ count: 65, durationMs: 2200, originXRatio: 0.5, originYRatio: yRatio, spread: 1.25 });
}

/**
 * Full-screen celebratory burst for the Pokalsieger finale.
 */
export function burstFinale() {
  runConfetti({ count: 120, durationMs: 4200, originXRatio: 0.3, originYRatio: 0.65, spread: 1.1 });
  window.setTimeout(() => {
    runConfetti({ count: 120, durationMs: 4200, originXRatio: 0.7, originYRatio: 0.65, spread: 1.1 });
  }, 350);
}
