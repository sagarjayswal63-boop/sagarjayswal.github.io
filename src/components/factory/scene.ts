import * as THREE from 'three';

export type ZoneId = string;
export type StationKind = 'shiftsense' | 'twin' | 'molding' | 'vision' | 'rack' | 'screw' | 'fixture' | 'experience' | 'skills' | 'contact';
export interface StationSpec { id: ZoneId; label: string; sub: string; kind: StationKind; x: number; z: number; facing?: number; }
export interface FactoryHandle { teleport(id: ZoneId): void; dispose(): void; setRunning(running: boolean): void; setInputEnabled(enabled: boolean): void; setStick(x: number, y: number): void; }

const COLORS = { floor: 0xdedbd3, lane: 0xf2c200, accent: 0xc2410c, steel: 0x9ca3af, dark: 0x2b2d31, ink: 0x16161a, white: 0xf7f7f5, green: 0x22c55e, red: 0xef4444, blue: 0x3b82f6, amber: 0xf59e0b, cyan: 0x22d3ee, mould: 0x3f6ea8, wood: 0xb08a5a, rackBlue: 0x2f5d9e, skin: 0xd9a27a };
const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: .05, ...extra });
const glow = (color: number, intensity = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity });
const FONT = '"Space Grotesk", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

function textTexture(lines: { text: string; size: number; weight?: number; color?: string; font?: string }[], width: number, height: number, bg?: string) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, 0, width, height, 28); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const total = lines.reduce((sum, line) => sum + line.size * 1.25, 0);
  let y = height / 2 - total / 2;
  for (const line of lines) {
    ctx.font = `${line.weight ?? 600} ${line.size}px ${line.font ?? FONT}`;
    ctx.fillStyle = line.color ?? '#16161a';
    y += line.size * 1.25 / 2; ctx.fillText(line.text, width / 2, y); y += line.size * 1.25 / 2;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

/** A canvas you can redraw every few frames (machine screens). */
function liveScreen(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, t: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const update = (t: number) => { draw(ctx, t); texture.needsUpdate = true; };
  update(0);
  return { texture, update };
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
/** A horizontal cylinder lying along the x axis. */
function rod(r: number, length: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = cylinder(r, r, length, material, x, y, z, 14); mesh.rotation.z = Math.PI / 2; return mesh;
}
function flat(w: number, d: number, material: THREE.Material, x = 0, z = 0, y = .03) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); return mesh;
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
  scene.fog = new THREE.Fog(0xeceae4, 58, 118);
  const camera = new THREE.PerspectiveCamera(40, 1, .5, 220);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b4a8, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-18, 34, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 100 });
  sun.shadow.bias = -.0004;
  scene.add(sun, sun.target);

  const steel = mat(COLORS.steel, { metalness: .4, roughness: .45 }), dark = mat(COLORS.dark), accent = mat(COLORS.accent), white = mat(COLORS.white), yellow = mat(COLORS.lane);
  const ink = mat(COLORS.ink), wood = mat(COLORS.wood), mouldMat = mat(COLORS.mould, { metalness: .35, roughness: .4 }), chrome = mat(0xd7dce2, { metalness: .8, roughness: .25 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: .22, roughness: .1, depthWrite: false });
  const panelGrey = mat(0xd5d7da), backplate = mat(0xe8a64a), duct = mat(0xb9bcc2), cardboard = mat(0xc49a63);

  // Floor, safety lanes and the name painted on the concrete.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 100), mat(COLORS.floor, { roughness: .95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const laneMat = new THREE.MeshBasicMaterial({ color: COLORS.lane }), walkMat = new THREE.MeshBasicMaterial({ color: 0x4caf7a });
  const lane = (w: number, d: number, x: number, z: number, m: THREE.Material = laneMat) => scene.add(flat(w, d, m, x, z, .02));
  lane(86, .35, 0, -32); lane(86, .35, 0, 36); lane(.35, 68, -43, 2); lane(.35, 68, 43, 2);
  for (let i = -40; i <= 40; i += 4) lane(2, .25, i, 2);
  for (let i = 0; i < 7; i++) lane(.6, 3, -3 + i, 24.5, walkMat); // pedestrian crossing
  const nameTex = textTexture([{ text: 'SAGAR JAYSWAL', size: 150, weight: 700 }, { text: 'AUTOMATION & CONTROLS TECHNICIAN', size: 58, weight: 500, color: '#c2410c' }], 2048, 512);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshBasicMaterial({ map: nameTex, transparent: true }));
  name.rotation.x = -Math.PI / 2; name.position.set(0, .03, 9); scene.add(name);
  const hintTex = textTexture([{ text: 'Drive onto a glowing pad to open a project', size: 54, weight: 500, color: '#5d5f66' }], 1536, 160);
  const hint = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.45), new THREE.MeshBasicMaterial({ map: hintTex, transparent: true }));
  hint.rotation.x = -Math.PI / 2; hint.position.set(0, .03, 14.5); scene.add(hint);

  // Perimeter wall so the cart stays on the floor.
  const obstacles: Obstacle[] = [{ x: 0, z: -45, hw: 60, hd: 1 }, { x: 0, z: 45, hw: 60, hd: 1 }, { x: -53, z: 0, hw: 1, hd: 50 }, { x: 53, z: 0, hw: 1, hd: 50 }];
  const wallMat = mat(0xcfcac0);
  scene.add(box(106, 2.4, 1, wallMat, 0, 1.2, -45), box(106, 2, 1, wallMat, 0, 1, 45), box(1, 2.4, 90, wallMat, -53, 1.2, 0), box(1, 2.4, 90, wallMat, 53, 1.2, 0));

  const animated: ((t: number, dt: number) => void)[] = [];
  const pads: { id: ZoneId; x: number; z: number; ring: THREE.Mesh }[] = [];
  const labels = new Map<ZoneId, THREE.SpriteMaterial>();

  // A simple person: work boots, hi-vis vest and a hard hat.
  const person = (vest: number, hat: number) => {
    const g = new THREE.Group();
    g.add(box(.22, .85, .26, ink, -.14, .43, 0), box(.22, .85, .26, ink, .14, .43, 0));
    g.add(box(.62, .82, .36, mat(vest), 0, 1.27, 0), box(.64, .08, .38, mat(0xe5e7eb, { emissive: 0x666666 }), 0, 1.15, 0));
    g.add(box(.16, .7, .2, mat(vest), -.4, 1.25, 0), box(.16, .7, .2, mat(vest), .4, 1.25, 0));
    const head = new THREE.Mesh(new THREE.SphereGeometry(.21, 14, 10), mat(COLORS.skin)); head.position.y = 1.9; head.castShadow = true; g.add(head);
    g.add(cylinder(.24, .27, .14, mat(hat), 0, 2.07, 0), cylinder(.31, .31, .03, mat(hat), 0, 2.0, .04));
    return g;
  };
  // Red / amber / green tower light. Returns the three lamp materials.
  const stackLight = (g: THREE.Group, x: number, y: number, z: number) => {
    g.add(cylinder(.05, .05, .5, steel, x, y + .25, z));
    const lamps = [COLORS.green, COLORS.amber, COLORS.red].map((c, i) => { const m = glow(c, i === 0 ? 1.6 : .08); g.add(cylinder(.17, .17, .3, m, x, y + .65 + i * .32, z, 16)); return m; });
    g.add(cylinder(.12, .17, .1, dark, x, y + 1.62, z, 16));
    return lamps;
  };
  const screenPlane = (texture: THREE.Texture, w: number, h: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  const conveyor = (g: THREE.Group, length: number, x: number, z: number, y = 1, width = 1.2) => {
    g.add(box(length, .14, width, ink, x, y, z), box(length, .22, .1, steel, x, y + .05, z - width / 2 - .05), box(length, .22, .1, steel, x, y + .05, z + width / 2 + .05));
    for (let i = 0; i <= Math.floor(length / 2); i++) { const lx = x - length / 2 + .3 + i * (length - .6) / Math.max(1, Math.floor(length / 2)); g.add(box(.12, y, .12, steel, lx, y / 2, z - width / 2 + .1), box(.12, y, .12, steel, lx, y / 2, z + width / 2 - .1)); }
    g.add(rod(.12, width + .2, dark, x - length / 2, y, z), rod(.12, width + .2, dark, x + length / 2, y, z));
    (g.children[g.children.length - 1] as THREE.Mesh).rotation.set(Math.PI / 2, 0, 0);
    (g.children[g.children.length - 2] as THREE.Mesh).rotation.set(Math.PI / 2, 0, 0);
  };
  const ease = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v);

  const builders: Record<StationKind, (g: THREE.Group) => Obstacle[]> = {
    // ---- An injection moulding cell: clamp, mould, barrel, hopper, top-entry robot, conveyor, guarding.
    molding: g => {
      g.add(box(11, 1.2, 2.6, white, 0, .6, 0), box(11.02, .16, 2.62, accent, 0, 1.05, 0));
      // Clamp unit: rear platen, tie bars, moving platen, fixed platen, mould halves.
      g.add(box(.5, 2.4, 2.4, steel, -5, 2.4, 0), cylinder(.45, .45, .9, dark, -5.6, 2.4, 0), box(.55, 2.8, 2.6, steel, -.6, 2.6, 0));
      (g.children[g.children.length - 2] as THREE.Mesh).rotation.z = Math.PI / 2;
      for (const y of [1.55, 3.45]) for (const z of [-.95, .95]) g.add(rod(.12, 4.6, chrome, -2.85, y, z));
      g.add(box(.5, 1.5, 1.5, mouldMat, -1.12, 2.5, 0));
      const moving = new THREE.Group(); g.add(moving);
      moving.add(box(.45, 2.5, 2.45, steel, 0, 2.5, 0), box(.5, 1.5, 1.5, mouldMat, .45, 2.5, 0), box(.1, .25, .25, yellow, .73, 3.05, .45));
      // Injection unit: carriage, barrel with heater bands, nozzle, hopper and dryer, drive.
      g.add(box(4.8, .55, 1.3, dark, 2.7, 1.45, 0));
      const barrel = new THREE.Group(); g.add(barrel);
      barrel.add(rod(.3, 4.2, steel, 2.3, 2.3, 0), new THREE.Mesh(new THREE.ConeGeometry(.3, .5, 14), steel));
      const nozzle = barrel.children[1] as THREE.Mesh; nozzle.rotation.z = Math.PI / 2; nozzle.position.set(-.05, 2.3, 0);
      const heat = glow(0xff6a2a, .25);
      for (let i = 0; i < 5; i++) barrel.add(rod(.37, .32, heat, .7 + i * .7, 2.3, 0));
      barrel.add(box(1.4, 1.3, 1.4, dark, 4.6, 2.45, 0), cylinder(.7, .18, 1.2, white, 3.1, 3.5, 0), cylinder(.55, .55, 1.3, mat(0x9aa4ae), 3.1, 4.75, 0), cylinder(.3, .3, .3, dark, 3.1, 5.55, 0));
      // Safety guarding: polycarbonate doors on the operator side and a fence behind.
      g.add(box(5.2, 2.6, .06, glass, -2.8, 2.5, 1.42), box(5.2, .1, .1, yellow, -2.8, 3.82, 1.42), box(.1, 2.6, .1, yellow, -5.4, 2.5, 1.42), box(.1, 2.6, .1, yellow, -.2, 2.5, 1.42));
      // Operator HMI and stack light.
      const hmi = liveScreen(256, 160, (ctx, t) => {
        ctx.fillStyle = '#0d1f33'; ctx.fillRect(0, 0, 256, 160); ctx.fillStyle = '#7dd3fc'; ctx.font = `700 20px ${MONO}`; ctx.textAlign = 'left';
        ctx.fillText('AUTO  CYCLE', 14, 30); ctx.fillStyle = '#e5f3ff'; ctx.font = `700 34px ${MONO}`; ctx.fillText('28.4 s', 14, 72);
        ctx.font = `500 18px ${MONO}`; ctx.fillStyle = '#9fb6cc'; ctx.fillText(`SHOTS ${String(1284 + Math.floor(t / 6)).padStart(5, '0')}`, 14, 106); ctx.fillText('MELT  232 °C', 14, 134);
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(228, 26, 9, 0, 7); ctx.fill();
      });
      g.add(box(.12, 1.6, .12, steel, 1.1, .8, 1.75), box(1.05, .75, .14, dark, 1.1, 1.95, 1.75));
      const hmiScreen = screenPlane(hmi.texture, .92, .58); hmiScreen.position.set(1.1, 1.95, 1.83); g.add(hmiScreen);
      const lamps = stackLight(g, -5.6, 3.6, .9);
      const operator = person(0xf97316, 0xfacc15); operator.position.set(2.1, 0, 2.2); operator.rotation.y = Math.PI * .9; g.add(operator);
      // Top-entry linear robot (Wittmann style) over the mould, reaching a conveyor behind the machine.
      g.add(box(.3, 1.6, .3, steel, -.75, 4.7, 0), box(.32, .38, 6.4, accent, -1.35, 5.55, -2.4), box(.34, .1, 6.42, dark, -1.35, 5.3, -2.4));
      const carriage = new THREE.Group(); carriage.position.set(-1.35, 5.2, 0); g.add(carriage);
      carriage.add(box(.62, .5, .62, accent, 0, 0, 0));
      const arm = new THREE.Group(); carriage.add(arm);
      arm.add(box(.2, 2.4, .2, steel, 0, -1.2, 0), box(.55, .14, .45, dark, 0, -2.45, 0));
      const held = box(.42, .22, .32, accent, 0, -2.65, 0); arm.add(held);
      conveyor(g, 6, -.4, -4.6, 1);
      g.add(box(1.7, 1.25, 1.7, cardboard, 3.6, .63, -4.6), box(1.74, .05, 1.74, mat(0x8a6a44), 3.6, 1.26, -4.6));
      const parts = [0, 1, 2, 3].map(() => { const p = box(.42, .22, .32, accent, 0, -10, 0); g.add(p); return { mesh: p, x: 0, active: false }; });
      let dropped = -1, lastShot = 0;
      animated.push((t, dt) => {
        const c = t % 6;
        const open = c < 1 ? 1 - ease(c) : c < 3 ? 0 : c < 4 ? ease(c - 3) : 1;
        moving.position.x = -3.75 + (1 - open) * 2.1;
        barrel.position.x = c > 1 && c < 2.6 ? -.12 : 0;
        heat.emissiveIntensity = c > 1 && c < 3 ? .9 + Math.sin(t * 9) * .3 : .3;
        let cz = 0, drop = 0;
        if (c < 3) cz = -4.6 * (1 - ease(c / 2.5));
        else if (c < 4) cz = 0;
        else if (c < 5) { cz = 0; drop = Math.sin((c - 4) * Math.PI) * 1.05; }
        else cz = -4.6 * ease(c - 5);
        carriage.position.z = cz; arm.position.y = -drop;
        held.visible = c >= 4.5 && c < 5.98;
        const cycle = Math.floor(t / 6);
        if (c > 5.95 && dropped !== cycle) { dropped = cycle; const free = parts.find(p => !p.active); if (free) { free.active = true; free.x = -1.35; } }
        for (const p of parts) { if (!p.active) continue; p.x += dt * 1.1; p.mesh.position.set(p.x, 1.2, -4.6); if (p.x > 2.9) { p.active = false; p.mesh.position.y = -10; } }
        if (t - lastShot > 1) { lastShot = t; hmi.update(t); }
        const fault = (t % 48) > 44; lamps[0].emissiveIntensity = fault ? .08 : 1.6; lamps[1].emissiveIntensity = fault ? (Math.sin(t * 8) > 0 ? 1.8 : .1) : .08;
      });
      return [{ x: -.2, z: 0, hw: 5.9, hd: 1.5 }, { x: -.4, z: -4.6, hw: 3.2, hd: .8 }, { x: 3.6, z: -4.6, hw: .9, hd: .9 }, { x: 1.1, z: 1.75, hw: .55, hd: .2 }];
    },
    // ---- Vision inspection: conveyor, camera with ring light, reject pusher and bin.
    vision: g => {
      conveyor(g, 9, 0, 0, 1, 1.4);
      g.add(box(.22, 3.6, .22, steel, -.9, 1.8, -1.1), box(.22, 3.6, .22, steel, .9, 1.8, -1.1), box(2.1, .22, .22, steel, 0, 3.6, -1.1), box(.22, .22, 1.3, steel, 0, 3.6, -.45));
      g.add(box(.55, .7, .5, dark, 0, 3.15, 0), box(.32, .2, .32, ink, 0, 2.75, 0));
      const ringMat = glow(0xffffff, 1.2); const ring = new THREE.Mesh(new THREE.TorusGeometry(.48, .09, 12, 32), ringMat);
      ring.rotation.x = Math.PI / 2; ring.position.set(0, 2.6, 0); g.add(ring);
      g.add(box(.4, .4, .9, steel, 2.6, 1.35, .95), box(1.4, .8, 1.1, mat(0xdc2626), 2.6, .4, -1.75), box(1.44, .06, 1.14, dark, 2.6, .82, -1.75));
      const rodMesh = box(.18, .18, .8, chrome, 2.6, 1.35, .3); g.add(rodMesh);
      const pad = box(.5, .35, .08, dark, 2.6, 1.35, -.1); g.add(pad);
      const lamps = stackLight(g, -4.4, 1.2, -1);
      const count = liveScreen(256, 128, (ctx, t) => {
        const ok = 1204 + Math.floor(t / 2.6), ng = 12 + Math.floor(t / 13);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 256, 128); ctx.textAlign = 'left'; ctx.font = `700 26px ${MONO}`;
        ctx.fillStyle = '#4ade80'; ctx.fillText(`OK ${ok}`, 16, 48); ctx.fillStyle = '#f87171'; ctx.fillText(`NG ${ng}`, 16, 96);
      });
      g.add(box(.12, 1.7, .12, steel, -3, .85, 1.3), box(1.2, .66, .12, dark, -3, 2, 1.3));
      const sc = screenPlane(count.texture, 1.05, .55); sc.position.set(-3, 2, 1.37); g.add(sc);
      const parts = [0, 1, 2].map(i => { const bad = i === 1; const p = box(.7, .4, .7, bad ? mat(COLORS.red) : yellow, 0, 1.3, 0); g.add(p); return { mesh: p, bad, x: -4.2 + i * 2.8, z: 0 }; });
      let lastDraw = 0;
      animated.push((t, dt) => {
        let pushing = 0;
        for (const p of parts) {
          if (p.z === 0) p.x += dt * 1.4;
          if (p.bad && p.x >= 2.6 && p.z === 0) { p.x = 2.6; p.z = -.001; }
          if (p.z < 0) { p.z -= dt * 2.2; pushing = 1; if (p.z < -1.8) { p.z = 0; p.x = -4.4; } }
          if (p.x > 4.4) p.x = -4.4;
          p.mesh.position.set(p.x, p.z < -1.2 ? 1.3 - (-p.z - 1.2) * 1.4 : 1.3, p.z);
        }
        rodMesh.position.z = pushing ? .3 - .5 : .3; pad.position.z = pushing ? -.6 : -.1;
        const flash = parts.some(p => Math.abs(p.x) < .2 && p.z === 0); ringMat.emissiveIntensity = flash ? 3.4 : 1;
        lamps[0].emissiveIntensity = pushing ? .08 : 1.6; lamps[1].emissiveIntensity = pushing ? 1.8 : .08;
        if (t - lastDraw > .8) { lastDraw = t; count.update(t); }
      });
      return [{ x: 0, z: -.2, hw: 4.7, hd: 1.4 }, { x: 2.6, z: -1.75, hw: .8, hd: .6 }, { x: -3, z: 1.3, hw: .6, hd: .2 }];
    },
    // ---- Control room: an open PLC panel (I/O cards, terminals, ducts), a server rack and the backup desk.
    rack: g => {
      g.add(box(3.4, 4.2, 1, panelGrey, -2.2, 2.1, 0), box(3.1, 3.8, .05, backplate, -2.2, 2.15, .48));
      const door = box(3.3, 4, .08, panelGrey, 0, 0, 0); const hinge = new THREE.Group(); hinge.position.set(-3.9, 2.1, .52); hinge.add(door); door.position.x = 1.65; hinge.rotation.y = -2.75; g.add(hinge);
      g.add(box(2.9, .22, .14, duct, -2.2, 3.7, .55), box(2.9, .22, .14, duct, -2.2, 2.35, .55), box(2.9, .22, .14, duct, -2.2, 1.0, .55), box(.22, 3.1, .14, duct, -3.55, 2.3, .55));
      const leds: THREE.MeshStandardMaterial[] = [];
      g.add(box(.42, .8, .3, mat(0x1f2a37), -3.05, 3.05, .62), box(.35, .7, .3, mat(0x3d4a5c), -2.65, 3.05, .62));
      for (let i = 0; i < 6; i++) {
        g.add(box(.22, .72, .3, mat(0x27303b), -2.32 + i * .25, 3.05, .62));
        for (let r = 0; r < 3; r++) { const m = glow(i % 2 ? COLORS.green : COLORS.amber, 1); const led = box(.06, .05, .02, m, -2.32 + i * .25, 3.3 - r * .14, .78); g.add(led); leds.push(m); }
      }
      const termColors = [0x9ca3af, 0x3b82f6, 0xeab308, 0x9ca3af, 0x22c55e];
      for (let i = 0; i < 20; i++) g.add(box(.1, .38, .22, mat(termColors[i % termColors.length]), -3.3 + i * .12, 1.7, .62));
      g.add(box(.5, .6, .3, mat(0x1f2937), -1.05, 1.7, .62));
      // Server rack and the backup desk.
      g.add(box(1.6, 4.4, 1.4, ink, 1.6, 2.2, -.1));
      for (let r = 0; r < 8; r++) { g.add(box(1.35, .38, .05, mat(0x30353d), 1.6, .8 + r * .45, .62)); for (let c = 0; c < 3; c++) { const m = glow(COLORS.green, 1); g.add(box(.1, .06, .03, m, 1.05 + c * .18, .8 + r * .45, .66)); leds.push(m); } }
      g.add(box(2.2, .1, 1, wood, 4, 1.3, .3), box(.1, 1.25, .9, steel, 3, .62, .3), box(.1, 1.25, .9, steel, 5, .62, .3));
      const backup = liveScreen(256, 160, (ctx, t) => {
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 256, 160); ctx.fillStyle = '#0f172a'; ctx.textAlign = 'left'; ctx.font = `700 18px ${FONT}`; ctx.fillText('Backup Manager', 12, 26);
        ['PLC  Cell 04', 'HMI  Cell 04', 'Robot  W-12', 'Vision  IV3'].forEach((row, i) => { ctx.fillStyle = '#334155'; ctx.font = `500 14px ${MONO}`; ctx.fillText(row, 12, 56 + i * 24); const done = (t / 1.5 + i) % 5 > 1; ctx.fillStyle = done ? '#16a34a' : '#d97706'; ctx.fillText(done ? 'SHA-256 ✓' : 'zipping…', 150, 56 + i * 24); });
      });
      g.add(box(1.2, .05, .8, dark, 4, 1.37, .4));
      const lap = screenPlane(backup.texture, 1.15, .72); lap.position.set(4, 1.78, .05); lap.rotation.x = -.25; g.add(lap);
      const tech = person(0x2563eb, 0xffffff); tech.position.set(-1.2, 0, 1.6); tech.rotation.y = Math.PI; g.add(tech);
      let last = 0;
      animated.push(t => { if (t - last < .2) return; last = t; for (const m of leds) if (Math.random() < .22) m.emissiveIntensity = Math.random() < .45 ? .12 : 1.7; if (Math.floor(t * 5) % 7 === 0) backup.update(t); });
      return [{ x: -2.2, z: 0, hw: 1.8, hd: .6 }, { x: 1.6, z: -.1, hw: .85, hd: .75 }, { x: 4, z: .3, hw: 1.15, hd: .55 }];
    },
    // ---- Screw assembly station with light curtain and good/reject lamp.
    screw: g => {
      g.add(box(4.5, .25, 2.4, steel, 0, 1.6, 0));
      for (const [x, z] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) g.add(box(.2, 1.6, .2, steel, x, .8, z));
      g.add(box(2, .5, 1.4, dark, 0, 1.95, 0), box(.2, 3, .2, steel, 0, 3.2, -1.1), box(.2, .2, 1.2, steel, 0, 4.6, -.5));
      const driver = cylinder(.18, .14, 1.4, accent, 0, 3.6, 0); g.add(driver);
      const lamp = glow(COLORS.green, 1.4); g.add(cylinder(.35, .35, .5, lamp, 1.8, 2.05, -.7));
      for (const x of [-2.2, 2.2]) { g.add(box(.16, 2.2, .16, dark, x, 2.85, 1.15)); for (let i = 0; i < 6; i++) g.add(box(.04, .04, .04, glow(COLORS.red, 2), x + (x < 0 ? .1 : -.1), 2 + i * .3, 1.15)); }
      g.add(box(.9, .12, .7, yellow, -1.4, 1.79, .4), box(.9, .12, .7, yellow, 1.4, 1.79, .4));
      animated.push(t => { const phase = (t * .6) % 1; driver.position.y = 3.6 - Math.max(0, Math.sin(phase * Math.PI * 2)) * .7; const ok = phase < .8; lamp.color.setHex(ok ? COLORS.green : COLORS.lane); lamp.emissive.setHex(ok ? COLORS.green : COLORS.lane); });
      return [{ x: 0, z: 0, hw: 2.4, hd: 1.4 }];
    },
    // ---- Multi-model fixture: pneumatic clamps, part nest and HMI.
    fixture: g => {
      g.add(box(5.5, 1.2, 2.6, steel, 0, .6, 0), box(1.6, .8, 1.6, dark, -1.4, 1.6, 0), box(1.2, .7, 1, white, 1.6, 1.55, 0));
      const clamps = [-2.4, -.4].map(x => { const pivot = new THREE.Group(); pivot.position.set(x, 1.3, .9); pivot.add(box(.18, .18, .9, accent, 0, 0, -.45)); g.add(pivot, cylinder(.14, .14, .7, chrome, x, .85, 1.1)); return pivot; });
      // Torque gun on a balancer, vision camera over the nest, label printer.
      g.add(box(.18, 3.4, .18, steel, -3.1, 1.7, -1), box(2.2, .16, .16, steel, -2.1, 3.35, -1), cylinder(.12, .12, .5, dark, -1.4, 3.05, -1));
      const gun = new THREE.Group(); gun.position.set(-1.4, 2.75, -1); gun.add(cylinder(.02, .02, .9, ink, 0, -.45, 0, 6), box(.22, .55, .22, accent, 0, -1.05, 0), box(.12, .3, .12, chrome, 0, -1.45, 0)); g.add(gun);
      g.add(box(.16, 2.6, .16, steel, .2, 1.3, -1.15), box(.16, .16, 1.1, steel, .2, 2.55, -.65), box(.4, .45, .4, dark, .2, 2.3, -.2), box(.26, .12, .26, glow(COLORS.green, 1.2), .2, 2.03, -.2));
      g.add(box(.9, .6, .8, white, 1.6, 2.2, -.5), box(.5, .03, .4, mat(0xffffff), 1.6, 2.12, .02));
      animated.push(t => { const down = (t % 4) > 1.4 && (t % 4) < 3; gun.position.y = THREE.MathUtils.lerp(gun.position.y, down ? 2.35 : 2.75, .1); gun.rotation.y += down ? .3 : 0; });
      g.add(box(.2, 2.4, .2, steel, 2.9, 1.2, -1), box(1.6, 1.1, .15, dark, 2.9, 2.8, -1));
      const hmi = liveScreen(256, 160, (ctx, t) => {
        const model = ['MODEL A', 'MODEL B', 'MODEL C'][Math.floor(t / 6) % 3];
        ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, 256, 160); ctx.fillStyle = '#dbeafe'; ctx.textAlign = 'left'; ctx.font = `700 28px ${MONO}`; ctx.fillText(model, 16, 52);
        ctx.font = `500 18px ${MONO}`; ctx.fillText('CLAMPS  OK', 16, 96); ctx.fillText('SENSORS 4/4', 16, 128);
      });
      const screen = screenPlane(hmi.texture, 1.35, .85); screen.position.set(2.9, 2.8, -.92); g.add(screen);
      let last = 0;
      animated.push(t => { const closed = (t % 4) > 1.2 && (t % 4) < 3.4; for (const c of clamps) c.rotation.x = THREE.MathUtils.lerp(c.rotation.x, closed ? 0 : -1.1, .12); if (t - last > 1) { last = t; hmi.update(t); } });
      return [{ x: .3, z: 0, hw: 3.2, hd: 1.4 }];
    },
    // ---- ShiftSense: a technician's laptop reading ONE alarm bit from a machine. Read-only.
    shiftsense: g => {
      // The machine whose alarm bit is read.
      g.add(box(3.2, 1.8, 1.8, white, -4.2, .9, -.6), box(3.22, .14, 1.82, accent, -4.2, 1.45, -.6), box(1.2, .9, 1.4, steel, -5.1, 2.25, -.6));
      const beaconMat = glow(COLORS.red, .1); g.add(cylinder(.22, .22, .35, beaconMat, -3.2, 2.0, .1, 16));
      const io = glow(COLORS.green, .1); g.add(box(.5, .5, .2, panelGrey, -2.55, 1.2, .2), box(.12, .08, .04, io, -2.55, 1.3, .32));
      // The signal: one yellow-black cable in a floor trench to the desk.
      for (let i = 0; i < 12; i++) g.add(flat(.32, .3, i % 2 ? laneMat : new THREE.MeshBasicMaterial({ color: 0x16161a }), -2.3 + i * .32, .45, .04));
      const tag = textTexture([{ text: '1 alarm bit · read-only', size: 46, weight: 600, color: '#16161a' }], 640, 90);
      g.add(flat(2.6, .37, new THREE.MeshBasicMaterial({ map: tag, transparent: true }), -.6, 1.05, .045));
      // Desk, laptop and a wall screen showing the live board.
      g.add(box(3.6, .1, 1.6, wood, 2.6, 1.3, -.2));
      for (const [x, z] of [[1, -.9], [4.2, -.9], [1, .5], [4.2, .5]]) g.add(box(.1, 1.25, .1, steel, x, .62, z));
      const alarms = [{ m: 'M07', c: '#ef4444', s: 'ESCALATED' }, { m: 'M22', c: '#f59e0b', s: 'NEEDS A TECH' }, { m: 'M12', c: '#3b82f6', s: 'IN PROGRESS' }];
      const board = liveScreen(512, 300, (ctx, t) => {
        ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, 512, 300); ctx.textAlign = 'left';
        ctx.fillStyle = '#e5e7eb'; ctx.font = `700 30px ${FONT}`; ctx.fillText('ShiftSense · Live board', 20, 44);
        const shift = Math.floor(t / 3) % 3;
        alarms.forEach((a, i) => {
          const k = (i + shift) % 3, x = 20 + i * 162, col = alarms[k].c;
          ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.fillStyle = col + '22'; ctx.beginPath(); ctx.roundRect(x, 70, 150, 120, 12); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#f8fafc'; ctx.font = `700 26px ${MONO}`; ctx.fillText(a.m, x + 12, 104);
          ctx.fillStyle = col; ctx.font = `700 13px ${MONO}`; ctx.fillText(alarms[k].s, x + 12, 130);
          ctx.fillStyle = '#f8fafc'; ctx.font = `700 30px ${FONT}`; ctx.fillText(`${(i * 7 + Math.floor(t / 2)) % 20 + 2} min`, x + 12, 172);
        });
        ctx.fillStyle = '#94a3b8'; ctx.font = `500 18px ${FONT}`; ctx.fillText('Local AI · rules catch temporary fixes · nothing leaves the laptop', 20, 232);
        ctx.fillStyle = '#34d399'; ctx.fillText('● Handover draft ready', 20, 268);
      });
      g.add(box(.12, 3.6, .12, steel, 2.6, 1.8, -1.15), box(3.4, 2.05, .12, ink, 2.6, 3.4, -1.15));
      const tv = screenPlane(board.texture, 3.25, 1.9); tv.position.set(2.6, 3.4, -1.08); g.add(tv);
      g.add(box(1.15, .05, .78, dark, 2.2, 1.38, .1));
      const lap = screenPlane(board.texture, 1.1, .64); lap.position.set(2.2, 1.72, -.28); lap.rotation.x = -.22; g.add(lap);
      const tech = person(0xf97316, 0xffffff); tech.position.set(2.3, 0, 1.25); tech.rotation.y = Math.PI; g.add(tech);
      let last = 0;
      animated.push(t => { const on = (t % 10) < 6; beaconMat.emissiveIntensity = on ? (Math.sin(t * 10) > 0 ? 2.6 : .3) : .1; io.emissiveIntensity = on ? 2 : .1; if (t - last > .5) { last = t; board.update(t); } });
      return [{ x: -4.2, z: -.6, hw: 1.7, hd: 1 }, { x: 2.6, z: -.3, hw: 1.9, hd: 1 }];
    },
    // ---- The 3D plant simulation as a glowing table model: tiny machines, tiny people, changing states.
    twin: g => {
      g.add(cylinder(3.6, 3.8, .25, ink, 0, 1.15, 0, 48), cylinder(1, 1.4, 1.05, dark, 0, .52, 0, 24));
      const edge = new THREE.Mesh(new THREE.TorusGeometry(3.62, .06, 8, 64), glow(COLORS.cyan, 1.6)); edge.rotation.x = Math.PI / 2; edge.position.y = 1.29; g.add(edge);
      const lights: THREE.MeshStandardMaterial[] = [];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
        const x = -2.2 + c * .88, z = -1.7 + r * .85; if (Math.hypot(x, z) > 3.1) continue;
        g.add(box(.55, .26, .32, mat(0xe5e7eb), x, 1.42, z)); const m = glow(COLORS.green, 1.4); lights.push(m); g.add(box(.12, .1, .12, m, x + .18, 1.6, z));
      }
      const tiny = [0, 1, 2, 3].map(i => { const p = new THREE.Group(); p.add(cylinder(.07, .07, .28, mat([0xf97316, 0x2563eb, 0xf97316, 0xf5a524][i]), 0, 1.45, 0, 8)); g.add(p); return p; });
      const sign = textTexture([{ text: 'Plant simulation', size: 64, weight: 700, color: '#0e7490' }, { text: '1 minute = 1 year', size: 44, weight: 500, color: '#16161a' }], 900, 220, 'rgba(255,255,255,.9)');
      const s = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.03), new THREE.MeshBasicMaterial({ map: sign, transparent: true })); s.position.set(0, 2.9, -2.6); g.add(s, box(.1, 2.4, .1, steel, -1.9, 1.7, -2.65), box(.1, 2.4, .1, steel, 1.9, 1.7, -2.65));
      const head = person(0xe879f9, 0xffffff); head.position.set(3.6, 0, 2.4); head.rotation.y = -2.4; g.add(head);
      let last = 0;
      animated.push(t => {
        tiny.forEach((p, i) => { const a = t * (.35 + i * .07) + i * 1.6; p.position.set(Math.cos(a) * (1.2 + i * .45), 0, Math.sin(a * 1.3) * (.9 + i * .3)); });
        if (t - last < .45) return; last = t;
        for (const m of lights) if (Math.random() < .08) { const r = Math.random(); const c = r < .7 ? COLORS.green : r < .82 ? COLORS.red : r < .92 ? COLORS.blue : COLORS.amber; m.color.setHex(c); m.emissive.setHex(c); }
      });
      return [{ x: 0, z: 0, hw: 3.4, hd: 3.4 }];
    },
    // ---- Career path: rising steps from panel shop to automation technician and own software.
    experience: g => {
      const steps = [['2020', 'Panel Assembler'], ['2021', 'Service Engineer'], ['2022', 'Application Engineer'], ['2024', 'Automation & Robotics diploma'], ['2025', 'Automation Technician'], ['2026', 'ShiftSense']];
      steps.forEach(([year, role], i) => {
        const x = -5 + i * 2, h = .35 + i * .42, last = i === steps.length - 1;
        g.add(box(1.85, h, 1.8, last ? accent : i % 2 ? mat(0xe7e5df) : white, x, h / 2, -.6), box(1.86, .06, 1.81, yellow, x, h + .02, -.6));
        const plate = textTexture([{ text: year, size: 96, weight: 700, color: last ? '#c2410c' : '#16161a' }, { text: role, size: role.length > 18 ? 34 : 40, weight: 500, color: '#5d5f66' }], 512, 300, 'rgba(255,255,255,.95)');
        g.add(flat(1.8, 1.05, new THREE.MeshBasicMaterial({ map: plate, transparent: true }), x, .95, .04));
      });
      g.add(box(.08, 1.6, .08, steel, 5, 3.3, -.6), box(.9, .55, .04, accent, 5.47, 3.85, -.6));
      const climber = person(0xf97316, 0xfacc15); g.add(climber);
      animated.push(t => { const p = (t * .35) % 7, i = Math.min(5, Math.floor(p)); climber.position.set(-5 + Math.min(p, 5.6) * 2, .35 + i * .42, -.6); climber.rotation.y = Math.PI / 2; });
      return [{ x: 0, z: -.6, hw: 6, hd: 1 }];
    },
    // ---- Toolkit: labelled parts bins on a rack.
    skills: g => {
      const labels = [['PLC', 'HMI', 'Vision', 'Robots'], ['Servo · VFD', 'EtherNet/IP', 'Pneumatics', 'Hydraulics'], ['Python', 'Local AI', 'Three.js', 'SQLite']];
      g.add(box(6.6, .12, 1.4, steel, 0, .9, 0), box(6.6, .12, 1.4, steel, 0, 2.1, 0), box(6.6, .12, 1.4, steel, 0, 3.3, 0));
      for (const x of [-3.25, 3.25]) g.add(box(.14, 3.8, .14, mat(COLORS.rackBlue), x, 1.9, -.6), box(.14, 3.8, .14, mat(COLORS.rackBlue), x, 1.9, .6));
      const binColors = [COLORS.accent, COLORS.blue, COLORS.lane];
      labels.forEach((row, s) => row.forEach((text, i) => {
        const x = -2.4 + i * 1.6, y = 1.3 + s * 1.2;
        g.add(box(1.4, .7, 1.1, mat(binColors[s]), x, y, 0));
        const tex = textTexture([{ text, size: text.length > 9 ? 46 : 58, weight: 700, color: '#16161a' }], 360, 130, 'rgba(255,255,255,.95)');
        const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .45), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); lab.position.set(x, y, .56); g.add(lab);
      }));
      return [{ x: 0, z: 0, hw: 3.4, hd: .8 }];
    },
    contact: g => {
      g.add(box(1.8, 3, 1, dark, 0, 1.5, 0));
      const tex = textTexture([{ text: 'Say hello', size: 72, weight: 700, color: '#f7f7f5' }, { text: 'Email · LinkedIn · Résumé', size: 40, weight: 500, color: '#ffb48f' }], 640, 400, '#c2410c');
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .95), new THREE.MeshBasicMaterial({ map: tex }));
      screen.position.set(0, 2.2, .51); g.add(screen);
      g.add(cylinder(.12, .12, 1.4, steel, 1.4, .7, 0), new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 12), accent));
      g.children[g.children.length - 1].position.set(1.4, 1.5, 0);
      const greeter = person(0x2563eb, 0xffffff); greeter.position.set(-1.6, 0, .6); g.add(greeter);
      animated.push(t => { greeter.rotation.y = Math.sin(t * .8) * .5; });
      return [{ x: 0, z: 0, hw: 1, hd: .6 }];
    },
  };

  for (const station of stations) {
    const g = new THREE.Group();
    g.position.set(station.x, 0, station.z);
    // Each station faces its pad: the given direction, or the middle of the floor.
    const facing = station.facing ?? Math.atan2(-station.x, -station.z);
    g.rotation.y = facing;
    scene.add(g);
    const local = builders[station.kind](g);
    g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) { m.castShadow = true; m.receiveShadow = true; } });
    const cos = Math.cos(facing), sin = Math.sin(facing);
    for (const o of local) {
      const wx = station.x + o.x * cos + o.z * sin, wz = station.z - o.x * sin + o.z * cos;
      const hw = Math.abs(o.hw * cos) + Math.abs(o.hd * sin), hd = Math.abs(o.hw * sin) + Math.abs(o.hd * cos);
      obstacles.push({ x: wx, z: wz, hw, hd });
    }
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture([{ text: station.label, size: 64, weight: 700 }, { text: station.sub, size: 38, weight: 500, color: '#5d5f66' }], 1024, 220, 'rgba(255,255,255,.92)'), depthWrite: false }));
    label.scale.set(8, 1.72, 1); label.position.set(station.x, 7.4, station.z); scene.add(label); labels.set(station.id, label.material);
    animated.push(t => { label.position.y = 7.4 + Math.sin(t * 1.5 + station.x) * .12; });
    const px = station.x + Math.sin(facing) * 6.2, pz = station.z + Math.cos(facing) * 6.2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2, 2.35, 48), new THREE.MeshBasicMaterial({ color: COLORS.accent, transparent: true, opacity: .55 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(px, .04, pz); scene.add(ring);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(2, 48), new THREE.MeshBasicMaterial({ color: COLORS.accent, transparent: true, opacity: .08 }));
    fill.rotation.x = -Math.PI / 2; fill.position.set(px, .035, pz); scene.add(fill);
    pads.push({ id: station.id, x: px, z: pz, ring });
  }

  // ---- The plant around the stations: resin silos, pallet racking, columns, andon board, forklift.
  const env = new THREE.Group(); scene.add(env);
  for (const [x, z] of [[-47, -39], [-41.5, -40]]) {
    env.add(cylinder(2.3, 2.3, 8, mat(0xe9eef2, { metalness: .3, roughness: .4 }), x, 7, z, 28), new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.2, 28), mat(0xe9eef2, { metalness: .3, roughness: .4 })));
    const cone = env.children[env.children.length - 1]; cone.position.set(x, 1.9, z); cone.rotation.x = Math.PI;
    for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) env.add(box(.2, 3, .2, steel, x + dx, 1.5, z + dz));
    env.add(cylinder(2.35, 2.35, .25, accent, x, 9.5, z, 28));
    obstacles.push({ x, z, hw: 2.4, hd: 2.4 });
  }
  env.add(rod(.16, 40, steel, -24, 7.2, -42.6), rod(.16, 40, steel, -24, 6.8, -42.2));
  const pallet = (x: number, y: number, z: number) => { env.add(box(1.5, .14, 1.1, wood, x, y + .07, z)); const h = .5 + Math.random() * .6; env.add(box(1.3, h, .95, Math.random() < .5 ? cardboard : mat(0x3b82f6), x, y + .14 + h / 2, z)); };
  for (const side of [-1, 1]) {
    const x = side * 49.5;
    for (let z = -22; z <= 26; z += 6) { env.add(box(.18, 6.2, .18, mat(COLORS.rackBlue), x - 1, 3.1, z), box(.18, 6.2, .18, mat(COLORS.rackBlue), x + 1, 3.1, z)); }
    for (const y of [.15, 2.2, 4.25]) { env.add(box(.14, .22, 48, accent, x - 1, y, 2), box(.14, .22, 48, accent, x + 1, y, 2)); for (let z = -19; z <= 23; z += 6) { if (Math.random() < .85) pallet(x, y, z - 1); if (Math.random() < .7) pallet(x, y, z + 1.4); } }
    obstacles.push({ x, z: 2, hw: 1.3, hd: 24.5 });
  }
  for (const [x, z] of [[-45, -14], [45, -14], [-45, 20], [45, 20]]) { env.add(box(.6, 9, .6, mat(0x8d949c, { metalness: .4 }), x, 4.5, z), cylinder(.55, .55, 1.1, yellow, x, .55, z, 16)); obstacles.push({ x, z, hw: .6, hd: .6 }); }
  const andon = liveScreen(1024, 220, (ctx, t) => {
    ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, 1024, 220); ctx.textAlign = 'left';
    ctx.fillStyle = '#f2c200'; ctx.font = `700 44px ${FONT}`; ctx.fillText('SAFETY FIRST · QUALITY ALWAYS · KEEP IT RUNNING', 30, 70);
    const cells = ['MOLDING', 'VISION', 'ASSEMBLY', 'FIXTURE']; cells.forEach((c, i) => { const stop = c === 'MOLDING' && (t % 48) > 44; ctx.fillStyle = stop ? '#f59e0b' : '#22c55e'; ctx.beginPath(); ctx.roundRect(30 + i * 245, 110, 225, 80, 12); ctx.fill(); ctx.fillStyle = '#0b0f14'; ctx.font = `700 34px ${MONO}`; ctx.fillText(c, 48 + i * 245, 162); });
  });
  env.add(box(.3, 6, .3, steel, -8, 3, -43.6), box(.3, 6, .3, steel, 8, 3, -43.6), box(16.6, 3.8, .3, ink, 0, 6.6, -43.6));
  const andonScreen = screenPlane(andon.texture, 16, 3.44); andonScreen.position.set(0, 6.6, -43.43); env.add(andonScreen);
  let andonLast = 0; animated.push(t => { if (t - andonLast > 1) { andonLast = t; andon.update(t); } });
  env.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = !lite; m.receiveShadow = true; } });

  // Forklift running a loop behind the back row; the cart can bump into it.
  const fork = new THREE.Group(); scene.add(fork);
  fork.add(box(1.8, .9, 2.6, mat(0xf2c200), 0, .75, .2), box(1.7, .9, .9, dark, 0, .8, 1.3), box(1.4, .1, 1.2, ink, 0, 1.95, .2));
  for (const x of [-.75, .75]) fork.add(box(.1, 1.75, .1, dark, x, 1.1, -.3), box(.1, 2.6, .1, dark, x, 1.3, -1.25));
  fork.add(box(.15, .08, 1.4, steel, -.4, .25, -1.95), box(.15, .08, 1.4, steel, .4, .25, -1.95), box(1.5, .14, 1.2, wood, 0, .38, -2), box(1.3, .8, 1, cardboard, 0, .85, -2));
  const forkBeacon = glow(COLORS.amber, 1.5); fork.add(cylinder(.12, .14, .22, forkBeacon, .55, 2.1, .7));
  const driver = person(0xf97316, 0xfacc15); driver.scale.setScalar(.85); driver.position.set(0, .5, .45); fork.add(driver);
  for (const [x, z] of [[-.85, -.6], [.85, -.6], [-.85, 1.1], [.85, 1.1]]) { const w = rod(.32, .3, ink, x, .32, z); fork.add(w); }
  fork.traverse(o => { o.castShadow = true; });
  const forkObstacle: Obstacle = { x: 0, z: -38, hw: 1.4, hd: 1.4 }; obstacles.push(forkObstacle);
  const forkPath = { x0: -30, x1: 30, z: -38.5 };
  animated.push(t => {
    const period = 34, u = (t % period) / period, leg = u < .5 ? u * 2 : (1 - u) * 2, s = ease(leg);
    const x = THREE.MathUtils.lerp(forkPath.x0, forkPath.x1, s);
    fork.position.set(x, 0, forkPath.z); fork.rotation.y = u < .5 ? -Math.PI / 2 : Math.PI / 2;
    forkObstacle.x = x; forkObstacle.z = forkPath.z;
    forkBeacon.emissiveIntensity = Math.sin(t * 9) > 0 ? 2 : .3;
  });

  // Loose cones and crates to bump into.
  const props: Prop[] = [];
  const coneMat = mat(0xf97316), crateMat = mat(COLORS.wood);
  const addProp = (kind: 'cone' | 'crate', x: number, z: number) => {
    let mesh: THREE.Object3D;
    if (kind === 'cone') { const g = new THREE.Group(); g.add(cylinder(.05, .38, 1, coneMat, 0, .55, 0, 16), box(.9, .1, .9, coneMat, 0, .05, 0)); mesh = g; }
    else mesh = box(1.1, 1.1, 1.1, crateMat, 0, .55, 0);
    const holder = new THREE.Group(); holder.add(mesh); holder.position.set(x, 0, z); scene.add(holder);
    mesh.traverse(o => { o.castShadow = true; });
    props.push({ mesh: holder, x, z, vx: 0, vz: 0, r: kind === 'cone' ? .5 : .75, spin: 0 });
  };
  for (const [x, z] of [[-4, 2], [4, 2], [-12, 0], [12, 0], [0, -6], [-30, -6], [30, -6]]) addProp('cone', x, z);
  for (const [x, z] of [[-14, 18], [-13, 19.3], [14, 18], [15.2, 18.6], [-42, 16], [42, 16], [-9, -12]]) addProp('crate', x, z);

  // The AGV: a low, flat automated cart with a safety beacon.
  const cart = new THREE.Group();
  cart.add(box(2.4, .55, 3.2, mat(COLORS.ink), 0, .55, 0), box(2.2, .12, 3, accent, 0, .9, 0), box(2.5, .2, .2, yellow, 0, .5, -1.62), box(2.5, .2, .2, yellow, 0, .5, 1.62));
  const wheels: THREE.Mesh[] = [];
  for (const [x, z] of [[-1.15, -1], [1.15, -1], [-1.15, 1], [1.15, 1]]) { const w = cylinder(.32, .32, .25, dark, x, .32, z, 16); w.rotation.z = Math.PI / 2; cart.add(w); wheels.push(w); }
  const beacon = cylinder(.18, .2, .35, new THREE.MeshStandardMaterial({ color: COLORS.lane, emissive: COLORS.lane, emissiveIntensity: 1.6 }), .7, 1.15, .9);
  cart.add(beacon, box(.6, .25, .35, white, 0, 1.08, -1.1));
  for (const x of [-.45, .45]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .05), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9be7ff, emissiveIntensity: 2 })); e.position.set(x, .62, -1.63); cart.add(e); }
  cart.traverse(o => { o.castShadow = true; });
  scene.add(cart);

  const state = { x: 0, z: 16, heading: 0, speed: 0, zone: null as ZoneId | null };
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
      const lm = labels.get(pad.id); if (lm) lm.opacity = THREE.MathUtils.lerp(lm.opacity, inside ? .12 : 1, .15);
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
    for (const fn of animated) fn(elapsed, dt);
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
