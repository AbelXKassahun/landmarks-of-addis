import * as THREE from 'three';

// Draws the scene in two ways:
//  - moving: one quick frame, so dragging feels light
//  - still:  many frames are averaged. Each one uses a slightly different sun
//    spot, sky direction and lens position. The average gives soft shadows,
//    dark corners where things touch, and a little lens blur, like a photo.
// When the average is done, nothing is drawn until something changes.
const SAMPLES = 72;
const SUN_DIR = new THREE.Vector3(-0.95, 0.72, -0.3).normalize();
const SUN = 4.3, SKY = 0.62, SUN_COLOR = '#fff6ea', SKY_COLOR = '#eef1f6';

export function createView(canvas, scene, camera, controls, extent) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;

  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.26;

  // ---------- lights ----------
  const light = (color, intensity, size, area) => {
    const l = new THREE.DirectionalLight(color, intensity);
    l.castShadow = true;
    l.shadow.mapSize.set(size, size);
    l.shadow.autoUpdate = false;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.012;
    Object.assign(l.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 1, far: 160 });
    scene.add(l, l.target);
    return l;
  };
  const aim = (l, dir, center, area) => {
    l.target.position.copy(center);
    l.position.copy(center).addScaledVector(dir, 80);
    const c = l.shadow.camera;
    if (c.right !== area) { c.left = c.bottom = -area; c.right = c.top = area; c.updateProjectionMatrix(); }
    l.shadow.needsUpdate = true;
  };
  const quickSun = light(SUN_COLOR, SUN, 4096, extent.r);
  quickSun.shadow.radius = 2.2;
  const quickSky = new THREE.HemisphereLight(SKY_COLOR, '#d2cbc4', SKY * Math.PI * 0.62);
  scene.add(quickSky);
  const sun = light(SUN_COLOR, SUN, 2048, extent.r), sky = light(SKY_COLOR, SKY * 2 * Math.PI * 0.62, 2048, extent.r);
  const bounce = new THREE.HemisphereLight('#000000', '#d2cbc4', SKY * Math.PI * 0.62);
  scene.add(bounce);
  const mode = (still) => {
    quickSun.visible = quickSky.visible = !still;
    sun.visible = sky.visible = bounce.visible = still;
    skyUniforms.skyOn.value = still ? 0 : 1;
  };

  // ---------- targets ----------
  const opt = { type: THREE.HalfFloatType, depthBuffer: true };
  const quick = new THREE.WebGLRenderTarget(4, 4, { ...opt, samples: 4 });
  const one = new THREE.WebGLRenderTarget(4, 4, opt);
  const sum = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, depthBuffer: false }));

  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; ${frag}`,
  });
  const draw = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quad, quadCam); };
  const average = pass('uniform sampler2D a, b; uniform float k; void main(){ gl_FragColor = mix(texture2D(a, u), min(texture2D(b, u), vec4(24.)), k); }', { a: { value: null }, b: { value: null }, k: { value: 1 } });
  const finish = pass(`
    uniform sampler2D a, b; uniform float k; uniform vec2 px;
    // filmic curve that keeps colours rich
    vec3 film(vec3 x){ x *= 1.0; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec3 c = mix(texture2D(a, u).rgb, texture2D(b, u).rgb, k);
      vec2 q = u - vec2(.5, .52); q.x *= 1.08;
      c *= mix(1., .62, smoothstep(.28, .86, length(q)));
      float lum = dot(c, vec3(.2126,.7152,.0722));
      vec3 per = film(c), byLum = c * (film(vec3(lum)).r / max(lum, 1e-4));
      c = mix(per, byLum, .42);
      float g = dot(c, vec3(.2126,.7152,.0722));
      c = max(mix(vec3(g), c, 1.1), 0.);
            c = mix(c * 12.92, 1.055 * pow(c, vec3(1./2.4)) - .055, step(.0031308, c));
      gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) * .014, 1.);
    }`, { a: { value: null }, b: { value: null }, k: { value: 0 }, px: { value: new THREE.Vector2() } });

  let W = 0, H = 0;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(2, Math.round(innerWidth * dpr)); H = Math.max(2, Math.round(innerHeight * dpr));
    renderer.setSize(W, H, false);
    const q = Math.min(1, 1500 / W); // the quick frame never gets too heavy
    quick.setSize(Math.round(W * q), Math.round(H * q));
    one.setSize(W, H); sum.forEach((t) => t.setSize(W, H));
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    changed();
  }

  // ---------- shadow of the open sky on the paper, baked once ----------
  function bakeSky(hide) {
    const size = 2048, acc = [0, 1].map(() => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false }));
    const shot = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType });
    const cam = new THREE.OrthographicCamera(-extent.w / 2, extent.w / 2, extent.d / 2, -extent.d / 2, 1, 200);
    cam.position.set(extent.cx, 100, extent.cz); cam.up.set(0, 0, -1); cam.lookAt(extent.cx, 0, extent.cz);
    const white = new THREE.Mesh(new THREE.PlaneGeometry(extent.w, extent.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#fff' }));
    white.position.set(extent.cx, 0.02, extent.cz); white.receiveShadow = true; white.renderOrder = 9999;
    const undo = hide(); scene.add(white);
    const env = scene.environment, bg = scene.background; scene.environment = null; scene.background = null;
    mode(true); sun.visible = bounce.visible = false;
    const N = 40, keep = sky.intensity, col = sky.color.clone(); sky.intensity = 2 * Math.PI; sky.color.set('#fff');
    const v = new THREE.Vector3(), c = new THREE.Vector3(extent.cx, 0, extent.cz);
    let r = 0;
    for (let i = 0; i < N; i++) {
      skyDir(i, N, v); aim(sky, v, c, extent.r);
      renderer.setRenderTarget(shot); renderer.render(scene, cam);
      average.uniforms.a.value = acc[r].texture; average.uniforms.b.value = shot.texture; average.uniforms.k.value = 1 / (i + 1);
      draw(average, acc[1 - r]); r = 1 - r;
    }
    sky.intensity = keep; sky.color.copy(col); sun.visible = bounce.visible = true;
    scene.remove(white); undo(); scene.environment = env; scene.background = bg;
    skyUniforms.skyTex.value = acc[r].texture; skyUniforms.skyBox.value.set(extent.cx - extent.w / 2, extent.cz + extent.d / 2, extent.w, extent.d);
    acc[1 - r].dispose(); shot.dispose();
  }

  // ---------- frame loop ----------
  let n = 0, r = 0, dirty = true, lastMove = 0;
  function changed() { dirty = true; }
  const eye = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), centre = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const halton = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };

  function quickFrame() {
    mode(false);
    quickSun.shadow.needsUpdate = true; // markers and models can move
    renderer.setRenderTarget(quick); renderer.render(scene, camera);
    finish.uniforms.a.value = finish.uniforms.b.value = quick.texture; finish.uniforms.k.value = 0;
    draw(finish, null);
  }
  function stillFrame() {
    mode(true);
    const i = n, dist = camera.position.distanceTo(controls.target);
    // only cast shadows for the part we look at, so they stay sharp up close
    const area = Math.min(extent.r, Math.max(4, dist * 0.95));
    centre.copy(controls.target).setY(0);
    if (area < extent.r) centre.addScaledVector(dir.subVectors(controls.target, camera.position).setY(0).normalize(), area * 0.35);
    else centre.set(extent.cx, 0, extent.cz);
    const a = halton(i + 1, 2) * Math.PI * 2, q = Math.sqrt(halton(i + 1, 3)) * 0.085;
    t1.set(0, 1, 0).cross(SUN_DIR).normalize(); t2.crossVectors(SUN_DIR, t1);
    aim(sun, dir.copy(SUN_DIR).addScaledVector(t1, Math.cos(a) * q).addScaledVector(t2, Math.sin(a) * q).normalize(), centre, area);
    aim(sky, skyDir(i, SAMPLES, t1), centre, area);
    // lens: move the eye a little, keep looking at the same point
    eye.copy(camera.position); quat.copy(camera.quaternion);
    right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
    const b = halton(i + 1, 5) * Math.PI * 2, lens = Math.sqrt(halton(i + 1, 7)) * dist * 0.0034;
    camera.position.addScaledVector(right, Math.cos(b) * lens).addScaledVector(up, Math.sin(b) * lens);
    camera.up.copy(up); camera.lookAt(controls.target); camera.up.set(0, 1, 0); // same roll as before, also when looking straight down
    camera.setViewOffset(W, H, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, W, H);
    renderer.setRenderTarget(one); renderer.render(scene, camera);
    camera.clearViewOffset(); camera.position.copy(eye); camera.quaternion.copy(quat); camera.updateMatrixWorld();
    average.uniforms.a.value = sum[r].texture; average.uniforms.b.value = one.texture; average.uniforms.k.value = 1 / (n + 1);
    draw(average, sum[1 - r]); r = 1 - r; n++;
    finish.uniforms.a.value = quick.texture; finish.uniforms.b.value = sum[r].texture;
    const k = Math.min(1, n / 22);
    finish.uniforms.k.value = k * k * (3 - 2 * k);
    draw(finish, null);
  }
  return {
    renderer, resize, changed, bakeSky,
    start() { aim(quickSun, SUN_DIR, new THREE.Vector3(extent.cx, 0, extent.cz), extent.r); resize(); },
    // returns true while there is still work to do
    frame(now, moving) {
      if (moving || dirty) { dirty = false; n = 0; lastMove = now; quickFrame(); return true; }
      if (now - lastMove < 90) return true;
      if (n >= SAMPLES) return false;
      stillFrame();
      return true;
    },
    get progress() { return n / SAMPLES; },
  };
}

// Even spread of directions over the sky dome
function skyDir(i, n, out) {
  const y = 0.09 + 0.91 * ((((i * 0.7548776662) % 1) * n + 0.5) / n % 1), a = i * 2.399963, s = Math.sqrt(1 - y * y);
  return out.set(Math.cos(a) * s, y, Math.sin(a) * s);
}

// A bright room for reflections: big window on the left, soft ceiling, warm floor.
function studio(renderer) {
  const s = new THREE.Scene();
  const m = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), [m('#8f8c88', 0.7), m('#a5a29d', 0.8), m('#ffffff', 1.3), m('#b8ab9b', 0.55), m('#8c8f94', 0.6), m('#9aa4b0', 0.8)]));
  const pane = (w, h, x, y, z, ry, k) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m('#f4f8ff', k)); p.position.set(x, y, z); p.rotation.y = ry; s.add(p); };
  for (let i = 0; i < 3; i++) pane(3.6, 6, -9.8, 1.5, -6 + i * 5, Math.PI / 2, 11);
  pane(6, 3.5, 4, 2.5, -9.8, 0, 4);
  pane(5, 2.5, 9.8, 1, 3, -Math.PI / 2, 2.2);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.035).texture;
  p.dispose();
  return t;
}

// Flat ink on the paper. It also gets the baked sky shadow while the camera moves.
export const skyUniforms = { skyTex: { value: null }, skyBox: { value: new THREE.Vector4(0, 0, 1, 1) }, skyOn: { value: 0 } };
export function paperMaterial(opts, Base = THREE.MeshLambertMaterial) {
  const m = new Base(opts);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, skyUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSky; uniform vec4 skyBox;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 skyW = modelMatrix * vec4(transformed, 1.); vSky = vec2((skyW.x - skyBox.x) / skyBox.z, (skyBox.y - skyW.z) / skyBox.w);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSky; uniform sampler2D skyTex; uniform float skyOn;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') // paper always faces up
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(1., texture2D(skyTex, vSky).r, skyOn);');
  };
  m.customProgramCacheKey = () => 'paper';
  return m;
}
