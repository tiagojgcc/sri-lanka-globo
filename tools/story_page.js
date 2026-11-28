// Injected into the app page: builds a 1080x1920 Instagram Story frame by frame.
// Design rules (Stories): keep text/key action inside the safe zone (y 270..1580),
// hook in the first second, one hero message, no clutter.
window.__S = (() => {
  const W = 1080, H = 1920;
  const SAFE_T = 280, SAFE_B = 1580;
  const C = document.createElement('canvas'); C.width = W; C.height = H;
  const x = C.getContext('2d');
  const mc = map.getCanvas();
  const WD = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const MES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const dateOf = d => new Date(2026, 10, 29 + (d - 1));
  const sdOf = d => { const t = dateOf(d); return t.getDate() + ' ' + MES[t.getMonth()]; };
  // Hand-picked photo + caption per day (all photos checked by eye).
  const PHOTO = {
    1: ['fotos/negombo/1.jpg', 'Negombo'],
    2: ['fotos/sigiriya/1.jpg', 'Sigiriya'],
    3: ['fotos/polonnaruwa/2.jpg', 'Polonnaruwa'],
    4: ['fotos/kandy/2.jpg', 'Kandy · Templo do Dente'],
    5: ['fotos/kandy/1.jpg', 'Kandy · O lago'],
    6: ['fotos/train/1.jpg', 'Nine Arches · Ella'],
    7: ['fotos/ella/2.jpg', "Little Adam's Peak · Ella"],
    8: ['fotos/tissa/1.jpg', 'Tissamaharama'],
    9: ['fotos/yala/1.jpg', 'Parque de Yala'],
    10: ['fotos/hiriketiya/3.jpg', 'Hiriketiya'],
    11: ['fotos/mirissa/3.jpg', 'Mirissa'],
    12: ['fotos/weligama/1.jpg', 'Weligama'],
    13: ['fotos/galle/2.jpg', 'Forte de Galle'],
    14: ['fotos/colombo/2.jpg', 'Colombo'],
    15: null
  };
  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;      // in-out cubic
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const back = t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  let P = null;

  // great-circle interpolation (lng,lat degrees)
  const R = Math.PI / 180;
  function gc(a, b, t) {
    const p1 = a[1] * R, l1 = a[0] * R, p2 = b[1] * R, l2 = b[0] * R;
    const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
    if (d < 1e-9) return a;
    const A = Math.sin((1 - t) * d) / Math.sin(d), B = Math.sin(t * d) / Math.sin(d);
    const X = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const Y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const Z = A * Math.sin(p1) + B * Math.sin(p2);
    return [Math.atan2(Y, X) / R, Math.atan2(Z, Math.sqrt(X * X + Y * Y)) / R];
  }
  const PT_FROM = [-9.14, 38.72]; // Portugal (illustrative; no airport named)

  async function plan(d) {
    const sd = sdOf(d), di = DAYS.indexOf(sd);
    let to = -1; PLACES.forEach((p, i) => { if (p.sd === sd) to = i; });
    let from;
    if (to < 0) { PLACES.forEach((p, i) => { if (DAYS.indexOf(p.sd) < di) to = i; }); from = to; }
    else { from = to; for (let i = to; i >= 0; i--) { if (PLACES[i].sd === sd) from = i - 1; else break; } from = Math.max(0, from); }
    if (d === 1) { from = 0; to = 1; }
    const km = kmAt(to) - kmAt(from);
    const names = []; for (let i = from; i <= to; i++) if (!names.length || names[names.length - 1] !== PLACES[i].name) names.push(PLACES[i].name);
    const dest = PLACES[to];
    const ph = PHOTO[d];
    const photo = ph ? await loadImg(ph[0]) : null;
    const moving = to > from;
    // very short hook, then the journey, then a postcard
    let FA, FB, FC = 96, FP = 0;
    if (d === 1) { FP = 135; FA = 0; FB = 40 + 60; }
    else { FA = 14; FB = moving ? clamp(Math.round(108 + km * 0.55), 150, 210) : 120; }
    const kmSeg = Math.max(km, 4);
    P = { d, sd, from, to, km, names, dest, photo, cap: ph ? ph[1] : null, moving, FA, FB, FC, FP,
      total: FP + FA + FB + FC,
      zT: clamp(11.2 - 1.1 * Math.log2(kmSeg / 5), 7.2, 10.2), cx: null, flip: false, lastScreen: null, trail: [] };
    exitCity(true); closeCard(); token++; map.stop();
    try { map.setPaintProperty('sat', 'raster-brightness-min', .12); map.setPaintProperty('sat', 'raster-brightness-max', 1); map.setPaintProperty('sat', 'raster-saturation', .25); map.setPaintProperty('sat', 'raster-contrast', .12); } catch (e) {}
    return { total: P.total, from, to, km: Math.round(km), names };
  }

  // phase info: returns {ph:'fly'|'a'|'b'|'c', u:0..1}
  function phase(f) {
    if (f < P.FP) return { ph: 'fly', u: f / P.FP };
    f -= P.FP;
    if (f < P.FA) return { ph: 'a', u: f / Math.max(1, P.FA) };
    f -= P.FA;
    if (f < P.FB) return { ph: 'b', u: f / P.FB };
    return { ph: 'c', u: (f - P.FB) / P.FC };
  }

  function camera(f) {
    const { from, to, moving, zT, d } = P;
    const zStop = stopZoom(PLACES[to]);
    const ps = phase(f), u = ps.u;
    let t = from, center, zoom, pitch = 50, bearing, ac = null;
    if (ps.ph === 'fly') {
      // transcontinental flight, fast, globe view; last 20% descends toward Colombo
      const e = easeOut(Math.min(1, u * 1.04)) * .35 + u * .65;
      const pos = gc(PT_FROM, PLACES[0].ll, e);
      const dz = clamp((u - .78) / .22, 0, 1);
      return { t: 0, center: pos, zoom: lerp(2.9, 6.2, ease(dz)) - 0.0, pitch: lerp(8, 30, ease(dz)), bearing: 0, fly: { u, pos } };
    }
    if (ps.ph === 'a') {
      t = from; center = posAt(from);
      zoom = zStop - 0.5 * (1 - easeOut(u)); bearing = bearingFor(from) - 10 + 10 * easeOut(u);
      if (d === 1) { zoom = lerp(6.2, zStop, easeOut(u)); pitch = lerp(30, 50, easeOut(u)); bearing = lerp(0, bearingFor(from), easeOut(u)); }
    } else if (ps.ph === 'b') {
      if (moving) {
        const e = ease(u); t = from + (to - from) * e; center = posAt(t);
        const out = Math.min(1, Math.sin(Math.PI * u) * 2.2);
        zoom = zStop + (zT - zStop) * out; pitch = 50 - 20 * out;
        const b0 = bearingFor(from), b1 = bearingFor(to); bearing = b0 + (((b1 - b0 + 540) % 360) - 180) * u;
        if (d === 1) { const k = easeOut(clamp(u / .4, 0, 1)); zoom = lerp(6.2, zoom, k); pitch = lerp(30, pitch, k); bearing = lerp(0, bearing, k); }
      } else {
        t = to; center = posAt(to); zoom = zStop + 0.9 * easeOut(u); bearing = bearingFor(to) + 60 * u; pitch = 52 + 6 * u;
      }
    } else {
      t = to; center = posAt(to);
      zoom = zStop + (moving ? 0 : 0.9) + 0.35 * easeOut(u);
      bearing = bearingFor(to) + (moving ? 0 : 60) + 14 * u; pitch = 54;
    }
    return { t, center, zoom, pitch, bearing };
  }

  function waitRender() {
    // wait for one full render after the camera jump, then until every needed tile is loaded
    return new Promise(r => {
      let n = 0; const t0 = performance.now();
      const step = () => {
        n++;
        if ((map.areTilesLoaded() && n >= 1) || performance.now() - t0 > 6000) return r();
        map.once('render', step); map.triggerRepaint();
      };
      map.once('render', step); map.triggerRepaint();
    });
  }

  // ---------- drawing helpers ----------
  function rr(x0, y0, w, h, r) { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); }
  const FONT = '"Segoe UI","Noto Sans","DejaVu Sans",system-ui,sans-serif';
  const F = (w, s) => `${w} ${s}px ${FONT}`;
  function txt(s, X, Y, font, color, align = 'left', blur = 22) {
    x.save(); x.font = font; x.textAlign = align; x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = blur; x.shadowOffsetY = 4;
    x.fillStyle = color; x.fillText(s, X, Y); x.restore();
  }
  function fit(s, maxW, w, size, min = 40) { let z = size; x.font = F(w, z); while (x.measureText(s).width > maxW && z > min) { z -= 2; x.font = F(w, z); } return z; }
  function emoji(ch, X, Y, size, rot = 0, flip = false) {
    x.save(); x.translate(X, Y); if (rot) x.rotate(rot); if (flip) x.scale(-1, 1);
    x.globalAlpha = 1; x.fillStyle = '#ffffff'; x.shadowColor = 'transparent';
    x.font = `${size}px "Noto Color Emoji","Segoe UI Emoji","Apple Color Emoji",sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 0, 0); x.restore();
  }
  function marker(X, Y, fr, kind, rot, flip) {
    // pulsing halo + solid disc so the vehicle always reads, never ghosted
    const pu = (fr % 36) / 36;
    x.save();
    x.beginPath(); x.arc(X, Y, 70 + 46 * pu, 0, Math.PI * 2); x.strokeStyle = `rgba(244,196,94,${.75 * (1 - pu)})`; x.lineWidth = 6; x.stroke();
    x.beginPath(); x.arc(X, Y, 74, 0, Math.PI * 2); x.fillStyle = 'rgba(9,18,38,.82)'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 24; x.fill();
    x.shadowColor = 'transparent'; x.lineWidth = 6; x.strokeStyle = '#f4c45e'; x.stroke();
    x.restore();
    emoji(kind === 'train' ? '🚆' : kind === 'plane' ? '✈️' : '🚐', X, Y + 4, kind === 'plane' ? 92 : 88, rot, flip);
  }
  function proj(ll, sc, kx, ky, ox, oy) { const p = map.project(ll); return [p.x * sc * kx + ox, p.y * sc * ky + oy]; }

  async function frame(f) {
    const cam = camera(f), ps = phase(f);
    moveDir = 1; setProgress(cam.t);
    if (!P.cx) P.cx = [...cam.center]; else { P.cx[0] += (cam.center[0] - P.cx[0]) * .22; P.cx[1] += (cam.center[1] - P.cx[1]) * .22; }
    const c = (P.d === 1 || ps.ph === 'a' || ps.ph === 'fly' || ps.ph === 'c') ? cam.center : P.cx;
    // padding pushes the vehicle into the lower-middle, leaving the top free for the postcard
    const padTop = ps.ph === 'fly' ? 0 : 180;
    map.jumpTo({ center: c, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: { top: padTop, left: 0, right: 0, bottom: 0 } });
    const _t0 = performance.now(); await waitRender(); window.__TW = (window.__TW || 0) + performance.now() - _t0;
    x.clearRect(0, 0, W, H);
    const sw = mc.width, sh = mc.height, s = Math.max(W / sw, H / sh);
    x.drawImage(mc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    const sc = W / mc.clientWidth, kx = sw * s / W, ky = sh * s / H, ox = (W - sw * s) / 2, oy = (H - sh * s) / 2;

    // flight path (own overlay) -------------------------------------------------
    const flying = ps.ph === 'fly';
    if (flying || (P.d === 1 && ps.ph === 'b' && ps.u < .35)) {
      const uu = flying ? ps.u : 1, fa = flying ? 1 : 1 - ps.u / .35, N = 60, pts = [];
      for (let i = 0; i <= N * uu; i++) pts.push(proj(gc(PT_FROM, PLACES[0].ll, (i / N)), sc, kx, ky, ox, oy));
      if (pts.length > 1) {
        x.save(); x.globalAlpha = fa; x.lineCap = 'round'; x.lineJoin = 'round';
        x.setLineDash([2, 22]); x.lineWidth = 9; x.strokeStyle = 'rgba(255,255,255,.95)'; x.shadowColor = 'rgba(244,196,94,.9)'; x.shadowBlur = 16;
        x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.restore();
      }
    }

    // vehicle --------------------------------------------------------------------
    const pos = flying ? cam.fly.pos : posAt(cam.t);
    const [vx, vy] = proj(pos, sc, kx, ky, ox, oy);
    let rot = 0, kind = flying ? 'plane' : vehicleKind();
    if (flying) {
      const nx = proj(gc(PT_FROM, PLACES[0].ll, Math.min(1, ps.u + .01)), sc, kx, ky, ox, oy);
      rot = Math.atan2(nx[1] - vy, nx[0] - vx) + Math.PI / 4;    // emoji plane points up-right
    } else if (P.lastScreen && Math.abs(vx - P.lastScreen[0]) > 0.8) P.flip = vx > P.lastScreen[0];
    P.lastScreen = [vx, vy];
    marker(vx, vy, f, kind, rot, !flying && P.flip && kind !== 'plane');

    // gradients -------------------------------------------------------------------
    let g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(4,10,24,.88)'); g.addColorStop(.6, 'rgba(4,10,24,.45)'); g.addColorStop(1, 'rgba(4,10,24,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    g = x.createLinearGradient(0, H - 820, 0, H); g.addColorStop(0, 'rgba(4,10,24,0)'); g.addColorStop(.5, 'rgba(4,10,24,.72)'); g.addColorStop(1, 'rgba(4,10,24,.92)');
    x.fillStyle = g; x.fillRect(0, H - 820, W, 820);

    // header (hook: pops in on frame 0..8) ---------------------------------------
    const pop = back(clamp(f / 9, 0, 1)), a0 = clamp(f / 6, 0, 1);
    x.save(); x.globalAlpha = a0;
    txt('SRI LANKA 2026', 80, SAFE_T + 14, F(800, 36), '#f4c45e');
    x.save(); x.translate(80, SAFE_T + 160); x.scale(.82 + .18 * pop, .82 + .18 * pop);
    txt('DIA ' + P.d, 0, 0, F(900, 170), '#ffffff', 'left', 30); x.restore();
    const dt = dateOf(P.d);
    txt(WD[dt.getDay()] + ', ' + P.sd + '  ·  ' + P.d + '/15', 84, SAFE_T + 232, F(600, 44), '#e8eef9');
    x.restore();

    // lower block ---------------------------------------------------------------
    const inFly = flying;
    let kicker, hero, sub;
    if (P.d === 1) {
      if (inFly || ps.ph === 'a') { kicker = 'A caminho do'; hero = 'Sri Lanka'; sub = 'Portugal  →  Colombo'; }
      else { kicker = 'Aterrámos! Hoje dormimos em'; hero = 'Negombo'; sub = null; }
    } else if (P.moving) { kicker = P.d === 15 ? 'Último dia' : 'Hoje vamos para'; hero = P.dest.name; sub = P.names.length > 1 ? (P.names.length > 3 ? P.names[0] + '  →  ' + P.names[P.names.length - 1].replace(/ ·.*$/, '') + (P.names.some(n => /Comboio/.test(n)) ? '  ·  de comboio' : '') : P.names.join('  →  ')) : null; }
    else { kicker = 'Dia em'; hero = P.dest.name; sub = null; }
    if (P.d === 15) { kicker = 'Até breve,'; hero = 'Sri Lanka'; sub = P.names.join('  →  '); }
    const ka = clamp((f - 4) / 10, 0, 1), yb = SAFE_B - 20;
    x.save(); x.globalAlpha = ka; x.translate(0, (1 - easeOut(ka)) * 30);
    const hz = fit(hero, W - 160, 900, 104, 56);
    txt(hero, 80, yb - 70, F(900, hz), '#ffffff', 'left', 26);
    txt(kicker, 84, yb - 70 - hz - 6, F(700, 40), '#9fd8ff');
    if (sub) { const sz = fit(sub, W - 160, 600, 42, 28); txt(sub, 84, yb - 12, F(600, sz), '#dbe6f7'); }
    // km pill
    if (P.moving && P.d !== 1 && P.km >= 1) {
      const kmNow = Math.round(clamp(kmAt(cam.t) - kmAt(P.from), 0, P.km));
      const label = (kind === 'train' ? '🚆 ' : '🚐 ') + kmNow + ' km';
      x.font = F(800, 46); const tw = x.measureText(label).width;
      const px = W - 80 - tw - 50, py = yb - 70 - hz * .86;
      x.save(); rr(px, py - 50, tw + 50, 78, 39); x.fillStyle = 'rgba(244,196,94,.95)'; x.fill(); x.restore();
      x.save(); x.font = F(800, 46); x.fillStyle = '#1a1205'; x.textBaseline = 'alphabetic'; x.fillText(label, px + 25, py + 8); x.restore();
    }
    x.restore();

    // postcard (final seconds) -----------------------------------------------------
    if (P.photo && ps.ph === 'c') {
      const u = back(clamp(ps.u * 3.2, 0, 1)), a = clamp(ps.u * 6, 0, 1);
      const pw = 640, ph = 430, cxp = W / 2 + 140, cyp = 790 + (1 - u) * 160;
      x.save(); x.globalAlpha = a; x.translate(cxp, cyp); x.rotate(-0.045 * u + 0.05 * (1 - u)); x.scale(.86 + .14 * u, .86 + .14 * u);
      x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 44; x.shadowOffsetY = 12;
      rr(-pw / 2, -ph / 2, pw, ph + 70, 30); x.fillStyle = '#fff'; x.fill(); x.shadowColor = 'transparent';
      x.save(); rr(-pw / 2 + 14, -ph / 2 + 14, pw - 28, ph - 28, 20); x.clip();
      const im = P.photo, k = Math.max((pw - 28) / im.width, (ph - 28) / im.height);
      x.drawImage(im, -im.width * k / 2, -ph / 2 + 14 + (ph - 28 - im.height * k) / 2, im.width * k, im.height * k); x.restore();
      if (P.cap) { x.font = F(700, 36); x.fillStyle = '#14233f'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(P.cap, 0, ph / 2 + 18); }
      x.restore();
    }
    const _t1 = performance.now(); const out = C.toDataURL('image/jpeg', 0.9); window.__TJ = (window.__TJ || 0) + performance.now() - _t1; return out;
  }
  return { plan, frame };
})();
