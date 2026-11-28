// Injected into the app page: builds a 1080x1920 Instagram Story frame by frame.
// v6, TravelBoast style: a big real 3D vehicle (three.js, lit, with shadow) drives the
// day's route on the satellite map; clean pins with city names; a km counter; the app's
// own animals pop up on arrival. No decorative text. Safe zone: y 280..1570.
window.__S = (() => {
  const W = 1080, H = 1920, SAFE_T = 280, SAFE_B = 1570;
  const C = document.createElement('canvas'); C.width = W; C.height = H;
  const x = C.getContext('2d');
  const mc = map.getCanvas();
  const WDS = ['dom','seg','ter','qua','qui','sex','sáb'];
  const dateOf = d => new Date(2026, 10, 29 + (d - 1));
  const sdOf = d => { const t = dateOf(d); return t.getDate() + ' ' + (t.getMonth() === 10 ? 'nov' : 'dez'); };
  const NAME = { cmb: 'Colombo', cmb2: 'Aeroporto', nanuoya: 'Nanu Oya', ne: 'Nuwara Eliya', yala: 'Yala', mirissa: 'Mirissa', galle: 'Galle', tissa: 'Tissamaharama' };
  const nameOf = p => NAME[p.id] || p.name;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const back = t => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const SANS = '"Inter Display",Inter,"Segoe UI",system-ui,sans-serif';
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
  const PT_FROM = [-9.14, 38.72];            // Portugal (illustrative; no airport named)
  const ISLAND = [80.75, 7.75], ZI = 6.55;
  let P = null, V = null, ready = null;

  // ---------- 3D vehicles (three.js, offscreen) ----------
  const PXU = 240, VSZ_T = 1200, VSZ_S = 660;   // offscreen 3D canvas: 5x5 scene units, 240 px per unit
  async function setup3d() {
    const T = await import('/tools/vendor/three.module.js');
    const { GLTFLoader } = await import('/tools/vendor/GLTFLoader.js');
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(VSZ_S, VSZ_S, false); renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x6b7a8c, 1.5));
    const sun = new T.DirectionalLight(0xfff2dc, 2.6); sun.position.set(-2.2, 4.2, 1.6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -0.0005;
    Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: .1, far: 16 }); scene.add(sun);
    const ground = new T.Mesh(new T.PlaneGeometry(16, 16), new T.ShadowMaterial({ opacity: .42 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const cam = new T.PerspectiveCamera(22, 1, .1, 60);
    const loader = new GLTFLoader();
    const load = u => new Promise((res, rej) => loader.load(u, g => res(g.scene), undefined, rej));
    // normalise: length 1 along +Z, centred, wheels on the ground
    function norm(obj, len = 1) {
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
      const b = new T.Box3().setFromObject(obj), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
      const k = len / Math.max(s.x, s.z); const g = new T.Group(); obj.position.set(-c.x, -b.min.y, -c.z); g.add(obj); g.scale.setScalar(k);
      const out = new T.Group(); out.add(g); out.userData.wheels = []; obj.traverse(o => { if (/wheel/i.test(o.name) && !/wheels/i.test(o.name)) out.userData.wheels.push(o); });
      return out;
    }
    const van = norm(await load('/tools/models/van.glb'));
    // repaint the van white (tourist van): recolour the saturated body paint in its texture, keep glass/tyres/lights
    { const done = new Map();
      van.traverse(o => { if (!o.isMesh || !o.material || !o.material.map) return; const src = o.material.map;
        if (!done.has(src)) { const im = src.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0);
          const d = c2.getImageData(0, 0, cv.width, cv.height), a = d.data;
          for (let i = 0; i < a.length; i += 4) { const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
            let h = 0; if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
            if (h > 195 && h < 300 && mx > .3) { if (sat > .36) { const v = Math.round(255 * (.86 + .14 * mx)); a[i] = v; a[i + 1] = v; a[i + 2] = Math.min(255, v + 3); } else if (sat > .1 && mx > .5) { a[i] = 34; a[i + 1] = 48; a[i + 2] = 72; } } }
          c2.putImageData(d, 0, 0); const t = new T.CanvasTexture(cv); t.flipY = src.flipY; t.colorSpace = src.colorSpace; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.magFilter = src.magFilter; t.minFilter = src.minFilter; done.set(src, t); }
        o.material = o.material.clone(); o.material.map = done.get(src); o.material.needsUpdate = true; }); }
    const loco = norm(await load('/tools/models/train-diesel-a.glb'));
    // blue passenger carriages (Sri Lanka's hill-country train), modelled here: each one is its own
    // unit so the train bends along the track
    const mkCar = () => {
      const g = new T.Group(), M = (c, r = .6) => new T.MeshStandardMaterial({ color: c, roughness: r });
      const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
      const blue = M(0x1c57b5), white = M(0xf3f5f8), glass = M(0x101c30, .25), roof = M(0xc9d0da, .5), dark = M(0x22262d), steel = M(0x5b6470, .4);
      add(new T.BoxGeometry(.3, .25, .92), blue, 0, .245, 0);                                   // body
      add(new T.BoxGeometry(.304, .045, .924), white, 0, .2, 0);                                // waist stripe
      add(new T.BoxGeometry(.27, .035, .91), roof, 0, .387, 0); add(new T.BoxGeometry(.19, .03, .88), roof, 0, .415, 0);   // stepped roof
      for (let k = 0; k < 6; k++) { const z = -.33 + k * .132; [-1, 1].forEach(sd => add(new T.BoxGeometry(.006, .075, .092), glass, sd * .151, .295, z)); } // windows
      [-.425, .425].forEach(z => [-1, 1].forEach(sd => add(new T.BoxGeometry(.006, .17, .05), white, sd * .151, .235, z)));   // doors
      [-1, 1].forEach(e => add(new T.BoxGeometry(.2, .15, .01), dark, 0, .25, e * .462));       // gangway ends
      add(new T.BoxGeometry(.24, .05, .86), dark, 0, .1, 0);                                    // underframe
      [-.3, .3].forEach(z => { add(new T.BoxGeometry(.25, .05, .19), steel, 0, .06, z); [-.055, .055].forEach(dz => [-1, 1].forEach(sd => add(new T.CylinderGeometry(.04, .04, .02, 14), dark, sd * .125, .04, z + dz, 0, 0, Math.PI / 2))); });
      return g;
    };
    const TS = .7, NCAR = 4, units = [loco]; for (let i = 0; i < NCAR; i++) units.push(mkCar());
    units.forEach(u => { u.scale.setScalar(TS); u.visible = false; scene.add(u); });
    // airliner, modelled here (clean low-poly, white with a blue tail)
    const plane = new T.Group();
    {
      const white = new T.MeshStandardMaterial({ color: 0xf7f9fc, roughness: .45, metalness: .05 }), blue = new T.MeshStandardMaterial({ color: 0x1f5fbf, roughness: .5 }),
        dark = new T.MeshStandardMaterial({ color: 0x1b2a44, roughness: .4 }), grey = new T.MeshStandardMaterial({ color: 0xb9c2cf, roughness: .5 });
      const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, ry, rz); m.castShadow = true; plane.add(m); return m; };
      add(new T.CapsuleGeometry(.075, .72, 8, 20), white, 0, 0, 0, Math.PI / 2);                          // fuselage along Z
      add(new T.SphereGeometry(.0755, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, .012, .33, Math.PI / 2.6).scale.set(.8, .55, .8); // cockpit glass
      const wing = (sx) => { const s = new T.Shape(); s.moveTo(0, .1); s.lineTo(sx * .5, -.12); s.lineTo(sx * .5, -.2); s.lineTo(0, -.1); s.closePath(); return new T.ExtrudeGeometry(s, { depth: .018, bevelEnabled: false }); };
      add(wing(1), white, .05, -.02, .02, Math.PI / 2); add(wing(-1), white, -.05, -.02, .02, Math.PI / 2);
      const tailw = (sx) => { const s = new T.Shape(); s.moveTo(0, .06); s.lineTo(sx * .2, -.03); s.lineTo(sx * .2, -.08); s.lineTo(0, -.05); s.closePath(); return new T.ExtrudeGeometry(s, { depth: .014, bevelEnabled: false }); };
      add(tailw(1), white, .03, .03, -.38, Math.PI / 2); add(tailw(-1), white, -.03, .03, -.38, Math.PI / 2);
      const fin = new T.Shape(); fin.moveTo(.08, 0); fin.lineTo(-.1, .2); fin.lineTo(-.16, .2); fin.lineTo(-.1, 0); fin.closePath();
      add(new T.ExtrudeGeometry(fin, { depth: .016, bevelEnabled: false }), blue, -.008, .06, -.36, 0, -Math.PI / 2);
      [-.2, .2].forEach(ex => { add(new T.CylinderGeometry(.034, .03, .15, 16), grey, ex, -.065, .03, Math.PI / 2); add(new T.CylinderGeometry(.027, .027, .01, 16), dark, ex, -.065, .108, Math.PI / 2); });
      [-1, 1].forEach(sd => add(new T.BoxGeometry(.004, .016, .5), dark, sd * .074, .012, .02));          // window bands
      plane.scale.setScalar(1.25);
    }
    const holder = new T.Group(); scene.add(holder);
    const kinds = { car: van, plane }; Object.values(kinds).forEach(o => { o.visible = false; holder.add(o); });
    return { T, renderer, scene, cam, holder, kinds, van, units, TS };
  }
  // yaw (three.js) for a heading given on screen (deg clockwise from screen-up), corrected for the map pitch
  const yawOf = (rel, pitch) => { const a = rel * R; return Math.atan2(Math.sin(a), -Math.cos(a) / Math.max(.3, Math.cos(clamp(pitch, 0, 70) * R))); };
  // render the current vehicle; `items` (train only) = [{x, z, yaw}] per unit in scene units. returns canvas + ground point
  function renderVehicle(kind, rel, pitch, alt = 0, bank = 0, items = null) {
    const { T, renderer, scene, cam, holder, kinds, units } = V, VSZ = items ? VSZ_T : VSZ_S, D = (VSZ / PXU) / (2 * Math.tan(11 * R)), p = clamp(pitch, 0, 70) * R;
    if (V.size !== VSZ) { renderer.setSize(VSZ, VSZ, false); V.size = VSZ; }
    cam.position.set(0, D * Math.cos(p), D * Math.sin(p)); cam.up.set(0, 1, -0.0001); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    Object.entries(kinds).forEach(([k, o]) => o.visible = k === kind);
    units.forEach((u, i) => { const it = items && items[i]; u.visible = !!it; if (it) { u.position.set(it.x, 0, it.z); u.rotation.set(0, it.yaw, 0); } });
    if (kinds[kind]) { holder.rotation.set(0, yawOf(rel, pitch), 0); const o = kinds[kind]; o.position.y = alt; o.rotation.z = bank; }
    renderer.render(scene, cam);
    const g = new T.Vector3(0, 0, 0).project(cam);
    return { cv: renderer.domElement, sz: VSZ, gx: (g.x * .5 + .5) * VSZ, gy: (-g.y * .5 + .5) * VSZ };
  }

  function setup() { return ready || (ready = (async () => { V = await setup3d(); await document.fonts.load(`800 30px "Inter Display"`); travEl.style.display = 'none';
    // no 3D relief while filming: it shifts draped lines away from the projected vehicle position in the hills
    try { applyTerrain = () => {}; map.setTerrain(null); } catch (e) {} })()); }

  async function plan(d) {
    await setup();
    const sd = sdOf(d), di = DAYS.indexOf(sd);
    let to = -1; PLACES.forEach((p, i) => { if (p.sd === sd) to = i; });
    let from;
    if (to < 0) { PLACES.forEach((p, i) => { if (DAYS.indexOf(p.sd) < di) to = i; }); from = to; }
    else { from = to; for (let i = to; i >= 0; i--) { if (PLACES[i].sd === sd) from = i - 1; else break; } from = Math.max(0, from); }
    if (d === 1) { from = 0; to = 1; }
    const km = kmAt(to) - kmAt(from), moving = to > from;
    const FA = d === 1 ? 120 : 38, FB = d === 1 ? 72 : moving ? clamp(Math.round(126 + km * 0.42), 138, 186) : 104, FC = 54;
    const animals = (ANIM[PLACES[to].id] || []).map(a => a[0]);
    P = { d, sd, from, to, km, moving, FA, FB, FC, total: FA + FB + FC, animals, zT: clamp(11.9 - 0.95 * Math.log2(Math.max(km, 4) / 5), 8.5, 10.6), cx: null, head: bearingFor(from) + 40, lastT: null };
    exitCity(true); closeCard(); token++; map.stop();
    try { map.setPaintProperty('sat', 'raster-brightness-min', .1); map.setPaintProperty('sat', 'raster-saturation', .3); map.setPaintProperty('sat', 'raster-contrast', .1); map.setPaintProperty('all-line', 'line-opacity', .35); } catch (e) {}
    return { total: P.total, from, to, km: Math.round(km), animals: animals.join('') };
  }

  function camera(f) {
    const { from, to, moving, zT, d, FA, FB, FC } = P;
    const zStop = Math.min(stopZoom(PLACES[to]), 11.8);
    if (f < FA) {
      const u = f / FA;
      if (d === 1) {
        const e = ease(clamp(u * 1.02, 0, 1)) * .5 + u * .5, pos = gc(PT_FROM, PLACES[0].ll, Math.min(1, e)), dz = clamp((u - .78) / .22, 0, 1);
        return { t: 0, center: pos, zoom: lerp(3.1, 6.4, ease(dz)), pitch: lerp(18, 34, ease(dz)), bearing: 0, fly: { e: Math.min(1, e), pos, u }, arr: 0 };
      }
      const e = ease(u), s = posAt(from);
      return { t: from, center: [lerp(ISLAND[0], s[0], e), lerp(ISLAND[1], s[1], e)], zoom: lerp(ZI, zStop - .3, e), pitch: lerp(14, 52, e), bearing: lerp(0, bearingFor(from), e), arr: 0, intro: e };
    }
    const g = f - FA;
    if (g < FB) {
      const u = g / FB;
      if (moving) {
        const e = ease(u), t = from + (to - from) * e, out = Math.max(0, Math.min(1, Math.sin(Math.PI * u) * 1.8));
        let zoom = lerp(zStop - .3, zStop, u) + (zT - zStop) * out, pitch = 52 - 10 * out;
        const b0 = bearingFor(from), b1 = bearingFor(to); let bearing = b0 + (((b1 - b0 + 540) % 360) - 180) * ease(u);
        if (d === 1) { const k = easeOut(clamp(u / .45, 0, 1)); zoom = lerp(6.4, zoom, k); pitch = lerp(34, pitch, k); bearing = lerp(0, bearing, k); }
        return { t, center: posAt(t), zoom, pitch, bearing, arr: clamp((u - .93) / .07, 0, 1) };
      }
      return { t: to, center: posAt(to), zoom: zStop - .9 + .9 * easeOut(u), pitch: 52 + 4 * u, bearing: bearingFor(to) + 55 * u, arr: clamp((u - .18) / .12, 0, 1) };
    }
    const u = (g - FB) / FC;
    return { t: to, center: posAt(to), zoom: zStop + .22 * easeOut(u), pitch: moving ? 52 : 56, bearing: bearingFor(to) + (moving ? 0 : 55) + 12 * u, arr: 1 };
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

  // ---------- 2D helpers ----------
  function rr(x0, y0, w, h, r) { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); }
  function pill(s, cx, cy, o = {}) {
    const size = o.size || 38, padX = o.padX || 26, hh = size * 1.75;
    x.save(); x.globalAlpha *= o.alpha == null ? 1 : o.alpha; x.font = `${o.weight || 800} ${size}px ${SANS}`; x.letterSpacing = (o.ls || 0) + 'px';
    const tw = x.measureText(s).width, w = tw + padX * 2;
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 22; x.shadowOffsetY = 6; rr(cx - w / 2, cy - hh / 2, w, hh, hh / 2); x.fillStyle = o.bg || '#ffffff'; x.fill();
    x.shadowColor = 'transparent'; x.fillStyle = o.fg || '#101a2c'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(s, cx - tw / 2, cy + size * .04);
    x.restore(); return w;
  }
  function pin(X, Y, r, col) {
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 14; x.shadowOffsetY = 4;
    x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.shadowColor = 'transparent';
    x.beginPath(); x.arc(X, Y, r * .52, 0, Math.PI * 2); x.fillStyle = col; x.fill(); x.restore();
  }

  async function frame(f) {
    const cam = camera(f), flying = !!cam.fly, g0 = f - P.FA, ub = g0 / P.FB;
    moveDir = 1; setProgress(cam.t);
    if (!P.cx) P.cx = [...cam.center]; else { P.cx[0] += (cam.center[0] - P.cx[0]) * .25; P.cx[1] += (cam.center[1] - P.cx[1]) * .25; }
    const driving = P.moving && P.d !== 1 && g0 >= 0 && g0 < P.FB;
    const c = driving ? P.cx : cam.center; if (!driving) P.cx = [...cam.center];
    // vehicle sits slightly below centre; labels/animals get the room above
    const PAD = 150, pk = flying ? 0 : f < P.FA ? cam.intro : P.d === 1 ? easeOut(clamp(ub / .45, 0, 1)) : 1;
    map.jumpTo({ center: c, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: { top: PAD * pk, left: 0, right: 0, bottom: 0 } });
    await waitRender(f);
    x.clearRect(0, 0, W, H);
    const sw = mc.width, sh = mc.height, s = Math.max(W / sw, H / sh);
    x.drawImage(mc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    const sc = W / mc.clientWidth, ox = (W - sw * s) / 2, oy = (H - sh * s) / 2, kx = sw * s / W, ky = sh * s / H;
    const pj = ll => { const p = map.project(ll); return [p.x * sc * kx + ox, p.y * sc * ky + oy]; };

    // subtle vignette (no heavy shades: the map is the star)
    let g = x.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1300); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(1, 'rgba(3,8,20,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createLinearGradient(0, 0, 0, 520); g.addColorStop(0, 'rgba(3,8,20,.7)'); g.addColorStop(1, 'rgba(3,8,20,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 520);
    g = x.createLinearGradient(0, H - 560, 0, H); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(1, 'rgba(3,8,20,.8)'); x.fillStyle = g; x.fillRect(0, H - 560, W, 560);

    // flight path (day 1)
    if (flying || (P.d === 1 && g0 >= 0 && ub < .3)) {
      const uu = flying ? cam.fly.e : 1, fa = flying ? 1 : 1 - ub / .3, N = 80, pts = [];
      for (let i = 0; i <= N * uu; i++) pts.push(pj(gc(PT_FROM, PLACES[0].ll, i / N)));
      if (pts.length > 1) { x.save(); x.globalAlpha = fa; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = 'rgba(255,154,60,.45)'; x.shadowColor = 'rgba(255,154,60,.9)'; x.shadowBlur = 22; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.shadowColor = 'transparent'; x.lineWidth = 6; x.strokeStyle = '#fff1c9'; x.stroke(); x.restore(); }
    }

    // vehicle position / heading ------------------------------------------------
    const pos = flying ? cam.fly.pos : posAt(cam.t), [vx, vy] = pj(pos);
    const kind = flying ? 'plane' : vehicleKind();
    let ahead = null;
    if (flying) ahead = gc(PT_FROM, PLACES[0].ll, Math.min(1, cam.fly.e + .004));
    else if (P.moving && g0 >= 0 && cam.t < P.to - 1e-4) ahead = posAt(Math.min(P.to, cam.t + .012));
    if (ahead && (Math.abs(ahead[0] - pos[0]) + Math.abs(ahead[1] - pos[1]) > 1e-7)) {
      const a = pj(ahead), scr = Math.atan2(a[0] - vx, -(a[1] - vy)) / R;       // screen heading, clockwise from up
      const target = scr + cam.bearing; P.head += ((((target - P.head) + 540) % 360) - 180) * (flying ? .6 : .3);
    }
    const rel = P.head - cam.bearing;

    // pins + labels ---------------------------------------------------------------
    const vscale = flying ? 1 : f < P.FA ? lerp(.3, 1, cam.intro) : 1, VLEN = (flying ? 300 : 205) * vscale;
    const labels = [];
    PLACES.forEach((p, i) => {
      if (p.type === 'air' && i !== P.from && i !== P.to) return;
      const [px, py] = pj(p.ll); if (px < -80 || px > W + 80 || py < -80 || py > H + 80) return;
      const onLeg = i >= P.from && i <= P.to, isEnd = i === P.to, isStart = i === P.from && P.moving;
      if (!onLeg) { x.save(); x.globalAlpha = .55; pin(px, py, 9, '#93a4bd'); x.restore(); return; }
      pin(px, py, isEnd ? 19 : 14, isEnd ? '#ff7a1a' : '#2f7cf6');
      if (flying && i !== 0) return;
      // label rises above the vehicle when the vehicle is on top of the pin
      const dv = Math.hypot(px - vx, py - vy), near = clamp(1 - dv / (VLEN * .9), 0, 1), up = lerp(58, VLEN * .78 + 40, ease(near));
      const big = isEnd && cam.arr > 0 ? lerp(1, 1.28, ease(cam.arr)) : 1;
      const la = (isEnd || isStart) ? 1 : clamp(1 - Math.abs(cam.t - i) * 3, .0, 1) * .95;
      if (isStart && !isEnd) { const e2 = pj(PLACES[P.to].ll); if (Math.hypot(e2[0] - px, e2[1] - py) < 300) return; }
      if (la > .02 && py - up > SAFE_T + 60) labels.push([nameOf(p), clamp(px, 190, W - 190), py - up, { size: (isEnd || isStart ? 40 : 32) * big, alpha: la * clamp((f - 4) / 10, 0, 1) }]);
    });
    if (P.d === 1 && flying) { const a = pj(PT_FROM); if (a[0] > -100 && a[0] < W + 100) { pin(a[0], a[1], 14, '#2f7cf6'); pill('Portugal', a[0], a[1] - 60, { size: 36 }); } const b = pj(PLACES[0].ll); if (cam.fly.u > .35) labels.push(['Sri Lanka', clamp(b[0], 190, W - 190), b[1] - (Math.hypot(b[0] - vx, b[1] - vy) < 300 ? 250 : 62), { size: 40, alpha: clamp((cam.fly.u - .35) / .1, 0, 1) }]); }

    // the 3D vehicle ---------------------------------------------------------------
    const movingNow = flying || (P.moving && g0 >= 0 && ub < 1);
    const alt = flying ? .32 + .03 * Math.sin(f / 9) : 0, bank = flying ? Math.sin(f / 14) * .08 : 0;
    const kk = VLEN / PXU;                                                  // draw scale: 1 scene unit == VLEN px
    let items = null;
    if (kind === 'train') {
      // every unit sits on the track on its own: loco at the head, carriages trailing along the line
      const rp = PLACES[RAIL_I], fr = clamp(cam.t - (RAIL_I - 1), 0, 1), d = fr * rp.len, cp = Math.max(.3, Math.cos(clamp(cam.pitch, 0, 70) * R));
      // local scale (output px per km) measured on the track itself, so spacing is right at any zoom/pitch
      const dA = clamp(d, .6, rp.len), pA = pj(pointAt(rp, dA / rp.len)), pB = pj(pointAt(rp, (dA - .6) / rp.len));
      const pxkm = Math.max(1, Math.hypot(pA[0] - pB[0], pA[1] - pB[1]) / .6), step = VLEN * V.TS * 1.03 / pxkm;
      items = V.units.map((u, i) => {
        const d2 = d - i * step; if (i && d2 <= 0) return null;
        const q = pj(pointAt(rp, clamp(d2 / rp.len, 0, 1))), qa = pj(pointAt(rp, clamp((d2 + step * .35) / rp.len, 0, 1))), qb = pj(pointAt(rp, clamp((d2 - step * .35) / rp.len, 0, 1)));
        const hx = qa[0] - qb[0], hy = qa[1] - qb[1], yaw = (Math.abs(hx) + Math.abs(hy) > .5) ? Math.atan2(hx, hy / cp) : yawOf(rel, cam.pitch);
        return { x: (q[0] - vx) / VLEN, z: (q[1] - vy) / VLEN / cp, yaw };
      });
    }
    const vr = renderVehicle(kind, rel, cam.pitch, alt, bank, items);
    x.drawImage(vr.cv, vx - vr.gx * kk, vy - vr.gy * kk, vr.sz * kk, vr.sz * kk);
    labels.forEach(l => pill(l[0], l[1], l[2], l[3]));

    // animals of the destination pop up on arrival (the app's own list) -------------
    if (P.animals.length && cam.arr > 0 && !flying) {
      if (P.arrF == null) P.arrF = f;
      const [dx, dy] = pj(PLACES[P.to].ll), n = P.animals.length;
      P.animals.forEach((e, i) => {
        const a = f - P.arrF - 6 - i * 6; if (a < 0) return;
        const pop = back(clamp(a / 12, 0, 1)), ang = (i - (n - 1) / 2) * (n > 2 ? .62 : .8), rad = VLEN * .78 + 245;
        const X = clamp(dx + Math.sin(ang) * rad * .95, 100, W - 100), Y = Math.max(SAFE_T + 250, dy - Math.cos(ang) * rad) + Math.sin((f + i * 11) / 10) * 7;
        x.save(); x.translate(X, Y); x.scale(pop, pop); x.font = `118px ${EMO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
        x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 22; x.shadowOffsetY = 10; x.fillText(e, 0, 0); x.restore();
      });
    } else if (cam.arr === 0) P.arrF = null;

    // header + km counter (the only texts besides the pins) -----------------------
    const dt = dateOf(P.d), ha = clamp(f / 6 + .5, 0, 1), hp = back(clamp((f + 4) / 12, 0, 1));
    x.save(); x.translate(W / 2, SAFE_T + 44); x.scale(.85 + .15 * hp, .85 + .15 * hp);
    pill('DIA ' + P.d, 0, 0, { size: 50, weight: 900, padX: 36, bg: '#ff7a1a', fg: '#fff', alpha: ha, ls: 2 }); x.restore();
    x.save(); x.globalAlpha = ha; x.font = `700 32px ${SANS}`; x.letterSpacing = '3px'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 14;
    x.fillText((WDS[dt.getDay()] + ' · ' + P.sd).toUpperCase() + '  ·  SRI LANKA', W / 2 + 1.5, SAFE_T + 134); x.restore();
    if (P.moving && P.d !== 1 && g0 >= 0) {
      const kmNow = Math.round(clamp(kmAt(cam.t) - kmAt(P.from), 0, P.km));
      pill(kmNow + ' km', W / 2, SAFE_B - 50, { size: 44, weight: 800, padX: 34, bg: 'rgba(12,20,36,.82)', fg: '#fff', alpha: clamp(g0 / 10, 0, 1) });
    }
    return C.toDataURL('image/jpeg', 0.9);
  }
  return { plan, frame };
})();
