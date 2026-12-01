// مشهد «مشتل الجملة عند الغروب» — three.js حي داخل الهيرو
// القاعدة: كل إطار دالة صافية من (الزمن t، نسبة التمرير s). لا Math.random ولا حالة متراكمة.
import * as THREE from 'three';

const hero = document.querySelector('.hero');
const mount = document.getElementById('gl');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = innerWidth < 760;
const LITE = MOBILE || innerWidth < 1024 || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

// عشوائية حتمية
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch (e) { return false }
}
if (!mount || !webglOK() || (navigator.connection && navigator.connection.saveData)) {
  window.__nursery = { state: 'fallback' };
} else (window.requestIdleCallback || (f => setTimeout(f, 200)))(start, { timeout: 1500 });

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: !MOBILE, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.25 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // الظل يتحدّث فقط لما تتحرك الكاميرا
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#4e3f2a');
  scene.fog = new THREE.FogExp2(FOG, MOBILE ? .028 : .024);

  // السماء: تدرج من زمردي داكن في الأعلى إلى وهج كهرماني عند الأفق جهة الشمس
  const SUN_DIR = new THREE.Vector3(-1, 0.2, -0.55).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: SUN_DIR }, fogC: { value: FOG } },
    vertexShader: 'varying vec3 vd;void main(){vd=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 sun;uniform vec3 fogC;varying vec3 vd;
      void main(){float h=clamp(vd.y,-.2,1.);
        vec3 top=vec3(.0012,.006,.0035),mid=vec3(.03,.032,.014),hor=vec3(.42,.19,.055);
        vec3 c=mix(hor,mid,smoothstep(0.,.18,h));c=mix(c,top,smoothstep(.12,.6,h));
        float s=max(dot(vd,sun),0.);c+=vec3(1.,.4,.1)*pow(s,24.)*.9+vec3(1.,.6,.25)*pow(s,400.)*4.;
        c=mix(fogC,c,smoothstep(-.015,.14,h));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sky);

  // الأرض: تربة رملية داكنة
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: '#4a3d2b', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ممرات خط التنقيط بين الصفوف (خطوط داكنة رفيعة)
  const ROWS = MOBILE ? 16 : 26, PER = MOBILE ? 70 : 120, SX = 1.55, SZ = .92;
  const x0 = -((ROWS - 1) * SX) / 2 - 3;
  const rowX = r => x0 + r * SX + Math.floor(r / 6) * 1.6; // ممر أعرض كل ٦ صفوف
  const lineGeo = new THREE.PlaneGeometry(.05, PER * SZ + 4);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#1d1810' });
  for (let r = 0; r < ROWS; r++) { const l = new THREE.Mesh(lineGeo, lineMat); l.rotation.x = -Math.PI / 2; l.position.set(rowX(r) + .24, .003, -(PER * SZ) / 2 + 1); scene.add(l) }

  // الشتلات: كيس + جذع + ثلاث كتل تاج (InstancedMesh)
  const N = ROWS * PER;
  const bagG = new THREE.CylinderGeometry(.17, .13, .32, 10); bagG.translate(0, .16, 0);
  const trunkG = new THREE.CylinderGeometry(.012, .02, 1, 5); trunkG.translate(0, .5, 0);
  const blobG = new THREE.SphereGeometry(1, LITE ? 8 : 12, LITE ? 6 : 9);
  // تشويه بسيط ثابت لكسر الكرة المثالية
  { const p = blobG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + (hash(Math.round(x * 50) * 13.1 + Math.round(y * 50) * 7.7 + Math.round(z * 50) * 3.3) - .5) * .32 + Math.sin(x * 7 + z * 5 + y * 3) * .07 + Math.sin(x * 17 - y * 13 + z * 11) * .05; p.setXYZ(i, x * k, y * k, z * k) } blobG.computeVertexNormals() }
  const bags = new THREE.InstancedMesh(bagG, new THREE.MeshStandardMaterial({ color: '#16150f', roughness: .75, metalness: .05 }), N);
  const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: '#5a4430', roughness: .9 }), N);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .86, metalness: 0, emissive: '#2b3a12', emissiveIntensity: .18 });
  const uTime = { value: 0 }, uSway = { value: RM ? 0 : 1 };
  leafMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime; sh.uniforms.uSway = uSway;
    sh.vertexShader = 'uniform float uTime;uniform float uSway;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        vec2 ip = instanceMatrix[3].xz;
        float ph = fract(sin(dot(floor(ip / vec2(1.55, .92) + .5), vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
        float sw = sin(uTime * .9 + ph) * .035 * uSway * max(mvPosition.y - .3, 0.0);
        mvPosition.x += sw; mvPosition.z += sw * .4;
      #endif
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  const BL = LITE ? 5 : 6;
  const blobs = new THREE.InstancedMesh(blobG, leafMat, N * BL);
  [bags, trunks, blobs].forEach(m => { m.castShadow = true; m.receiveShadow = true; scene.add(m) });
  const GREENS = ['#4f6b3a', '#5d7a43', '#3f5a33', '#6b8550', '#566f3c', '#647d45'].map(c => new THREE.Color(c));
  const T = []; // بيانات ثابتة لكل شتلة
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), E = new THREE.Euler();
  for (let r = 0, i = 0; r < ROWS; r++) for (let j = 0; j < PER; j++, i++) {
    const h = .75 + hash(i) * .7, x = rowX(r) + (hash(i + 9) - .5) * .08, z = -j * SZ + (hash(i + 4) - .5) * .06;
    const gap = hash(i + 77) < .025; // فراغات طبيعية قليلة
    T.push({ x, z, h, gap, ph: hash(i + 2) * 6.28, c: GREENS[Math.floor(hash(i + 5) * GREENS.length)] });
    M.compose(V.set(x, gap ? -5 : 0, z), Q.identity(), Sc.set(1, 1, 1)); bags.setMatrixAt(i, M);
    M.compose(V.set(x, gap ? -5 : .3, z), Q.identity(), Sc.set(1, h, 1)); trunks.setMatrixAt(i, M);
    for (let b = 0; b < BL; b++) {
      const k = i * BL + b, a = hash(k + 11) * 6.28, rad = b ? .08 + hash(k + 12) * .09 : 0, rr = b ? .09 + hash(k) * .05 : .15 + hash(k) * .03, y = .3 + h * (.86 + (b ? (hash(k + 13) - .35) * .34 : .04));
      E.set((hash(k + 2) - .5) * .6, hash(k + 1) * 6.28, (hash(k + 4) - .5) * .6); Q.setFromEuler(E);
      if (gap) M.makeScale(0, 0, 0); else M.compose(V.set(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad), Q, Sc.set(rr * 1.1, rr * .9, rr));
      blobs.setMatrixAt(k, M); blobs.setColorAt(k, T[i].c.clone().offsetHSL((hash(k + 8) - .5) * .02, 0, (hash(i * 7 + b) - .5) * .07));
    }
  }
  blobs.instanceMatrix.needsUpdate = true;
  bags.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true;

  // أشجار كبيرة في الخلفية تعطي عمقاً للأفق
  const BIG = 26, bigTrunk = new THREE.InstancedMesh(trunkG, trunks.material, BIG), bigCrown = new THREE.InstancedMesh(blobG, leafMat, BIG * 8);
  for (let k = 0; k < BIG; k++) {
    const x = -70 + k * 5.6 + (hash(k + 300) - .5) * 3, z = -PER * SZ - 10 - hash(k + 400) * 14, H = 5 + hash(k + 500) * 4;
    M.compose(V.set(x, 0, z), Q.identity(), Sc.set(9, H * .7, 9)); bigTrunk.setMatrixAt(k, M);
    for (let b = 0; b < 8; b++) {
      const s = H * (.2 + hash(k * 8 + b) * .12);
      M.compose(V.set(x + (hash(k * 9 + b) - .5) * H * .7, H * (.6 + hash(k * 5 + b) * .3), z + (hash(k * 3 + b) - .5) * H * .5), Q.identity(), Sc.set(s, s * .8, s));
      bigCrown.setMatrixAt(k * 8 + b, M); bigCrown.setColorAt(k * 8 + b, GREENS[(k + b) % GREENS.length].clone().offsetHSL(0, -.15, -.12));
    }
  }
  bigCrown.castShadow = bigTrunk.castShadow = false; scene.add(bigTrunk, bigCrown);

  // مظلات التظليل فوق جزء من الصفوف (مثل المشاتل الفعلية)
  {
    const r0 = Math.floor(ROWS * .55), xa = rowX(r0) - .8, xb = rowX(ROWS - 1) + .8, za = -16, zb = -16 - PER * SZ * .5, HN = 2.6;
    const net = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, za - zb), new THREE.MeshStandardMaterial({ color: '#20241a', roughness: 1, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }));
    net.rotation.x = -Math.PI / 2; net.position.set((xa + xb) / 2, HN, (za + zb) / 2); scene.add(net);
    const poleG = new THREE.CylinderGeometry(.03, .03, HN, 6); poleG.translate(0, HN / 2, 0);
    const cols = Math.round((xb - xa) / 4) + 1, rws = Math.round((za - zb) / 6) + 1, poles = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: '#6b6a62', roughness: .6, metalness: .4 }), cols * rws);
    for (let a = 0, n = 0; a < cols; a++) for (let b = 0; b < rws; b++, n++) { M.compose(V.set(xa + a * (xb - xa) / (cols - 1), 0, za - b * (za - zb) / (rws - 1)), Q.identity(), Sc.set(1, 1, 1)); poles.setMatrixAt(n, M) }
    poles.castShadow = true; scene.add(poles);
  }

  // الإضاءة: شمس منخفضة دافئة من الخلف (إضاءة حافة) + سماء باردة خفيفة
  const sun = new THREE.DirectionalLight('#ffbf7a', 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
  const sc = sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 160; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#a9c2b0', '#4a3a24', 1.05));
  const fill = new THREE.DirectionalLight('#ffd9b0', .7); fill.position.set(30, 18, 40); scene.add(fill);

  // غبار في الضوء: حركة حتمية من t
  const DN = MOBILE ? 260 : 520, dpos = new Float32Array(DN * 3), dseed = [];
  for (let k = 0; k < DN; k++) dseed.push([hash(k + 1000), hash(k + 2000), hash(k + 3000), hash(k + 4000)]);
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const spr = document.createElement('canvas'); spr.width = spr.height = 64; { const g = spr.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(spr), color: '#ffd9a6', size: .06, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: true }));
  scene.add(dust);

  // الكاميرا: عدسة واحدة، منحنى بيزيه واحد، قيمة تقدم واحدة
  const cam = new THREE.PerspectiveCamera(40, 1, .1, 600);
  const path = new THREE.CubicBezierCurve3(new THREE.Vector3(3, 1.9, 4.6), new THREE.Vector3(3.6, 2.2, 5.2), new THREE.Vector3(7.5, 5.2, 8.5), new THREE.Vector3(11, 9.5, 13));
  const lookA = new THREE.Vector3(-2.5, .9, -9), lookB = new THREE.Vector3(-9, 0, -38);
  const eye = new THREE.Vector3(), look = new THREE.Vector3();

  function resize() { const w = mount.clientWidth, h = mount.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
  resize(); addEventListener('resize', resize);

  let lastQ = -1;
  function renderAt(t, s) {
    // تقدم الكاميرا: مقدمة ٨ ثوانٍ ترفعها لنصف الطريق، والتمرير يكمل الباقي
    const intro = RM ? 1 : ease(clamp(t / 8));
    const q = clamp(intro * .5 + ease(clamp(s)) * .5);
    if (Math.abs(q - lastQ) > 1e-4) { renderer.shadowMap.needsUpdate = true; lastQ = q }
    path.getPoint(q, eye); look.lerpVectors(lookA, lookB, ease(q));
    cam.position.copy(eye); cam.lookAt(look);
    // الشمس تتبع منطقة الكاميرا حتى تبقى الظلال حادة قريباً
    const cx = eye.x - 6, cz = eye.z - 14;
    sun.target.position.set(cx, 0, cz); sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 70); sun.target.updateMatrixWorld();
    // التيجان تتمايل داخل الشيدر: نمرر الزمن فقط
    uTime.value = t;
    // الغبار يطفو في صندوق حول الكاميرا
    for (let k = 0; k < DN; k++) {
      const [a, b, c, e] = dseed[k];
      const bx = (a - .5) * 22, by = .2 + b * 5, bz = -c * 30;
      const dy = ((by + t * (.012 + e * .03) * (e < .33 ? -1 : 1)) % 5 + 5) % 5;
      dpos[k * 3] = cx + 6 + bx + Math.sin(t * .2 + k) * .25; dpos[k * 3 + 1] = .15 + dy; dpos[k * 3 + 2] = cz + 14 + bz;
    }
    dgeo.attributes.position.needsUpdate = true;
    renderer.render(scene, cam);
  }

  // التشغيل: فقط والهيرو ظاهر، ويتوقف عند إخفاء الصفحة
  const qt = new URLSearchParams(location.search).get('t'), FROZEN = qt !== null;
  let visible = true, raf = 0, t0 = performance.now();
  const sProg = () => clamp(scrollY / (hero.offsetHeight * .9));
  // الكاميرا تلحق التمرير بتخميد (نابض ناعم) بدل ما تقفز معه، فتحس الحركة «سموث» حتى على الجوال
  let odd = false, lastS = -1, sd = sProg(), lastNow = performance.now();
  const loop = now => { raf = 0; const tt = (now - t0) / 1000; odd = !odd;
    const dt = Math.min(.1, (now - lastNow) / 1000); lastNow = now; const s = sProg();
    sd += (s - sd) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(s - sd) < 2e-4) sd = s;
    if (LITE && !FROZEN && tt > 8 && sd === lastS && odd) { if (visible && !document.hidden && !RM) raf = requestAnimationFrame(loop); return }
    lastS = sd; renderAt(FROZEN ? +qt : tt, FROZEN ? s : sd); if (visible && !document.hidden && !RM && !FROZEN) raf = requestAnimationFrame(loop) };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop) };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick() }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick() });
  if (RM) addEventListener('scroll', () => requestAnimationFrame(() => renderAt(99, sProg())), { passive: true });
  // اختبار: ?t=4.5 يرسم إطاراً ثابتاً عند ذلك الزمن
  kick();
  requestAnimationFrame(() => { hero.classList.add('has3d'); window.__nursery = { state: 'running', instances: N * (BL + 2), renderAt } });
}
