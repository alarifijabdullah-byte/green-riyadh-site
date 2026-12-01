// مشهد «حديقة الضوء» — شجرة من ذرات ضوء تنمو من البذور، وخلفها حقل شتلات مضيئة يمتد للأفق
// خفيف: نقاط فقط (بدون ظلال ولا إضاءة ولا مجسمات)، ورسمتين بالإطار.
// القاعدة: كل إطار دالة من (الزمن t، التمرير s)، ونفس الشكل في كل مرة (عشوائية حتمية).
import * as THREE from 'three';

const hero = document.querySelector('.hero');
const mount = document.getElementById('gl');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = innerWidth < 760;
const LITE = MOBILE || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch (e) { return false }
}
if (!mount || !webglOK() || (navigator.connection && navigator.connection.saveData)) {
  window.__nursery = { state: 'fallback' };
  dispatchEvent(new Event('nursery:ready'));
} else (window.requestIdleCallback || (f => setTimeout(f, 200)))(start, { timeout: 1200 });

// ——— بناء النقاط ———
function buildTree() {
  let seed = 7; const rnd = () => hash(seed++);
  const pos = [], start = [], col = [], size = [], delay = [], phase = [], kind = [];
  const H = 7.2;
  const push = (x, y, z, c, s, k = 0, d) => {
    pos.push(x, y, z);
    // نقطة البداية: بذور متناثرة حول الشجرة تتجمع لتكوّنها
    const a = rnd() * 6.283, b = Math.acos(2 * rnd() - 1), r = 5 + rnd() * 9;
    start.push(x * .2 + Math.sin(b) * Math.cos(a) * r, 3 + Math.cos(b) * r * .6, Math.sin(b) * Math.sin(a) * r);
    col.push(c[0], c[1], c[2]); size.push(s); phase.push(rnd() * 6.283); kind.push(k);
    delay.push(d ?? clamp(y / H) * .62);
  };
  const BARK = [.42, .3, .14], GOLD = [.95, .72, .34];
  const LEAF_D = [.11, .26, .08], LEAF_L = [.46, .7, .24];
  const LEAF_N = MOBILE ? 70 : 150, DENS = MOBILE ? .5 : 1;
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function leaves(o, r) {
    for (let i = 0; i < LEAF_N; i++) {
      const a = rnd() * 6.283, b = Math.acos(2 * rnd() - 1), rr = r * Math.cbrt(rnd());
      const x = o.x + Math.sin(b) * Math.cos(a) * rr * 1.25, y = o.y + Math.cos(b) * rr * .8, z = o.z + Math.sin(b) * Math.sin(a) * rr * 1.25;
      const sp = rnd() < .06, m = rnd();
      const c = sp ? GOLD : [LEAF_D[0] + (LEAF_L[0] - LEAF_D[0]) * m, LEAF_D[1] + (LEAF_L[1] - LEAF_D[1]) * m, LEAF_D[2] + (LEAF_L[2] - LEAF_D[2]) * m];
      push(x, y, z, c, sp ? .07 : .035 + rnd() * .03);
    }
  }
  function grow(o, dir, len, rad, depth) {
    // قاعدة متعامدة على الاتجاه لتوزيع النقاط داخل سماكة الفرع
    const u = new THREE.Vector3(), w = new THREE.Vector3();
    u.crossVectors(dir, Math.abs(dir.y) > .9 ? new THREE.Vector3(1, 0, 0) : up).normalize(); w.crossVectors(dir, u).normalize();
    const n = Math.ceil(len * (rad * 1700 + 60) * DENS);
    for (let i = 0; i < n; i++) {
      const t = rnd(), a = rnd() * 6.283, rr = rad * (1 - t * .35) * Math.sqrt(rnd());
      v.copy(o).addScaledVector(dir, len * t).addScaledVector(u, Math.cos(a) * rr).addScaledVector(w, Math.sin(a) * rr);
      const g = rnd() < .04;
      push(v.x, v.y, v.z, g ? GOLD : BARK, g ? .05 : .03);
    }
    const end = o.clone().addScaledVector(dir, len);
    if (depth === 0 || len < .3) { leaves(end, .55 + rnd() * .4); return }
    if (depth <= 2) leaves(o.clone().addScaledVector(dir, len * .5), .35);
    const kids = depth > 3 ? 2 : (rnd() < .55 ? 2 : 3);
    for (let k = 0; k < kids; k++) {
      const ang = (.42 + rnd() * .38), rot = k / kids * 6.283 + rnd() * 1.4;
      const nd = dir.clone().multiplyScalar(Math.cos(ang))
        .addScaledVector(u, Math.sin(ang) * Math.cos(rot)).addScaledVector(w, Math.sin(ang) * Math.sin(rot));
      nd.y += .28; nd.normalize();
      grow(end, nd, len * (.7 + rnd() * .1), rad * .6, depth - 1);
    }
  }
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(.04, 1, .02).normalize(), 2.4, .2, MOBILE ? 4 : 5);

  // قرص ضوء عند الجذع
  for (let i = 0; i < (MOBILE ? 300 : 700); i++) {
    const a = rnd() * 6.283, r = Math.pow(rnd(), .6) * 2.2;
    push(Math.cos(a) * r, .02, Math.sin(a) * r, [.5, .4, .18], .03, 0, .05 + r * .05);
  }
  // غبار طلع يطفو حول الشجرة
  for (let i = 0; i < (MOBILE ? 180 : 420); i++) {
    push((rnd() - .5) * 9, rnd() * 9, (rnd() - .5) * 7, [.85, .66, .3], .045 + rnd() * .04, 2, .3);
  }
  return { pos, start, col, size, delay, phase, kind };
}

