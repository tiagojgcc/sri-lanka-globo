// Injected into the app page: builds a 1080x1920 Instagram Story frame by frame.
// v3 concept: a short map trip (the hook) that hands over to a big, slow-zooming
// photo of the place with a serif title. It is a mood piece, not the itinerary:
// no stop lists, no km, no times. Everything stays inside the Stories safe zone.
window.__S = (() => {
  const W = 1080, H = 1920, SAFE_T = 280, SAFE_B = 1570;
  const C = document.createElement('canvas'); C.width = W; C.height = H;
  const x = C.getContext('2d');
  const SNAP = document.createElement('canvas'); SNAP.width = W; SNAP.height = H; let hasSnap = false;
  const BG = document.createElement('canvas'); BG.width = W; BG.height = H;
  const mc = map.getCanvas();
  const WD = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const dateOf = d => new Date(2026, 10, 29 + (d - 1));
  const sdOf = d => { const t = dateOf(d); return t.getDate() + ' ' + (t.getMonth() === 10 ? 'nov' : 'dez'); };
  // day -> [photo, focus x (0..1) for the portrait crop, title, tagline, map kicker, map name]
  const SCENE = {
    1: ['fotos/negombo/1.jpg', .42, 'Negombo', 'Primeira noite no Sri Lanka', 'a caminho do', 'Sri Lanka'],
    2: ['fotos/sigiriya/1.jpg', .56, 'Sigiriya', 'A Rocha do Leão'],
    3: ['fotos/polonnaruwa/2.jpg', .5, 'Polonnaruwa', 'A cidade antiga, de bicicleta'],
    4: ['fotos/kandy/2.jpg', .34, 'Kandy', 'O Templo do Dente'],
    5: ['fotos/kandy/1.jpg', .5, 'Kandy', 'Capital cultural'],
    6: ['fotos/train/1.jpg', .5, 'Ella', 'O comboio mais bonito'],
    7: ['fotos/ella/2.jpg', .45, 'Ella', 'Pontes, chá e montanhas'],
    8: ['fotos/tissa/1.jpg', .42, 'Tissamaharama', 'Antes do safari'],
    9: ['fotos/yala/1.jpg', .4, 'Yala', 'Safari de dia inteiro'],
    10: ['fotos/hiriketiya/3.jpg', .8, 'Hiriketiya', 'Modo praia'],
    11: ['fotos/mirissa/3.jpg', .5, 'Mirissa', 'Baleias e palmeiras'],
    12: ['fotos/weligama/1.jpg', .45, 'Weligama', 'Pescadores em palafitas'],
    13: ['fotos/galle/2.jpg', .72, 'Galle', 'O forte à beira-mar'],
    14: ['fotos/colombo/2.jpg', .5, 'Colombo', 'O fecho da viagem'],
    15: ['fotos/galle/3.jpg', .45, 'Até breve', 'Sri Lanka, 15 dias depois', 'a caminho do', 'aeroporto']
  };
  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const back = t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  let P = null, fontsReady = null;
  function fonts() {
    if (fontsReady) return fontsReady;
    const mk = (w, st, f) => new FontFace('Playfair', `url(tools/fonts/playfair-display-latin-${f}.woff2)`, { weight: w, style: st }).load().then(ff => document.fonts.add(ff)).catch(() => {});
    return fontsReady = Promise.all([mk('900', 'normal', '900-normal'), mk('700', 'normal', '700-normal'), mk('500', 'italic', '500-italic'), mk('700', 'italic', '700-italic')]);
  }
  const SERIF = 'Playfair,"DejaVu Serif",serif', SANS = '"Inter Display",Inter,"Segoe UI",system-ui,sans-serif';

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
  const XF = 16, FPH = 126;

  async function plan(d) {
    await fonts();
    const sd = sdOf(d), di = DAYS.indexOf(sd);
    let to = -1; PLACES.forEach((p, i) => { if (p.sd === sd) to = i; });
    let from;
    if (to < 0) { PLACES.forEach((p, i) => { if (DAYS.indexOf(p.sd) < di) to = i; }); from = to; }
    else { from = to; for (let i = to; i >= 0; i--) { if (PLACES[i].sd === sd) from = i - 1; else break; } from = Math.max(0, from); }
    if (d === 1) { from = 0; to = 1; }
    const km = kmAt(to) - kmAt(from), moving = to > from, sc = SCENE[d];
    const photo = await loadImg(sc[0]);
    const FLY = d === 1 ? 114 : 0;
    const FM = FLY + (d === 1 ? 62 : moving ? clamp(Math.round(92 + km * 0.36), 104, 146) : 78);
    P = { d, sd, from, to, km, moving, photo, focus: sc[1], title: sc[2], tagline: sc[3],
      kicker: sc[4] || (moving ? 'a caminho de' : 'mais um dia em'), mapName: sc[5] || sc[2],
      FLY, FM, total: FM + FPH, zT: clamp(11.2 - 1.1 * Math.log2(Math.max(km, 4) / 5), 7.2, 10.2), cx: null, flip: false, lastScreen: null };
    hasSnap = false;
    // blurred, darkened backdrop for the photo scene (built once per day)
    const b = BG.getContext('2d'); b.save(); b.fillStyle = '#050b18'; b.fillRect(0, 0, W, H);
    if (photo) { const k = Math.max(W / photo.width, H / photo.height) * 1.25; b.filter = 'blur(42px) brightness(.5) saturate(1.25)'; b.drawImage(photo, (W - photo.width * k) / 2, (H - photo.height * k) / 2, photo.width * k, photo.height * k); }
    b.restore();
    exitCity(true); closeCard(); token++; map.stop();
    try { map.setPaintProperty('sat', 'raster-brightness-min', .12); map.setPaintProperty('sat', 'raster-saturation', .28); map.setPaintProperty('sat', 'raster-contrast', .12); } catch (e) {}
    return { total: P.total, map: FM, from, to, km: Math.round(km), title: P.title };
  }

  function camera(f) {
    const { from, to, moving, zT, d, FLY, FM } = P;
    const zStop = stopZoom(PLACES[to]);
    if (f < FLY) {
      const u = f / FLY, e = easeOut(Math.min(1, u * 1.04)) * .35 + u * .65, pos = gc(PT_FROM, PLACES[0].ll, e);
      const dz = clamp((u - .76) / .24, 0, 1);
      return { t: 0, center: pos, zoom: lerp(2.9, 6.2, ease(dz)), pitch: lerp(8, 30, ease(dz)), bearing: 0, fly: { u, e, pos } };
    }
    const u = (f - FLY) / Math.max(1, FM - FLY - 1);
    let t, center, zoom, pitch, bearing;
    if (moving) {
      const e = ease(u); t = from + (to - from) * e; center = posAt(t);
      const out = Math.max(0, Math.min(1, Math.sin(Math.PI * Math.min(1, u * 1.08)) * 2.0));
      zoom = zStop + (zT - zStop) * out + 0.25 * u; pitch = 52 - 20 * out;
      const b0 = bearingFor(from), b1 = bearingFor(to); bearing = b0 + (((b1 - b0 + 540) % 360) - 180) * ease(u);
      if (d === 1) { const k = easeOut(clamp(u / .45, 0, 1)); zoom = lerp(6.2, zoom, k); pitch = lerp(30, pitch, k); bearing = lerp(0, bearing, k); }
    } else {
      t = to; center = posAt(to); zoom = zStop - .7 + 1.5 * easeOut(u); bearing = bearingFor(to) - 25 + 55 * u; pitch = 50 + 8 * u;
    }
    return { t, center, zoom, pitch, bearing };
  }

  function waitIdle() {
    return new Promise(r => { let done = false; const fin = () => { if (done) return; done = true; clearTimeout(to); r(); }; const to = setTimeout(fin, 8000); map.once('idle', fin); map.triggerRepaint(); });
  }
  function waitRender(f) {
    // first frames (and sampled test frames) wait for full idle; in sequence, wait until
    // tiles are reported loaded on two consecutive renders
    if (window.__SLOW || f < 2) return waitIdle();
    return new Promise(r => {
      const t0 = performance.now(); let ok = 0, n = 0;
      const step = () => { n++; ok = map.areTilesLoaded() ? ok + 1 : 0; if ((ok >= 2 && n >= 2) || performance.now() - t0 > 8000) return r(); map.once('render', step); map.triggerRepaint(); };
      map.once('render', step); map.triggerRepaint();
    });
  }

  // ---------- drawing helpers ----------
  function rr(x0, y0, w, h, r) { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); }
  function txt(s, X, Y, font, color, o = {}) {
    x.save(); x.font = font; x.textAlign = o.align || 'center'; x.textBaseline = 'alphabetic';
    x.letterSpacing = (o.ls || 0) + 'px';
    if (o.shadow !== false) { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = o.blur || 24; x.shadowOffsetY = 4; }
    x.fillStyle = color; x.fillText(s, X + (o.ls || 0) / 2, Y); x.restore();
  }
  function fit(s, maxW, font, size, min = 48) { let z = size; x.save(); x.font = font(z); while (x.measureText(s).width > maxW && z > min) { z -= 2; x.font = font(z); } x.restore(); return z; }
  function emoji(ch, X, Y, size, rot = 0, flip = false) {
    x.save(); x.translate(X, Y); if (rot) x.rotate(rot); if (flip) x.scale(-1, 1);
    x.globalAlpha = 1; x.fillStyle = '#ffffff';
    x.font = `${size}px "Noto Color Emoji","Segoe UI Emoji","Apple Color Emoji",sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 0, 0); x.restore();
  }
  function marker(X, Y, fr, kind, rot, flip) {
    const pu = (fr % 34) / 34;
    x.save();
    x.beginPath(); x.arc(X, Y, 72 + 50 * pu, 0, Math.PI * 2); x.strokeStyle = `rgba(255,255,255,${.7 * (1 - pu)})`; x.lineWidth = 5; x.stroke();
    x.beginPath(); x.arc(X, Y, 76, 0, Math.PI * 2); x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 30; x.shadowOffsetY = 8; x.fill();
    x.restore();
    emoji(kind === 'train' ? '🚆' : kind === 'plane' ? '✈️' : '🚐', X, Y + 4, 92, rot, flip);
  }
  function proj(ll, sc, kx, ky, ox, oy) { const p = map.project(ll); return [p.x * sc * kx + ox, p.y * sc * ky + oy]; }
  function brand(a) { x.save(); x.globalAlpha = a; txt('SRI LANKA 2026', W / 2, SAFE_T + 40, `800 30px ${SANS}`, '#f6cf7a', { ls: 10 }); x.restore(); }

  async function mapFrame(f) {
    const cam = camera(f), flying = f < P.FLY;
    moveDir = 1; setProgress(cam.t);
    if (!P.cx) P.cx = [...cam.center]; else { P.cx[0] += (cam.center[0] - P.cx[0]) * .25; P.cx[1] += (cam.center[1] - P.cx[1]) * .25; }
    const c = (P.d === 1 || !P.moving) ? cam.center : P.cx;
    map.jumpTo({ center: c, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: { top: 0, left: 0, right: 0, bottom: 0 } });
    await waitRender(f);
    x.clearRect(0, 0, W, H);
    const sw = mc.width, sh = mc.height, s = Math.max(W / sw, H / sh);
    x.drawImage(mc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    const sc = W / mc.clientWidth, kx = sw * s / W, ky = sh * s / H, ox = (W - sw * s) / 2, oy = (H - sh * s) / 2;
    // flight path
    const u2 = (f - P.FLY) / Math.max(1, P.FM - P.FLY);
    if (flying || (P.d === 1 && u2 < .3)) {
      const uu = flying ? cam.fly.e : 1, fa = flying ? 1 : 1 - u2 / .3, N = 60, pts = [];
      for (let i = 0; i <= N * uu; i++) pts.push(proj(gc(PT_FROM, PLACES[0].ll, i / N), sc, kx, ky, ox, oy));
      if (pts.length > 1) { x.save(); x.globalAlpha = fa; x.lineCap = 'round'; x.setLineDash([2, 22]); x.lineWidth = 9; x.strokeStyle = '#fff'; x.shadowColor = 'rgba(246,207,122,.9)'; x.shadowBlur = 16; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.restore(); }
    }
    // vehicle
    const pos = flying ? cam.fly.pos : posAt(cam.t), [vx, vy] = proj(pos, sc, kx, ky, ox, oy);
    let rot = 0; const kind = flying ? 'plane' : vehicleKind();
    if (flying) { const nx = proj(gc(PT_FROM, PLACES[0].ll, Math.min(1, cam.fly.e + .01)), sc, kx, ky, ox, oy); rot = Math.atan2(nx[1] - vy, nx[0] - vx) + Math.PI / 4; }
    else if (P.lastScreen && Math.abs(vx - P.lastScreen[0]) > 0.8) P.flip = vx > P.lastScreen[0];
    P.lastScreen = [vx, vy];
    marker(vx, vy, f, kind, rot, !flying && P.flip);
    // cinematic vignette + soft top/bottom shade for the text
    let g = x.createRadialGradient(W / 2, H / 2, 500, W / 2, H / 2, 1250); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(1, 'rgba(3,8,20,.6)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, 'rgba(3,8,20,.85)'); g.addColorStop(1, 'rgba(3,8,20,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 700);
    g = x.createLinearGradient(0, H - 760, 0, H); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(.55, 'rgba(3,8,20,.7)'); g.addColorStop(1, 'rgba(3,8,20,.92)'); x.fillStyle = g; x.fillRect(0, H - 760, W, 760);
    // hook: "Dia N" lands on frame 0
    brand(clamp(f / 5 + .4, 0, 1));
    const pop = back(clamp((f + 3) / 11, 0, 1));
    x.save(); x.translate(W / 2, SAFE_T + 205); x.scale(.8 + .2 * pop, .8 + .2 * pop); txt('Dia ' + P.d, 0, 0, `900 176px ${SERIF}`, '#fff', { blur: 34 }); x.restore();
    const dt = dateOf(P.d); txt((WD[dt.getDay()] + ' · ' + P.sd).toUpperCase(), W / 2, SAFE_T + 268, `700 30px ${SANS}`, 'rgba(255,255,255,.9)', { ls: 6 });
    // where we are heading (one line, no itinerary)
    const ka = easeOut(clamp((f - 6) / 14, 0, 1)); x.save(); x.globalAlpha = ka; x.translate(0, (1 - ka) * 26);
    const nz = fit(P.mapName, W - 180, z => `700 ${z}px ${SERIF}`, 96, 56);
    txt(P.kicker, W / 2, SAFE_B - nz - 22, `italic 500 46px ${SERIF}`, '#f6cf7a');
    txt(P.mapName, W / 2, SAFE_B - 10, `700 ${nz}px ${SERIF}`, '#fff', { blur: 30 });
    x.restore();
  }

  function photoFrame(v) {
    const xa = ease(clamp(v / XF, 0, 1));
    x.clearRect(0, 0, W, H);
    // outgoing map
    if (hasSnap && xa < 1) { x.save(); const k = 1 + .06 * xa; x.translate(W / 2, H / 2); x.scale(k, k); x.drawImage(SNAP, -W / 2, -H / 2); x.restore(); }
    else { x.fillStyle = '#050b18'; x.fillRect(0, 0, W, H); }
    x.save(); x.globalAlpha = xa;
    const bk = 1.02 + .05 * v / FPH; x.translate(W / 2, H / 2); x.scale(bk, bk); x.drawImage(BG, -W / 2, -H / 2);
    x.restore();
    brand(xa);
    // photo card (portrait, slow Ken Burns)
    const ca = clamp((v - 2) / 18, 0, 1), ce = back(ca);
    const cw = 940, ch = 1150, cx0 = (W - cw) / 2, cy0 = SAFE_T + 96 + (1 - ce) * 260, im = P.photo;
    x.save(); x.globalAlpha = clamp(ca * 2.2, 0, 1);
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 60; x.shadowOffsetY = 24; rr(cx0, cy0, cw, ch, 44); x.fillStyle = '#0b1220'; x.fill(); x.restore();
    x.save(); rr(cx0, cy0, cw, ch, 44); x.clip();
    if (im) {
      const kb = v / FPH, k = Math.max(cw / im.width, ch / im.height) * (1.03 + .09 * kb);
      const ovx = im.width * k - cw, ovy = im.height * k - ch, fx = clamp(P.focus + .04 * (kb - .5), 0, 1);
      x.drawImage(im, cx0 - ovx * fx, cy0 - ovy * .5, im.width * k, im.height * k);
    }
    const g = x.createLinearGradient(0, cy0 + ch - 620, 0, cy0 + ch); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(.6, 'rgba(3,8,20,.62)'); g.addColorStop(1, 'rgba(3,8,20,.9)');
    x.fillStyle = g; x.fillRect(cx0, cy0 + ch - 620, cw, 620);
    x.restore();
    // day pill on the card
    const pl = 'DIA ' + P.d + ' / 15'; x.save(); x.font = `800 28px ${SANS}`; x.letterSpacing = '4px'; const pw = x.measureText(pl).width + 56;
    rr(cx0 + 36, cy0 + 36, pw, 62, 31); x.fillStyle = 'rgba(255,255,255,.94)'; x.fill(); x.fillStyle = '#0b1220'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(pl, cx0 + 36 + 28, cy0 + 36 + 33); x.restore();
    // title + tagline, staggered
    const by = cy0 + ch, A = x.globalAlpha;
    const t1 = easeOut(clamp((v - 14) / 16, 0, 1)), t2 = easeOut(clamp((v - 22) / 16, 0, 1)), t3 = easeOut(clamp((v - 30) / 16, 0, 1));
    const tz = fit(P.title, cw - 120, z => `900 ${z}px ${SERIF}`, 136, 70);
    const dt = dateOf(P.d);
    x.save(); x.globalAlpha = A * t1; txt((WD[dt.getDay()] + ' · ' + P.sd).toUpperCase(), W / 2, by - 196 - tz * .78 + (1 - t1) * 20, `700 28px ${SANS}`, '#f6cf7a', { ls: 7 }); x.restore();
    x.save(); x.globalAlpha = A * t2; txt(P.title, W / 2, by - 170 + (1 - t2) * 34, `900 ${tz}px ${SERIF}`, '#fff', { blur: 30 }); x.restore();
    const gz = fit(P.tagline, cw - 120, z => `italic 500 ${z}px ${SERIF}`, 50, 34);
    x.save(); x.globalAlpha = A * t3; txt(P.tagline, W / 2, by - 88 + (1 - t3) * 24, `italic 500 ${gz}px ${SERIF}`, 'rgba(255,255,255,.95)'); x.restore();
    x.restore();
  }

  async function frame(f) {
    if (f < P.FM) { await mapFrame(f); if (f === P.FM - 1) { SNAP.getContext('2d').drawImage(C, 0, 0); hasSnap = true; } }
    else photoFrame(f - P.FM);
    return C.toDataURL('image/jpeg', 0.9);
  }
  return { plan, frame };
})();
