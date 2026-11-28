// Injected into the app page: builds a 1080x1920 story frame by frame.
window.__S = (() => {
  const W = 1080, H = 1920, FPS = 30;
  const C = document.createElement('canvas'); C.width = W; C.height = H;
  const x = C.getContext('2d');
  const mc = map.getCanvas();
  const WD = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const dateOf = d => new Date(2026, 10, 29 + (d - 1));
  const MES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const sdOf = d => { const t = dateOf(d); return t.getDate() + ' ' + MES[t.getMonth()]; };
  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let P = null;

  function itemsFor(d) {
    const sd = sdOf(d), out = [];
    PLACES.forEach(p => (p.days || []).forEach(e => {
      const m = (e.d || '').replace(/^\S+\s/, '');
      if (m === sd) e.it.forEach(it => out.push(it));
    }));
    return out;
  }

  async function plan(d) {
    const sd = sdOf(d), di = DAYS.indexOf(sd);
    let to = -1; PLACES.forEach((p, i) => { if (p.sd === sd) to = i; });
    let from;
    if (to < 0) { PLACES.forEach((p, i) => { if (DAYS.indexOf(p.sd) < di) to = i; }); from = to; }
    else { from = to; for (let i = to; i >= 0; i--) { if (PLACES[i].sd === sd) from = i - 1; else break; } from = Math.max(0, from); }
    if (d === 1) { from = 0; to = 0; }
    const km = kmAt(to) - kmAt(from);
    const names = []; for (let i = from; i <= to; i++) if (!names.length || names[names.length - 1] !== PLACES[i].name) names.push(PLACES[i].name);
    const dest = PLACES[to];
    const ph = dest.photos && CREDITS[dest.photos] && CREDITS[dest.photos][0] ? CREDITS[dest.photos][0].f : null;
    const photo = ph ? await loadImg(ph) : null;
    const moving = to > from;
    const FA = 45, FB = moving ? clamp(Math.round(150 + km * 0.9), 210, 300) : 210, FC = 105;
    const kmSeg = Math.max(km, 4);
    P = { d, sd, from, to, km, names, dest, photo, moving, FA, FB, FC, total: FA + FB + FC,
      zT: clamp(11.7 - 1.15 * Math.log2(kmSeg / 5), 7.4, 10.6), items: itemsFor(d).slice(0, 3), cx: null, flip: false, lastScreen: null };
    exitCity(true); closeCard(); token++; map.stop();
    return { total: P.total, from, to, km: Math.round(km), names, items: P.items };
  }

  function camera(f) {
    const { FA, FB, from, to, moving, zT, d } = P;
    const zStop = stopZoom(PLACES[to]);
    let t, center, zoom, pitch = 52, bearing;
    if (d === 1 && f < FA + FB) {
      const u = ease(clamp(f / (FA + FB), 0, 1));
      t = 0; center = [PLACES[0].ll[0] - 1.2 * (1 - u), PLACES[0].ll[1] + 0.6 * (1 - u)];
      zoom = 5.2 + (zStop - 5.2) * u; pitch = 20 + 32 * u; bearing = -20 + 20 * u;
      return { t, center, zoom, pitch, bearing };
    }
    if (f < FA) {
      const u = f / FA; t = from; center = posAt(from);
      zoom = (moving ? zStop : zStop) - 0.6 * (1 - ease(u)); bearing = bearingFor(from) - 8 + 8 * u;
    } else if (f < FA + FB) {
      const u = (f - FA) / FB;
      if (moving) {
        const e = ease(u); t = from + (to - from) * e;
        center = posAt(t);
        const out = Math.min(1, Math.sin(Math.PI * u) * 2.2);
        zoom = zStop + (zT - zStop) * out; pitch = 52 - 6 * out;
        const b0 = bearingFor(from), b1 = bearingFor(to); bearing = b0 + (((b1 - b0 + 540) % 360) - 180) * u;
      } else {
        t = to; center = posAt(to); zoom = zStop + 0.5 * ease(u); bearing = bearingFor(to) + 50 * u;
      }
    } else {
      const u = (f - FA - FB) / P.FC; t = to; center = posAt(to);
      zoom = stopZoom(PLACES[to]) + (moving ? 0.3 * ease(u) : 0.5 + 0.3 * ease(u));
      bearing = bearingFor(to) + (moving ? 0 : 50) + 18 * u;
    }
    return { t, center, zoom, pitch, bearing };
  }

  function waitRender() {
    return new Promise(r => {
      let done = false;
      const fin = () => { if (done) return; done = true; clearTimeout(to); r(); };
      const to = setTimeout(fin, 6000);
      map.once('idle', fin); map.triggerRepaint();
    });
  }

  function rr(x0, y0, w, h, r) { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); }
  function txt(s, X, Y, font, color, align = 'left', shadow = true) {
    x.font = font; x.textAlign = align; x.textBaseline = 'alphabetic';
    if (shadow) { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 3; }
    x.fillStyle = color; x.fillText(s, X, Y); x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
  }
  function wrap(s, maxW, font) { x.font = font; const w = s.split(' '); const lines = []; let l = ''; w.forEach(k => { const t = l ? l + ' ' + k : k; if (x.measureText(t).width > maxW && l) { lines.push(l); l = k; } else l = t; }); if (l) lines.push(l); return lines; }
  const F = (w, s) => `${w} ${s}px "Segoe UI", system-ui, sans-serif`;

  async function frame(f) {
    const cam = camera(f);
    moveDir = 1; setProgress(cam.t);
    if (!P.cx) P.cx = [...cam.center]; else { P.cx[0] += (cam.center[0] - P.cx[0]) * .2; P.cx[1] += (cam.center[1] - P.cx[1]) * .2; }
    const c = (f < P.FA || P.d === 1) ? cam.center : P.cx;
    map.jumpTo({ center: c, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: { top: 0, left: 0, right: 0, bottom: 0 } });
    await waitRender();
    x.clearRect(0, 0, W, H);
    // map canvas, cover
    const sw = mc.width, sh = mc.height, s = Math.max(W / sw, H / sh);
    x.drawImage(mc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    const sc = W / mc.clientWidth;
    // vehicle
    const pos = posAt(cam.t), pt = map.project(pos);
    const vx = pt.x * sc * (sw * s / W) + (W - sw * s) / 2 / 1, vy = pt.y * sc * (sh * s / H) + (H - sh * s) / 2;
    if (P.lastScreen && Math.abs(vx - P.lastScreen[0]) > 0.6) P.flip = vx > P.lastScreen[0];
    P.lastScreen = [vx, vy];
    const kind = (P.d === 1 && f < P.FA + P.FB) ? 'plane' : vehicleKind();
    const emo = kind === 'train' ? '🚆' : kind === 'plane' ? '✈️' : '🚐';
    x.save(); x.translate(vx, vy);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 30, 52, 14, 0, 0, Math.PI * 2); x.fill();
    if (P.flip && kind !== 'plane') x.scale(-1, 1);
    x.font = '96px "Segoe UI Emoji"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emo, 0, -8);
    x.restore();
    // top gradient + texts
    let g = x.createLinearGradient(0, 0, 0, 520); g.addColorStop(0, 'rgba(5,12,28,.82)'); g.addColorStop(1, 'rgba(5,12,28,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 520);
    const a0 = clamp(f / 20, 0, 1); x.globalAlpha = a0;
    txt('SRI LANKA 2026', 80, 190, F(700, 34), '#f4c45e');
    txt('Dia ' + P.d, 80, 300, F(800, 120), '#ffffff');
    const dt = dateOf(P.d); txt(WD[dt.getDay()] + ', ' + P.sd, 80, 370, F(500, 48), '#e6edf7');
    x.globalAlpha = 1;
    // bottom panel
    g = x.createLinearGradient(0, H - 760, 0, H); g.addColorStop(0, 'rgba(5,12,28,0)'); g.addColorStop(.45, 'rgba(5,12,28,.78)'); g.addColorStop(1, 'rgba(5,12,28,.92)');
    x.fillStyle = g; x.fillRect(0, H - 760, W, 760);
    const route = P.names.join('  →  ');
    const rl = wrap(route, W - 160, F(700, 54));
    let y = H - 470 - (rl.length - 1) * 64;
    if (P.moving) {
      txt(P.d === 15 ? 'Último dia' : 'Hoje vamos', 80, y - 70, F(600, 36), '#9fd8ff');
      rl.forEach(l => { txt(l, 80, y, F(700, 54), '#ffffff'); y += 64; });
      const kmNow = Math.round(kmAt(cam.t) - kmAt(P.from));
      txt((vehicleKind() === 'train' ? '🚆 ' : '🚐 ') + kmNow + ' km', 80, y + 30, F(600, 44), '#f4c45e');
    } else {
      txt(P.d === 1 ? 'Chegada' : 'Dia em', 80, y - 70, F(600, 36), '#9fd8ff');
      txt(P.dest.name, 80, y, F(700, 64), '#ffffff'); y += 64;
    }
    // itinerary items fade in during outro / stay
    const itA = clamp((f - (P.moving ? P.FA + P.FB : P.FA)) / 20, 0, 1);
    if (itA > 0 && P.items.length) {
      x.globalAlpha = itA; let iy = H - 300;
      P.items.forEach(it => {
        let s = (it[0] ? it[0] + '  ' : '') + it[1].replace(/<[^>]+>/g, '');
        const ls = wrap(s, W - 200, F(500, 34)); let l0 = ls[0]; if (ls.length > 1) l0 = l0.replace(/[ ,.;:]*$/, '') + '…';
        txt('•', 80, iy, F(700, 34), '#f4c45e'); txt(l0, 116, iy, F(500, 34), '#e6edf7'); iy += 54;
      });
      x.globalAlpha = 1;
    }
    // photo in outro
    if (P.photo && f >= P.FA + P.FB) {
      const u = ease(clamp((f - P.FA - P.FB) / 24, 0, 1));
      const pw = 620, ph = 420, px = W - pw - 70, py = 470 + (1 - u) * 40;
      x.globalAlpha = u; x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 40; rr(px, py, pw, ph, 28); x.fillStyle = '#fff'; x.fill(); x.restore();
      x.save(); rr(px + 10, py + 10, pw - 20, ph - 20, 20); x.clip();
      const im = P.photo, k = Math.max((pw - 20) / im.width, (ph - 20) / im.height);
      x.drawImage(im, px + 10 + (pw - 20 - im.width * k) / 2, py + 10 + (ph - 20 - im.height * k) / 2, im.width * k, im.height * k); x.restore();
      x.globalAlpha = 1;
    }
    // day dots
    const n = 15, dw = (W - 160) / (n - 1);
    for (let i = 0; i < n; i++) { x.beginPath(); x.arc(80 + i * dw, H - 110, i + 1 === P.d ? 13 : 8, 0, Math.PI * 2); x.fillStyle = i + 1 < P.d ? '#f4c45e' : i + 1 === P.d ? '#ffffff' : 'rgba(255,255,255,.3)'; x.fill(); }
    return C.toDataURL('image/jpeg', 0.88);
  }
  return { plan, frame };
})();
