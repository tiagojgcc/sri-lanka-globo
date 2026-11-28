// Injected into the app page. v5: films the REAL app screen (3D van/train/plane, place
// markers, the app's own bobbing animals) as a vertical "abertura do dia" for Instagram
// Stories. The app's bars/card/menu are hidden; only a small title is added on top.
// Python drives it: __S.plan(day) then, per frame, __S.frame(f) + a page screenshot.
// Viewport is 540x960 CSS px at 2x => 1080x1920. Safe zone in CSS px: y 140..785.
window.__S = (() => {
  const FPS = 30;
  const WD = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const dateOf = d => new Date(2026, 10, 29 + (d - 1));
  const sdOf = d => { const t = dateOf(d); return t.getDate() + ' ' + (t.getMonth() === 10 ? 'nov' : 'dez'); };
  // day -> [name, tagline on arrival, kicker while travelling]
  const TXT = {
    1: ['Sri Lanka', 'Chegámos!', 'a caminho do'], 2: ['Sigiriya', 'A Rocha do Leão'], 3: ['Polonnaruwa', 'A cidade antiga, de bicicleta'],
    4: ['Kandy', 'Capital cultural'], 5: ['Kandy', 'Capital cultural'], 6: ['Ella', 'No comboio mais bonito'],
    7: ['Ella', 'Pontes, chá e montanhas'], 8: ['Tissamaharama', 'Véspera de safari'], 9: ['Yala & Hiriketiya', 'Do safari à praia'],
    10: ['Hiriketiya', 'Modo praia'], 11: ['Mirissa', 'Baleias e palmeiras'], 12: ['Weligama', 'Pescadores em palafitas'],
    13: ['Galle & Colombo', 'Do forte à capital'], 14: ['Colombo', 'O fecho da viagem'], 15: ['Até breve', 'Sri Lanka, 15 dias depois', 'último dia']
  };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const back = t => { const c1 = 2.0, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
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
  const PT_FROM = [-9.14, 38.72];            // Portugal (illustrative; no airport named)
  const ISLAND = [80.75, 7.75], ZI = 6.55;   // "mini-mundo": the whole island in frame
  const VS = 1.35;                            // vehicle enlargement vs the app
  let P = null, ready = null, ui = null;
  const animT0 = new WeakMap();

  function setup() {
    if (ready) return ready;
    const st = document.createElement('style');
    st.textContent = `
@font-face{font-family:Playfair;font-weight:900;src:url(tools/fonts/playfair-display-latin-900-normal.woff2)}
@font-face{font-family:Playfair;font-weight:700;src:url(tools/fonts/playfair-display-latin-700-normal.woff2)}
@font-face{font-family:Playfair;font-weight:500;font-style:italic;src:url(tools/fonts/playfair-display-latin-500-italic.woff2)}
#top,#bar,#card,#menu,#cardTab,#backMap,#intro,#toast,#dlg,#lb,.maplibregl-control-container{display:none!important}
*{transition:none!important}
.v3d{scale:var(--vs,1.35)}
.an .in{scale:1.55;transform-origin:50% 100%}
.an.show .b{animation:stpop .5s cubic-bezier(.3,1.7,.5,1) both}
@keyframes stpop{0%{transform:scale(0)}100%{transform:scale(1)}}
.an span{font-size:12px}
.an.multi .in{scale:1.15}.an.multi span{display:none}
.mk .l{font-size:15px;margin-top:4px}.mk .d{scale:1.25}
#stv{position:fixed;left:0;right:0;top:0;height:calc(100vh + 60px);z-index:99999;pointer-events:none;color:#fff;text-align:center;overflow:hidden}
#stv .vg{position:absolute;inset:0;background:radial-gradient(ellipse 75% 60% at 50% 50%,rgba(3,8,20,0) 55%,rgba(3,8,20,.5) 100%)}
#stv .st{position:absolute;left:0;right:0;top:0;height:310px;background:linear-gradient(rgba(3,8,20,.86),rgba(3,8,20,0))}
#stv .sb{position:absolute;left:0;right:0;bottom:0;height:440px;background:linear-gradient(rgba(3,8,20,0),rgba(3,8,20,.7) 55%,rgba(3,8,20,.93))}
#stv .br{position:absolute;left:0;right:0;top:146px;font:800 15px "Inter Display",Inter,sans-serif;letter-spacing:5px;color:#f6cf7a;text-shadow:0 2px 10px rgba(0,0,0,.6)}
#stv .dy{position:absolute;left:0;right:0;top:160px;font:900 88px/1.1 Playfair,serif;text-shadow:0 3px 18px rgba(0,0,0,.6);transform-origin:50% 60%}
#stv .dt{position:absolute;left:0;right:0;top:262px;font:700 15px "Inter Display",Inter,sans-serif;letter-spacing:3px;text-shadow:0 2px 10px rgba(0,0,0,.7)}
#stv .bt{position:absolute;left:30px;right:30px;bottom:238px;display:flex;flex-direction:column;align-items:center}
#stv .kk,#stv .tg{font:italic 500 24px/1.25 Playfair,serif;color:#f6cf7a;text-shadow:0 2px 10px rgba(0,0,0,.7);white-space:nowrap}
#stv .nm{font:900 56px/1.12 Playfair,serif;text-shadow:0 3px 16px rgba(0,0,0,.65);white-space:nowrap}`;
    document.head.appendChild(st);
    const el = document.createElement('div'); el.id = 'stv';
    el.innerHTML = '<div class="vg"></div><div class="st"></div><div class="sb"></div><div class="br">SRI LANKA 2026</div><div class="dy"></div><div class="dt"></div><div class="bt"><div class="kk"></div><div class="nm"></div><div class="tg"></div></div>';
    document.body.appendChild(el);
    ui = { dy: el.querySelector('.dy'), dt: el.querySelector('.dt'), bt: el.querySelector('.bt'), kk: el.querySelector('.kk'), nm: el.querySelector('.nm'), tg: el.querySelector('.tg'), br: el.querySelector('.br') };
    const cnt = {}; anEls.forEach(e => cnt[e.dataset.i] = (cnt[e.dataset.i] || 0) + 1); anEls.forEach(e => e.classList.toggle('multi', cnt[e.dataset.i] > 1));
    trMk.forEach(o => o.px *= VS);            // keep the train wagons spaced after enlarging them
    map.addSource('stfly', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [PT_FROM, PT_FROM] } } });
    map.addLayer({ id: 'stfly', type: 'line', source: 'stfly', paint: { 'line-color': '#ffffff', 'line-width': 3.5, 'line-dasharray': [0.3, 2.4], 'line-opacity': .95 }, layout: { 'line-cap': 'round' } });
    try { map.setPaintProperty('sat', 'raster-brightness-min', .1); map.setPaintProperty('sat', 'raster-saturation', .28); map.setPaintProperty('sat', 'raster-contrast', .1); } catch (e) {}
    return ready = document.fonts.load('900 20px Playfair').then(() => document.fonts.load('italic 500 20px Playfair')).then(() => document.fonts.ready);
  }

  async function plan(d) {
    await setup();
    const sd = sdOf(d), di = DAYS.indexOf(sd);
    let to = -1; PLACES.forEach((p, i) => { if (p.sd === sd) to = i; });
    let from;
    if (to < 0) { PLACES.forEach((p, i) => { if (DAYS.indexOf(p.sd) < di) to = i; }); from = to; }
    else { from = to; for (let i = to; i >= 0; i--) { if (PLACES[i].sd === sd) from = i - 1; else break; } from = Math.max(0, from); }
    if (d === 1) { from = 0; to = 1; }
    const km = kmAt(to) - kmAt(from), moving = to > from, tx = TXT[d];
    // phases: A = mini-world intro (flight on day 1), B = drive / orbit, C = arrival hold
    const FA = d === 1 ? 114 : 40, FB = d === 1 ? 70 : moving ? clamp(Math.round(120 + km * 0.42), 132, 180) : 110, FC = 56;
    P = { d, sd, from, to, km, moving, FA, FB, FC, total: FA + FB + FC, zT: clamp(11.6 - 0.95 * Math.log2(Math.max(km, 4) / 5), 8.2, 10.2), cx: null };
    exitCity(true); closeCard(); token++; map.stop();
    map.getSource('stfly').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [PT_FROM, PT_FROM] } });
    const dt = dateOf(d);
    ui.dy.textContent = 'Dia ' + d; ui.dt.textContent = (WD[dt.getDay()] + ' · ' + sd).toUpperCase();
    ui.kk.textContent = tx[2] || (moving ? 'a caminho de' : 'mais um dia em'); ui.nm.textContent = tx[0]; ui.tg.textContent = tx[1];
    let z = 56; ui.nm.style.fontSize = z + 'px'; while (ui.nm.scrollWidth > 470 && z > 30) { z -= 2; ui.nm.style.fontSize = z + 'px'; }
    curH = 0; setProgress(from);
    return { total: P.total, from, to, km: Math.round(km), name: tx[0] };
  }

  function camera(f) {
    const { from, to, moving, zT, d, FA, FB, FC } = P;
    const zStop = Math.min(stopZoom(PLACES[to]), 11.4);
    if (f < FA) {
      const u = f / FA;
      if (d === 1) {
        const e = easeOut(Math.min(1, u * 1.04)) * .35 + u * .65, pos = gc(PT_FROM, PLACES[0].ll, e), dz = clamp((u - .76) / .24, 0, 1);
        return { t: 0, center: pos, zoom: lerp(2.9, 6.2, ease(dz)), pitch: lerp(8, 30, ease(dz)), bearing: 0, fly: { e, pos }, arr: 0 };
      }
      const e = ease(u), s = posAt(from);
      return { t: from, center: [lerp(ISLAND[0], s[0], e), lerp(ISLAND[1], s[1], e)], zoom: lerp(ZI, moving ? zStop - .4 : zStop - 1, e), pitch: lerp(12, 50, e), bearing: lerp(0, bearingFor(from), e), arr: 0 };
    }
    const g = f - FA;
    if (g < FB) {
      const u = g / FB;
      if (moving) {
        const e = ease(u), t = from + (to - from) * e, out = Math.max(0, Math.min(1, Math.sin(Math.PI * u) * 2.0));
        let zoom = lerp(zStop - .4, zStop, u) + (zT - zStop) * out, pitch = 50 - 14 * out;
        const b0 = bearingFor(from), b1 = bearingFor(to); let bearing = b0 + (((b1 - b0 + 540) % 360) - 180) * ease(u);
        if (d === 1) { const k = easeOut(clamp(u / .45, 0, 1)); zoom = lerp(6.2, zoom, k); pitch = lerp(30, pitch, k); bearing = lerp(0, bearing, k); }
        return { t, center: posAt(t), zoom, pitch, bearing, arr: clamp((u - .92) / .08, 0, 1) };
      }
      return { t: to, center: posAt(to), zoom: zStop - 1 + 1.0 * easeOut(u), pitch: 50 + 6 * u, bearing: bearingFor(to) + 60 * u, arr: clamp((u - .2) / .15, 0, 1) };
    }
    const u = (g - FB) / FC;
    return { t: to, center: posAt(to), zoom: zStop + .25 * easeOut(u), pitch: moving ? 50 : 56, bearing: bearingFor(to) + (moving ? 0 : 60) + 14 * u, arr: 1 };
  }

  function waitIdle() {
    return new Promise(r => { let done = false; const fin = () => { if (done) return; done = true; clearTimeout(to); r(); }; const to = setTimeout(fin, 8000); map.once('idle', fin); map.triggerRepaint(); });
  }
  function waitRender(f) {
    if (window.__SLOW || f < 2) return waitIdle().then(() => new Promise(r => { const t0 = performance.now(); const ck = () => (map.areTilesLoaded() || performance.now() - t0 > 12000) ? waitIdle().then(r) : setTimeout(ck, 150); ck(); }));
    return new Promise(r => {
      const t0 = performance.now(); let ok = 0, n = 0;
      const step = () => { n++; ok = map.areTilesLoaded() ? ok + 1 : 0; if (ok >= 1 || performance.now() - t0 > 8000) return r(); map.once('render', step); map.triggerRepaint(); };
      map.once('render', step); map.triggerRepaint();
    });
  }

  async function frame(f) {
    const cam = camera(f), flying = !!cam.fly, g0 = f - P.FA, ub = g0 / P.FB;
    moveDir = 1;
    if (flying) {
      // the app's own 3D plane, flown along a great circle
      if (curKind !== 'plane') { curKind = 'plane'; travEl.innerHTML = ICONS.plane; }
      const nx = gc(PT_FROM, PLACES[0].ll, Math.min(1, cam.fly.e + .01));
      trav.setLngLat(cam.fly.pos); trav.setRotation(brg(cam.fly.pos, nx));
      const N = 80, pts = []; for (let i = 0; i <= N * cam.fly.e; i++) pts.push(gc(PT_FROM, PLACES[0].ll, i / N)); pts.push(cam.fly.pos);
      map.getSource('stfly').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: pts } });
    } else {
      setProgress(cam.t);
      if (P.d === 1) map.setPaintProperty('stfly', 'line-opacity', .95 * clamp(1 - ub / .3, 0, 1));
    }
    if (!P.cx) P.cx = [...cam.center]; else { P.cx[0] += (cam.center[0] - P.cx[0]) * .25; P.cx[1] += (cam.center[1] - P.cx[1]) * .25; }
    const driving = P.moving && P.d !== 1 && g0 >= 0 && g0 < P.FB;
    const c = driving ? P.cx : cam.center; if (!driving) P.cx = [...cam.center];
    // keep the vehicle a bit below the middle so the animals have room under the title
    const PAD = 190, pk = flying ? 0 : f < P.FA ? ease(f / P.FA) : P.d === 1 ? easeOut(clamp(ub / .45, 0, 1)) : 1;
    document.body.style.setProperty('--vs', flying ? 1.5 : f < P.FA ? lerp(.75, VS, ease(f / P.FA)) : VS);
    map.jumpTo({ center: c, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: { top: PAD * pk, left: 0, right: 0, bottom: 0 } });
    await waitRender(f);
    // the app's animals: show them as the van reaches each place (and keep them at the destination)
    let any = false;
    anEls.forEach(e => {
      const i = +e.dataset.i; let on = false;
      if (!flying && f >= P.FA) {
        if (i === P.to) on = P.moving ? cam.t >= P.to - .05 : g0 >= 12;
        else if (P.moving && i > P.from && i < P.to) on = Math.abs(cam.t - i) < .22;
      }
      e.classList.toggle('show', on); any = any || on;
    });
    document.body.classList.toggle('showan', any);
    // deterministic CSS animations (bobbing animals, pop-in, marker pulse): advance by video time
    document.getAnimations().forEach(a => { if (!animT0.has(a)) animT0.set(a, f); try { a.pause(); a.currentTime = (f - animT0.get(a)) * 1000 / FPS; } catch (e) {} });
    // titles
    ui.br.style.opacity = clamp(f / 5 + .4, 0, 1);
    const pop = back(clamp((f + 3) / 11, 0, 1)); ui.dy.style.transform = `scale(${.8 + .2 * pop})`;
    const ka = easeOut(clamp((f - 8) / 14, 0, 1)), ar = ease(cam.arr);
    ui.bt.style.opacity = ka; ui.bt.style.transform = `translateY(${(1 - ka) * 13}px)`;
    ui.kk.style.opacity = 1 - ar; ui.tg.style.opacity = ar; ui.tg.style.transform = `translateY(${(1 - ar) * 8}px)`;
    await new Promise(r => requestAnimationFrame(r));
    return true;
  }
  return { plan, frame };
})();
