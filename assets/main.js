'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const INK = '#12131c', SIM = '#4556ff', TRAIL = '#b3b8ff', YELLOW = '#ffc53d', CORAL = '#ff7b54', WASH = '#eef0ff';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* size a canvas to its box at device resolution; returns a 2D context in CSS pixels */
function fit(c) {
  const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  return { g, w: r.width, h: r.height };
}
/* run fn(dt) every frame, only while el is on screen */
function loop(el, fn) {
  let on = false, last = 0;
  const tick = t => { if (!on) return; fn(Math.min(.05, (t - last) / 1000 || 0)); last = t; requestAnimationFrame(tick); };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { last = performance.now(); requestAnimationFrame(tick); } }, { rootMargin: '80px' }).observe(el);
}

/* ───────── Hero: projects as robots ───────── */
{
  const P = [
    ['tb3', 'Lab mapping', 0, 0],
    ['explorer', 'Explorer', 0, 1], ['vision', 'Target follower', 0, 1], ['warehouse', 'Warehouse', 0, 1],
    ['exo', 'Exoskeleton', 1, 0], ['teleop', 'Teleoperation', 1, 0], ['draw', 'Drawing arm', 1, 0],
    ['jacobian', 'Arm kinematics', 1, 0], ['peg', 'Peg in hole', 1, 1], ['planner', 'Motion planner', 1, 1],
    ['models', 'Humanoid arm', 2, 2, 0], ['models', 'AMR base', 2, 2, 1], ['cad-cover', 'Limb cover', 2, 2],
    ['cad-arm', 'Desktop arm', 2, 2], ['cad-car', 'Sensor car', 2, 2], ['cad-steer', 'Steering', 2, 2]];
  const GROUPS = { field: ['Mobile robots', 'Arms', 'CAD'], where: ['Real robots', 'Simulation', 'CAD'] };
  const COL = ['#fff', YELLOW, CORAL];
  const cv = $('#arena'), chip = $('#chip'), hero = $('.hero');
  let W, H, wide, R, rb, sort = 'field', hover = null, picked = null, drag = null, obs = [], moved = false, time = 0;

  $('#all').innerHTML = P.map(p => `<a href="#${p[0]}">${p[1]}</a>`).join(' ');

  const hub = [0, 1, 2].map(i => ({ i, x: 0, y: 0, vx: 0, vy: 0, a: 0, gx: 0, gy: 0, t: [] }));
  const bots = P.map((p, i) => ({ i, id: p[0], name: p[1], field: p[2], where: p[3], model: p[4], team: p[2], x: 0, y: 0, vx: 0, vy: 0, a: 0, t: [] }));
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  function layout() {
    const r = hero.getBoundingClientRect(); W = r.width; H = r.height; wide = innerWidth > 900;
    let x0, y0, w, h;
    if (wide) { const e = Math.max(0, (W - 1400) / 2 - 40); x0 = e + (W - 2 * e) * .42; y0 = 0; w = (W - 2 * e) * .58; h = H; }
    else { const t = $('.hint').getBoundingClientRect().bottom - r.top + 12; x0 = 0; y0 = t; w = W; h = H - t - 58; }
    R = wide ? clamp(Math.min(w * .112, h * .135), 50, 112) : clamp(Math.min(w * .15, h * .15), 44, 92);
    rb = clamp(R * .155, 8.5, 15);
    const s = wide ? [[.245, .3], [.735, .25], [.52, .74]] : [[.25, .25], [.75, .25], [.5, .74]];
    hub.forEach((l, i) => { l.gx = x0 + w * s[i][0]; l.gy = y0 + h * s[i][1]; });
    obs.forEach(o => { o.x = Math.min(o.x, W - 20); o.y = Math.min(o.y, H - 20); });
    return { x0, y0, w, h };
  }
  function seats() {
    for (const l of hub) {
      const g = bots.filter(b => b.team === l.i).sort((a, b) => Math.atan2(a.y - l.gy, a.x - l.gx) - Math.atan2(b.y - l.gy, b.x - l.gx));
      g.forEach((b, i) => { b.seat = -Math.PI + .5 + i * 2 * Math.PI / g.length; });
    }
  }
  function scatter(box) {
    const all = [...hub, ...bots], put = [];
    for (const b of all) {
      for (let k = 0; k < 200; k++) {
        b.x = box.x0 + 24 + rnd() * (box.w - 48); b.y = box.y0 + 24 + rnd() * (box.h - 48);
        if (put.every(q => Math.hypot(q.x - b.x, q.y - b.y) > rb * 3.4)) break;
      }
      b.a = rnd() * 6.28; b.vx = b.vy = 0; b.t = []; put.push(b);
    }
  }

  /* Every robot has a fixed seat around its group name and simply drives to it, keeping clear
     of whatever it passes. */
  function step(dt) {
    time += dt;
    const V = R * 1.95, all = [...hub, ...bots];
    for (const l of hub) {
      if (drag === l) { l.vx = l.vy = 0; continue; }
      let ux = (l.gx - l.x) * 1.6, uy = (l.gy - l.y) * 1.6; const s = Math.hypot(ux, uy);
      if (sort === 'mix') { ux = Math.cos(time * .5 + l.i * 2.1) * 26; uy = Math.sin(time * .4 + l.i * 1.7) * 22; }
      else if (s > V) { ux *= V / s; uy *= V / s; }
      l.ux = ux; l.uy = uy;
    }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j && drag !== hub[i]) {
      const dx = hub[i].x - hub[j].x, dy = hub[i].y - hub[j].y, d = Math.hypot(dx, dy) || 1;
      if (d < R * 1.5) { const k = (R * 1.5 - d) / R * V; hub[i].ux += dx / d * k - dy / d * k * .7; hub[i].uy += dy / d * k + dx / d * k * .7; }
    }
    for (const b of bots) { const l = hub[b.team]; b.th = Math.atan2(b.y - l.y, b.x - l.x); b.ux = b.uy = 0; }
    if (sort === 'mix') for (const b of bots) {
      b.ux = Math.cos(time * .35 + b.i * 2.4) * V * .32 + (b.home ? (b.home[0] - b.x) * .5 : 0);
      b.uy = Math.sin(time * .3 + b.i * 1.3) * V * .32 + (b.home ? (b.home[1] - b.y) * .5 : 0);
    } else for (const b of bots) {
      const l = hub[b.team], dx = l.x + Math.cos(b.seat) * R - b.x, dy = l.y + Math.sin(b.seat) * R - b.y, d = Math.hypot(dx, dy) || 1, v = Math.min(V, d * 2.4);
      b.ux = dx / d * v; b.uy = dy / d * v;
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1, m = rb * 3.1;
      if (d < m) {
        const k = (m - d) / m * V * 2.6, nx = dx / d, ny = dy / d, s = .45;      /* push apart, and pass on the same side */
        if (a.ux !== undefined && i > 2) { a.ux += nx * k - ny * k * s; a.uy += ny * k + nx * k * s; }
        if (j > 2) { b.ux -= nx * k - ny * k * s; b.uy -= ny * k + nx * k * s; }
      }
    }
    for (const b of all) {
      if (drag === b) continue;
      for (const o of obs) {
        const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 1, m = o.r + rb * 1.9;
        if (d < m) { const k = (m - d) / m * V * 5; b.ux += dx / d * k - dy / d * k * .5; b.uy += dy / d * k + dx / d * k * .5; }
      }
      const s = Math.hypot(b.ux, b.uy), vmax = V * 1.15; if (s > vmax) { b.ux *= vmax / s; b.uy *= vmax / s; }
      const f = 1 - Math.exp(-dt * 6);
      b.vx += (b.ux - b.vx) * f; b.vy += (b.uy - b.vy) * f;
      b.x = clamp(b.x + b.vx * dt, rb, W - rb); b.y = clamp(b.y + b.vy * dt, rb, H - rb);
      if (Math.hypot(b.vx, b.vy) > 5) { let da = Math.atan2(b.vy, b.vx) - b.a; da = Math.atan2(Math.sin(da), Math.cos(da)); b.a += da * (1 - Math.exp(-dt * 7)); }
    }
    for (const b of all) {
      const q = b.t[b.t.length - 1];
      if (!q || Math.hypot(q[0] - b.x, q[1] - b.y) > 4) b.t.push([b.x, b.y, time]);
      while (b.t.length && time - b.t[0][2] > 5) b.t.shift();
    }
  }
  function robot(g, b, col, r) {
    g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = INK;
    g.beginPath(); g.roundRect(-r * .62, -r * 1.18, r * 1.2, r * .5, r * .18); g.roundRect(-r * .62, r * .68, r * 1.2, r * .5, r * .18); g.fill();
    g.beginPath(); g.arc(0, 0, r * .9, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = Math.max(1.6, r * .15); g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 1.2, 0); g.lineWidth = Math.max(2, r * .24); g.lineCap = 'round'; g.stroke(); g.restore();
  }
  function draw() {
    const { g } = fit(cv); g.clearRect(0, 0, W, H);
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = TRAIL;
    for (const b of bots) {
      if (b.t.length < 2) continue; g.lineWidth = 2;
      const age = time - b.t[b.t.length - 1][2]; g.globalAlpha = clamp(1.2 - age / 4, 0, .75);
      g.beginPath(); b.t.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    }
    g.globalAlpha = 1;
    for (const o of obs) { g.beginPath(); g.arc(o.x, o.y, o.r, 0, 7); g.fillStyle = '#2b36b8'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); }
    if (sort !== 'mix') for (const l of hub) {
      g.beginPath(); g.arc(l.x, l.y, R, 0, 7); g.setLineDash([5, 7]); g.lineWidth = 1.5; g.strokeStyle = '#ffffff8c'; g.stroke(); g.setLineDash([]);
      g.font = `700 ${R > 80 ? 16 : 13.5}px "Mona Sans",sans-serif`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(GROUPS[sort][l.i], l.x, l.y + rb * 1.75 + 4);
    }
    for (const l of hub) { g.beginPath(); g.arc(l.x, l.y, rb * .7, 0, 7); g.fillStyle = INK; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); }
    g.textBaseline = 'middle'; const used = [];
    for (const b of bots) {
      const hot = b === hover || b === picked; robot(g, b, COL[b.field], rb * (hot ? 1.3 : 1));
      if (!(hot || (wide && W > 1120 && sort !== 'mix'))) continue;
      if (!wide && !hot) continue;
      const c = Math.cos(b.th), s = Math.sin(b.th), side = Math.abs(c) > .34, o = rb * (hot ? 1.7 : 1.5) + 5;
      const x = b.x + (side ? Math.sign(c) * o : 0), y = b.y + (side ? s * 5 : Math.sign(s) * (o + 7));
      g.font = `${hot ? 700 : 550} 14px "Mona Sans",sans-serif`; g.textAlign = side ? (c > 0 ? 'left' : 'right') : 'center';
      const tw = g.measureText(b.name).width, lx = g.textAlign === 'left' ? x : g.textAlign === 'right' ? x - tw : x - tw / 2;
      if (hot) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(lx - 7, y - 13, tw + 14, 26, 6); g.fill(); g.fillStyle = INK; }
      else {
        if (lx < 4 || lx + tw > W - 4 || used.some(u => Math.abs(u[1] - y) < 18 && lx < u[2] + 6 && lx + tw > u[0] - 6)) continue;
        used.push([lx, y, lx + tw]); g.fillStyle = '#fff';
      }
      g.fillText(b.name, x, y);
    }
  }
  const settle = () => { for (let i = 0; i < 1500; i++) step(1 / 60); hub.concat(bots).forEach(b => b.t = []); draw(); };

  let box = layout(); scatter(box); seats(); draw();
  if (document.fonts) document.fonts.ready.then(() => { box = layout(); if (still) settle(); else draw(); });
  let rw = innerWidth; addEventListener('resize', () => { if (innerWidth === rw && !wide) return; rw = innerWidth; box = layout(); if (still) settle(); });
  if (!still) loop(cv, dt => { const n = Math.max(1, Math.round(dt * 120)); for (let i = 0; i < n; i++) step(dt / n); draw(); });

  $$('[data-sort]').forEach(b => b.onclick = () => {
    sort = b.dataset.sort; $$('[data-sort]').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (sort === 'mix') bots.forEach(q => q.home = [box.x0 + 30 + Math.random() * (box.w - 60), box.y0 + 30 + Math.random() * (box.h - 60)]);
    else { bots.forEach(q => q.team = q[sort]); seats(); }
    if (still) settle();
  });

  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const near = (list, [x, y], d) => list.reduce((m, b) => { const q = Math.hypot(b.x - x, b.y - y); return q < d && (!m || q < m.q) ? { b, q } : m; }, null)?.b || null;
  const open = b => { if (b.model !== undefined && window.showModel) showModel(b.model); location.hash = ''; $('#' + b.id).scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); history.replaceState(null, '', '#' + b.id); };
  let down = null;
  cv.addEventListener('touchstart', e => { const t = e.touches[0]; if (near(hub, at(t), rb * 2.6)) e.preventDefault(); }, { passive: false });
  cv.addEventListener('pointerdown', e => { const p = at(e); down = p; moved = false; drag = near(hub, p, rb * 2.4); if (drag) cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    const p = at(e); if (down && Math.hypot(p[0] - down[0], p[1] - down[1]) > 6) moved = true;
    if (drag) { drag.x = clamp(p[0], rb, W - rb); drag.y = clamp(p[1], rb, H - rb); drag.gx = drag.x; drag.gy = drag.y; if (still) settle(); cv.style.cursor = 'grabbing'; return; }
    if (e.pointerType === 'mouse') { const h = near(bots, p, rb * 2.2); if (h !== hover) { hover = h; if (still) draw(); } cv.style.cursor = h ? 'pointer' : near(hub, p, rb * 2.4) ? 'grab' : ''; }
  });
  cv.addEventListener('pointerup', e => {
    const p = at(e), was = drag; drag = null; down = null; cv.style.cursor = ''; if (moved || was) return;
    const b = near(bots, p, rb * (e.pointerType === 'mouse' ? 2.2 : 3));
    if (b && e.pointerType === 'mouse') return open(b);
    if (b) { picked = b; chip.hidden = false; chip.textContent = 'Open: ' + b.name; chip.href = '#' + b.id; chip.onclick = ev => { ev.preventDefault(); open(b); }; if (still) draw(); return; }
    const o = near(obs, p, 30); if (o) obs.splice(obs.indexOf(o), 1); else { obs.push({ x: p[0], y: p[1], r: rb * 1.5 }); if (obs.length > 4) obs.shift(); }
    if (still) settle();
  });
  cv.addEventListener('pointercancel', () => { drag = down = null; });
  cv.addEventListener('pointerleave', () => { hover = null; });
}

