/**
 * Launch animation: the app icon's pin drops onto the LSD grid and bounces three times.
 * Each touch sends a ring and a wave of light through the grid; the third lights LSD 1.
 * Ends on the icon's exact composition, then fades into the app once the data is ready.
 */
const TOUCHES = [0.55, 1.05, 1.38]; // seconds when the pin hits the grid
const PIN_MS = 2600;                // pin timeline; the name fades in at 1.8 s
const TIP = { x: 137, y: 132 };     // pin tip inside the 232 px grid, as on the icon

export function startIntro(): { done: Promise<void>; finish: () => Promise<void> } {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = 'intro';
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'LandLocator');

  const cells = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const cx = c * 60 + 26, cy = r * 60 + 26;
      const d = Math.hypot(cx - TIP.x, cy - TIP.y) / 260;
      const lsd1 = r === 3 && c === 3;
      const anim = TOUCHES.map((t) => `intro-wave 0.55s ease-out ${(t + d * 0.32).toFixed(3)}s both`);
      if (lsd1) anim.push(`intro-lit 0.22s ease-out ${(TOUCHES[2] + d * 0.32).toFixed(3)}s forwards`);
      cells.push(`<div class="${lsd1 ? 'lsd1' : ''}" style="animation:${reduce ? 'none' : anim.join(',')}"></div>`);
    }
  }
  const rings = TOUCHES.map((t, i) =>
    `<div class="intro-ring" style="animation-delay:${t}s;animation-duration:${(0.8 - i * 0.1).toFixed(2)}s"></div>`).join('');

  el.innerHTML = `
    <div class="intro-stage">
      <div class="intro-grid">${cells.join('')}</div>
      ${rings}
      <div class="intro-shadow"></div>
      <div class="intro-pin"><div class="intro-fall"><div class="intro-squash">
        <svg width="88" height="117" viewBox="0 0 120 160" aria-hidden="true"><path d="M60 154s-54-50-54-94a54 54 0 1 1 108 0c0 44-54 94-54 94z" fill="#F3C318" stroke="#1E3A5C" stroke-width="8" stroke-linejoin="round"/><circle cx="60" cy="60" r="19" fill="#1E3A5C"/></svg>
      </div></div></div>
    </div>
    <div class="intro-name">LandLocator</div>`;
  if (reduce) el.classList.add('intro-still');
  document.body.appendChild(el);

  let skip: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    const t = setTimeout(resolve, reduce ? 400 : PIN_MS);
    skip = () => { clearTimeout(t); resolve(); };
  });
  el.addEventListener('click', () => skip()); // tap to skip

  const finish = async () => {
    el.classList.add('intro-out');
    await new Promise((r) => setTimeout(r, reduce ? 0 : 320));
    el.remove();
  };
  return { done, finish };
}
