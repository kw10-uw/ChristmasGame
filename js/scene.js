// Zimowe tło: niebo, wzgórza, choinki, chatki, lampki i śnieg. Samo SVG i jeden canvas.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const BULBS = ['#ff5a48', '#ffc53d', '#59d18c', '#5ab8ff', '#ff8fc7'];

function tree(x, y, h, c, lights) {
  const w = h * 0.62;
  let s = `<rect x="${x - h * 0.04}" y="${y - h * 0.1}" width="${h * 0.08}" height="${h * 0.12}" fill="#4a2f22"/>`;
  for (let i = 0; i < 3; i++) {
    const b = y - h * (0.08 + i * 0.27), t = b - h * (0.42 - i * 0.02), hw = (w / 2) * (1 - i * 0.24);
    s += `<path d="M${x} ${t}L${x + hw} ${b}Q${x} ${b + h * 0.07} ${x - hw} ${b}Z" fill="${c}"/><path d="M${x} ${t}L${x + hw * 0.42} ${t + (b - t) * 0.42}Q${x + hw * 0.2} ${t + (b - t) * 0.34} ${x + hw * 0.08} ${t + (b - t) * 0.5}Q${x - hw * 0.12} ${t + (b - t) * 0.32} ${x - hw * 0.42} ${t + (b - t) * 0.42}Z" fill="#eef6ff"/>`;
  }
  if (lights) {
    for (let i = 0; i < 13; i++) { const k = 0.14 + rnd() * 0.68; s += `<circle class="tw" style="animation-delay:-${(rnd() * 3).toFixed(1)}s" cx="${x + (rnd() - 0.5) * w * 0.75 * (1 - k)}" cy="${y - h * k}" r="${h * 0.021}" fill="${BULBS[i % 5]}"/>`; }
    const r = h * 0.075, cy = y - h * 1.02;
    s += `<path d="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; return `${i ? 'L' : 'M'}${x + Math.cos(a) * q} ${cy + Math.sin(a) * q}`; }).join('')}Z" fill="#ffd45e"/>`;
  }
  return s;
}
const house = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><circle cx="75" cy="-45" r="150" fill="url(#glow)"/><rect x="104" y="-150" width="22" height="50" fill="#7a3b30"/><rect x="99" y="-157" width="32" height="12" rx="6" fill="#f4f9ff"/><rect width="150" height="90" y="-90" fill="#8f4636"/><path d="M-20-84L75-160 170-84Z" fill="#f4f9ff"/><path d="M-20-84Q-8-70 6-82 24-68 44-82 62-70 82-82 104-68 124-82 146-68 170-84Z" fill="#f4f9ff"/><rect x="18" y="-62" width="34" height="34" rx="3" fill="#ffd36b"/><path d="M35-62v34M18-45h34" stroke="#8a5a20" stroke-width="4"/><rect x="92" y="-62" width="34" height="62" rx="4" fill="#4d241c"/><circle cx="109" cy="-42" r="9" fill="none" stroke="#4fae6d" stroke-width="6"/></g>`;
const sleigh = `<g class="sleigh" fill="#0b1430"><path d="M0 26q4 22 28 22h44q16 0 18-24l-12 2q-4 10-16 8L52 20Q30 34 14 16L0 12Z"/><path d="M4 58h82q12 0 12-9" fill="none" stroke="#0b1430" stroke-width="4"/><circle cx="40" cy="8" r="10"/><path d="M28 32q0-18 13-18t15 18z"/><path d="M34 2q12-16 24-2z"/><path d="M80 26Q120 12 158 24M80 26Q170 6 238 18" fill="none" stroke="#0b1430" stroke-width="2"/>${[150, 230].map((x) => `<g transform="translate(${x} 10)"><ellipse cx="18" cy="14" rx="20" ry="8"/><path d="M30 12L42-6l12 2-4 8-8 1-4 12zM4 18l-9 18M12 20l5 18M26 20l-4 18M32 18l12 13" stroke="#0b1430" stroke-width="4" stroke-linejoin="round"/><path d="M42-5l-7-15m3 7-8-4M45-5l3-15m-1 8 8-5" stroke="#0b1430" stroke-width="2.5"/></g>`).join('')}</g>`;

function tvSVG() {
  let s = `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0c1638"/><stop offset=".55" stop-color="#1c3a68"/><stop offset="1" stop-color="#3f6d94"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffcf70" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient></defs><rect width="1920" height="1080" fill="url(#sky)"/>`;
  for (let i = 0; i < 90; i++) s += `<circle ${i % 4 ? '' : `class="tw" style="animation-delay:-${(rnd() * 3).toFixed(1)}s"`} cx="${rnd() * 1920}" cy="${rnd() * 620}" r="${1 + rnd() * 2.2}" fill="#fff" opacity="${0.35 + rnd() * 0.6}"/>`;
  s += `<circle cx="1600" cy="270" r="190" fill="url(#glow)" opacity=".55"/><circle cx="1600" cy="270" r="62" fill="#fff1cf"/><circle cx="1580" cy="256" r="12" fill="#ecd9ab"/><circle cx="1620" cy="288" r="17" fill="#ecd9ab"/>${sleigh}`;
  s += `<path d="M0 800Q260 640 560 770T1130 740T1920 700V1080H0Z" fill="#5b86ab"/>`;
  for (let i = 0; i < 26; i++) { const x = 20 + i * 76 + rnd() * 40; s += tree(x, 812 + rnd() * 30, 80 + rnd() * 60, '#2c5a6c'); }
  s += `<path d="M0 880Q380 740 860 850T1920 800V1080H0Z" fill="#a9c8e0"/>`;
  s += house(330, 852, 0.95) + house(1500, 852, 1.1);
  for (const [x, y, h] of [[70, 900, 230], [200, 880, 170], [560, 872, 150], [690, 880, 190], [1290, 880, 170], [1420, 870, 210], [1870, 880, 240]]) s += tree(x, y, h, '#1c5a48');
  s += tree(1755, 900, 300, '#17694a', true);
  s += `<path d="M0 940Q300 850 760 915T1420 900T1920 880V1080H0Z" fill="#edf5fc"/>`;
  return `<svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice">${s}</svg>`;
}
function phoneSVG() {
  let s = `<defs><radialGradient id="glow"><stop stop-color="#ffcf70" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient></defs><path d="M0 130Q110 70 230 120T400 100V240H0Z" fill="#5b86ab"/>`;
  for (let i = 0; i < 9; i++) s += tree(10 + i * 48, 148 + rnd() * 10, 46 + rnd() * 26, '#2c5a6c');
  return `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice">${s}<path d="M0 176Q90 130 220 164T400 150V240H0Z" fill="#a9c8e0"/>${house(60, 174, 0.42)}${tree(30, 190, 84, '#1c5a48')}${tree(176, 180, 66, '#1c5a48')}${tree(330, 192, 112, '#17694a', true)}<path d="M0 206Q110 176 230 200T400 190V240H0Z" fill="#edf5fc"/></svg>`;
}
function garland(w, n, drop) {
  const g = w / n; let wire = `M0 4`, b = '';
  for (let i = 0; i < n; i++) {
    wire += `Q${g * (i + 0.5)} ${drop * 1.7} ${g * (i + 1)} 4`;
    [0.2, 0.5, 0.8].forEach((t, j) => { const x = g * (i + t), y = 4 + 2 * t * (1 - t) * (drop * 1.7 - 4), c = BULBS[(i * 3 + j) % 5];
      b += `<g transform="translate(${x} ${y}) rotate(${(0.5 - t) * 34})"><rect x="-4" y="-1" width="8" height="8" rx="2" fill="#16332a"/><g class="tw" style="animation-delay:-${((i * 3 + j) % 4) * 0.75}s"><ellipse cy="17" rx="19" ry="21" fill="${c}" opacity=".22"/><path d="M-6 6Q-11 18 0 28 11 18 6 6Z" fill="${c}"/></g></g>`; });
  }
  return `<svg class="garland" viewBox="0 0 ${w} 74" preserveAspectRatio="xMidYMin meet"><path d="${wire}" fill="none" stroke="#16332a" stroke-width="4"/>${b}</svg>`;
}
export function mountScene(parent, tv) {
  const el = document.createElement('div');
  el.id = 'scene'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = (tv ? tvSVG() : phoneSVG()) + garland(tv ? 1920 : 400, tv ? 9 : 3, tv ? 36 : 26) + '<canvas></canvas>';
  parent.prepend(el);
  const cv = el.querySelector('canvas'), cx = cv.getContext('2d');
  const size = () => { cv.width = tv ? 1920 : innerWidth; cv.height = tv ? 1080 : innerHeight; }; size(); if (!tv) addEventListener('resize', size);
  const flakes = Array.from({ length: tv ? 130 : 36 }, () => ({ x: Math.random(), y: Math.random(), r: (tv ? 2 : 1.2) + Math.random() * (tv ? 4 : 2.2), p: Math.random() * 7 }));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = 0;
  const paint = (t) => {
    if (!calm) requestAnimationFrame(paint);
    if (t - last < 32) return;
    const dt = Math.min(100, t - last) / 1000; last = t;
    cx.clearRect(0, 0, cv.width, cv.height); cx.fillStyle = 'rgba(255,255,255,.8)'; cx.beginPath();
    for (const f of flakes) {
      f.y += (dt * (f.r * (tv ? 13 : 16) + 14)) / cv.height; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = f.x * cv.width + Math.sin(t / 1600 + f.p) * 16, y = f.y * cv.height;
      cx.moveTo(x + f.r, y); cx.arc(x, y, f.r, 0, 7);
    }
    cx.fill();
  };
  requestAnimationFrame(paint);
}
export const LOGO = `<h1 class="logo"><span class="w">W<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M14 66Q22 6 72 8q34 4 36 44-18-20-28-16 10 14 12 32Z" fill="#e2412f"/><rect x="4" y="60" width="98" height="24" rx="12" fill="#fff"/><circle cx="108" cy="54" r="12" fill="#fff"/></svg></span>iem!</h1>`;
export function confetti() {
  const el = document.createElement('div'); el.className = 'confetti';
  el.innerHTML = Array.from({ length: 90 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${BULBS[i % 5]};animation-delay:${(Math.random() * 2.5).toFixed(2)}s;animation-duration:${(3 + Math.random() * 3).toFixed(2)}s"></i>`).join('');
  document.querySelector('#stage').append(el); setTimeout(() => el.remove(), 9000);
}
