import * as THREE from 'three';

export type ZoneId = string;
export interface StationSpec { id: ZoneId; label: string; sub: string; kind: 'molding' | 'vision' | 'rack' | 'screw' | 'fixture' | 'experience' | 'skills' | 'contact'; x: number; z: number; }
export interface FactoryHandle { teleport(id: ZoneId): void; dispose(): void; setRunning(running: boolean): void; setInputEnabled(enabled: boolean): void; setStick(x: number, y: number): void; }

const COLORS = { floor: 0xdedbd3, lane: 0xf2c200, accent: 0xc2410c, steel: 0x9ca3af, dark: 0x2b2d31, ink: 0x16161a, white: 0xf7f7f5, green: 0x22c55e, red: 0xef4444, blue: 0x3b82f6 };
const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: .05, ...extra });
const FONT = '"Space Grotesk", system-ui, sans-serif';

function textTexture(lines: { text: string; size: number; weight?: number; color?: string }[], width: number, height: number, bg?: string) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, 0, width, height, 28); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const total = lines.reduce((sum, line) => sum + line.size * 1.25, 0);
  let y = height / 2 - total / 2;
  for (const line of lines) {
    ctx.font = `${line.weight ?? 600} ${line.size}px ${FONT}`;
    ctx.fillStyle = line.color ?? '#16161a';
    y += line.size * 1.25 / 2; ctx.fillText(line.text, width / 2, y); y += line.size * 1.25 / 2;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

function box(w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
function cylinder(rt: number, rb: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, segments = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

interface Obstacle { x: number; z: number; hw: number; hd: number; }
interface Prop { mesh: THREE.Object3D; x: number; z: number; vx: number; vz: number; r: number; spin: number; }

export function createFactory(container: HTMLElement, stations: StationSpec[], onZone: (id: ZoneId | null) => void, options: { lite?: boolean } = {}): FactoryHandle {
  const lite = !!options.lite;
  const renderer = new THREE.WebGLRenderer({ antialias: !lite, powerPreference: lite ? 'default' : 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1.5 : 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeceae4);
  scene.fog = new THREE.Fog(0xeceae4, 55, 110);
  const camera = new THREE.PerspectiveCamera(40, 1, .5, 200);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b4a8, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-18, 34, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 100 });
  sun.shadow.bias = -.0004;
  scene.add(sun, sun.target);

  // Floor, safety lanes and the name painted on the concrete.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 100), mat(COLORS.floor, { roughness: .95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const laneMat = new THREE.MeshBasicMaterial({ color: COLORS.lane });
  const lane = (w: number, d: number, x: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), laneMat); m.rotation.x = -Math.PI / 2; m.position.set(x, .02, z); scene.add(m); };
  lane(78, .35, 0, -29); lane(78, .35, 0, 31); lane(.35, 60, -39, 1); lane(.35, 60, 39, 1);
  for (let i = -36; i <= 36; i += 4) lane(2, .25, i, 1);
  const nameTex = textTexture([{ text: 'SAGAR JAYSWAL', size: 150, weight: 700 }, { text: 'AUTOMATION & CONTROLS TECHNICIAN', size: 58, weight: 500, color: '#c2410c' }], 2048, 512);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshBasicMaterial({ map: nameTex, transparent: true }));
  name.rotation.x = -Math.PI / 2; name.position.set(0, .03, 9); scene.add(name);
  const hintTex = textTexture([{ text: 'Drive onto a glowing pad to open a project', size: 54, weight: 500, color: '#5d5f66' }], 1536, 160);
  const hint = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.45), new THREE.MeshBasicMaterial({ map: hintTex, transparent: true }));
  hint.rotation.x = -Math.PI / 2; hint.position.set(0, .03, 14.5); scene.add(hint);

  // Perimeter wall so the cart stays on the floor.
  const obstacles: Obstacle[] = [{ x: 0, z: -41, hw: 60, hd: 1 }, { x: 0, z: 43, hw: 60, hd: 1 }, { x: -51, z: 1, hw: 1, hd: 50 }, { x: 51, z: 1, hw: 1, hd: 50 }];
  const wallMat = mat(0xcfcac0);
  scene.add(box(102, 2, 1, wallMat, 0, 1, -41), box(102, 2, 1, wallMat, 0, 1, 43), box(1, 2, 84, wallMat, -51, 1, 1), box(1, 2, 84, wallMat, 51, 1, 1));

  const animated: ((t: number) => void)[] = [];
  const pads: { id: ZoneId; x: number; z: number; ring: THREE.Mesh }[] = [];
  const steel = mat(COLORS.steel, { metalness: .4, roughness: .45 }), dark = mat(COLORS.dark), accent = mat(COLORS.accent), white = mat(COLORS.white), yellow = mat(COLORS.lane);

  const builders: Record<StationSpec['kind'], (g: THREE.Group) => Obstacle[]> = {
    molding: g => {
      g.add(box(7, 3, 3.2, white, 0, 1.5, 0), box(2.2, 1.6, 3.4, dark, -2.3, 3.8, 0), cylinder(.7, .4, 1.8, accent, 2.2, 3.9, 0));
      const base = cylinder(.6, .7, .6, accent, 4.6, .3, 1.6); g.add(base);
      const arm = new THREE.Group(); arm.position.set(4.6, .6, 1.6); g.add(arm);
      arm.add(box(.45, 2.6, .45, accent, 0, 1.3, 0));
      const fore = new THREE.Group(); fore.position.y = 2.6; arm.add(fore);
      fore.add(box(2.4, .35, .35, accent, 1.1, 0, 0), box(.5, .6, .6, dark, 2.4, -.2, 0));
      animated.push(t => { arm.rotation.y = Math.sin(t * .8) * .9; fore.rotation.z = Math.sin(t * 1.3) * .25; });
      return [{ x: 0, z: 0, hw: 3.6, hd: 1.8 }, { x: 4.6, z: 1.6, hw: .8, hd: .8 }];
    },
    vision: g => {
      g.add(box(8, .8, 1.6, dark, 0, .9, 0), box(.3, .9, 1.6, steel, -3.7, .45, 0), box(.3, .9, 1.6, steel, 3.7, .45, 0));
      g.add(box(.25, 4, .25, steel, 0, 2, -1.1), box(.25, .25, 1.4, steel, 0, 3.9, -.5), box(.6, .5, .5, dark, 0, 3.5, 0));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .1, 12, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.4 }));
      ring.rotation.x = Math.PI / 2; ring.position.set(0, 3.1, 0); g.add(ring);
      const parts = [0, 1, 2].map(i => { const p = box(.7, .4, .7, i === 1 ? accent : yellow, 0, 1.5, 0); g.add(p); return p; });
      animated.push(t => parts.forEach((p, i) => { p.position.x = ((t * 1.4 + i * 2.6) % 7.8) - 3.9; }));
      animated.push(t => { (ring.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.abs(Math.sin(t * 1.4)) > .96 ? 3 : 1.2; });
      return [{ x: 0, z: 0, hw: 4.1, hd: 1.3 }];
    },
    rack: g => {
      const leds: THREE.Mesh[] = [];
      for (const x of [-1.3, 1.3]) {
        g.add(box(2.4, 4.6, 1.6, dark, x, 2.3, 0));
        for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) {
          const led = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .05), new THREE.MeshStandardMaterial({ color: COLORS.green, emissive: COLORS.green, emissiveIntensity: 1 }));
          led.position.set(x - .6 + c * .6, .9 + r * .5, .82); g.add(led); leds.push(led);
        }
      }
      let last = 0;
      animated.push(t => { if (t - last < .18) return; last = t; for (const led of leds) if (Math.random() < .25) (led.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.random() < .5 ? .15 : 1.6; });
      return [{ x: 0, z: 0, hw: 2.6, hd: 1 }];
    },
    screw: g => {
      g.add(box(4.5, .25, 2.4, steel, 0, 1.6, 0));
      for (const [x, z] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) g.add(box(.2, 1.6, .2, steel, x, .8, z));
      g.add(box(2, .5, 1.4, dark, 0, 1.95, 0), box(.2, 3, .2, steel, 0, 3.2, -1.1), box(.2, .2, 1.2, steel, 0, 4.6, -.5));
      const driver = cylinder(.18, .14, 1.4, accent, 0, 3.6, 0); g.add(driver);
      const lamp = cylinder(.35, .35, .5, new THREE.MeshStandardMaterial({ color: COLORS.green, emissive: COLORS.green, emissiveIntensity: 1.4 }), 1.8, 2.05, -.7);
      g.add(lamp);
      animated.push(t => { const phase = (t * .6) % 1; driver.position.y = 3.6 - Math.max(0, Math.sin(phase * Math.PI * 2)) * .7; const ok = phase < .8; const m = lamp.material as THREE.MeshStandardMaterial; m.color.setHex(ok ? COLORS.green : COLORS.lane); m.emissive.setHex(ok ? COLORS.green : COLORS.lane); });
      return [{ x: 0, z: 0, hw: 2.4, hd: 1.4 }];
    },
    fixture: g => {
      g.add(box(5.5, 1.2, 2.6, steel, 0, .6, 0), box(1.6, .8, 1.6, dark, -1.4, 1.6, 0), box(1.2, .7, 1, white, 1.6, 1.55, 0));
      g.add(box(.2, 2.4, .2, steel, 2.9, 1.2, -1), box(1.6, 1.1, .15, dark, 2.9, 2.8, -1));
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.35, .85), new THREE.MeshStandardMaterial({ color: COLORS.blue, emissive: COLORS.blue, emissiveIntensity: .9 }));
      screen.position.set(2.9, 2.8, -.92); g.add(screen);
      animated.push(t => { (screen.material as THREE.MeshStandardMaterial).emissiveIntensity = .7 + Math.sin(t * 2) * .2; });
      return [{ x: .3, z: 0, hw: 3.2, hd: 1.4 }];
    },
    experience: g => {
      g.add(box(7, 4.4, .5, white, 0, 2.2, 0));
      const tex = textTexture([{ text: 'Experience', size: 84, weight: 700 }, { text: 'Automation Technician · 2025 –', size: 44, weight: 500, color: '#c2410c' }, { text: 'Application Engineer · 2022 – 23', size: 44, weight: 500, color: '#5d5f66' }, { text: 'Service Engineer · 2021 – 22', size: 44, weight: 500, color: '#5d5f66' }, { text: 'Panel Assembler · 2020 – 21', size: 44, weight: 500, color: '#5d5f66' }], 1024, 640);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 4.1), new THREE.MeshBasicMaterial({ map: tex }));
      board.position.set(0, 2.2, .26); g.add(board);
      return [{ x: 0, z: 0, hw: 3.6, hd: .5 }];
    },
    skills: g => {
      g.add(box(6, .15, 1.4, steel, 0, 1, 0), box(6, .15, 1.4, steel, 0, 2.2, 0), box(6, .15, 1.4, steel, 0, 3.4, 0));
      for (const x of [-2.9, 2.9]) g.add(box(.15, 3.6, 1.4, steel, x, 1.8, 0));
      const palette = [COLORS.accent, COLORS.blue, COLORS.lane, COLORS.green, COLORS.dark];
      for (let s = 0; s < 3; s++) for (let i = 0; i < 5; i++) g.add(box(.9, .7, 1, mat(palette[(i + s) % palette.length]), -2.2 + i * 1.1, 1.45 + s * 1.2, 0));
      return [{ x: 0, z: 0, hw: 3.1, hd: .8 }];
    },
    contact: g => {
      g.add(box(1.8, 3, 1, dark, 0, 1.5, 0));
      const tex = textTexture([{ text: 'Say hello', size: 72, weight: 700, color: '#f7f7f5' }, { text: 'Email · LinkedIn · Résumé', size: 40, weight: 500, color: '#ffb48f' }], 640, 400, '#c2410c');
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .95), new THREE.MeshBasicMaterial({ map: tex }));
      screen.position.set(0, 2.2, .51); g.add(screen);
      g.add(cylinder(.12, .12, 1.4, steel, 1.4, .7, 0), new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 12), accent));
      g.children[g.children.length - 1].position.set(1.4, 1.5, 0);
      return [{ x: 0, z: 0, hw: 1, hd: .6 }];
    },
  };

  for (const station of stations) {
    const g = new THREE.Group();
    g.position.set(station.x, 0, station.z);
    // Each station faces the middle of the floor.
    const facing = Math.atan2(-station.x, -station.z);
    g.rotation.y = facing;
    scene.add(g);
    const local = builders[station.kind](g);
    const cos = Math.cos(facing), sin = Math.sin(facing);
    for (const o of local) {
      const wx = station.x + o.x * cos + o.z * sin, wz = station.z - o.x * sin + o.z * cos;
      const hw = Math.abs(o.hw * cos) + Math.abs(o.hd * sin), hd = Math.abs(o.hw * sin) + Math.abs(o.hd * cos);
      obstacles.push({ x: wx, z: wz, hw, hd });
    }
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture([{ text: station.label, size: 64, weight: 700 }, { text: station.sub, size: 38, weight: 500, color: '#5d5f66' }], 1024, 220, 'rgba(255,255,255,.92)'), depthWrite: false }));
    label.scale.set(8, 1.72, 1); label.position.set(station.x, 6.6, station.z); scene.add(label);
    animated.push(t => { label.position.y = 6.6 + Math.sin(t * 1.5 + station.x) * .12; });
    const px = station.x + Math.sin(facing) * 5.4, pz = station.z + Math.cos(facing) * 5.4;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2, 2.35, 48), new THREE.MeshBasicMaterial({ color: COLORS.accent, transparent: true, opacity: .55 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(px, .04, pz); scene.add(ring);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(2, 48), new THREE.MeshBasicMaterial({ color: COLORS.accent, transparent: true, opacity: .08 }));
    fill.rotation.x = -Math.PI / 2; fill.position.set(px, .035, pz); scene.add(fill);
    pads.push({ id: station.id, x: px, z: pz, ring });
  }

  // Loose cones and crates to bump into.
  const props: Prop[] = [];
  const coneMat = mat(0xf97316), crateMat = mat(0xb08a5a);
  const addProp = (kind: 'cone' | 'crate', x: number, z: number) => {
    let mesh: THREE.Object3D;
    if (kind === 'cone') { const g = new THREE.Group(); g.add(cylinder(.05, .38, 1, coneMat, 0, .55, 0, 16), box(.9, .1, .9, coneMat, 0, .05, 0)); mesh = g; }
    else mesh = box(1.1, 1.1, 1.1, crateMat, 0, .55, 0);
    const holder = new THREE.Group(); holder.add(mesh); holder.position.set(x, 0, z); scene.add(holder);
    mesh.traverse(o => { o.castShadow = true; });
    props.push({ mesh: holder, x, z, vx: 0, vz: 0, r: kind === 'cone' ? .5 : .75, spin: 0 });
  };
  for (const [x, z] of [[-4, 2], [4, 2], [-12, 0], [12, 0], [0, -8], [-30, -2], [30, -2]]) addProp('cone', x, z);
  for (const [x, z] of [[-16, 18], [-15, 19.3], [16, 18], [17.2, 18.6], [-33, 22], [33, 22], [0, -30]]) addProp('crate', x, z);

  // The AGV: a low, flat automated cart with a safety beacon.
  const cart = new THREE.Group();
  cart.add(box(2.4, .55, 3.2, mat(COLORS.ink), 0, .55, 0), box(2.2, .12, 3, accent, 0, .9, 0), box(2.5, .2, .2, yellow, 0, .5, -1.62), box(2.5, .2, .2, yellow, 0, .5, 1.62));
  const wheels: THREE.Mesh[] = [];
  for (const [x, z] of [[-1.15, -1], [1.15, -1], [-1.15, 1], [1.15, 1]]) { const w = cylinder(.32, .32, .25, dark, x, .32, z, 16); w.rotation.z = Math.PI / 2; cart.add(w); wheels.push(w); }
  const beacon = cylinder(.18, .2, .35, new THREE.MeshStandardMaterial({ color: COLORS.lane, emissive: COLORS.lane, emissiveIntensity: 1.6 }), .7, 1.15, .9);
  cart.add(beacon, box(.6, .25, .35, white, 0, 1.08, -1.1));
  const eyes = [-.45, .45].map(x => { const e = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .05), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9be7ff, emissiveIntensity: 2 })); e.position.set(x, .62, -1.63); cart.add(e); return e; });
  void eyes;
  cart.traverse(o => { o.castShadow = true; });
  scene.add(cart);

  const state = { x: 0, z: 19, heading: 0, speed: 0, zone: null as ZoneId | null };
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  let inputEnabled = true;
  const keyMap: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'brake' };
  const typing = () => { const el = document.activeElement; return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable); };
  const down = (e: KeyboardEvent) => { const k = keyMap[e.code]; if (!k || !inputEnabled || typing()) return; keys.add(k); e.preventDefault(); };
  const up = (e: KeyboardEvent) => { const k = keyMap[e.code]; if (k) keys.delete(k); };
  window.addEventListener('keydown', down); window.addEventListener('keyup', up);
  const blur = () => keys.clear(); window.addEventListener('blur', blur);

  const camOffset = new THREE.Vector3(0, 25, 23);
  const resize = () => { const w = container.clientWidth, h = container.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; const portrait = camera.aspect < 1; camera.fov = portrait ? 52 : 40; camOffset.set(0, portrait ? 30 : 25, portrait ? 24 : 23); camera.updateProjectionMatrix(); };
  const observer = new ResizeObserver(resize); observer.observe(container); resize();

  const collide = (x: number, z: number, r: number) => {
    let nx = x, nz = z, hit = false;
    for (const o of obstacles) {
      const cx = Math.max(o.x - o.hw, Math.min(nx, o.x + o.hw)), cz = Math.max(o.z - o.hd, Math.min(nz, o.z + o.hd));
      const dx = nx - cx, dz = nz - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) { const d = Math.sqrt(d2) || .001; nx = cx + dx / d * r; nz = cz + dz / d * r; hit = true; }
    }
    return { x: nx, z: nz, hit };
  };

  const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3(state.x, 0, state.z).add(camOffset), camGoal = new THREE.Vector3();
  camera.position.copy(camPos);
  const timer = new THREE.Timer();
  let running = true, raf = 0, elapsed = 0;

  const step = (dt: number) => {
    const forward = Math.max(-1, Math.min(1, (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) - stick.y));
    const turn = Math.max(-1, Math.min(1, (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0) - stick.x));
    const max = forward < 0 ? 6 : 13;
    state.speed += forward * 26 * dt;
    state.speed *= keys.has('brake') ? Math.pow(.02, dt) : Math.pow(forward ? .55 : .2, dt);
    state.speed = Math.max(-max, Math.min(max, state.speed));
    state.heading += turn * dt * 2.6 * Math.min(1, Math.abs(state.speed) / 4 + .25) * (state.speed < -.1 ? -1 : 1);
    let x = state.x - Math.sin(state.heading) * state.speed * dt, z = state.z - Math.cos(state.heading) * state.speed * dt;
    const c = collide(x, z, 1.6); x = c.x; z = c.z;
    if (c.hit) state.speed *= .6;
    const vx = (x - state.x) / Math.max(dt, 1e-4), vz = (z - state.z) / Math.max(dt, 1e-4);
    state.x = x; state.z = z;

    for (const p of props) {
      const dx = p.x - state.x, dz = p.z - state.z, d = Math.hypot(dx, dz), min = p.r + 1.6;
      if (d < min && d > 0) { const push = (min - d); p.x += dx / d * push; p.z += dz / d * push; p.vx += dx / d * Math.abs(state.speed) * .9 + vx * .35; p.vz += dz / d * Math.abs(state.speed) * .9 + vz * .35; p.spin += (Math.random() - .5) * 6; }
      p.x += p.vx * dt; p.z += p.vz * dt;
      const pc = collide(p.x, p.z, p.r); if (pc.hit) { p.vx *= -.4; p.vz *= -.4; }
      p.x = pc.x; p.z = pc.z;
      const f = Math.pow(.12, dt); p.vx *= f; p.vz *= f; p.spin *= f;
      p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.y += p.spin * dt;
    }

    cart.position.set(state.x, 0, state.z); cart.rotation.y = state.heading;
    cart.rotation.x = THREE.MathUtils.lerp(cart.rotation.x, -forward * .03, .1);
    for (const w of wheels) w.rotation.x -= state.speed * dt / .32;
    (beacon.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.abs(state.speed) > .5 ? (Math.sin(elapsed * 12) > 0 ? 2.4 : .3) : 1;

    let zone: ZoneId | null = null;
    for (const pad of pads) {
      const inside = Math.hypot(pad.x - state.x, pad.z - state.z) < 2.6;
      if (inside) zone = pad.id;
      (pad.ring.material as THREE.MeshBasicMaterial).opacity = inside ? 1 : .45 + Math.sin(elapsed * 3) * .15;
      pad.ring.scale.setScalar(inside ? 1.08 : 1);
    }
    if (zone !== state.zone) { state.zone = zone; onZone(zone); }

    camTarget.set(state.x, 0, state.z - 2);
    camPos.lerp(camGoal.set(state.x, 0, state.z).add(camOffset), 1 - Math.pow(.02, dt));
    camera.position.copy(camPos); camera.lookAt(camTarget);
    sun.position.set(state.x - 18, 34, state.z + 20); sun.target.position.set(state.x, 0, state.z);
  };

  const frame = () => {
    raf = 0;
    if (!running) return;
    timer.update(); const dt = Math.min(timer.getDelta(), 1 / 20);
    elapsed += dt;
    for (const fn of animated) fn(elapsed);
    step(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  frame();

  const setRunning = (value: boolean) => { if (value === running) return; running = value; if (value) { timer.update(); if (!raf) raf = requestAnimationFrame(frame); } else { cancelAnimationFrame(raf); raf = 0; keys.clear(); } };
  const visibility = () => setRunning(!document.hidden);
  document.addEventListener('visibilitychange', visibility);

  return {
    teleport(id) {
      const pad = pads.find(p => p.id === id); if (!pad) return;
      state.x = pad.x; state.z = pad.z; state.speed = 0; stick.x = 0; stick.y = 0;
      const station = stations.find(s => s.id === id)!;
      state.heading = Math.atan2(pad.x - station.x, pad.z - station.z);
    },
    setRunning,
    setInputEnabled(enabled) { inputEnabled = enabled; if (!enabled) keys.clear(); },
    setStick(x, y) { stick.x = x; stick.y = y; },
    dispose() {
      running = false; cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility); observer.disconnect();
      scene.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; for (const x of mats) { (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); } });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
