/* Hunt Global — Sample 13 3D engine.
   ONE WebGL renderer (fixed, pointer-events none) draws every visible [data-3d] slot with scissor/viewport,
   so a page can carry many scenes without running out of GPU contexts. Each scene is procedural and
   tied to the content of its section: the holding core, the house, agents, the globe, the five companies,
   the four practices, governance, and each company's own story (tower, network, match, neighbourhood). */
import * as THREE from 'three';

const slots = [...document.querySelectorAll('[data-3d]')];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = matchMedia('(max-width: 760px)').matches;
const css = n => getComputedStyle(document.body).getPropertyValue(n).trim();
const ACC = new THREE.Color(css('--acc') || '#5B9BFF');

let renderer = null;
if (slots.length) {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { renderer = null; }
}
if (!renderer) slots.forEach(s => s.classList.add('nogl'));
else boot();

/* ------------------------------------------------------------------ helpers */
const TAU = Math.PI * 2;
const fgOf = slot => new THREE.Color(slot.dataset.tone === 'light' ? (css('--ink') || '#0a0a0a') : '#ffffff');
const edges = (geo, color, opacity = 1) => new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .45, metalness: .15, ...o });
const glow = (color, k = .9) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: .3 });
const lights = (scene, k = 1) => {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, .9 * k));
  const d = new THREE.DirectionalLight(0xffffff, 1.4 * k); d.position.set(3, 5, 4); scene.add(d);
  const r = new THREE.PointLight(ACC, 6 * k, 12); r.position.set(-3, -1, 3); scene.add(r);
};
const dust = (n, r0, r1, color, size = .025, opacity = .55) => {
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = r0 + Math.random() * (r1 - r0), u = Math.random() * TAU, v = Math.acos(2 * Math.random() - 1);
    p.set([r * Math.sin(v) * Math.cos(u), r * Math.cos(v), r * Math.sin(v) * Math.sin(u)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true }));
};
const ring = (r, color, opacity = .35, seg = 128) => {
  const pts = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
};
const fib = (n, r) => { const out = [], g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i / (n - 1)) * 2, rr = Math.sqrt(1 - y * y), t = g * i; out.push(new THREE.Vector3(Math.cos(t) * rr * r, y * r, Math.sin(t) * rr * r)); } return out; };
const ll = (lat, lon, r) => { const p = (90 - lat) * Math.PI / 180, t = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)); };
const cam = (z = 7, fov = 35, y = 0) => { const c = new THREE.PerspectiveCamera(fov, 1, .1, 100); c.position.set(0, y, z); c.lookAt(0, 0, 0); return c; };

