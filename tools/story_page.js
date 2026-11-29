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
  const NAME = { cmb: 'Aeroporto', cmb2: 'Aeroporto', nanuoya: 'Nanu Oya', ne: 'Nuwara Eliya', yala: 'Yala', mirissa: 'Mirissa', galle: 'Galle', tissa: 'Tissamaharama' };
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
  // day -> the sight to show on arrival: [photo, subject x, subject y (fractions), label, one dry line, glyph]
  // photos and crops were checked one by one; labels name what the photo really shows
  const SCENE = {
    1: [null, 0, 0, '', '', '✈️'],
    2: ['fotos/sigiriya/1.jpg', .49, .5, 'Rocha de Sigiriya', '', 'rock'],
    3: ['fotos/polonnaruwa/2.jpg', .52, .52, 'Buda de Gal Vihara', '', 'stupa'],
    4: ['fotos/dambulla/1.jpg', .52, .4, 'Templo Dourado de Dambulla', '', '🛕'],
    5: ['fotos/kandy/2.jpg', .42, .3, 'Templo do Dente', '', '🛕'],
    6: ['fotos/ella/3.jpg', .35, .45, 'Ponte dos Nove Arcos', '', '🚂'],
    7: ['fotos/ella/2.jpg', .45, .45, "Little Adam's Peak", '', 'bridge'],
    8: [null, 0, 0, '', '', 'stupa'],
    9: ['fotos/animais/leopard/2.jpg', .52, .55, 'Leopardo de Yala', '', '🏄'],
    10: [null, 0, 0, '', '', '🏄'],
    11: ['fotos/mirissa/3.jpg', .45, .45, 'Colina dos Coqueiros', '', '🐋'],
    12: ['fotos/weligama/1.jpg', .68, .48, 'Pescadores em estacas', '', '🎣'],
    13: ['fotos/galle/1.jpg', .49, .45, 'Farol de Galle', '', 'lighthouse'],
    14: ['fotos/colombo/2.jpg', .62, .5, 'Mesquita Vermelha', '', 'skyline'],
    15: [null, 0, 0, '', '', '✈️']
  };
  const imgCache = {}, loadImg = src => imgCache[src] || (imgCache[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  function findCredit(path) { let hit = null; const walk = o => { if (hit || !o || typeof o !== 'object') return; if (o.f === path && o.a) { hit = o; return; } (Array.isArray(o) ? o : Object.values(o)).forEach(walk); }; try { walk(CREDITS); walk(EXTRA); } catch (e) {} return hit; }
  const SNAP = document.createElement('canvas'); SNAP.width = W; SNAP.height = H; let hasSnap = false;
  const FPR = 72, FHOLD = 20, FOFF = 66, LAND = 42, SWAP = 14;   // closing scene: print / plain hold / take-off (day 15)                             // frames of the closing "print" scene (map is frozen under it)
  let P = null, V = null, ready = null, curProj = null;
  const SM = k => 1 - Math.pow(1 - k, window.__STEP || 1);   // per-frame smoothing, corrected when frames are skipped
  // MapLibre's globe projection draws pitched close-ups shifted from map.project(); mercator is exact.
  // So: globe only for the day-1 flight, mercator everywhere else.
  function setProj(t) { if (curProj !== t) { map.setProjection({ type: t }); curProj = t; window.__SLOWONCE = true; } }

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
    const ground = new T.Mesh(new T.PlaneGeometry(16, 16), new T.ShadowMaterial({ opacity: .36 }));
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
    const jeep = norm(await load('/tools/models/suv.glb'));
    const loco = norm(await load('/tools/models/train-diesel-a.glb'));
    // recolour a model's palette texture: fn(h, sat, val) -> [r,g,b] (0..255) or null to keep the pixel
    const recolour = (root, fn) => { const done = new Map();
      root.traverse(o => { if (!o.isMesh || !o.material || !o.material.map) return; const src = o.material.map;
        if (!done.has(src)) { const im = src.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0);
          const d = c2.getImageData(0, 0, cv.width, cv.height), a = d.data;
          for (let i = 0; i < a.length; i += 4) { const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
            let h = 0; if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
            const c = fn(h, sat, mx); if (c) { a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; } }
          c2.putImageData(d, 0, 0); const t = new T.CanvasTexture(cv); t.flipY = src.flipY; t.colorSpace = src.colorSpace; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.magFilter = src.magFilter; t.minFilter = src.minFilter; done.set(src, t); }
        o.material = o.material.clone(); o.material.map = done.get(src); o.material.needsUpdate = true; }); };
    // white tourist van: body paint -> white, pale windows -> dark glass
    recolour(van, (h, sat, v) => (h > 195 && h < 300 && v > .3) ? (sat > .36 ? [255 * (.86 + .14 * v), 255 * (.86 + .14 * v), Math.min(255, 255 * (.86 + .14 * v) + 3)] : (sat > .1 && v > .5 ? [34, 48, 72] : null)) : null);
    // safari jeep: any saturated body paint (not the red/orange/yellow lamps) becomes olive green
    recolour(jeep, (h, sat, v) => (sat > .3 && v > .3 && h > 70) ? [92 * v * 1.25, 122 * v * 1.25, 58 * v * 1.25] : null);
    // loco in the same blue as the carriages (it came orange)
    recolour(loco, (h, sat, v) => (h > 8 && h < 58 && sat > .4 && v > .35) ? [47 * v * 1.2, 107 * v * 1.2, 255 * v * 1.2] : (sat < .22 && v > .42 ? [238 * v * 1.25, 242 * v * 1.25, 248 * v * 1.25] : null));
    { const nose = new T.Mesh(new T.BoxGeometry(.3, .16, .03), new T.MeshStandardMaterial({ color: 0xffc83d, roughness: .5 })); nose.position.set(0, .2, .505); loco.add(nose); }
    // blue passenger carriages (Sri Lanka's hill-country train), modelled here: each one is its own
    // unit so the train bends along the track
    const mkCar = () => {
      const g = new T.Group(), M = (c, r = .6) => new T.MeshStandardMaterial({ color: c, roughness: r });
      const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
      const blue = M(0x2f6bff), white = M(0xffe9a8), glass = M(0x101c30, .25), roof = M(0xeef2f8, .5), dark = M(0x22262d), steel = M(0x5b6470, .4);
      add(new T.BoxGeometry(.3, .25, .92), blue, 0, .245, 0);                                   // body
      add(new T.BoxGeometry(.304, .045, .924), white, 0, .2, 0);                                // waist stripe
      add(new T.BoxGeometry(.306, .016, .926), M(0xffd23f), 0, .168, 0);                         // yellow line
      add(new T.BoxGeometry(.27, .035, .91), roof, 0, .387, 0); add(new T.BoxGeometry(.19, .03, .88), roof, 0, .415, 0);   // stepped roof
      for (let k = 0; k < 6; k++) { const z = -.33 + k * .132; [-1, 1].forEach(sd => add(new T.BoxGeometry(.006, .075, .092), glass, sd * .151, .295, z)); } // windows
      [-.425, .425].forEach(z => [-1, 1].forEach(sd => add(new T.BoxGeometry(.006, .17, .05), white, sd * .151, .235, z)));   // doors
      [-1, 1].forEach(e => add(new T.BoxGeometry(.2, .15, .01), dark, 0, .25, e * .462));       // gangway ends
      add(new T.BoxGeometry(.24, .05, .86), dark, 0, .1, 0);                                    // underframe
      [-.3, .3].forEach(z => { add(new T.BoxGeometry(.25, .05, .19), steel, 0, .06, z); [-.055, .055].forEach(dz => [-1, 1].forEach(sd => add(new T.CylinderGeometry(.04, .04, .02, 14), dark, sd * .125, .04, z + dz, 0, 0, Math.PI / 2))); });
      return g;
    };
    const TS = .46, LS = .58, NCAR = 2, units = [loco]; for (let i = 0; i < NCAR; i++) units.push(mkCar());
    units.forEach((u, i) => { if (i) u.scale.setScalar(TS); else u.scale.set(LS, LS * .92, LS * 1.3); u.visible = false; scene.add(u); });
    // airliner, modelled here: tapered fuselage, cockpit, window line, swept wings with winglets, engines, coloured tail
    const plane = new T.Group();
    {
      const M = (c, r = .42, m = .08) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
      const white = M(0xe8edf3), belly = M(0xc4ccd6), accent = M(0xff6b1a, .5), navy = M(0x15305e, .5), glass = M(0x0d1826, .2, .3), metal = M(0x9aa5b3, .35, .4), dark = M(0x1c232d, .5);
      const add = (geo, mat, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, par = plane) => { const m = new T.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, ry, rz); m.castShadow = true; par.add(m); return m; };
      const prof = [[0, -.5], [.022, -.485], [.045, -.42], [.066, -.3], [.078, -.16], [.08, .22], [.076, .32], [.062, .41], [.04, .465], [.018, .492], [0, .5]].map(q => new T.Vector2(q[0], q[1]));
      add(new T.LatheGeometry(prof, 28), white, 0, 0, 0, Math.PI / 2);                                   // fuselage, nose towards +Z
      add(new T.BoxGeometry(.1, .012, .62), belly, 0, -.066, -.02);                                        // belly fairing
      add(new T.BoxGeometry(.088, .026, .06), glass, 0, .043, .405, -.5);                                  // windscreen
      [-1, 1].forEach(sd => { add(new T.BoxGeometry(.004, .013, .56), glass, sd * .0795, .022, .02); add(new T.BoxGeometry(.004, .011, .7), accent, sd * .08, -.004, -.02); });
      const flat = pts => { const sh = new T.Shape(); pts.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])); sh.closePath(); return sh; };
      [-1, 1].forEach(sd => {
        const g = new T.Group(); g.rotation.z = sd * .075; plane.add(g);                                     // dihedral
        add(new T.ExtrudeGeometry(flat([[sd * .05, .12], [sd * .54, -.13], [sd * .54, -.2], [sd * .05, -.1]]), { depth: .02, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2 }), white, 0, -.012, 0, Math.PI / 2, 0, 0, g);
        add(new T.BoxGeometry(.012, .075, .07), accent, sd * .545, .02, -.185, .25, 0, 0, g);              // winglet
        add(new T.CylinderGeometry(.04, .034, .17, 20), metal, sd * .2, -.075, .045, Math.PI / 2, 0, 0, g); // engine
        add(new T.CylinderGeometry(.033, .033, .012, 20), dark, sd * .2, -.075, .132, Math.PI / 2, 0, 0, g);
        add(new T.BoxGeometry(.012, .04, .09), white, sd * .2, -.04, .03, 0, 0, 0, g);                      // pylon
        add(new T.ExtrudeGeometry(flat([[sd * .03, .04], [sd * .23, -.07], [sd * .23, -.115], [sd * .03, -.055]]), { depth: .012, bevelEnabled: false }), white, 0, .03, -.39, Math.PI / 2);
      });
      add(new T.ExtrudeGeometry(flat([[-.27, .06], [-.43, .27], [-.5, .27], [-.47, .06]]), { depth: .016, bevelEnabled: false }), accent, .008, 0, 0, 0, -Math.PI / 2);   // fin
      add(new T.ExtrudeGeometry(flat([[-.3, .06], [-.35, .125], [-.47, .125], [-.47, .06]]), { depth: .0165, bevelEnabled: false }), navy, .0083, 0, 0, 0, -Math.PI / 2);
      plane.scale.setScalar(1.3);
    }
    const holder = new T.Group(); scene.add(holder);
    const kinds = { car: van, plane, jeep }; Object.values(kinds).forEach(o => { o.visible = false; holder.add(o); });
    van.scale.y = .9;
    return { T, renderer, scene, cam, holder, kinds, van, units, TS, LS: LS * 1.3 };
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
    const yi = PLACES.findIndex(q => q.id === 'yala'), safari = (yi > from && yi < to) ? yi : null;      // safari day: jeep to the park, a loop inside, then the van again
    const FA = d === 1 ? 112 : 30, FB = d === 1 ? LAND + SWAP + 70 : safari != null ? 222 : moving ? 138 : 96, FC = 28;     // same travel time every day => same calm pace
    const animals = (ANIM[PLACES[to].id] || []).map(a => a[0]);
    P = { d, sd, from, to, km, moving, safari, FA, FB, FC, FPs: FA + FB + FC, total: FA + FB + FC + (SCENE[d][0] ? FPR : d === 15 ? FOFF : FHOLD), animals, zT: clamp(11.9 - 0.95 * Math.log2(Math.max(km, 4) / 5), 8.5, 10.6), cx: null, head: bearingFor(from) + 40, lastT: null };
    exitCity(true); closeCard(); token++; map.stop(); setProj('mercator');
    // end framing: the whole leg of the day
    if (moving) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const acc = q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); };
      acc(PLACES[from].ll); for (let i = from + 1; i <= to; i++) (PLACES[i].coords || [PLACES[i].ll]).forEach(acc);
      // fit by hand (mercator): leg inside 350 x 370 CSS px, between the header and the km pill
      const my = la => Math.log(Math.tan(Math.PI / 4 + la * R / 2)), dxw = Math.max(1e-6, (x1 - x0) / 360), dyw = Math.max(1e-6, (my(y1) - my(y0)) / (2 * Math.PI));
      const z = Math.log2(Math.min(350 / (dxw * 512), 370 / (dyw * 512))), cy = (2 * Math.atan(Math.exp((my(y0) + my(y1)) / 2)) - Math.PI / 2) / R;
      // drive close behind the vehicle (leg >= ~1400 px long on screen); pull back to the whole leg only at the end
      const pxkm = zz => Math.pow(2, zz) * 512 / (40075 * Math.cos(PLACES[to].ll[1] * R)) * 2;      // output px per km
      // one travel zoom per day, chosen so the route is ~2100 px long on screen: the same screen speed every day
      P.zD = clamp(Math.log2(2100 / (km * pxkm(0))), 9.6, 12.2); P.fit = { center: [(x0 + x1) / 2, cy], zoom: Math.min(z, P.zD - .5) };
      P.vDrive = clamp(.18 * km * pxkm(P.zD), 80, 138); P.vEnd = clamp(.18 * km * pxkm(P.fit.zoom), 88, 108); }
    else { P.zD = Math.min(stopZoom(PLACES[to]), 11.6); P.vDrive = P.vEnd = 125; }
    { const sc = SCENE[d]; hasSnap = false; P.photo = sc[0] ? await loadImg(sc[0]) : null; P.sc = sc; const cr = findCredit(sc[0]); P.credit = cr ? 'Foto: ' + cr.a.replace(/\s*\(.*$/, '') + ' · ' + cr.l : ''; }
    // today's leg is the bright line; earlier days are a thin, dim one
    if (!map.getSource('sttoday')) {
      map.addSource('sttoday', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [PLACES[0].ll, PLACES[0].ll] } } });
      map.addLayer({ id: 'sttoday-glow', type: 'line', source: 'sttoday', paint: { 'line-color': '#ff7a1a', 'line-width': 11, 'line-blur': 6, 'line-opacity': .4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, 'rail-core');
      map.addLayer({ id: 'sttoday-core', type: 'line', source: 'sttoday', paint: { 'line-color': '#ff7a1a', 'line-width': 3.8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, 'rail-core');
      map.setPaintProperty('rail-core', 'line-color', '#3ba7ff'); map.setPaintProperty('rail-core', 'line-width', 4.2); map.setPaintProperty('rail-ties', 'line-width', 4.2);
      map.setPaintProperty('done-glow', 'line-opacity', 0); map.setPaintProperty('done-core', 'line-color', '#ffffff'); map.setPaintProperty('done-core', 'line-opacity', .38); map.setPaintProperty('done-core', 'line-width', 1.6);
    }
    P.n0 = trailAt(from).length; const railToday = from < RAIL_I && to >= RAIL_I;
    map.setPaintProperty('rail-core', 'line-opacity', railToday ? 1 : .3); map.setPaintProperty('rail-ties', 'line-opacity', railToday ? 1 : .3);
    try { map.setPaintProperty('sat', 'raster-brightness-min', window.__MAPSOFT ? .22 : .17); map.setPaintProperty('sat', 'raster-saturation', window.__MAPSOFT ? .05 : .48); map.setPaintProperty('sat', 'raster-contrast', window.__MAPSOFT ? -.08 : .2); map.setPaintProperty('all-line', 'line-opacity', .35); } catch (e) {}
    return { total: P.total, from, to, km: Math.round(km), FA, FB, FC, FPs: P.FPs, FPR, moving, fly: d === 1, print: !!SCENE[d][0], takeoff: d === 15 };
  }

  function camera(f) {
    const { from, to, moving, zT, d, FA, FB, FC } = P;
    const zStop = moving ? P.zD : Math.min(stopZoom(PLACES[to]), 11.8);
    if (f < FA) {
      const u = f / FA;
      if (d === 1) {
        const e = ease(clamp(u * 1.02, 0, 1)) * .8 + u * .2, pos = gc(PT_FROM, PLACES[0].ll, Math.min(1, e)), dz = clamp((u - .78) / .22, 0, 1);
        return { t: 0, center: pos, zoom: lerp(3.1, 7.2, ease(dz)), pitch: lerp(18, 34, ease(dz)), bearing: 0, fly: { e: Math.min(1, e), pos, u }, arr: 0 };
      }
      const e = ease(u), s = posAt(from);
      return { t: from, center: [lerp(ISLAND[0], s[0], e), lerp(ISLAND[1], s[1], e)], zoom: lerp(ZI, zStop - (moving ? 0 : .3), e), pitch: lerp(14, moving ? 52 : 46, e), bearing: lerp(0, bearingFor(to), e), arr: 0, intro: e };
    }
    const g = f - FA;
    if (g < FB) {
      const u = g / FB;
      if (moving) {
        // one calm, continuous move: constant speed measured in km (not in stops), with a short soft start and stop
        const A = .1, B = .16, N = 1 - A / 2 - B / 2, trap = w => clamp(w < A ? (w * w / (2 * A)) / N : w <= 1 - B ? (A / 2 + (w - A)) / N : (N - (1 - w) * (1 - w) / (2 * B)) / N, 0, 1);
        const along = (i0, i1, fr) => { let tot = 0; for (let i = i0; i < i1; i++) tot += PLACES[i + 1].km || 0; let kmT = fr * tot; for (let i = i0; i < i1; i++) { const seg = PLACES[i + 1].km || 0; if (kmT <= seg || i === i1 - 1) return i + (seg > 0 ? clamp(kmT / seg, 0, 1) : 1); kmT -= seg; } return i1; };
        let zoom = zStop, pitch = 52, bearing = bearingFor(to);       // no zoom or bearing change while travelling
        if (d === 1) {   // the plane comes in to land at the airport, hands over to the van, and the van drives off
          if (g < LAND) { const w = g / LAND, e = ease(w); return { t: 0, center: PLACES[0].ll, zoom: lerp(7.2, zoom, e), pitch: lerp(34, pitch, e), bearing: lerp(0, bearing, e), arr: 0, land: w }; }
          if (g < LAND + SWAP) return { t: 0, center: PLACES[0].ll, zoom, pitch, bearing, arr: 0, swap: (g - LAND) / SWAP };
          const u2 = (g - LAND - SWAP) / (FB - LAND - SWAP), t1 = along(from, to, trap(u2));
          return { t: t1, center: posAt(t1), zoom, pitch, bearing, arr: clamp((u2 - .93) / .07, 0, 1) };
        }
        if (P.safari != null) {   // jeep to the park, a slow loop inside it (camera closer), then the van carries on
          const S = P.safari, U1 = .25, U2 = .56, ZS = 1.5;
          if (u < U1) { const w = u / U1, t1 = along(from, S, trap(w)); return { t: t1, center: posAt(t1), zoom: zoom + ZS * ease(clamp((w - .55) / .45, 0, 1)), pitch, bearing, arr: 0, jeep: true }; }
          if (u < U2) return { t: S, center: PLACES[S].ll, zoom: zoom + ZS, pitch, bearing, arr: 0, jeep: true, loop: (u - U1) / (U2 - U1) };
          const w = (u - U2) / (1 - U2), t3 = along(S, to, trap(w));
          return { t: t3, center: posAt(t3), zoom: zoom + ZS * (1 - ease(clamp(w / .2, 0, 1))), pitch, bearing, arr: clamp((u - .95) / .05, 0, 1), after: w };
        }
        const t = along(from, to, trap(u));
        return { t, center: posAt(t), zoom, pitch, bearing, arr: clamp((u - .93) / .07, 0, 1) };
      }
      return { t: to, center: posAt(to), zoom: zStop - .3 + .45 * u, pitch: 46 + 3 * u, bearing: bearingFor(to) + 20 * u, arr: clamp((u - .55) / .12, 0, 1) };
    }
    const u = clamp((g - FB) / FC, 0, 1);
    if (moving && P.fit) { // pull back to show the whole leg
      const e = ease(u), c0 = posAt(to), b1 = bearingFor(to);
      return { t: to, center: [lerp(c0[0], P.fit.center[0], e), lerp(c0[1], P.fit.center[1], e)], zoom: lerp(zStop, P.fit.zoom, e), pitch: lerp(52, 40, e), bearing: b1 * (1 - e), arr: 1, padTop: lerp(65, 70, e), fitE: e };
    }
    return { t: to, center: posAt(to), zoom: zStop + .15 + .1 * easeOut(u), pitch: 49, bearing: bearingFor(to) + (moving ? 0 : 20) + 5 * u, arr: 1 };
  }

  function waitIdle() {
    return new Promise(r => { let done = false; const fin = () => { if (done) return; done = true; clearTimeout(to); r(); }; const to = setTimeout(fin, 8000); map.once('idle', fin); map.triggerRepaint(); });
  }
  function waitRender(f) {
    if (window.__SLOW || window.__SLOWONCE || f < 2) return (window.__SLOWONCE = false, waitIdle()).then(() => new Promise(r => { const t0 = performance.now(); const ck = () => (map.areTilesLoaded() || performance.now() - t0 > 12000) ? waitIdle().then(r) : setTimeout(ck, 150); ck(); }));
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
    if (o.clamp) cx = clamp(cx, 48 + w / 2, W - 48 - w / 2);
    if (o.only === 'pill') o = Object.assign({}, o, { stem: null });
    if (o.stem) { x.save(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineCap = 'round'; x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 6; x.beginPath(); x.moveTo(o.stem[0], o.stem[1]); x.lineTo(clamp(o.stem[0], cx - w / 2 + 20, cx + w / 2 - 20), o.stem[1] < cy ? cy - hh / 2 + 2 : cy + hh / 2 - 2); x.stroke(); x.restore(); }
    if (o.only === 'stem') { x.restore(); return w; }
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 22; x.shadowOffsetY = 6; rr(cx - w / 2, cy - hh / 2, w, hh, hh / 2); x.fillStyle = o.bg || '#ffffff'; x.fill();
    x.shadowColor = 'transparent'; x.fillStyle = o.fg || '#101a2c'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(s, cx - tw / 2, cy + size * .04);
    x.restore(); return w;
  }
  function pin(X, Y, r, col) {
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 14; x.shadowOffsetY = 4;
    x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.shadowColor = 'transparent';
    x.beginPath(); x.arc(X, Y, r * .52, 0, Math.PI * 2); x.fillStyle = col; x.fill(); x.restore();
  }

  async function mapFrame(f) {
    const cam = camera(f), flying = !!cam.fly, landing = cam.land != null, g0 = f - P.FA, ub = g0 / P.FB;
    setProj(flying && cam.zoom < 5.6 ? 'globe' : 'mercator');
    { const sat = flying ? (window.__MAPSOFT ? 0 : .2) : (window.__MAPSOFT ? .05 : .48); if (P.sat !== sat) { P.sat = sat; try { map.setPaintProperty('sat', 'raster-saturation', sat); } catch (e) {} } }
    moveDir = 1; setProgress(cam.t);
    { const tr = trailAt(cam.t).slice(Math.max(0, P.n0 - 1)); map.getSource('sttoday').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: tr.length > 1 ? tr : [posAt(cam.t), posAt(cam.t)] } }); }
    if (!P.cx) P.cx = [...cam.center]; else { P.cx[0] += (cam.center[0] - P.cx[0]) * SM(.25); P.cx[1] += (cam.center[1] - P.cx[1]) * SM(.25); }
    const driving = P.moving && P.d !== 1 && g0 >= 0 && g0 < P.FB;
    const c = driving ? P.cx : cam.center; if (!driving) P.cx = [...cam.center];
    // vehicle sits slightly below centre; labels/animals get the room above
    const PAD = 65, pk = flying ? 0 : f < P.FA ? cam.intro : P.d === 1 ? (landing ? ease(cam.land) : 1) : 1;
    map.jumpTo({ center: c, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: { top: cam.padTop != null ? cam.padTop : PAD * pk, left: 0, right: 0, bottom: 0 } });
    await waitRender(f);
    x.clearRect(0, 0, W, H);
    const sw = mc.width, sh = mc.height, s = Math.max(W / sw, H / sh);
    x.drawImage(mc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    const sc = W / mc.clientWidth, ox = (W - sw * s) / 2, oy = (H - sh * s) / 2, kx = sw * s / W, ky = sh * s / H;
    const dprx = sw / mc.clientWidth, dpry = sh / mc.clientHeight;
    const pj = ll => { const p = map.project(ll); return [p.x * dprx * s + ox, p.y * dpry * s + oy]; };   // CSS px -> canvas px -> cover-fit

    // subtle vignette (no heavy shades: the map is the star)
    let g = x.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1300); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(1, 'rgba(3,8,20,.22)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createLinearGradient(0, 0, 0, 600); g.addColorStop(0, 'rgba(4,18,12,.68)'); g.addColorStop(1, 'rgba(3,8,20,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 600);
    g = x.createLinearGradient(0, H - 300, 0, H); g.addColorStop(0, 'rgba(3,8,20,0)'); g.addColorStop(1, 'rgba(3,8,20,.4)'); x.fillStyle = g; x.fillRect(0, H - 300, W, 300);

    // flight path (day 1)
    if (flying || landing) {
      const uu = flying ? cam.fly.e : 1, fa = flying ? 1 : 1 - ease(cam.land), N = 80, pts = [];
      for (let i = 0; i <= N * uu; i++) pts.push(pj(gc(PT_FROM, PLACES[0].ll, i / N)));
      if (pts.length > 1) { x.save(); x.globalAlpha = fa; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = 'rgba(255,154,60,.45)'; x.shadowColor = 'rgba(255,154,60,.9)'; x.shadowBlur = 22; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.shadowColor = 'transparent'; x.lineWidth = 6; x.strokeStyle = '#fff1c9'; x.stroke(); x.restore(); }
    }

    // vehicle position / heading ------------------------------------------------
    const loopAt = ph => { const b = PLACES[P.safari].ll, a = 2 * Math.PI * clamp(ph, 0, 1); return [b[0] + .034 * (1 - Math.cos(a)), b[1] + .027 * Math.sin(a)]; };
    const pos = flying ? cam.fly.pos : cam.loop != null ? loopAt(cam.loop) : posAt(cam.t); let [vx, vy] = pj(pos);
    const kind = (flying || landing) ? 'plane' : cam.jeep ? 'jeep' : (P.moving ? vehicleKind() : 'car');   // on a no-travel day the van is parked, never the train
    let a0 = null, a1 = null;
    if (flying) { a0 = pos; a1 = gc(PT_FROM, PLACES[0].ll, Math.min(1, cam.fly.e + .004)); }
    else if (P.moving && g0 >= 0) {   // tangent over a window measured on screen (>= 45 px each way): matches what the eye sees at any zoom
      const here = pj(pos), far = dir => { let q = pos; for (let k = 1; k <= 40; k++) { const tt = clamp(cam.t + dir * k * .008, P.from, P.to); q = posAt(tt); const s2 = pj(q); if (Math.hypot(s2[0] - here[0], s2[1] - here[1]) >= 45 || tt === P.from || tt === P.to) break; } return q; };
      a0 = far(-1); a1 = far(1);
      if (cam.loop != null) { a0 = loopAt(cam.loop - .03); a1 = loopAt(cam.loop + .03); }
    }
    if (a0 && (Math.abs(a1[0] - a0[0]) + Math.abs(a1[1] - a0[1]) > 1e-7)) {
      const q0 = pj(a0), q1 = pj(a1), scr = Math.atan2(q1[0] - q0[0], -(q1[1] - q0[1])) / R;   // screen heading, clockwise from up
      const target = scr + cam.bearing; P.head += ((((target - P.head) + 540) % 360) - 180) * SM(flying ? .6 : .3);
    }
    let rel = P.head - cam.bearing;
    if (landing) {   // final approach: the plane slides in along its flight line and settles on the airport
      const pA = pj(gc(PT_FROM, PLACES[0].ll, .985)), pB = pj(PLACES[0].ll), dn = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]) || 1, dx = (pB[0] - pA[0]) / dn, dy = (pB[1] - pA[1]) / dn, e = easeOut(cam.land);
      vx = pB[0] - dx * (1 - e) * 360; vy = pB[1] - dy * (1 - e) * 360; rel = Math.atan2(dx, -dy) / R;
    }

    // pins + labels ---------------------------------------------------------------
    const vscale = flying ? 1 : f < P.FA ? lerp(.3, 1, cam.intro) : 1, vbase = lerp(P.vDrive, P.vEnd, cam.fitE || 0), VLEN = (flying ? 250 : landing ? lerp(250, 118, easeOut(cam.land)) : kind === 'train' ? lerp(165, 96, cam.fitE || 0) : vbase) * vscale;
    const labels = [];
    PLACES.forEach((p, i) => {
      if (p.type === 'air' && i !== P.from && i !== P.to) return;
      const [px, py] = pj(p.ll); if (px < -80 || px > W + 80 || py < -80 || py > H + 80) return;
      const onLeg = i >= P.from && i <= P.to, isEnd = i === P.to, isStart = i === P.from && P.moving;
      if (!onLeg) { if (!flying) { x.save(); x.globalAlpha = .55; pin(px, py, 9, '#93a4bd'); x.restore(); } return; }
      const nxp = (!isEnd && !isStart && i + 1 < P.to) ? pj(PLACES[i + 1].ll) : null, twin = nxp && Math.hypot(nxp[0] - px, nxp[1] - py) < 130;
      if ((Math.hypot(px - vx, py - vy) > 70 || f < P.FA || !P.moving) && !(twin && (cam.fitE || 0) > .3)) pin(px, py, isEnd ? 19 : 14, isEnd ? '#ff7a1a' : '#2f7cf6');
      if (flying && i !== 0) return;
      if (landing && cam.land < .6) return;       // keep the approach clean
      // label sits just above its pin (with a stem); it rises above the vehicle while the vehicle is on the pin
      const dv = Math.hypot(px - vx, py - vy), near = clamp(1 - dv / 200, 0, 1), up = lerp(62, 150, ease(near));
      const big = isEnd && cam.arr > 0 ? lerp(1, 1.22, ease(cam.arr)) : 1, fe = cam.fitE || 0;
      if (isEnd) P.destLabel = [clamp(px, 190, W - 190), py - up];
      if (isEnd || isStart) {
        if (isStart && !isEnd) { const e2 = pj(PLACES[P.to].ll); if (Math.hypot(e2[0] - px, e2[1] - py) < 240) return; }
        // put the label on the side away from the route, so it never covers the line
        const ref = pj(posAt(isEnd ? Math.max(P.from, P.to - .06) : Math.min(P.to, P.from + .06))), rx = ref[0] - px, ry = ref[1] - py, rn = Math.hypot(rx, ry) || 1;
        let ax = -rx / rn, ay = -ry / rn; const dist = lerp(118, VLEN * .78 + 128, ease(near)); let lx = px + ax * dist * 1.15, ly = py + (Math.abs(ay) < .35 ? -.78 : ay) * dist * .9;
        if (isEnd) P.destLabel = [clamp(lx, 190, W - 190), ly, ly > py];
        if (ly > SAFE_B - 175 && Math.abs(lx - W / 2) < 330) ly = py - dist * .9;   // never under the km pill
        if (isEnd) P.destLabel = [clamp(lx, 190, W - 190), ly, ly > py];
        if (ly > 470) labels.push([nameOf(p), lx, ly, { size: 33 * big, alpha: clamp((f - 4) / 10, 0, 1), clamp: true, stem: [px, py] }]);
        return;
      }
    });
    if (P.d === 1 && flying) { const a = pj(PT_FROM); if (a[0] > -100 && a[0] < W + 100) { pin(a[0], a[1], 14, '#2f7cf6'); pill('Portugal', a[0] - 150, a[1] + 120, { size: 36, clamp: true, stem: [a[0], a[1]] }); } const b = pj(PLACES[0].ll); if (cam.fly.u > .35) labels.push(['Sri Lanka', b[0], b[1] - (Math.hypot(b[0] - vx, b[1] - vy) < 300 ? 250 : 62), { size: 40, alpha: cam.fly.u > .42 ? 1 : 0, clamp: true }]); }

    labels.forEach(l => { if (l[3].stem) pill(l[0], l[1], l[2], Object.assign({}, l[3], { only: 'stem' })); });   // leader lines go under the vehicle
    if (cam.arr > 0 && P.arrF == null) P.arrF = f; else if (cam.arr === 0) P.arrF = null;
    P.endPt = pj(PLACES[P.to].ll);

    // the 3D vehicle ---------------------------------------------------------------
    const movingNow = flying || (P.moving && g0 >= 0 && ub < 1);
    const alt = flying ? .32 + .03 * Math.sin(f / 9) : landing ? lerp(.32, .015, easeOut(cam.land)) : 0, bank = flying ? Math.sin(f / 14) * .08 : 0;
    const kk = VLEN / PXU;                                                  // draw scale: 1 scene unit == VLEN px
    let items = null;
    if (kind === 'train') {
      // every unit sits on the track on its own: loco at the head, carriages trailing along the line
      const rp = PLACES[RAIL_I], fr = clamp(cam.t - (RAIL_I - 1), 0, 1), d = fr * rp.len, cp = Math.max(.3, Math.cos(clamp(cam.pitch, 0, 70) * R));
      // local scale (output px per km) measured on the track itself, so spacing is right at any zoom/pitch
      const dA = clamp(d, .6, rp.len), pA = pj(pointAt(rp, dA / rp.len)), pB = pj(pointAt(rp, (dA - .6) / rp.len));
      const pxkm = Math.max(1, Math.hypot(pA[0] - pB[0], pA[1] - pB[1]) / .6), step = VLEN * V.TS * 1.0 / pxkm;
      // chain: each unit hangs behind the previous one; its direction follows the track but may bend at most
      // 26 degrees against the unit in front, so the train stays a train even on a coarse or zoomed-out line
      const lens = V.units.map((u, i) => VLEN * (i ? V.TS * .96 : V.LS) + 5), dirAt = dd => { const qa = pj(pointAt(rp, clamp((dd + step * .8) / rp.len, 0, 1))), qb = pj(pointAt(rp, clamp((dd - step * .8) / rp.len, 0, 1))); const hx = qa[0] - qb[0], hy = qa[1] - qb[1], n = Math.hypot(hx, hy); return n > .5 ? [hx / n, hy / n] : null; };
      const a0r = rel * R; let pd = dirAt(d) || [Math.sin(a0r), -Math.cos(a0r)], px0 = vx, py0 = vy; items = [];
      const wch = cam.fitE || 0; let back = 0;                    // 0 = each unit on the track, 1 = chained (overview)
      V.units.forEach((u, i) => {
        if (i === 0) { items.push({ x: 0, z: 0, yaw: Math.atan2(pd[0], pd[1] / cp) }); return; }
        const Lk = (lens[i - 1] + lens[i]) / 2; back += Lk; const d2 = d - back / pxkm; if (d2 <= 0) { items.push(null); return; }
        // chained candidate (bends at most ~20 degrees against the unit in front)
        let nd = dirAt(d2) || pd; const cross = pd[0] * nd[1] - pd[1] * nd[0], dot = pd[0] * nd[0] + pd[1] * nd[1], ang = clamp(Math.atan2(cross, dot), -.34, .34);
        nd = [pd[0] * Math.cos(ang) - pd[1] * Math.sin(ang), pd[0] * Math.sin(ang) + pd[1] * Math.cos(ang)];
        px0 -= (pd[0] + nd[0]) * Lk / 2; py0 -= (pd[1] + nd[1]) * Lk / 2;
        // on-track candidate: the chord between the unit's two ends on the line
        const hk = lens[i] * .42 / pxkm, qa = pj(pointAt(rp, clamp((d2 + hk) / rp.len, 0, 1))), qb = pj(pointAt(rp, clamp((d2 - hk) / rp.len, 0, 1)));
        let tx = (qa[0] + qb[0]) / 2, ty = (qa[1] + qb[1]) / 2, tdx = qa[0] - qb[0], tdy = qa[1] - qb[1]; const tn = Math.hypot(tdx, tdy);
        if (tn < .5) { tdx = nd[0]; tdy = nd[1]; } else { tdx /= tn; tdy /= tn; }
        const X = lerp(tx, px0, wch), Y = lerp(ty, py0, wch); let hx = lerp(tdx, nd[0], wch), hy = lerp(tdy, nd[1], wch); const hn = Math.hypot(hx, hy) || 1; hx /= hn; hy /= hn;
        px0 = X; py0 = Y; pd = [hx, hy];
        items.push({ x: (X - vx) / VLEN, z: (Y - vy) / VLEN / cp, yaw: Math.atan2(hx, hy / cp) });
      });
    }
    if (cam.swap != null) {   // touchdown: a ring on the airport, the plane shrinks away and the van pops up in its place
      const sw = cam.swap, ring = easeOut(sw);
      x.save(); x.beginPath(); x.ellipse(vx, vy, lerp(20, 150, ring), lerp(20, 150, ring) * .7, 0, 0, Math.PI * 2); x.strokeStyle = `rgba(255,107,26,${.9 * (1 - sw)})`; x.lineWidth = 6; x.stroke(); x.restore();
      const pA = pj(gc(PT_FROM, PLACES[0].ll, .985)), pr = Math.atan2(vx - pA[0], -(vy - pA[1])) / R, k1 = (118 / PXU) * (1 - ease(clamp(sw / .6, 0, 1)));
      if (k1 > .01) { const v1 = renderVehicle('plane', pr, cam.pitch, .015, 0, null); x.drawImage(v1.cv, vx - v1.gx * k1, vy - v1.gy * k1, v1.sz * k1, v1.sz * k1); }
      const k2 = kk * back(clamp((sw - .3) / .7, 0, 1));
      if (k2 > .01) { const v2 = renderVehicle('car', rel, cam.pitch, 0, 0, null); x.drawImage(v2.cv, vx - v2.gx * k2, vy - v2.gy * k2, v2.sz * k2, v2.sz * k2); }
    } else if (flying || P.moving) { const vr = renderVehicle(kind, rel, cam.pitch, alt, bank, items); x.drawImage(vr.cv, vx - vr.gx * kk, vy - vr.gy * kk, vr.sz * kk, vr.sz * kk); }
    labels.forEach(l => pill(l[0], l[1], l[2], Object.assign({}, l[3], { only: 'pill' })));

    // safari: the animals show up around the loop while the jeep is in the park
    if (P.safari != null && (cam.loop != null || (cam.after != null && cam.after < .22))) {
      const b = PLACES[P.safari].ll, ph = cam.loop != null ? cam.loop : 1, fade = cam.after != null ? 1 - cam.after / .22 : 1;
      { x.save(); x.globalAlpha = fade; x.setLineDash([4, 16]); x.lineCap = 'round'; x.lineWidth = 6; x.strokeStyle = '#ffe9a8'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 8; x.beginPath();
        for (let k = 0; k <= 40; k++) { const q = pj(loopAt(ph * k / 40)); k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke(); x.restore(); }   // the jeep's track in the park
      [['🐆', .058, .05, .12], ['🐘', .085, -.03, .4], ['🐊', .01, -.055, .66]].forEach(([g, dx, dy, at]) => {
        if (ph < at) return; const q = pj([b[0] + dx, b[1] + dy]), k = back(clamp((ph - at) / .09, 0, 1)) * .82;
        x.save(); x.globalAlpha = fade; x.translate(q[0], q[1]); x.scale(k, k); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 20; x.shadowOffsetY = 8;
        x.fillStyle = '#ff6b1a'; x.beginPath(); x.arc(0, 0, 54, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent'; x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); glyph(g); x.restore();
      });
    }
    // the sight of the day pops up as a pin when we arrive
    if (P.arrF != null && !flying) {
      const q = pj(PLACES[P.to].ll), a = f - P.arrF, pop = back(clamp(a / 12, 0, 1)), L = P.destLabel;
      // the pin sits next to the destination label (never on top of it), pointing at the place
      const gx = L ? clamp(L[0], 90, W - 90) : q[0], gy = L ? L[1] + (L[2] ? 118 : -128) : q[1] - 150;
      x.save(); x.translate(gx, gy); x.scale(pop, pop);
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 22; x.shadowOffsetY = 8;
      x.fillStyle = '#ff6b1a'; x.beginPath(); x.arc(0, 0, 54, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent'; x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke();
      glyph(P.sc[5]); x.restore();
    }

    // header + km counter (the only texts besides the pins) -----------------------
    const dt = dateOf(P.d), ha = clamp(f / 6 + .5, 0, 1), hp = back(clamp((f + 4) / 12, 0, 1));
    x.save(); x.globalAlpha = ha; x.textAlign = 'center'; x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 12;
    x.font = `800 46px ${SANS}`; x.letterSpacing = '5px'; x.fillText('DIA ' + P.d, W / 2 + 2.5, SAFE_T + 52);
    x.font = `600 26px ${SANS}`; x.letterSpacing = '3px'; x.fillStyle = 'rgba(255,255,255,.86)'; x.fillText((WDS[dt.getDay()] + ' · ' + P.sd).toUpperCase(), W / 2 + 1.5, SAFE_T + 94); x.restore();
  }

  // white glyphs (drawn at the origin, to sit inside a 54 px disc)
  const glyphCache = {};
  function glyph(g) {
    x.save(); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.lineCap = 'round';
    if (g === 'rock') { x.beginPath(); x.moveTo(-34, 24); x.lineTo(-26, -6); x.lineTo(-20, -18); x.lineTo(18, -22); x.lineTo(26, -8); x.lineTo(34, 24); x.closePath(); x.fill(); x.fillRect(-38, 24, 76, 6); }
    else if (g === 'stupa') { x.beginPath(); x.arc(0, 12, 26, Math.PI, 0); x.closePath(); x.fill(); x.fillRect(-32, 12, 64, 8); x.fillRect(-36, 20, 72, 7); x.fillRect(-9, -22, 18, 10); x.beginPath(); x.moveTo(-6, -22); x.lineTo(0, -40); x.lineTo(6, -22); x.closePath(); x.fill(); }
    else if (g === 'bridge') { x.fillRect(-38, -16, 76, 9); x.beginPath(); x.rect(-38, -7, 76, 34); [-25, 0, 25].forEach(cx => { x.moveTo(cx + 9, 27); x.lineTo(cx + 9, 6); x.arc(cx, 6, 9, 0, Math.PI, true); x.lineTo(cx - 9, 27); x.closePath(); }); x.fill('evenodd'); }
    else if (g === 'lighthouse') { x.beginPath(); x.moveTo(-12, 28); x.lineTo(-7, -12); x.lineTo(7, -12); x.lineTo(12, 28); x.closePath(); x.fill(); x.fillRect(-11, -24, 22, 12); x.beginPath(); x.moveTo(-9, -24); x.lineTo(0, -36); x.lineTo(9, -24); x.closePath(); x.fill(); x.fillRect(-24, 28, 48, 6); x.lineWidth = 4; x.beginPath(); x.moveTo(14, -18); x.lineTo(34, -26); x.moveTo(14, -18); x.lineTo(34, -10); x.moveTo(-14, -18); x.lineTo(-34, -26); x.moveTo(-14, -18); x.lineTo(-34, -10); x.stroke(); }
    else if (g === 'skyline') { x.fillRect(-32, -4, 16, 30); x.fillRect(-12, -26, 18, 52); x.fillRect(10, -12, 20, 38); x.fillRect(-38, 26, 76, 5); }
    else {   // an emoji turned into a flat white silhouette
      let c = glyphCache[g];
      if (!c) { c = glyphCache[g] = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'); k.font = `84px ${EMO}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(g, 64, 68); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, 128, 128); }
      x.drawImage(c, -42, -42, 84, 84);
    }
    x.restore();
  }

  // closing scene: a photo "print" of the day's sight lands on the frozen map, with blank prints behind it
  // (the pile the travellers' own photos continue), then one dry line and the hand-off
  function printFrame(v) {
    const sc = P.sc, im = P.photo, PW = 700, PH = 875, B = 16, CAP = 124, CW = PW + 2 * B, CH = PH + B + CAP, cx = W / 2, cy = 968;
    x.clearRect(0, 0, W, H); x.drawImage(SNAP, 0, 0);
    if (!im) {
      if (P.d === 15) {   // last day: the plane takes off from the airport and leaves the frame
        const u = clamp(v / (FOFF - 6), 0, 1), e = u * u, q = P.endPt || [W / 2, H / 2], px = q[0] + e * 520, py = q[1] - e * 1500;
        const vr = renderVehicle('plane', 19, lerp(40, 55, e), .05 + .5 * e, -.1 * e, null), kk = lerp(125, 290, e) / PXU;
        x.drawImage(vr.cv, px - vr.gx * kk, py - vr.gy * kk, vr.sz * kk, vr.sz * kk);
      }
      return;
    }
    x.fillStyle = `rgba(11,15,20,${.5 * ease(clamp(v / 18, 0, 1))})`; x.fillRect(0, 0, W, H);
    const rise = 1 - Math.pow(1 - clamp(v / 26, 0, 1), 5), oy = (1 - rise) * 1500, rot = (-8 + 5 * rise) * R, grow = 1 + .03 * clamp((v - 26) / (FPR - 26), 0, 1);
    const card = (r, fill) => { x.save(); x.translate(cx, cy + oy); x.rotate(r); x.scale(grow, grow); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 80; x.shadowOffsetY = 30; x.fillStyle = fill; x.fillRect(-CW / 2, -CH / 2, CW, CH); x.shadowColor = 'transparent'; };
    const fan = easeOut(clamp((v - 20) / 16, 0, 1));
    [[9, '#ece7dd'], [4, '#f3efe7']].forEach(([deg, col]) => { card(rot + (deg + 3) * R * fan, col); x.fillStyle = '#ddd6ca'; x.fillRect(-PW / 2, -CH / 2 + B, PW, PH); x.restore(); });
    card(rot, '#faf7f0');
    x.save(); x.beginPath(); x.rect(-PW / 2, -CH / 2 + B, PW, PH); x.clip();
    { const k = Math.max(PW / im.width, PH / im.height) * (1 + .06 * v / FPR), w = im.width * k, h = im.height * k;
      const ix = clamp(-sc[1] * w + PW / 2, PW - w, 0) - PW / 2, iy = clamp(-sc[2] * h + PH / 2, PH - h, 0) - CH / 2 + B;
      x.filter = 'contrast(1.08) saturate(.92)'; x.drawImage(im, ix, iy, w, h); x.filter = 'none';
      x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(255,233,210,.5)'; x.fillRect(-PW / 2, -CH / 2 + B, PW, PH); x.globalCompositeOperation = 'source-over';
      const g = x.createRadialGradient(0, -CH / 2 + B + PH / 2, PH * .35, 0, -CH / 2 + B + PH / 2, PH * .8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = g; x.fillRect(-PW / 2, -CH / 2 + B, PW, PH); }
    x.restore();
    const ty = -CH / 2 + B + PH; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    let z = 50; x.font = `800 ${z}px ${SANS}`; while (x.measureText(sc[3]).width > PW - 8 && z > 34) { z -= 2; x.font = `800 ${z}px ${SANS}`; }
    x.fillStyle = '#14110f'; x.fillText(sc[3], -PW / 2 + 4, ty + 60);
    x.font = `600 26px ${SANS}`; x.fillStyle = '#8a8178'; x.fillText('DIA ' + P.d + (P.moving ? ' · ' + Math.round(P.km) + ' km' : ' · ' + nameOf(PLACES[P.to])), -PW / 2 + 4, ty + 100);
    if (P.credit) { x.font = `500 16px ${SANS}`; x.fillStyle = '#aba298'; x.textAlign = 'right'; let cr = P.credit; while (x.measureText(cr).width > 330 && cr.length > 12) cr = cr.slice(0, -2); x.fillText(cr === P.credit ? cr : cr + '…', PW / 2 - 4, ty + 100); }
    x.restore();
  }

  async function frame(f) {
    if (f >= P.FPs) { if (!hasSnap) { await mapFrame(P.FPs - 1); SNAP.getContext('2d').drawImage(C, 0, 0); hasSnap = true; } printFrame(f - P.FPs); }
    else { await mapFrame(f); if (f === P.FPs - 1) { SNAP.getContext('2d').drawImage(C, 0, 0); hasSnap = true; } }
    return C.toDataURL('image/jpeg', 0.9);
  }
  return { plan, frame };
})();