function buildField() {
  let seed = 901; const rnd = () => hash(seed++);
  const pos = [], start = [], col = [], size = [], delay = [], phase = [], kind = [];
  const ROWS = MOBILE ? 55 : 95, COLS = MOBILE ? 46 : 84;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const x = (c - COLS / 2) * 1.25 + (rnd() - .5) * .25, z = 2 - r * 1.5 + (rnd() - .5) * .3;
    if (Math.hypot(x, z) < 3) continue;
    const y = .12 + rnd() * .1, m = rnd();
    pos.push(x, y, z); start.push(x, y - .8, z);
    col.push(.12 + m * .2, .28 + m * .3, .08 + m * .1); size.push(.07 + rnd() * .05);
    delay.push(.5 + r / ROWS * .45); phase.push(rnd() * 6.283); kind.push(1);
  }
  return { pos, start, col, size, delay, phase, kind };
}

function geom(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
  g.setAttribute('aStart', new THREE.Float32BufferAttribute(d.start, 3));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(d.col, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(d.size, 1));
  g.setAttribute('aDelay', new THREE.Float32BufferAttribute(d.delay, 1));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(d.phase, 1));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(d.kind, 1));
  return g;
}

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  const PR = Math.min(devicePixelRatio, LITE ? 1 : 1.25);
  renderer.setPixelRatio(PR);
  renderer.setClearColor('#040d09');
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, .1, 400);

  // قناع «الحياة»: الماوس يرسم عليه، والشجرة تخضرّ وتتوهج تحته ثم تهدأ تدريجياً
  const HOVER = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const MS = .25, maskC = document.createElement('canvas'), mctx = maskC.getContext('2d');
  const maskT = new THREE.CanvasTexture(maskC); maskT.minFilter = maskT.magFilter = THREE.LinearFilter; maskT.generateMipmaps = false;
  const U = { uTime: { value: 0 }, uIntro: { value: 0 }, uViewH: { value: 800 }, uMask: { value: maskT }, uFull: { value: HOVER ? 0 : 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aStart; attribute vec3 aColor; attribute float aSize, aDelay, aPhase, aKind;
      uniform float uTime, uIntro, uViewH, uFull; uniform sampler2D uMask;
      varying vec3 vC; varying float vA;
      void main(){
        float k = smoothstep(aDelay, aDelay + .42, uIntro);
        vec3 p = mix(aStart, position, k);
        if (aKind > 1.5) { // طلع يصعد ببطء ويلف
          p.y = mod(position.y + uTime * (.12 + fract(aPhase) * .1), 9.);
          p.x += sin(uTime * .3 + aPhase) * .35; p.z += cos(uTime * .25 + aPhase) * .3;
        } else if (aKind < .5) { // تمايل الأغصان: يزيد مع الارتفاع
          float h = max(p.y, 0.) / 7.;
          p.x += sin(uTime * .7 + p.y * .6 + aPhase * .15) * .12 * h * h;
          p.z += cos(uTime * .55 + p.y * .5) * .09 * h * h;
        } else { // الشتلات تتنفس
          p.y += sin(uTime * 1.2 + aPhase) * .02;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        vec2 suv = gl_Position.xy / gl_Position.w * .5 + .5;
        float m = max(uFull, texture2D(uMask, suv).a);
        gl_PointSize = clamp(aSize * uViewH / dist * (1. + m * .25), 1., 26.);
        float tw = .7 + .3 * sin(uTime * 1.7 + aPhase * 5.);
        float l = dot(aColor, vec3(.3, .59, .11));
        vec3 dormant = mix(vec3(l) * vec3(1.2, 1., .55), aColor, .3) * .62;
        vC = mix(dormant, aColor * 1.75, m) * tw;
        vA = k * (1. - smoothstep(14., 90., dist) * .92);
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){
        float r = length(gl_PointCoord - .5);
        float a = smoothstep(.5, 0., r); a *= a;
        gl_FragColor = vec4(vC * 1.35, a * vA);
      }`
  });

  const tree = new THREE.Points(geom(buildTree()), mat);
  const field = new THREE.Points(geom(buildField()), mat);
  tree.frustumCulled = field.frustumCulled = false;

  // هالة دافئة ناعمة خلف الشجرة
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShaderMaterial({
    uniforms: { uI: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uI; varying vec2 vU;
      void main(){ float r = length(vU - .5) * 2.; float a = pow(max(1. - r, 0.), 2.6);
        gl_FragColor = vec4(mix(vec3(.16,.3,.1), vec3(.45,.34,.14), a) * a * .55 * uI, 1.); }`
  }));
  halo.position.set(0, 3.6, -2.5); halo.renderOrder = -1;

  const grp = new THREE.Group(); grp.add(halo, tree); scene.add(grp, field);

  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  let curPR = PR, blk = 1, qual = 1;
  function resize() {
    const w = mount.clientWidth, h = mount.clientHeight;
    renderer.setPixelRatio(curPR); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    U.uViewH.value = h * curPR / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    maskC.width = Math.max(1, Math.round(w * MS)); maskC.height = Math.max(1, Math.round(h * MS)); maskT.needsUpdate = true;
  }
  resize(); addEventListener('resize', resize);

  const R = clamp(innerWidth * .16, 130, 270), br = Math.round(R * MS);
  const brush = document.createElement('canvas'); brush.width = brush.height = br * 2;
  { const g = brush.getContext('2d'), gr = g.createRadialGradient(br, br, 0, br, br, br);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.45, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, br * 2, br * 2) }
  let stamps = [], px = null, py = null, lx = null, ly = null, travel = 0, still = 0, inside = false, maskDirty = false;
  const TAU = 1.5, STEP = R * .12;
  function trail(x0, y0, x1, y1, strength, now) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); if (!d) return;
    for (let k = STEP - travel; k <= d; k += STEP) stamps.push({ x: x0 + dx * k / d, y: y0 + dy * k / d, s: strength, b: now });
    travel = (travel + d) % STEP;
  }
  if (HOVER) {
    addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = mount.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; if (!inside) { lx = px; ly = py; travel = 0 } inside = true }, { passive: true });
    document.addEventListener('mouseout', e => { if (!e.relatedTarget) { inside = false; px = null } });
    addEventListener('scroll', () => { px = null; inside = false }, { passive: true });
  }
  function paint(now, dt) {
    if (inside && px !== null) {
      if (px !== lx || py !== ly) { trail(lx, ly, px, py, .5, now); lx = px; ly = py; still = 0 }
      else if ((still += dt) > .05) { still = 0; stamps.push({ x: px, y: py, s: .25, b: now }) }
    }
    if (!stamps.length && !maskDirty) return;
    mctx.clearRect(0, 0, maskC.width, maskC.height);
    stamps = stamps.filter(st => { const a = st.s * Math.exp(-(now - st.b) / TAU); if (a < .004) return false;
      mctx.globalAlpha = a; mctx.drawImage(brush, st.x * MS - br, st.y * MS - br); return true });
    mctx.globalAlpha = 1; maskT.needsUpdate = true; maskDirty = stamps.length > 0;
  }
  // عرض توضيحي بعد المقدمة: موجة حياة تعبر الشجرة، فيفهم الزائر إن الماوس يحييها
  const demo = new THREE.Vector3(); let demoLast = null;
  function demoSweep(t, now) {
    if (!HOVER || RM || t < 1.4 || t > 3.4) { demoLast = null; return }
    const u = (t - 1.4) / 2, x = grp.position.x + (u - .5) * 5, y = 1.2 + Math.sin(u * Math.PI) * 3.6;
    demo.set(x, y, 0).project(cam);
    const sx = (demo.x * .5 + .5) * mount.clientWidth, sy = (1 - (demo.y * .5 + .5)) * mount.clientHeight;
    if (demoLast) trail(demoLast[0], demoLast[1], sx, sy, .45, now); demoLast = [sx, sy];
  }

  // الماوس يميل الكاميرا قليلاً (مخمّد)
  let mxT = 0, myT = 0, mx = 0, my = 0;
  if (!MOBILE && !RM) addEventListener('pointermove', e => { mxT = e.clientX / innerWidth * 2 - 1; myT = e.clientY / innerHeight * 2 - 1 }, { passive: true });

  function renderAt(t, s) {
    const rtl = document.documentElement.dir !== 'ltr';
    // الشجرة في جهة بعيدة عن النص (يسار بالعربي، يمين بالإنجليزي)، وفي النص على الجوال
    const side = MOBILE ? 0 : (rtl ? -5 : 5);
    grp.position.x = side; grp.rotation.y = t * .05 + s * .9; grp.scale.setScalar(.75);
    U.uTime.value = t; U.uIntro.value = RM ? 2 : clamp(t / 2.2) * 1.05;
    halo.material.uniforms.uI.value = ease(clamp((t - .6) / 2.5));
    const q = ease(clamp(s));
    // الكاميرا: على مستوى النظر، ومع التمرير ترتفع وترجع فينكشف حقل الشتلات للأفق
    const z0 = MOBILE ? 17 : 15;
    eye.set(mx * .8, 2.2 + q * 8 - my * .4, z0 + q * 8);
    look.set(side * .3 * (1 - q), 3 - q * 3, -q * 20);
    cam.position.copy(eye); cam.lookAt(look);
    // المقدمة: تقريب ٢٫٦× يرجع لـ١ خلال ٠٫٩ ثانية، وتبكسل بمربعات ٦٤ بكسل تصغر لـ١ خلال ثانية
    const zt = RM ? 1 : clamp(t / 1.1), z = 1 + 1.6 * (zt >= 1 ? 0 : Math.pow(2, -10 * zt));
    if (cam.zoom !== z) { cam.zoom = z; cam.updateProjectionMatrix() }
    const nb = RM ? 1 : Math.pow(2, Math.round(6 * (1 - clamp(t / 1.3)))) ;
    if (nb !== blk) { blk = nb; curPR = PR * qual / blk; renderer.domElement.style.imageRendering = blk > 1 ? 'pixelated' : ''; resize() }
    renderer.render(scene, cam);
  }

  const qt = new URLSearchParams(location.search).get('t'), FROZEN = qt !== null;
  let visible = true, raf = 0, t0 = performance.now(), lastNow = t0;
  const sProg = () => clamp(scrollY / (hero.offsetHeight * .9));
  let sd = sProg();
  let ema = .016, lastDrop = 0, odd = false;
  const loop = now => {
    raf = 0; const rawDt = (now - lastNow) / 1000, dt = Math.min(.1, rawDt); lastNow = now;
    const tq = (now - t0) / 1000;
    // جودة تتكيف مع الجهاز: إذا الإطار أبطأ من اللازم ننزل الدقة تدريجياً
    if (!FROZEN && tq > 1.6 && rawDt < .5) { ema = ema * .9 + rawDt * .1;
      if (ema > .022 && qual > .5 && now - lastDrop > 1200) { qual = Math.max(.5, qual * .8); lastDrop = now; ema = .016; curPR = PR * qual / blk; resize() } }
    // وقت الهدوء (بدون تمرير ولا ماوس ولا طلاء) نرسم ٣٠ إطار بدل ٦٠
    const busy = tq < 4 || Math.abs(sProg() - sd) > 1e-3 || inside || stamps.length || Math.abs(mxT - mx) + Math.abs(myT - my) > .01;
    if (!busy && !FROZEN && (odd = !odd)) { if (visible && !document.hidden && !RM) raf = requestAnimationFrame(loop); return }
    const s = sProg(), f = 1 - Math.exp(-dt * 4.5);
    sd += (s - sd) * f; if (Math.abs(s - sd) < 2e-4) sd = s;
    mx += (mxT - mx) * (1 - Math.exp(-dt * 2.5)); my += (myT - my) * (1 - Math.exp(-dt * 2.5));
    const tt = FROZEN ? +qt : (now - t0) / 1000;
    if (!FROZEN) { demoSweep(tt, now / 1000); paint(now / 1000, dt) }
    renderAt(tt, FROZEN ? s : sd);
    if (visible && !document.hidden && !RM && !FROZEN) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop) };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { lastNow = performance.now(); kick() } }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastNow = performance.now(); kick() } });
  if (RM) addEventListener('scroll', () => requestAnimationFrame(() => renderAt(99, sProg())), { passive: true });
  kick();
  requestAnimationFrame(() => {
    hero.classList.add('has3d'); dispatchEvent(new Event('nursery:ready'));
    tree.geometry.computeBoundingBox(); window.__nursery = { state: 'running', box: tree.geometry.boundingBox, points: tree.geometry.attributes.position.count + field.geometry.attributes.position.count, renderAt };
  });
}