/* ----------------------------------------------------- object builders (shared) */
// each portfolio company and practice has a recognisable form
const OBJ = {
  // Biltflow: a tower of floor plates
  tower(fg) { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const w = .9 - i * .07, b = new THREE.BoxGeometry(w, .16, w * .8); const m = new THREE.Mesh(b, std(0x1a1d24, { transparent: true, opacity: .92 })); m.position.y = -.6 + i * .2; m.add(edges(b, i % 2 ? ACC : fg, .9)); g.add(m); } return g; },
  // Replaice: an agent knot (enterprise intelligence)
  knot(fg) { const geo = new THREE.TorusKnotGeometry(.42, .12, 120, 14); const m = new THREE.Mesh(geo, std(0x161a22, { metalness: .5 })); m.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.TorusKnotGeometry(.42, .125, 60, 6)), new THREE.LineBasicMaterial({ color: ACC, transparent: true, opacity: .55 }))); return m; },
  // HuntJobs: two people matched in a heartbeat ring
  match(fg) { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.SphereGeometry(.22, 32, 16), glow(ACC, .7)); a.position.x = -.42; const b = new THREE.Mesh(new THREE.SphereGeometry(.22, 32, 16), std(fg)); b.position.x = .42; const link = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .84, 12), glow(ACC, 1)); link.rotation.z = Math.PI / 2; const t = new THREE.Mesh(new THREE.TorusGeometry(.75, .015, 8, 96), glow(ACC, .8)); g.add(a, b, link, t); g.userData.pulse = t; return g; },
  // Northstar: a humanoid
  humanoid(fg) { const g = new THREE.Group(), m = std(0xd9dde3, { metalness: .6, roughness: .3 }); const body = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .5, 6, 16), m); const head = new THREE.Mesh(new THREE.SphereGeometry(.16, 24, 16), m); head.position.y = .55; const visor = new THREE.Mesh(new THREE.BoxGeometry(.2, .05, .05), glow(ACC, 1.2)); visor.position.set(0, .57, .14); const armL = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .42, 4, 8), m); armL.position.set(-.32, .02, 0); armL.rotation.z = .2; const armR = armL.clone(); armR.position.x = .32; armR.rotation.z = -.2; const legL = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .36, 4, 8), m); legL.position.set(-.11, -.62, 0); const legR = legL.clone(); legR.position.x = .11; g.add(body, head, visor, armL, armR, legL, legR); g.scale.setScalar(.95); return g; },
  // Tribe: a home
  house(fg) { const g = new THREE.Group(); const bx = new THREE.BoxGeometry(.8, .55, .7); const b = new THREE.Mesh(bx, std(0xf1ede6)); b.add(edges(bx, 0x12153d, .5)); const rf = new THREE.ConeGeometry(.66, .42, 4); const r = new THREE.Mesh(rf, std(ACC)); r.position.y = .48; r.rotation.y = Math.PI / 4; const d = new THREE.Mesh(new THREE.BoxGeometry(.16, .26, .02), glow(0xffc36b, .8)); d.position.set(0, -.14, .36); g.add(b, r, d); return g; },
  // practices
  bars(fg) { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const geo = new THREE.BoxGeometry(.16, 1, .16); geo.translate(0, .5, 0); const m = new THREE.Mesh(geo, i === 4 ? glow(ACC, .6) : std(0x2a2f38)); m.add(edges(geo, i === 4 ? ACC : fg, .6)); m.position.set(-.44 + i * .22, -.6, 0); m.userData.h = .35 + i * .22; g.add(m); } g.userData.kind = 'bars'; return g; },
  cubes(fg) { const g = new THREE.Group(); const geo = new THREE.BoxGeometry(.3, .3, .3); for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(geo, i === 0 ? glow(ACC, .5) : std(0x2a2f38)); m.add(edges(geo, i === 0 ? ACC : fg, .7)); m.userData.home = new THREE.Vector3((i & 1 ? .16 : -.16), (i & 2 ? .16 : -.16), (i & 4 ? .16 : -.16)); m.userData.away = new THREE.Vector3((Math.random() - .5) * 1.6, (Math.random() - .5) * 1.4, (Math.random() - .5) * 1.2); g.add(m); } g.userData.kind = 'cubes'; return g; },
  chip(fg) { const g = new THREE.Group(); const geo = new THREE.BoxGeometry(.9, .1, .9); const c = new THREE.Mesh(geo, std(0x15181e, { metalness: .6 })); c.add(edges(geo, fg, .7)); const core = new THREE.Mesh(new THREE.BoxGeometry(.4, .04, .4), glow(ACC, .9)); core.position.y = .07; g.add(c, core); const pts = []; for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) { const o = -.375 + i * .15; const a = s % 2 ? new THREE.Vector3(o, 0, s === 1 ? .45 : -.45) : new THREE.Vector3(s === 0 ? .45 : -.45, 0, o); const b = a.clone().multiplyScalar(1.45); pts.push(a, b); } const tr = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: ACC, transparent: true, opacity: .8 })); g.add(tr); g.userData.core = core; g.rotation.x = .5; return g; },
  floors(fg) { const g = new THREE.Group(); for (let i = 0; i < 8; i++) { const geo = new THREE.BoxGeometry(.9, .05, .7); const m = new THREE.Mesh(geo, std(0x1a1d24, { transparent: true, opacity: .95 })); m.add(edges(geo, i === 7 ? ACC : fg, .8)); m.position.y = -.6 + i * .17; g.add(m); for (const [x, z] of [[-.42, -.32], [.42, -.32], [-.42, .32], [.42, .32]]) { const col = new THREE.Mesh(new THREE.BoxGeometry(.03, .17, .03), std(0x8a8f99)); col.position.set(x, -.6 + i * .17 + .085, z); col.visible = i < 7; g.add(col); } } g.userData.kind = 'floors'; return g; }
};
const CO = { biltflow: 'tower', replaice: 'knot', 'replaice-technologies': 'knot', huntjobs: 'match', northstar: 'humanoid', tribe: 'house' };
const PR = { investment: 'bars', 'venture-building': 'cubes', 'technology-engineering': 'chip', 'construction-intelligence': 'floors' };
const animObj = (o, t) => {
  const k = o.userData.kind;
  if (k === 'bars') o.children.forEach((m, i) => { m.scale.y = m.userData.h * (.75 + .25 * Math.sin(t * 1.6 + i * .7)); });
  if (k === 'cubes') { const s = (Math.sin(t * .9) + 1) / 2, e = s * s * (3 - 2 * s); o.children.forEach(m => m.position.lerpVectors(m.userData.away, m.userData.home, e)); }
  if (k === 'floors') { const n = Math.floor((t * 1.4) % 11); o.children.forEach((m, i) => { const fl = m.geometry.type === 'BoxGeometry' && m.geometry.parameters.height === .05 ? Math.floor(i / 5) : Math.floor(i / 5); m.visible = fl <= n; }); }
  if (o.userData.core) o.userData.core.material.emissiveIntensity = .6 + .5 * Math.sin(t * 3);
  if (o.userData.pulse) { const s = 1 + ((t * .8) % 1) * .35; o.userData.pulse.scale.setScalar(s); o.userData.pulse.material.opacity = 1 - ((t * .8) % 1); o.userData.pulse.material.transparent = true; }
};