/* ───────── Clips: load when near, play when visible ───────── */
{
  const seen = new IntersectionObserver(es => es.forEach(({ target: f, isIntersecting: on }) => {
    const v = f.video; if (!on) return v.pause();
    if (!v.src) v.src = `assets/video/${f.dataset.v}.mp4`;
    if (!f.held) v.play().catch(() => { });
  }), { threshold: .25 });
  $$('.clip').forEach(f => {
    const d = document.createElement('div'); d.className = 'frame'; d.style.aspectRatio = f.dataset.r;
    d.innerHTML = `<video muted loop playsinline preload="none" poster="assets/video/${f.dataset.v}.jpg"></video><button type="button" class="toggle" aria-label="Pause video"></button>`;
    f.prepend(d); const v = f.video = $('video', d), b = $('button', d), name = $('figcaption', f).textContent;
    v.setAttribute('aria-label', name); f.held = still;
    const paint = () => { b.classList.toggle('paused', f.held); b.setAttribute('aria-label', f.held ? 'Play video' : 'Pause video'); }; paint();
    b.onclick = () => { f.held = !f.held; if (f.held) v.pause(); else { if (!v.src) v.src = `assets/video/${f.dataset.v}.mp4`; v.play().catch(() => { }); } paint(); };
    v.onclick = () => zoom(`<video src="assets/video/${f.dataset.v}.mp4" controls autoplay loop muted playsinline></video>`);
    seen.observe(f);
  });
  const dlg = $('#zoom'); const zoom = html => { $('div', dlg).innerHTML = html; dlg.showModal(); };
  dlg.addEventListener('close', () => { $('div', dlg).innerHTML = ''; });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $$('img[data-zoom]').forEach(i => { i.tabIndex = 0; i.setAttribute('role', 'button'); i.onclick = () => zoom(`<img src="${i.getAttribute('src')}" alt="${i.alt}">`); i.onkeydown = e => { if (e.key === 'Enter') i.onclick(); }; });
  $$('[data-zoom-link]').forEach(a => a.onclick = e => { e.preventDefault(); zoom(`<img src="${a.getAttribute('href')}" alt="Exoskeleton project poster">`); });
  $$('[data-yt]').forEach(b => b.onclick = () => { const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0&playsinline=1`; f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.title = 'Teleoperation of two robot arms'; b.replaceWith(f); });
}

/* ───────── Pen path: commanded vs measured ───────── */
fetch('assets/data/drawing.json').then(r => r.json()).then(D => {
  const fig = $('#pen'), c = $('canvas', fig), mag = $('#mag'), val = $('#magv'), total = D.strokes.reduce((s, a) => s + a.length, 0);
  let n = still ? total : 0, wait = 0;
  function paint() {
    const { g, w, h } = fit(c), s = Math.min((w - 24) / 212, (h - 16) / 52), X = x => w / 2 + (x + 3.2) * s, Y = y => h / 2 - y * s, m = +mag.value;
    g.clearRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round'; let left = n, tip = null;
    g.strokeStyle = TRAIL; g.lineWidth = Math.max(5, s * 1.25);
    for (const a of D.strokes) { g.beginPath(); a.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = Math.max(1.4, s * .3);
    for (const a of D.strokes) { if (left <= 0) break; g.beginPath(); for (let i = 0; i < Math.min(left, a.length); i++) { const p = a[i], x = X(p[0] + (p[2] - p[0]) * m), y = Y(p[1] + (p[3] - p[1]) * m); i ? g.lineTo(x, y) : g.moveTo(x, y); tip = [x, y]; } g.stroke(); left -= a.length; }
    if (tip && n < total) { g.fillStyle = CORAL; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(tip[0], tip[1], 7, 0, 7); g.fill(); g.stroke(); }
  }
  mag.oninput = () => { val.textContent = mag.value === '1' ? '1×, true scale' : mag.value + '×'; n = total; wait = -6; paint(); };
  paint(); new ResizeObserver(paint).observe(c);
  if (!still) loop(fig, dt => { if (n >= total) { wait += dt; if (wait > 4) { n = 0; wait = 0; } else return; } n = Math.min(total, n + dt * D.hz * 4); paint(); });
});

/* ───────── CAD viewer: flat-shaded mesh with feature edges, plain WebGL2 ───────── */
{
  const MODELS = [
    ['humanoid-arm', 'Humanoid arm', 'Left arm with its shoulder cover, wrapped around the joint actuators.', '132 × 94 × 444 mm', 1, .5, .12],
    ['amr-base', 'AMR base', 'Mobile robot base. Tilt it to see the drive wheels and casters underneath.', '793 × 560 × 345 mm', 2, .75, .42],
    ['exo-shoulder', 'Exoskeleton joint', 'Joint housing that carries the angle sensor, with a slotted plate for the strap.', '80 × 60 × 141 mm', 0, -.6, .25],
    ['exo-hand', 'Exoskeleton hand link', 'Curved link that runs around the hand.', '129 × 148 × 48 mm', 0, .6, .7],
    ['exo-forearm', 'Exoskeleton forearm', 'Sliding forearm link. The holes set its length to fit the wearer.', '233 × 27 × 35 mm', 0, -.6, .45, 2.2]];
  const cv = $('#gl'), gl = cv.getContext('webgl2', { antialias: true, alpha: true }), list = $('#mlist'), info = $('#minfo'), hint = $('#glhint'), cache = {};
  let cur = 0, mesh = null, yaw = .7, pitch = .2, spin = !still, grab = null, dirty = true, started = false;
  list.innerHTML = MODELS.map((m, i) => `<button type="button" aria-pressed="${!i}">${m[1]}</button>`).join('');
  const mul = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[j * 3 + i] = a[i] * b[j * 3] + a[3 + i] * b[j * 3 + 1] + a[6 + i] * b[j * 3 + 2]; return r; };
  const rx = a => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)], rz = a => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1], roll = rz;
  const label = () => { const m = MODELS[cur]; info.innerHTML = `${m[2]}<br><b>${m[3]}</b>`; $$('button', list).forEach((b, i) => b.setAttribute('aria-pressed', i === cur)); };
  label();
  if (!gl) { cv.hidden = true; hint.textContent = 'This browser can\'t show the 3D models.'; }
  else {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p; };
    const VS = `#version 300 es
in vec3 p;uniform mat3 r;uniform vec3 k;uniform float bias;out vec3 v;
void main(){v=r*p;float z=3.6-v.z;gl_Position=vec4(v.xy*k.xy*k.z,(z-2.0)*1.6-1.6-bias,z*.5);gl_Position.z=((z-1.6)/4.0*2.0-1.0)*gl_Position.w-bias;}`;
    const face = prog(VS, `#version 300 es
precision highp float;in vec3 v;out vec4 o;
void main(){vec3 n=normalize(cross(dFdx(v),dFdy(v)));if(n.z<0.)n=-n;
float a=max(dot(n,normalize(vec3(-.45,.75,.55))),0.),b=max(dot(n,normalize(vec3(.8,.1,.45))),0.);
vec3 c=vec3(.50,.50,.60)+vec3(.56,.55,.45)*a+vec3(.12,.08,.06)*b;o=vec4(min(c,1.),1.);}`);
    const line = prog(VS, `#version 300 es
precision highp float;in vec3 v;out vec4 o;void main(){o=vec4(.07,.075,.11,1.);}`);
    const U = p => ({ r: gl.getUniformLocation(p, 'r'), k: gl.getUniformLocation(p, 'k'), b: gl.getUniformLocation(p, 'bias') }), uf = U(face), ul = U(line);
    gl.enable(gl.DEPTH_TEST);
    const load = async i => {
      const id = MODELS[i][0]; if (cache[id]) return cache[id];
      const b = await (await fetch(`assets/models/${id}.bin`)).arrayBuffer(), [nv, nf, ne, pad] = new Uint32Array(b, 0, 4);
      const V = new Int16Array(b, 16, nv * 3), o = 16 + nv * 6 + pad, F = new Uint32Array(b, o, nf), E = new Uint32Array(b, o + nf * 4, ne);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 6, 0);
      const all = new Uint32Array(nf + ne); all.set(F); all.set(E, nf);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STATIC_DRAW); gl.bindVertexArray(null);
      return cache[id] = { vao, nf, ne };
    };
    const pick = async i => { cur = i; const m = MODELS[i]; yaw = m[5]; pitch = m[6]; label(); hint.style.opacity = 1; hint.textContent = 'Loading model'; try { const q = await load(i); if (cur === i) { mesh = q; hint.textContent = 'Drag to rotate'; dirty = true; } } catch { hint.textContent = 'The model didn\'t load. Check your connection and pick it again.'; } };
    window.showModel = i => { started = true; pick(i); };
    $$('button', list).forEach((b, i) => b.onclick = () => pick(i));
    const draw = () => {
      const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!mesh) return;
      const m = MODELS[cur], I = [1, 0, 0, 0, 1, 0, 0, 0, 1], base = m[4] === 2 ? rx(Math.PI / 2) : I, tilt = m[4] === 1 && w > h ? roll(-.95) : I, R = mul(tilt, mul(rx(-Math.PI / 2 + pitch), mul(rz(yaw), base)));
      const zoom = Math.min(w / h, 1) * (w < h ? 1.45 : m[7] || (m[4] === 1 ? 1.95 : m[4] === 2 ? 1.75 : 1.4)), k = [h / w, 1, zoom];
      gl.bindVertexArray(mesh.vao);
      for (const [p, u, n, o, t, b] of [[face, uf, mesh.nf, 0, gl.TRIANGLES, 0], [line, ul, mesh.ne, mesh.nf * 4, gl.LINES, .0022]]) { gl.useProgram(p); gl.uniformMatrix3fv(u.r, false, R); gl.uniform3fv(u.k, k); gl.uniform1f(u.b, b); gl.drawElements(t, n, gl.UNSIGNED_INT, o); }
    };
    cv.addEventListener('pointerdown', e => { grab = [e.clientX, e.clientY]; spin = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!grab) return; yaw += (e.clientX - grab[0]) * .01; pitch = clamp(pitch + (e.clientY - grab[1]) * .01, -1.5, 1.5); grab = [e.clientX, e.clientY]; hint.style.opacity = 0; dirty = true; });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => grab = null));
    cv.addEventListener('keydown', e => { const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15] }[e.key]; if (!k) return; e.preventDefault(); spin = false; yaw += k[0]; pitch = clamp(pitch + k[1], -1.5, 1.5); dirty = true; });
    new ResizeObserver(() => { dirty = true; }).observe(cv);
    loop(cv, dt => { if (!started) { started = true; pick(0); } if (spin) { yaw += dt * .35; dirty = true; } if (dirty) { draw(); dirty = false; } });
  }
}
