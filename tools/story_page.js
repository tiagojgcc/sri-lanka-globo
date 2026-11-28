// Injected into the app page: builds a 1080x1920 Instagram Story frame by frame.
// v4 concept: "abertura do dia". A playful map-only opener to post before the day's
// own photos: mini-world (whole island) -> dive to the van -> animals/landmark
// stickers pop up as it drives -> arrive. No photos, no itinerary lists, no km.
// Everything stays inside the Stories safe zone (y 280..1570).
window.__S = (() => {
  const W = 1080, H = 1920, SAFE_T = 280, SAFE_B = 1570;
  const C = document.createElement('canvas'); C.width = W; C.height = H;
  const x = C.getContext('2d');
  const mc = map.getCanvas();
  const WD = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const dateOf = d => new Date(2026, 10, 29 + (d - 1));
  const sdOf = d => { const t = dateOf(d); return t.getDate() + ' ' + (t.getMonth() === 10 ? 'nov' : 'dez'); };
  // stickers per place (animals come from the app's own ANIM list)
  const STK = {
    cmb: [], negombo: ['🏖️', '⛵'], sigiriya: ['🦁', '🐒'], polonnaruwa: ['🚲', '🐒', '🛕'], dambulla: ['🐒', '🛕'],
    kandy: ['🛕', '🦇'], ne: ['🍵', '⛰️'], nanuoya: ['🚂'], ella: ['🌉', '🍃', '⛰️'], tissa: ['🦚', '🌅'],
    yala: ['🐆', '🐘', '🐊'], hiriketiya: ['🐢', '🏄', '🌴'], mirissa: ['🐋', '🌴'], weligama: ['🎣', '🏄'],
    galle: ['🏰', '🌅'], colombo: ['🏙️', '🛍️'], cmb2: ['✈️']
  };
  // day -> [name shown, tagline shown on arrival, kicker while travelling]
  const TXT = {
    1: ['Sri Lanka', 'Chegámos!', 'a caminho do'], 2: ['Sigiriya', 'A Rocha do Leão'], 3: ['Polonnaruwa', 'A cidade antiga, de bicicleta'],
    4: ['Kandy', 'Capital cultural'], 5: ['Kandy', 'Capital cultural'], 6: ['Ella', 'No comboio mais bonito'],
    7: ['Ella', 'Pontes, chá e montanhas'], 8: ['Tissamaharama', 'Véspera de safari'], 9: ['Yala & Hiriketiya', 'Do safari à praia'],
    10: ['Hiriketiya', 'Modo praia'], 11: ['Mirissa', 'Baleias e palmeiras'], 12: ['Weligama', 'Pescadores em palafitas'],
    13: ['Galle & Colombo', 'Do forte à capital'], 14: ['Colombo', 'O fecho da viagem'], 15: ['Até breve', 'Sri Lanka, 15 dias depois', 'último dia']
  };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const back = t => { const c1 = 2.2, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  let P = null, fontsReady = null;
  function fonts() {
    if (fontsReady) return fontsReady;
    const mk = (w, st, f) => new FontFace('Playfair', `url(tools/fonts/playfair-display-latin-${f}.woff2)`, { weight: w, style: st }).load().then(ff => document.fonts.add(ff)).catch(() => {});
    return fontsReady = Promise.all([mk('900', 'normal', '900-normal'), mk('700', 'normal', '700-normal'), mk('500', 'italic', '500-italic'), mk('700', 'italic', '700-italic')]);
  }
  const SERIF = 'Playfair,"DejaVu Serif",serif', SANS = '"Inter Display",Inter,"Segoe UI",system-ui,sans-serif';
  const EMO = '"Noto Color Emoji","Segoe UI Emoji","Apple Color Emoji",sans-serif';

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
  const PT_FROM = [-9.14, 38.72];      // Portugal (illustrative; no airport named)
  const ISLAND = [80.75, 7.75], ZI = 6.55;   // "mini-world": whole island in frame

  async function plan(d) {
    await fonts();
    const sd = sdOf(d), di = DAYS.indexOf(sd);
    let to = -1; PLACES.forEach((p, i) => { if (p.sd === sd) to = i; });
    let from;
    if (to < 0) { PLACES.forEach((p, i) => { if (DAYS.indexOf(p.sd) < di) to = i; }); from = to; }
    else { from = to; for (let i = to; i >= 0; i--) { if (PLACES[i].sd === sd) from = i - 1; else break; } from = Math.max(0, from); }
    if (d === 1) { from = 0; to = 1; }
    const km = kmAt(to) - kmAt(from), moving = to > from, tx = TXT[d];
    // phases: A = mini-world intro (or flight on day 1), B = drive / orbit, C = arrival hold
    const FA = d === 1 ? 114 : 40, FB = d === 1 ? 70 : moving ? clamp(Math.round(120 + km * 0.42), 132, 180) : 126, FC = 44;
    // stickers: [placeIndex, emoji, slot]; they pop when the van reaches that place
    const stk = [];
    for (let i = (moving ? from + 1 : to); i <= to; i++) (STK[PLACES[i].id] || []).forEach((e, k) => stk.push({ i, e, k, n: (STK[PLACES[i].id] || []).length }));
    P = { d, sd, from, to, km, moving, name: tx[0], tagline: tx[1], kicker: tx[2] || (moving ? 'a caminho de' : 'mais um dia em'),
      FA, FB, FC, total: FA + FB + FC, stk, zT: clamp(11.6 - 0.95 * Math.log2(Math.max(km, 4) / 5), 8.2, 10.2), cx: null, flip: false, lastScreen: null };
    exitCity(true); closeCard(); token++; map.stop();
    try { map.setPaintProperty('sat', 'raster-brightness-min', .13); map.setPaintProperty('sat', 'raster-saturation', .32); map.setPaintProperty('sat', 'raster-contrast', .12); } catch (e) {}
    return { total: P.total, from, to, km: Math.round(km), name: P.name, stickers: stk.map(s => s.e).join('') };
  }

  // returns camera + t (route progress) + arrival factor
  function camera(f) {
    const { from, to, moving, zT, d, FA, FB, FC } = P;
    const zStop = Math.min(stopZoom(PLACES[to]), 11.6);
    if (f < FA) {
      const u = f / FA;
      if (d === 1) {
        const e = easeOut(Math.min(1, u * 1.04)) * .35 + u * .65, pos = gc(PT_FROM, PLACES[0].ll, e), dz = clamp((u - .76) / .24, 0, 1);
        return { t: 0, center: pos, zoom: lerp(2.9, 6.2, ease(dz)), pitch: lerp(8, 30, ease(dz)), bearing: 0, fly: { e, pos }, arr: 0 };
      }
      // mini-world: the whole island, then dive to today's starting point
      const e = ease(u), s = posAt(from);
      return { t: from, center: [lerp(ISLAND[0], s[0], e), lerp(ISLAND[1], s[1], e)], zoom: lerp(ZI, moving ? zStop - .4 : zStop - 1, e), pitch: lerp(12, 50, e), bearing: lerp(0, bearingFor(from), e), arr: 0 };
    }
    const g = f - FA;
    if (g < FB) {
      const u = g / FB;
      if (moving) {
        const e = ease(u), t = from + (to - from) * e, out = Math.max(0, Math.min(1, Math.sin(Math.PI * u) * 2.0));
        let zoom = lerp(zStop - .4, zStop, u) + (zT - zStop) * out, pitch = 50 - 16 * out;
        const b0 = bearingFor(from), b1 = bearingFor(to); let bearing = b0 + (((b1 - b0 + 540) % 360) - 180) * ease(u);
        if (d === 1) { const k = easeOut(clamp(u / .45, 0, 1)); zoom = lerp(6.2, zoom, k); pitch = lerp(30, pitch, k); bearing = lerp(0, bearing, k); }
        return { t, center: posAt(t), zoom, pitch, bearing, arr: clamp((u - .9) / .1, 0, 1) };
      }
      return { t: to, center: posAt(to), zoom: zStop - 1 + 1.0 * easeOut(u), pitch: 50 + 6 * u, bearing: bearingFor(to) + 70 * u, arr: clamp((u - .25) / .2, 0, 1) };
    }
    const u = (g - FB) / FC;
    return { t: to, center: posAt(to), zoom: zStop + .3 * easeOut(u), pitch: moving ? 50 : 56, bearing: bearingFor(to) + (moving ? 0 : 70) + 16 * u, arr: 1 };
  }

  function waitIdle() {
    return new Promise(r => { let done = false; const fin = () => { if (done) return; done = true; clearTimeout(to); r(); }; const to = setTimeout(fin, 8000); map.once('idle', fin); map.triggerRepaint(); });
  }
  function waitRender(f) {
    if (window.__SLOW || f < 2) return waitIdle().then(() => new Promise(r => { const t0 = performance.now(); const ck = () => (map.areTilesLoaded() || performance.now() - t0 > 12000) ? waitIdle().then(r) : setTimeout(ck, 150); ck(); }));
    return new Promise(r => {
      const t0 = performance.now(); let ok = 0, n = 0;
      const step = () => { n++; ok = map.areTilesLoaded() ? ok + 1 : 0; if ((ok >= 2 && n >= 2) || performance.now() - t0 > 8000) return r(); map.once('render', step); map.triggerRepaint(); };
      map.once('render', step); map.triggerRepaint();
    });
  }

  // ---------- drawing helpers ----------
  function txt(s, X, Y, font, color, o = {}) {
    x.save(); x.font = font; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.letterSpacing = (o.ls || 0) + 'px';
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = o.blur || 24; x.shadowOffsetY = 4;
    x.fillStyle = color; x.fillText(s, X + (o.ls || 0) / 2, Y); x.restore();
  }
  function fit(s, maxW, font, size, min = 48) { let z = size; x.save(); x.font = font(z); while (x.measureText(s).width > maxW && z > min) { z -= 2; x.font = font(z); } x.restore(); return z; }
  // emoji as a die-cut sticker: white outline + drop shadow
  function sticker(ch, X, Y, size, o = {}) {
    x.save(); x.translate(X, Y); if (o.rot) x.rotate(o.rot); if (o.scale != null) x.scale(o.scale, o.scale); if (o.flip) x.scale(-1, 1);
    x.font = `${size}px ${EMO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    const r = Math.max(5, size * .06);
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 26; x.shadowOffsetX = 0; x.shadowOffsetY = 12; x.fillText(ch, 0, 0);
    x.shadowBlur = 0; x.shadowColor = '#ffffff';
    for (let a = 0; a < 16; a++) { x.shadowOffsetX = Math.cos(a * Math.PI / 8) * r; x.shadowOffsetY = Math.sin(a * Math.PI / 8) * r; x.fillText(ch, 0, 0); }
    x.shadowColor = 'transparent'; x.fillText(ch, 0, 0);
    x.restore();
  }
  function proj(ll, sc, kx, ky, ox, oy) { const p = map.project(ll); return [p.x * sc * kx + ox, p.y * sc * ky + oy]; }

  async function frame(f) {
    const cam = camera(f), flying = !!cam.fly;
    moveDir = 1; setProgress(cam.t);
    if (!P.cx) P.cx = [...cam.center]; else { P.cx[0] += (cam.center[0] - P.cx[0]) * .25; P.cx[1] += (cam.center[1] - P.cx[1]) * .25; }
    const driving = P.moving && P.d !== 1 && f >= P.FA && f < P.FA + P.FB;
    const c = driving ? P.cx : cam.center; if (!driving) P.cx = [...cam.center];
    map.jumpTo({ center: c, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: { top: 0, left: 0, right: 0, bottom: 0 } });
    await waitRender(f);
    x.clearRect(0, 0, W, H);
    const sw = mc.width, sh = mc.height, s = Math.max(W / sw, H / sh);
    x.drawImage(mc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    const sc = W / mc.clientWidth, kx = sw * s / W, ky = sh * s / H, ox = (W - sw * s) / 2, oy = (H - sh * s) / 2;
    const pj = ll => proj(ll, sc, kx, ky, ox, oy);
    const g0 = f - P.FA, ub = g0 / P.FB;

    // day-1 flight path
    if (flying || (P.d === 1 && g0 >= 0 && ub < .3)) {
      const uu = flying ? cam.fly.e : 1, fa = flying ? 1 : 1 - ub / .3, N = 60, pts = [];
      for (let i = 0; i <= N * uu; i++) pts.push(pj(gc(PT_FROM, PLACES[0].ll, i / N)));
      if (pts.length > 1) { x.save(); x.globalAlpha = fa; x.lineCap = 'round'; x.setLineDash([2, 22]); x.lineWidth = 9; x.strokeStyle = '#fff'; x.shadowColor = 'rgba(246,207,122,.9)'; x.shadowBlur = 16; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.restore(); }
    }

    // soft vignette + shades behind the text (drawn under the stickers so they stay bright)
    let g = x.createRadialGradient(W / 2, H / 2, 520, W / 2, H / 2, 1250); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(1, 'rgba(3,8,20,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createLinearGradient(0, 0, 0, 680); g.addColorStop(0, 'rgba(3,8,20,.85)'); g.addColorStop(1, 'rgba(3,8,20,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 680);
    g = x.createLinearGradient(0, H - 740, 0, H); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(.55, 'rgba(3,8,20,.68)'); g.addColorStop(1, 'rgba(3,8,20,.92)'); x.fillStyle = g; x.fillRect(0, H - 740, W, 740);

    // stickers pop up as the van reaches each place -----------------------------
    const SLOT = [[-215, -175], [215, -150], [0, -300], [-250, 60], [250, 80]];
    P.stk.forEach(st => {
      if (st.born == null) {
        const reached = P.moving ? cam.t >= st.i - .06 : (g0 >= 8 + st.k * 16);
        if (reached && f >= P.FA) st.born = f + st.k * 7;
      }
      if (st.born == null || f < st.born) return;
      const a = f - st.born, pop = back(clamp(a / 13, 0, 1));
      const [px, py] = pj(PLACES[st.i].ll), so = SLOT[st.k % SLOT.length];
      // intermediate stops get smaller stickers so the destination stays the star
      const big = st.i === P.to, size = big ? 150 : 112, kk = big ? 1 : .8;
      const X = px + so[0] * kk, Y = py + so[1] * kk + Math.sin((f + st.k * 9) / 9) * 9;
      if (X < -120 || X > W + 120 || Y < -120 || Y > H + 120) return;
      sticker(st.e, X, Y, size, { scale: Math.max(.01, pop), rot: Math.sin((f + st.k * 13) / 11) * .09 + (st.k % 2 ? .08 : -.08) });
    });

    // vehicle (sticker style, gently bouncing while it moves) ---------------------
    const pos = flying ? cam.fly.pos : posAt(cam.t), [vx, vy] = pj(pos);
    let rot = 0; const kind = flying ? 'plane' : vehicleKind();
    const movingNow = flying || (P.moving && g0 >= 0 && ub < 1);
    if (flying) { const nx = pj(gc(PT_FROM, PLACES[0].ll, Math.min(1, cam.fly.e + .01))); rot = Math.atan2(nx[1] - vy, nx[0] - vx) + Math.PI / 4; }
    else if (P.lastScreen && Math.abs(vx - P.lastScreen[0]) > 0.8) P.flip = vx > P.lastScreen[0];
    P.lastScreen = [vx, vy];
    const inIntro = !flying && f < P.FA, vs = inIntro ? lerp(.45, 1, ease(f / P.FA)) : 1;
    // ground shadow + pulse ring
    x.save(); const pu = (f % 30) / 30; x.beginPath(); x.ellipse(vx, vy + 46 * vs, (60 + 46 * pu) * vs, (20 + 15 * pu) * vs, 0, 0, Math.PI * 2); x.strokeStyle = `rgba(255,255,255,${.75 * (1 - pu)})`; x.lineWidth = 5; x.stroke();
    x.beginPath(); x.ellipse(vx, vy + 46 * vs, 56 * vs, 17 * vs, 0, 0, Math.PI * 2); x.fillStyle = 'rgba(0,0,0,.38)'; x.fill(); x.restore();
    const hop = movingNow && !flying ? Math.abs(Math.sin(f / 3.2)) * 9 : 0, tilt = movingNow && !flying ? Math.sin(f / 3.2) * .045 : 0;
    sticker(kind === 'train' ? '🚂' : kind === 'plane' ? '✈️' : '🚐', vx, vy - 8 - hop, (flying ? 132 : 138) * vs, { rot: rot + tilt, flip: !flying && P.flip });

    // titles ------------------------------------------------------------------------
    x.save(); x.globalAlpha = clamp(f / 5 + .4, 0, 1); txt('SRI LANKA 2026', W / 2, SAFE_T + 40, `800 30px ${SANS}`, '#f6cf7a', { ls: 10 }); x.restore();
    const pop = back(clamp((f + 3) / 11, 0, 1));
    x.save(); x.translate(W / 2, SAFE_T + 205); x.scale(.8 + .2 * pop, .8 + .2 * pop); txt('Dia ' + P.d, 0, 0, `900 176px ${SERIF}`, '#fff', { blur: 34 }); x.restore();
    const dt = dateOf(P.d); txt((WD[dt.getDay()] + ' · ' + P.sd).toUpperCase(), W / 2, SAFE_T + 268, `700 30px ${SANS}`, 'rgba(255,255,255,.92)', { ls: 6 });
    // bottom: one line of where, and on arrival the kicker turns into the tagline
    const ka = easeOut(clamp((f - 8) / 14, 0, 1)), nz = fit(P.name, W - 180, z => `900 ${z}px ${SERIF}`, 112, 60), ar = ease(cam.arr);
    x.save(); x.globalAlpha = ka; x.translate(0, (1 - ka) * 26);
    txt(P.name, W / 2, SAFE_B - 84, `900 ${nz}px ${SERIF}`, '#fff', { blur: 30 });
    const A = x.globalAlpha;
    x.globalAlpha = A * (1 - ar); txt(P.kicker, W / 2, SAFE_B - 84 - nz - 8, `italic 500 46px ${SERIF}`, '#f6cf7a');
    const gz = fit(P.tagline, W - 200, z => `italic 500 ${z}px ${SERIF}`, 52, 36);
    x.globalAlpha = A * ar; txt(P.tagline, W / 2, SAFE_B - 14 + (1 - ar) * 16, `italic 500 ${gz}px ${SERIF}`, '#f6cf7a');
    x.restore();
    return C.toDataURL('image/jpeg', 0.9);
  }
  return { plan, frame };
})();