/* ------------------------------------------------------------------ scenes */
const SCENES = {
  /* holding group: a core with five companies in orbit */
  core(slot) {
    const fg = fgOf(slot), s = new THREE.Scene(), c = cam(8.2); lights(s);
    const g = new THREE.Group(); s.add(g);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.62, 1), glow(ACC, .55)); core.material.flatShading = true; g.add(core);
    const shell = edges(new THREE.IcosahedronGeometry(1.05, 1), fg, .22); g.add(shell);
    const rings = [[1.75, .35, 0], [2.25, -.5, .4], [2.75, .15, -.6]].map(([r, x, z]) => { const rg = new THREE.Group(); rg.rotation.set(x, 0, z); rg.add(ring(r, fg, .22)); g.add(rg); return { rg, r }; });
    const forms = ['tower', 'knot', 'match', 'humanoid', 'house'];
    const nodes = forms.map((f, i) => { const o = OBJ[f](fg); o.scale.setScalar(.36); const R = rings[i % 3]; R.rg.add(o); return { o, R, a: i * TAU / 5, sp: .18 + (i % 3) * .05 }; });
    g.add(dust(MOBILE ? 350 : 700, 3.2, 6, fg, .022, .4));
    return { s, c, tick(t, p) {
      core.rotation.set(t * .25, t * .35, 0); shell.rotation.y = -t * .1;
      nodes.forEach(n => { n.a += n.sp * .016; n.o.position.set(Math.cos(n.a) * n.R.r, 0, Math.sin(n.a) * n.R.r); n.o.rotation.y = t * .8; animObj(n.o, t); });
      g.rotation.y = p.x * .35 + t * .04; g.rotation.x = p.y * .2;
    } };
  },
  /* capital, technology and operating capability under one house */
  house(slot) {
    const fg = fgOf(slot), s = new THREE.Scene(), c = cam(7.4, 35, 1.6); lights(s);
    const g = new THREE.Group(); s.add(g);
    const cols = [0x2a2f38, ACC.getHex(), 0xeceff3];
    const slabs = cols.map((col, i) => { const geo = new THREE.BoxGeometry(2.6, .2, 1.7); const m = new THREE.Mesh(geo, i === 1 ? glow(col, .35) : std(col, { transparent: true, opacity: .93 })); m.add(edges(geo, i === 2 ? 0x0a0a0a : fg, .6)); m.position.y = -.85 + i * .85; g.add(m); return m; });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, .9, 4, 1, true), new THREE.MeshBasicMaterial({ color: fg, wireframe: true, transparent: true, opacity: .25 })); roof.rotation.y = Math.PI / 4; roof.position.y = 1.4; roof.scale.z = .68; g.add(roof);
    for (const [x, z] of [[-1.15, -.7], [1.15, -.7], [-1.15, .7], [1.15, .7]]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.7, 8), std(0x9aa1ab, { metalness: .7 })); col.position.set(x, 0, z); g.add(col); }
    const motes = dust(260, .2, 2.4, ACC, .03, .7); g.add(motes);
    return { s, c, tick(t, p) {
      slabs.forEach((m, i) => { m.position.y = -.85 + i * .85 + Math.sin(t * 1.1 + i * 1.3) * .05; });
      motes.rotation.y = t * .15; motes.position.y = (t * .12) % .4;
      g.rotation.y = -.6 + Math.sin(t * .25) * .25 + p.x * .3; g.rotation.x = p.y * .12;
    } };
  },
  /* the heart: agents around a core, signals flowing */
  agents(slot) {
    const fg = fgOf(slot), s = new THREE.Scene(), c = cam(7.6); lights(s);
    const g = new THREE.Group(); s.add(g);
    const core = new THREE.Mesh(new THREE.SphereGeometry(.42, 32, 24), glow(ACC, 1)); g.add(core);
    g.add(edges(new THREE.IcosahedronGeometry(.62, 0), fg, .35));
    const pts = fib(MOBILE ? 36 : 54, 2.15);
    const inst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.07, 0), std(fg, { emissive: fg, emissiveIntensity: .25 }), pts.length);
    const M = new THREE.Matrix4(); pts.forEach((v, i) => { M.setPosition(v); inst.setMatrixAt(i, M); }); g.add(inst);
    const seg = []; pts.forEach(v => seg.push(new THREE.Vector3(), v)); pts.forEach((a, i) => pts.forEach((b, j) => { if (j > i && a.distanceTo(b) < .95) seg.push(a, b); }));
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: fg, transparent: true, opacity: .13 })));
    const pulses = Array.from({ length: MOBILE ? 14 : 24 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 8), glow(ACC, 1.5)); g.add(m); return { m, to: pts[Math.random() * pts.length | 0], k: Math.random(), sp: .3 + Math.random() * .5, out: Math.random() > .5 }; });
    return { s, c, tick(t, p) {
      core.scale.setScalar(1 + Math.sin(t * 2.4) * .06);
      pulses.forEach(q => { q.k += q.sp * .016; if (q.k > 1) { q.k = 0; q.to = pts[Math.random() * pts.length | 0]; q.out = !q.out; } q.m.position.lerpVectors(new THREE.Vector3(), q.to, q.out ? q.k : 1 - q.k); });
      g.rotation.y = t * .08 + p.x * .35; g.rotation.x = p.y * .2;
    } };
  },
  /* global presence: dotted land globe, arcs from Singapore */
  globe(slot) {
    const fg = fgOf(slot), s = new THREE.Scene(), c = cam(8.4); lights(s, .8);
    const g = new THREE.Group(); s.add(g); const R = 1.9;
    g.add(new THREE.Mesh(new THREE.SphereGeometry(R * .985, 64, 48), new THREE.MeshBasicMaterial({ color: slot.dataset.tone === 'light' ? 0xeef1f5 : 0x0b0d12, transparent: true, opacity: .9 })));
    const dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: fg, size: MOBILE ? .03 : .026, transparent: true, opacity: .85, depthWrite: false }));
    g.add(dots);
    const img = new Image(); img.src = '/assets/img/earth-water.png';
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = 400; cv.height = 200; const x = cv.getContext('2d'); x.drawImage(img, 0, 0, 400, 200);
      const d = x.getImageData(0, 0, 400, 200).data, out = [];
      fib(MOBILE ? 9000 : 16000, R).forEach(v => { const lat = 90 - Math.acos(v.y / R) * 180 / Math.PI; let lon = Math.atan2(v.z, -v.x) * 180 / Math.PI - 180; if (lon < -180) lon += 360; const px = Math.min(399, Math.max(0, Math.round((lon + 180) / 360 * 399))), py = Math.min(199, Math.round((90 - lat) / 180 * 199)); if (d[(py * 400 + px) * 4] < 128) out.push(v.x, v.y, v.z); });
      dots.geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    };
    const CITIES = [[1.35, 103.82], [-33.87, 151.21], [12.97, 77.59], [37.77, -122.42], [51.51, -0.13]];
    const sg = ll(...CITIES[0], R);
    const arcs = CITIES.map(([la, lo], i) => {
      const v = ll(la, lo, R); const mk = new THREE.Mesh(new THREE.SphereGeometry(i ? .045 : .07, 16, 12), glow(ACC, 1.4)); mk.position.copy(v); g.add(mk);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, i ? .35 : .6, 6), glow(ACC, 1)); beam.position.copy(v.clone().multiplyScalar(1 + (i ? .09 : .16) / R)); beam.lookAt(0, 0, 0); beam.rotateX(Math.PI / 2); g.add(beam);
      if (!i) return null;
      const mid = sg.clone().add(v).multiplyScalar(.5); mid.setLength(R + sg.distanceTo(v) * .42);
      const cur = new THREE.QuadraticBezierCurve3(sg, mid, v);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cur.getPoints(64)), new THREE.LineBasicMaterial({ color: ACC, transparent: true, opacity: .65 })));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 8), glow(0xffffff, 1)); g.add(dot); return { cur, dot, o: i * .23 };
    }).filter(Boolean);
    const base = -(103.82 + 90) * Math.PI / 180; g.rotation.x = .25;
    return { s, c, tick(t, p) {
      arcs.forEach(a => a.dot.position.copy(a.cur.getPoint((t * .35 + a.o) % 1)));
      g.rotation.y = base + Math.sin(t * .18) * .55 + p.x * .4; g.rotation.x = .25 + p.y * .15;
    } };
  },
  /* the five operating companies — a hovered row brings its form forward */
  portfolio(slot) {
    const fg = fgOf(slot), s = new THREE.Scene(), c = cam(10, 35, 2.6); lights(s);
    const g = new THREE.Group(); s.add(g);
    const forms = ['tower', 'knot', 'match', 'humanoid', 'house'];
    const items = forms.map((f, i) => { const o = OBJ[f](fg); const a = i / 5 * TAU; o.position.set(Math.sin(a) * 2.3, 0, Math.cos(a) * 2.3); g.add(o); const pad = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .04, 48), std(slot.dataset.tone === 'light' ? 0xe9ecf0 : 0x181b21)); pad.position.set(o.position.x, -.82, o.position.z); pad.add(edges(pad.geometry, fg, .2)); g.add(pad); return o; });
    g.add(ring(2.3, fg, .15));
    let focus = 0, auto = true, cur = 0;
    slot.addEventListener('x3d:focus', e => { focus = e.detail; auto = false; });
    slot.addEventListener('x3d:auto', () => { auto = true; });
    return { s, c, tick(t, p) {
      if (auto) focus = Math.floor(t / 3.2) % 5;
      const target = -focus / 5 * TAU; let d = target - cur; d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; cur += d * .06;
      g.rotation.y = cur + p.x * .2;
      items.forEach((o, i) => { o.rotation.y = t * (i === focus ? 1.1 : .4); const sc = i === focus ? 1.35 : .85; o.scale.lerp(new THREE.Vector3(sc, sc, sc), .08); o.position.y = i === focus ? Math.sin(t * 2) * .06 + .1 : 0; animObj(o, t); });
    } };
  },
  /* four practices side by side */
  practice(slot) {
    const fg = fgOf(slot), s = new THREE.Scene(), c = cam(7.2, 32, 1.6); lights(s);
    const forms = ['bars', 'cubes', 'chip', 'floors'];
    const items = forms.map((f, i) => { const o = OBJ[f](fg); o.position.x = -3.15 + i * 2.1; o.scale.multiplyScalar(1.25); s.add(o); return o; });
    return { s, c, tick(t, p) { items.forEach((o, i) => { animObj(o, t + i); o.rotation.y = .5 + Math.sin(t * .4 + i) * .4 + p.x * .3; }); s.rotation.x = p.y * .08; } };
  },
  /* one company / one practice, as a hero object */
  co(slot) { return single(slot, OBJ[CO[slot.dataset.k] || 'tower']); },
  pr(slot) { return single(slot, OBJ[PR[slot.dataset.k] || 'bars']); },
  /* governance: a faceted shield with rotating rings */
  shield(slot) {
    const fg = fgOf(slot), s = new THREE.Scene(), c = cam(6.2); lights(s);
    const g = new THREE.Group(); s.add(g);
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), std(0x14171d, { metalness: .7, roughness: .25, flatShading: true })); g.add(inner);
    g.add(edges(new THREE.IcosahedronGeometry(1.02, 0), ACC, .9));
    const outer = edges(new THREE.IcosahedronGeometry(1.6, 1), fg, .16); g.add(outer);
    const hex = [1.95, 2.25].map((r, i) => { const h = new THREE.Line(new THREE.EdgesGeometry(new THREE.CircleGeometry(r, 6)), new THREE.LineBasicMaterial({ color: i ? fg : ACC, transparent: true, opacity: i ? .25 : .7 })); h.rotation.x = Math.PI / 2 + (i ? .3 : -.2); g.add(h); return h; });
    g.add(dust(220, 2.4, 4, fg, .02, .45));
    return { s, c, tick(t, p) { inner.rotation.set(t * .3, t * .4, 0); outer.rotation.y = -t * .12; hex[0].rotation.z = t * .3; hex[1].rotation.z = -t * .2; g.rotation.y = p.x * .4; g.rotation.x = p.y * .2; } };
  },

  /* ============ company sites ============ */
  /* Biltflow: a tower rising floor by floor, scanned by intelligence */
  'bf-tower'(slot) {
    const fg = new THREE.Color('#ffffff'), s = new THREE.Scene(), c = cam(10.5, 34, 4.2); lights(s);
    const g = new THREE.Group(); s.add(g); g.position.y = -1.3;
    const grid = new THREE.GridHelper(9, 18, ACC, 0x2a3166); grid.material.transparent = true; grid.material.opacity = .45; g.add(grid);
    const FL = 13, floors = [];
    for (let i = 0; i < FL; i++) {
      const geo = new THREE.BoxGeometry(2, .07, 1.4); const m = new THREE.Mesh(geo, std(0x111842, { transparent: true, opacity: .96 })); m.add(edges(geo, i % 4 === 3 ? ACC : 0x8d97d6, .9)); m.position.y = .3 + i * .3; g.add(m);
      const colsG = new THREE.Group(); for (const [x, z] of [[-.95, -.65], [.95, -.65], [-.95, .65], [.95, .65], [0, -.65], [0, .65]]) { const col = new THREE.Mesh(new THREE.BoxGeometry(.04, .3, .04), std(0x5e679f)); col.position.set(x, .3 + i * .3 - .15, z); colsG.add(col); } g.add(colsG);
      floors.push([m, colsG]);
    }
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.1), new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); scan.rotation.x = -Math.PI / 2; g.add(scan);
    const scanE = new THREE.LineSegments(new THREE.EdgesGeometry(scan.geometry), new THREE.LineBasicMaterial({ color: ACC })); scan.add(scanE);
    const crane = new THREE.Group(); const mast = new THREE.Mesh(new THREE.BoxGeometry(.08, 5.2, .08), std(ACC)); mast.position.y = 2.6; const jib = new THREE.Mesh(new THREE.BoxGeometry(3.4, .07, .07), std(ACC)); jib.position.set(.9, 5.15, 0); const cab = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .2), std(0xffffff)); cab.position.y = 5; const cable = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.6, 4), std(0xffffff)); cable.position.set(2.2, 4.35, 0); crane.add(mast, jib, cab, cable); crane.position.set(-1.6, 0, -.9); g.add(crane);
    g.add(dust(MOBILE ? 200 : 420, 3, 7, 0x8d97d6, .03, .5));
    return { s, c, tick(t, p) {
      const n = (t * 1.6) % (FL + 5); floors.forEach(([m, cg], i) => { const on = i < n; m.visible = on; cg.visible = on && i < n - 1; });
      scan.position.y = .3 + ((t * .55) % 1) * (FL * .3);
      crane.rotation.y = Math.sin(t * .3) * .6;
      g.rotation.y = -.7 + Math.sin(t * .15) * .3 + p.x * .35;
    } };
  },
  /* Biltflow: build, learn, improve, repeat */
  'bf-loop'(slot) {
    const s = new THREE.Scene(), c = cam(7, 35, 2.2); lights(s);
    const g = new THREE.Group(); s.add(g);
    const T = new THREE.Mesh(new THREE.TorusGeometry(1.8, .012, 8, 200), glow(ACC, .8)); T.rotation.x = Math.PI / 2; g.add(T);
    const n = MOBILE ? 220 : 420, P = new Float32Array(n * 3), ph = Float32Array.from({ length: n }, () => Math.random());
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: .035, transparent: true, opacity: .8, depthWrite: false })); g.add(pts);
    const marks = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.16, 0), glow(i === 0 ? ACC : new THREE.Color('#ffffff'), .6)); const a = i / 4 * TAU; m.position.set(Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8); g.add(m); return m; });
    return { s, c, tick(t, p) {
      for (let i = 0; i < n; i++) { const a = (ph[i] + t * .08) * TAU, w = Math.sin(ph[i] * 40 + t) * .14; P[i * 3] = Math.cos(a) * (1.8 + w); P[i * 3 + 1] = Math.sin(ph[i] * 90) * .12; P[i * 3 + 2] = Math.sin(a) * (1.8 + w); }
      geo.attributes.position.needsUpdate = true;
      marks.forEach((m, i) => { m.rotation.y = t + i; m.scale.setScalar(1 + .25 * Math.max(0, Math.sin(t * 1.2 - i * Math.PI / 2))); });
      g.rotation.y = t * .1 + p.x * .3; g.rotation.x = p.y * .15;
    } };
  },
  /* Replaice: the platform stack — agent, intelligence, context, governance */
  'rp-stack'(slot) {
    const s = new THREE.Scene(), c = cam(9, 34, 3.4); lights(s);
    const g = new THREE.Group(); s.add(g);
    const planes = [0, 1, 2, 3].map(i => { const geo = new THREE.BoxGeometry(3, .05, 2); const top = i === 3; const m = new THREE.Mesh(geo, top ? glow(ACC, .5) : std(0x14204a, { transparent: true, opacity: .75 })); m.add(edges(geo, top ? 0xffffff : 0x6f8fff, .8)); m.position.y = -1.3 + i * .85; g.add(m); return m; });
    const sys = [-.8, .8].map(x => { const geo = new THREE.BoxGeometry(.9, .45, .9); const m = new THREE.Mesh(geo, std(0x0d1531)); m.add(edges(geo, 0x6f8fff, .7)); m.position.set(x, -2.05, 0); g.add(m); return m; });
    const packets = Array.from({ length: MOBILE ? 14 : 24 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.07, .07, .07), glow(Math.random() > .5 ? ACC : new THREE.Color('#ffffff'), 1.2)); m.position.set((Math.random() - .5) * 2.6, 0, (Math.random() - .5) * 1.7); m.userData.k = Math.random(); m.userData.sp = .15 + Math.random() * .25; g.add(m); return m; });
    return { s, c, tick(t, p) {
      planes.forEach((m, i) => { m.position.y = -1.3 + i * .85 + Math.sin(t * .9 + i) * .04; });
      packets.forEach(m => { m.userData.k = (m.userData.k + m.userData.sp * .016) % 1; m.position.y = -2 + m.userData.k * 3.6; });
      g.rotation.y = -.55 + Math.sin(t * .2) * .2 + p.x * .3; g.rotation.x = p.y * .1;
    } };
  },
  /* Replaice: knowledge flowing through layered agents */
  'rp-mesh'(slot) {
    const s = new THREE.Scene(), c = cam(8.4); lights(s);
    const g = new THREE.Group(); s.add(g);
    const L = [5, 8, 8, 5], layers = L.map((n, li) => Array.from({ length: n }, (_, i) => new THREE.Vector3(-2.4 + li * 1.6, (i - (n - 1) / 2) * .48, Math.sin(i * 1.7 + li) * .5)));
    const fg = slot.dataset.tone === 'light' ? 0x0a1530 : 0xffffff;
    layers.flat().forEach((v, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), std(fg, { emissive: fg, emissiveIntensity: .15 })); m.position.copy(v); g.add(m); });
    const links = []; for (let li = 0; li < 3; li++) layers[li].forEach(a => layers[li + 1].forEach(b => { if (Math.random() < .45) links.push([a, b]); }));
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(links.flat()), new THREE.LineBasicMaterial({ color: fg, transparent: true, opacity: .14 })));
    const pulses = Array.from({ length: MOBILE ? 16 : 30 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 8), glow(ACC, 1.4)); g.add(m); return { m, l: links[Math.random() * links.length | 0], k: Math.random() }; });
    return { s, c, tick(t, p) { pulses.forEach(q => { q.k += .012; if (q.k > 1) { q.k = 0; q.l = links[Math.random() * links.length | 0]; } q.m.position.lerpVectors(q.l[0], q.l[1], q.k); }); g.rotation.y = Math.sin(t * .2) * .35 + p.x * .35; g.rotation.x = p.y * .15; } };
  },
  /* HuntJobs: candidates and employers matched, in a heartbeat */
  'hj-match'(slot) {
    const s = new THREE.Scene(), c = cam(8.6); lights(s);
    const g = new THREE.Group(); s.add(g);
    const fg = slot.dataset.tone === 'light' ? 0x0b0b0f : 0xffffff;
    const mk = (n, x, col) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1) - .5) * 2.2; const m = new THREE.Mesh(new THREE.SphereGeometry(.12, 20, 14), std(col, { emissive: col, emissiveIntensity: .1 })); m.position.set(x + Math.cos(a) * (x < 0 ? -.6 : .6), Math.sin(a) * 1.9, Math.sin(i * 2.1) * .4); g.add(m); return m; });
    const L = mk(13, -2.6, fg), R = mk(9, 2.6, ACC.getHex());
    const heart = new THREE.Mesh(new THREE.SphereGeometry(.32, 32, 24), glow(ACC, 1)); g.add(heart);
    const beat = new THREE.Mesh(new THREE.TorusGeometry(.5, .02, 8, 96), new THREE.MeshBasicMaterial({ color: ACC, transparent: true })); g.add(beat);
    const lines = Array.from({ length: 5 }, () => { const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()).getPoints(40)), new THREE.LineBasicMaterial({ color: ACC, transparent: true, opacity: 0 })); g.add(ln); return { ln, a: null, b: null, age: 9 }; });
    let next = 0;
    return { s, c, tick(t, p) {
      const k = (t * 1.1) % 1, bump = Math.exp(-k * 9) + .6 * Math.exp(-Math.abs(k - .22) * 18);
      heart.scale.setScalar(1 + bump * .25); beat.scale.setScalar(1 + k * 3); beat.material.opacity = (1 - k) * .8;
      if (t > next) { next = t + .7; const l = lines.find(x => x.age > 2.6) || lines[0]; l.a = L[Math.random() * L.length | 0]; l.b = R[Math.random() * R.length | 0]; l.age = 0; const mid = new THREE.Vector3(0, (l.a.position.y + l.b.position.y) / 2 + .4, .6); l.ln.geometry.setFromPoints(new THREE.QuadraticBezierCurve3(l.a.position, mid, l.b.position).getPoints(40)); }
      lines.forEach(l => { l.age += .016; l.ln.material.opacity = Math.max(0, Math.min(1, l.age * 4) * (1 - l.age / 2.6)) * .9; if (l.a) { const on = l.age < 2.6; l.a.scale.setScalar(on ? 1.35 : 1); l.b.scale.setScalar(on ? 1.35 : 1); } });
      g.rotation.y = Math.sin(t * .25) * .25 + p.x * .3; g.rotation.x = p.y * .15;
    } };
  },
  /* Tribe: a neighbourhood — homes, apartment blocks, trees, lights coming on */
  'tr-hood'(slot) {
    const s = new THREE.Scene(), c = cam(10, 30, 5.5); lights(s, 1.1);
    const g = new THREE.Group(); s.add(g); g.position.y = -.6;
    const island = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.35, .35, 64), std(0xe6dfd3)); island.position.y = -.18; g.add(island);
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, .02, 64), std(0xd3ddc8)); lawn.position.y = .01; g.add(lawn);
    const road = new THREE.Mesh(new THREE.TorusGeometry(1.75, .16, 4, 80), std(0xbfb6a6)); road.rotation.x = Math.PI / 2; road.scale.z = .1; road.position.y = .02; g.add(road);
    const navy = 0x12153d, wins = [];
    const block = (x, z, h, w = .55, d = .55) => { const geo = new THREE.BoxGeometry(w, h, d); const m = new THREE.Mesh(geo, std(0xfaf8f4)); m.position.set(x, h / 2, z); m.add(edges(geo, navy, .35)); g.add(m); for (let fy = .25; fy < h - .1; fy += .22) for (const sx of [-1, 1]) { const wm = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1), new THREE.MeshStandardMaterial({ color: 0x2b2f55, emissive: 0xffc36b, emissiveIntensity: 0 })); wm.position.set(x + sx * w * .22, fy, z + d / 2 + .001); g.add(wm); wins.push({ wm, ph: Math.random() * 10 }); } };
    const home = (x, z, ry) => { const o = OBJ.house(); o.scale.setScalar(.55); o.position.set(x, .16, z); o.rotation.y = ry; g.add(o); };
    const tree = (x, z) => { const tr = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, .2, 6), std(0x7b5b3e)); tr.position.set(x, .1, z); const cn = new THREE.Mesh(new THREE.ConeGeometry(.17, .42, 8), std(0x5f8f6a)); cn.position.set(x, .38, z); g.add(tr, cn); };
    block(0, 0, 1.9, .8, .8); block(-.95, .35, 1.2); block(.9, -.4, 1.45); block(.35, 1, .9);
    [[2.4, 0], [1.7, 1.7], [0, 2.45], [-1.75, 1.7], [-2.45, 0], [-1.7, -1.7], [0, -2.45], [1.75, -1.75]].forEach(([x, z], i) => i % 2 ? home(x, z, Math.atan2(x, z)) : tree(x, z));
    [[2.2, .9], [-.9, 2.3], [-2.3, -.9], [.9, -2.3], [2.6, -1.1], [-2.6, 1.1]].forEach(([x, z]) => tree(x, z));
    return { s, c, tick(t, p) {
      wins.forEach(w => { w.wm.material.emissiveIntensity = Math.sin(t * .6 + w.ph) > .2 ? .9 : 0; });
      g.rotation.y = t * .08 + p.x * .3;
    } };
  }
};
function single(slot, build) {
  const fg = fgOf(slot), s = new THREE.Scene(), c = cam(6.2); lights(s);
  const g = new THREE.Group(); s.add(g);
  const o = build(fg); o.scale.multiplyScalar(1.5); g.add(o);
  const r1 = ring(1.55, fg, .2); r1.rotation.x = .25; g.add(r1);
  const r2 = ring(1.85, ACC, .45); r2.rotation.set(-.35, 0, .2); g.add(r2);
  g.add(dust(MOBILE ? 160 : 300, 2, 3.6, fg, .02, .45));
  return { s, c, tick(t, p) { o.rotation.y = t * .5; animObj(o, t); r2.rotation.y = t * .3; g.rotation.y = p.x * .45; g.rotation.x = .12 + p.y * .2; } };
}

