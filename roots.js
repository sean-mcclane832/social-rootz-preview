// Roots that grow out of the logo's T and Z as you scroll.
// Drawn as hollow tubes in the same line as the word ROOTZ: every root is one tapered shape,
// painted twice (cream with a stroke, then black on top), so where roots meet they merge.
(() => {
  const ground = document.getElementById('ground'), svg = document.getElementById('roots');
  const lines = document.getElementById('root-lines'), cores = document.getElementById('root-cores');
  const leaves = document.getElementById('root-leaves');
  const logo = document.getElementById('logo'), gate = document.getElementById('agegate');
  if (!logo) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP = 7;
  let roots = [], sprouts = [], floor = 0, running = false, lastWidth = 0, lastHeight = 0, rand;

  // Same "random" roots on every visit
  const seeded = a => () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  // Smooth curve through the points, sampled every STEP pixels
  function curve(pts) {
    const raw = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b, c, d] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
      const s = Math.hypot(c[0] - b[0], c[1] - b[1]);
      // Mostly vertical tangents: roots head down, and drift sideways between sections
      const lean = (from, to) => Math.max(-.6, Math.min(.6, (to[0] - from[0]) / Math.max(1, to[1] - from[1]) * .4));
      const t1 = [i === 0 ? 0 : lean(a, c) * s * .8, s * .8];
      const t2 = [lean(b, d) * s * .8, s * .8];
      for (let k = 0; k < 60; k++) {
        const u = k / 60, u2 = u * u, u3 = u2 * u;
        const h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = -2 * u3 + 3 * u2, h4 = u3 - u2;
        raw.push([0, 1].map(n => h1 * b[n] + h2 * t1[n] + h3 * c[n] + h4 * t2[n]));
      }
    }
    raw.push(pts[pts.length - 1]);
    const out = [raw[0]];
    for (const p of raw) {
      const q = out[out.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= STEP) out.push(p);
    }
    return out;
  }

  const make = (g, tag = 'path') => g.appendChild(document.createElementNS('http://www.w3.org/2000/svg', tag));

  function addRoot(pts, width, line, opts) {
    const root = { pts, width, line, shown: 0, a: make(lines), b: make(cores), ...opts };
    root.a.setAttribute('stroke-width', line * 2);
    roots.push(root);
    return root;
  }

  function widthAt(r, i) {
    const w = r.width * (r.tip + (1 - r.tip) * Math.pow(1 - i / r.pts.length, .75));
    if (!r.mouth) return w;
    const k = Math.min(1, i * STEP / r.mouth.blend), ease = k * k * (3 - 2 * k);
    return r.mouth.width * (1 - ease) + w * ease; // starts exactly as wide as the letter's hollow
  }

  function draw(r, count) {
    const n = Math.min(r.pts.length, Math.floor(count));
    if (n < 3) { r.a.removeAttribute('d'); r.b.removeAttribute('d'); return; }
    if (r.sprout) r.sprout.classList.toggle('open', n >= r.pts.length - 1);
    (r.shoots || []).forEach(h => h.el.classList.toggle('open', n >= h.at + 14));
    const left = [], right = [];
    for (let i = 0; i < n; i++) {
      const p = r.pts[Math.max(0, i - 1)], q = r.pts[Math.min(r.pts.length - 1, i + 1)];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const taper = r.blunt && n >= r.pts.length ? 1 : Math.min(1, Math.sqrt((n - 1 - i) / 16)); // pointed growing tip
      const w = widthAt(r, i) / 2 * taper;
      const square = r.mouth && i === 0; // meets the letter dead straight
      const nx = square ? -w : -(q[1] - p[1]) / len * w, ny = square ? 0 : (q[0] - p[0]) / len * w;
      left.push(`${(r.pts[i][0] + nx).toFixed(1)} ${(r.pts[i][1] + ny).toFixed(1)}`);
      right.push(`${(r.pts[i][0] - nx).toFixed(1)} ${(r.pts[i][1] - ny).toFixed(1)}`);
    }
    right.reverse();
    r.a.setAttribute('d', 'M' + left.concat(right).join('L') + 'Z');
    if (r.mouth) { // the black core reaches up through the letter's bottom line, so the two hollows join
      const [x, y] = r.pts[0], w = widthAt(r, 0) / 2 * (r.blunt && n >= r.pts.length ? 1 : Math.min(1, Math.sqrt((n - 1) / 16)));
      left.unshift(`${(x - w).toFixed(1)} ${(y - r.mouth.up).toFixed(1)}`);
      right.push(`${(x + w).toFixed(1)} ${(y - r.mouth.up).toFixed(1)}`);
    }
    r.b.setAttribute('d', 'M' + left.concat(right).join('L') + 'Z');
  }

  // A side root: wanders off, bends downwards, and stops before it reaches any text or other root
  function sideRoot(parent, i, side, length, width, line, boxes) {
    const p = parent.pts[i], q = parent.pts[Math.min(parent.pts.length - 1, i + 2)];
    const along = Math.atan2(q[1] - p[1], q[0] - p[0]);
    let angle = along - side * (.75 + rand() * .45), turn = 0, [x, y] = p;
    const pts = [[x, y]];
    const total = length / STEP, room = width + 16;
    for (let k = 0; k < total; k++) {
      turn = turn * .93 + (rand() - .5) * .05;
      angle += turn + (Math.PI / 2 - angle) * .016;
      x += Math.cos(angle) * STEP; y += Math.sin(angle) * STEP;
      if (y > floor) break;
      if (boxes.some(b => x > b.l && x < b.r && y > b.t && y < b.b)) { pts.splice(-3); break; }
      if (k > 5 && roots.some(o => o.pts.some(c => Math.abs(c[0] - x) < room && Math.abs(c[1] - y) < room))) { pts.splice(-2); break; }
      pts.push([x, y]);
    }
    return pts.length > 11 ? addRoot(pts, width, line, { tip: .12, startY: p[1], parent, at: i }) : null;
  }

  // The whole sprout from The Social Leaf's circle logo (same shape as SPROUT in build.py): the top leaf, then
  // the stem with the lower leaf. The root's tip curls level and the stem carries on from it. Skipped if there's no room.
  const SPROUT = ['M35.2 -100C45.8 -87.3 60.5 -57.7 39.8 -47C43.7 -57.4 43.2 -68.3 38.3 -78.2C39.5 -70.3 39.3 -62.8 37.4 -55.1C35.1 -61.1 31.9 -65.4 26.4 -69.1C24.3 -80.7 27.5 -91.3 35.2 -100Z',
    'M0 0C11.7 1.4 25 -2.1 32.6 -11.5C41.6 -22.7 38.3 -44.3 27.5 -53.8C22 -58.7 15.6 -61.2 8.2 -61.2C17.5 -58.2 25.1 -52.4 30.5 -43.9C10.7 -41.4 -6.2 -51.9 -11.3 -71.1C2.2 -73.7 15.5 -70.9 26.3 -63.1C33.3 -58.1 33 -56 35.9 -48.9C37.1 -46 39.1 -43.2 40 -40C41.7 -33.7 42.2 -27.9 40.9 -21.3C37.3 -3.2 17.3 6.6 0 0Z'];
  const BODY = [[43, -74, 29], [12, -60, 27], [34, -24, 16]]; // circles that cover it: x, y, radius
  function addSprout(r, size, boxes, W) {
    const n = r.pts.length, [x0, y0] = r.pts[n - 1], q = r.pts[n - 5], heading = Math.atan2(y0 - q[1], x0 - q[0]);
    const near = Math.cos(heading) >= 0 ? 1 : -1;
    for (const s of Math.abs(Math.cos(heading)) < .5 ? [near, -near] : [near]) {
      let a = s > 0 ? heading : Math.PI - heading, x = x0, y = y0; // as if the root were heading right
      a = Math.atan2(Math.sin(a), Math.cos(a));
      const curl = [], lean = Math.max(-.12, Math.min(.12, a));
      while (Math.abs(a - lean) > .02) {
        a += Math.max(-.2, Math.min(.2, lean - a));
        x += s * Math.cos(a) * STEP; y += Math.sin(a) * STEP;
        curl.push([x, y]);
      }
      const c = Math.cos(lean) * size, d = Math.sin(lean) * size;
      const body = BODY.map(([u, v, b]) => [x + s * (u * c - v * d), y + u * d + v * c, b * size]);
      const free = body.every(([u, v, b]) => u > b && u < W - b
        && !boxes.some(k => u > k.l - b && u < k.r + b && v > k.t - b && v < k.b + b)
        && !sprouts.some(k => Math.hypot(k[0] - u, k[1] - v) < k[2] + b + 12)
        && !roots.some(o => (o === r ? o.pts.slice(0, -6) : o.pts).some(k => Math.hypot(k[0] - u, k[1] - v) < b + o.width / 2 + o.line + 3)));
      if (!free) continue;
      sprouts.push(...body);
      r.pts.push(...curl);
      r.sprout = place(x, y, s, size, lean);
      return true;
    }
    return false;
  }

  function place(x, y, s, size, lean) {
    const g = make(leaves, 'g');
    g.setAttribute('class', 'sprout');
    g.setAttribute('transform', `translate(${(x - s * 5 * Math.cos(lean)).toFixed(1)} ${(y - 5 * Math.sin(lean)).toFixed(1)}) scale(${s * size} ${size}) rotate(${(lean * 180 / Math.PI).toFixed(1)})`);
    SPROUT.forEach(d => { const l = make(g); l.setAttribute('class', 'leaf'); l.setAttribute('d', d); });
    return g;
  }

  function plant() {
    const g = ground.getBoundingClientRect(), W = g.width, H = g.height;
    lastWidth = W; lastHeight = H;
    lines.replaceChildren(); cores.replaceChildren(); leaves.replaceChildren(); roots = []; sprouts = [];
    rand = seeded(334);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const box = (el, pad) => {
      const b = el.getBoundingClientRect();
      return { l: b.left - g.left - pad, r: b.right - g.left + pad, t: b.top - g.top - pad, b: b.bottom - g.top + pad };
    };
    const small = W <= 760, pad = small ? 14 : 30;
    const L = box(logo, 0), scale = (L.r - L.l) / 528;
    const line = Math.max(2.4, 5 * scale);           // the logo's own line weight
    const letter = (x, y) => [L.l + x * scale, L.t + y * scale];
    const el = q => document.querySelector(q), texts = [...document.querySelectorAll('main .text')];
    const sections = texts.map(e => box(e, pad)), under = box(el('#under'), pad);
    const footer = box(el('footer .row'), pad), green = box(el('#updates'), 0);
    const band1 = box(el('#band1'), 0), band2 = box(el('#band2'), 0), grow_ = el('#grow') && box(el('#grow .row'), 0); // left out of clean builds
    floor = green.t - 20; // nothing but green grows above ground
    // On phones side roots only grow in the gaps, never beside text
    const wide = b => small ? { ...b, l: -999, r: W + 999 } : b;
    const boxes = [...document.querySelectorAll('[data-clear]')].map(e => wide(box(e, pad)));
    boxes.push({ l: L.l, r: L.r, t: L.t, b: L.t + 324 * scale });
    const mouth = { width: 10 * scale, up: 9 * scale, blend: 90 * scale };

    // Main root: straight down past the words, then beside each section, then off the right edge in the last brown layer
    const start = letter(359, 320.3), about = sections[0], X = small ? 18 : W * .26;
    const pts = [start, [start[0] + 7 * scale, under.b - (small ? 34 : 60)], [X - (small ? 0 : 26), about.t], [X + (small ? 0 : 26), about.b]];
    if (small && grow_) pts.push([W * .74, (band1.t + band1.b) / 2], [X, grow_.t], [X, grow_.b]);
    else if (grow_) pts.push([W * .5 - 10, grow_.t], [W * .5 + 14, grow_.b]);
    pts.push([W + 60, band2.b - (small ? 30 : 20)]);
    const main = addRoot(curve(pts), 10 * scale, line, { tip: small ? .8 : .6, main: true, mouth });
    main.width = small ? 9 : 11 * scale;
    if (small) main.pts.forEach(q => { q[0] = Math.max(q[0], X - 4); }); // never off the left edge

    // Cultivation: a branch of the main root comes up as the logo's sprout
    if (grow_) {
    const art = el('.art-cultivation').getBoundingClientRect(), k = art.width / 300, way = small ? 1 : -1;
    const tip = [art.left - g.left + (small ? 92 : 196) * k, art.top - g.top + 238 * k];
    const from = main.pts.reduce((m, q, i) => q[1] > grow_.t - 40 && Math.abs(q[1] - tip[1] + 58) < Math.abs(main.pts[m][1] - tip[1] + 58) ? i : m, 0), join = main.pts[from], feed = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t, C = [join, [join[0] + way * 30, join[1] + 46], [tip[0] - way * (small ? 20 : 150), tip[1]], tip];
      feed.push([0, 1].map(n => u * u * u * C[0][n] + 3 * u * u * t * C[1][n] + 3 * u * t * t * C[2][n] + t * t * t * C[3][n]));
    }
    const up = addRoot(feed, main.width * .72, line * .85, { tip: .45, startY: join[1], parent: main, at: from });
    up.sprout = place(tip[0], tip[1], way, 2.15 * k, 0);
    }

    // The same root comes back in from the right as the ground line, black earth below it
    const ruleY = footer.t + pad - (small ? 34 : 44);
    const surface = x => ruleY + Math.sin(x / (small ? 38 : 110)) * (small ? 2.5 : 7);
    const across = [], soil = [], top = el('footer').getBoundingClientRect().top - g.top;
    for (let x = W + 30; x > -30; x -= STEP) across.push([x, surface(x)]);
    for (let x = -10; x <= W + 10; x += 10) soil.push(`${x} ${(surface(x) - top).toFixed(1)}`);
    document.getElementById('earth').setAttribute('d', `M${soil.join('L')}V${H}H-10Z`);
    const groundLine = addRoot(across, main.width * .8, line, { tip: .7, startY: ruleY - (small ? 200 : 330), slow: true });
    // What comes up: one big sprout, a few small ones
    groundLine.shoots = (small ? [[.74, 2.45, -1], [.2, .55, 1], [.42, .4, -1]] : [[.79, Math.min(5.4, W * .00375), -1], [.93, .9, 1], [.55, .75, -1], [.4, 1.05, 1], [.16, .7, -1]]).map(([fx, size, s]) => {
      const x = W * fx;
      return { el: place(x, surface(x) - 1.5 * size * .82, s, size * .82, 0), at: Math.round((W + 30 - x) / STEP) };
    });

    // Second root from the foot of the Z, heading off to the right
    const z = letter(424, 320.3);
    const zEnd = [Math.min(W + 60, z[0] + (small ? 60 : 330)), Math.min(z[1] + (small ? 230 : 420), about.t - 20)];
    const down = [z, [z[0] + 14 * scale, z[1] + 70 * scale]];
    // With room beside the words it runs on down the right side; otherwise it stops at the soil
    const gap = W - about.r, long = !small && gap > 60;
    if (long) down.push([W - gap * .55, about.t + 40], [W - gap * .35, about.b]);
    if (long && grow_) down.push([W - gap * 1.2, grow_.t + 40], [W - gap * .8, grow_.b - 60]);
    if (!long) down.push(zEnd);
    const second = addRoot(curve(down), 8 * scale, line, { tip: .1, startY: z[1], mouth, follow: long });

    const spread = small ? 170 : 430;
    const branch = (r, from, gap, len, w, ln) => {
      const kids = [];
      let side = 1;
      for (let i = from; i < r.pts.length - 8; i += Math.round(gap * (.7 + rand() * .6) / STEP)) {
        side = -side;
        const k = sideRoot(r, i, side, len * (.55 + rand() * .75), w, ln, boxes);
        if (k) kids.push(k);
      }
      return kids;
    };
    const kids = branch(main, 14, small ? 50 : 72, spread, main.width * .62, line * .72)
      .concat(branch(second, 12, long ? 72 : 62, spread * (long ? .75 : .5), second.width * .6, line * .72));
    kids.forEach(k => branch(k, 9, small ? 40 : 58, spread * .36, k.width * .4, line * .42));
    // Leaves on some of the side roots, spread down the page, and on every shoot that comes up at the end
    let since = 0;
    kids.sort((a, b) => a.startY - b.startY).forEach(k => {
      if (k.startY - since > (small ? 200 : 300) && addSprout(k, small ? .52 : .82, boxes, W)) since = k.startY;
    });
    grow(calm);
  }

  // How far each root should have grown for where the reader is
  function target(r, front) {
    if (r.main || r.follow) {
      let i = r.pts.findIndex(p => p[1] > front);
      return i < 0 ? r.pts.length : i;
    }
    if (r.parent && r.parent.shown < r.at + 3) return 0;
    return Math.max(0, Math.min(1, (front - r.startY) / 320)) * r.pts.length;
  }

  function grow(all) {
    const top = -ground.getBoundingClientRect().top;
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const front = atEnd ? Infinity : Math.max(innerHeight, top + innerHeight * .86);
    let busy = false;
    for (const r of roots) {
      const goal = all ? r.pts.length : target(r, front);
      if (goal <= r.shown) continue; // roots never shrink back
      const next = all ? goal : Math.min(goal, r.shown + Math.max(.6, (goal - r.shown) * .07));
      r.shown = next;
      draw(r, next);
      if (next < goal) busy = true;
    }
    return busy;
  }

  function tick() {
    running = grow(false);
    if (running) requestAnimationFrame(tick);
  }
  const wake = () => {
    if (calm || running || !gate.hidden) return;
    running = true;
    requestAnimationFrame(tick);
  };

  function begin() {
    plant();
    wake();
    addEventListener('scroll', wake, { passive: true });
    // Replant when the layout changes (rotation, late fonts), keeping what has already grown
    new ResizeObserver(() => {
      if (Math.abs(ground.clientWidth - lastWidth) < 2 && Math.abs(ground.clientHeight - lastHeight) < 2) return;
      const done = roots.map(r => r.shown / r.pts.length);
      plant();
      if (!calm) roots.forEach((r, i) => { r.shown = (done[i] || 0) * r.pts.length; draw(r, r.shown); });
      wake();
    }).observe(ground);
    document.addEventListener('gate-open', wake);
  }

  if (logo.complete) begin(); else logo.addEventListener('load', begin, { once: true });
})();