/* ------------------------------------------------------------------ engine */
function boot() {
  const cv = renderer.domElement; cv.className = 'x3d-canvas'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  renderer.setScissorTest(true); renderer.setClearColor(0x000000, 0);
  const dpr = () => Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2);
  const size = () => { renderer.setPixelRatio(dpr()); renderer.setSize(innerWidth, innerHeight, false); cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; };
  size(); addEventListener('resize', size);

  const live = new Map(), vis = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { vis.add(e.target); if (!live.has(e.target)) { const f = SCENES[e.target.dataset['3d']]; if (f) { live.set(e.target, f(e.target)); e.target.classList.add('gl-on'); } } } else vis.delete(e.target); }), { rootMargin: '200px 0px' });
  slots.forEach(s => io.observe(s));

  // hovered companies (rows with data-focus) steer the portfolio scene
  document.querySelectorAll('[data-focus]').forEach(el => {
    const target = document.querySelector(el.dataset.focusTarget || '[data-3d="portfolio"]'); if (!target) return;
    el.addEventListener('mouseenter', () => target.dispatchEvent(new CustomEvent('x3d:focus', { detail: +el.dataset.focus })));
    el.addEventListener('focusin', () => target.dispatchEvent(new CustomEvent('x3d:focus', { detail: +el.dataset.focus })));
    el.addEventListener('mouseleave', () => target.dispatchEvent(new CustomEvent('x3d:auto')));
  });

  const ptr = { x: 0, y: 0 }, tgt = { x: 0, y: 0 };
  addEventListener('pointermove', e => { tgt.x = e.clientX / innerWidth * 2 - 1; tgt.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const stickies = [...document.querySelectorAll('.subnav, .vh')];
  const clock = new THREE.Clock(); let t = 0;

  const frame = () => {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), .05); if (!RM) t += dt;
    ptr.x += (tgt.x - ptr.x) * .05; ptr.y += (tgt.y - ptr.y) * .05;
    renderer.setScissor(0, 0, innerWidth, innerHeight); renderer.clear();
    if (!vis.size) return;
    let top = 0; stickies.forEach(s => { const r = s.getBoundingClientRect(); if (r.top <= 1 && r.bottom > top) top = r.bottom; });
    const H = innerHeight;
    vis.forEach(slot => {
      const sc = live.get(slot); if (!sc) return;
      const r = slot.getBoundingClientRect();
      if (r.bottom < top || r.top > H || r.width < 2 || r.height < 2) return;
      const y0 = Math.max(r.top, top), y1 = Math.min(r.bottom, H); if (y1 <= y0) return;
      const x0 = Math.max(r.left, 0), x1 = Math.min(r.right, innerWidth);
      sc.c.aspect = r.width / r.height;
      // keep wide or tall slots framed: pull back when the slot is narrow
      if (!sc.z0) sc.z0 = sc.c.position.length();
      const f = sc.c.aspect < 1 ? 1 / Math.max(sc.c.aspect, .55) : 1; sc.c.position.setLength(sc.z0 * f);
      sc.c.updateProjectionMatrix();
      sc.tick(t, ptr);
      renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
      renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
      renderer.render(sc.s, sc.c);
    });
  };
  frame();
}
