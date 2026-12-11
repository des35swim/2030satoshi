// The Relay Yard: one hand-laid district. Layout only: every object is a downloaded or
// generated model, every surface a photo texture (see assets/CREDITS.md).
// Axes: x = east, z = south. The camera looks from the south-east, so east and south faces show.
import * as THREE from 'three';
import { Batcher } from './assets.js';

export const BOUNDS = 39;            // walkable half-size of the yard (fence line at 40)
const D2R = Math.PI / 180;

// small seeded random so the yard is the same every visit
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function buildWorld(scene, A, opts = {}) {
  const density = opts.density ?? 1;
  const B = new Batcher(A, opts.lite ? 32 : 24);
  const W = { circles: [], boxes: [], terminals: [], boards: [], lights: [], keepClear: [], scene };
  const R = rng(2030);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  // ---------- helpers ----------
  function put(spec, x, z, o = {}) {
    const s = o.h ? o.h / A.piece(spec).size.y : (o.s ?? 1), rot = (o.rot ?? 0) * D2R;
    Q.setFromAxisAngle(UP, rot);
    if (o.tilt) Q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), o.tilt * D2R));
    M.compose(P.set(x, o.y ?? 0, z), Q, S.set(s, o.sy ?? s, s));
    const p = B.add(spec, M);
    if (o.solid) {
      if (typeof o.solid === 'number') W.circles.push({ x, z, r: o.solid });
      else {
        const c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot));
        const hx = (p.size.x * c + p.size.z * sn) * s / 2, hz = (p.size.x * sn + p.size.z * c) * s / 2;
        W.boxes.push({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz });
      }
    }
    return p;
  }
  const solidBox = (x0, z0, x1, z1) => W.boxes.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  const clear = (x0, z0, x1, z1) => W.keepClear.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  const isClear = (x, z, pad = 0) => W.keepClear.some((r) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad);

  const texCache = {};
  function mat(slug, tile, extra = {}) {
    const key = `${slug}|${tile}|${extra.color ?? '#ffffff'}|${extra.rough ?? 0.92}|${extra.normal !== false ? 1 : 0}`;
    if (!texCache[key]) {
      const t = A.ground(slug, 1 / tile, 1 / tile, extra.normal !== false);
      texCache[key] = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: extra.rough ?? 0.92, metalness: 0, color: extra.color ?? '#ffffff' });
    }
    return texCache[key];
  }
  // flat patch of ground; UVs are in metres so the texture's repeat (1/tile) sets its real size
  function patch(slug, tile, x0, z0, x1, z1, y = 0.02, extra) {
    const w = x1 - x0, d = z1 - z0;
    const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; const pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) + (x0 + x1) / 2, pos.getZ(i) + (z0 + z1) / 2);
    const m = new THREE.Mesh(g, mat(slug, tile, extra)); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
    return m;
  }
  // a wall, slab or block with the photo texture laid at real size on every face
  function block(slug, tile, x0, y0, z0, x1, y1, z1, o = {}) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
    const m = new THREE.Mesh(g, mat(slug, tile, o));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; scene.add(m);
    if (o.solid !== false) solidBox(x0, z0, x1, z1);
    return m;
  }

  // a fragment terminal: something to stand a CRT on, the CRT, a glowing screen, a green light
  const screens = [];
  function terminal(id, kind, name, x, z, rotDeg, base = 'barrel') {
    const rot = rotDeg * D2R, fx = Math.sin(rot), fz = Math.cos(rot);
    let top = 0;
    if (base === 'barrel') { put('Barrel_01', x, z, { rot: rotDeg, solid: 0.42 }); top = 0.88; }
    else if (base === 'box') { put('utility_box_02', x, z, { rot: rotDeg, solid: true }); top = 1.12; }
    else if (base === 'crate') { put('wooden_military_crate#0', x, z, { rot: rotDeg, solid: true }); put('wooden_military_crate#0', x, z, { rot: rotDeg + 4, y: 0.42 }); top = 0.84; }
    else if (base === 'desk') { put('metal_office_desk', x, z, { rot: rotDeg, solid: true }); top = 0.79; }
    else if (base === 'cart') { put('tool_cart', x, z, { rot: rotDeg, solid: true }); top = 0.96; }
    const tv = (id % 2) ? 'Television_01' : 'television_02';
    const tvS = tv === 'Television_01' ? 1.0 : 1.35;
    put(tv, x, z, { rot: rotDeg, y: top, s: tvS });
    const size = A.piece(tv).size;
    // glowing text plane just in front of the tube
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48;
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const sw = size.x * tvS * 0.62, sh = size.y * tvS * 0.6;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set(x + fx * (size.z * tvS / 2 + 0.012) - fz * size.x * tvS * 0.08, top + size.y * tvS * 0.52, z + fz * (size.z * tvS / 2 + 0.012) + fx * size.x * tvS * 0.08);
    scr.rotation.y = rot; scene.add(scr);
    const t = { id, kind, name, x, z, rot, top, canvas: cv, tex, screen: scr, use: { x: x + fx * 0.95, z: z + fz * 0.95 }, head: new THREE.Vector3(x, top + 0.75, z), owner: null, progress: 0, worker: null };
    W.terminals.push(t); screens.push(t);
    W.lights.push({ x: x + fx * 0.6, y: top + 0.4, z: z + fz * 0.6, color: '#57ffa3', power: 5.5, t });
    clear(x - 1.6, z - 1.6, x + 1.6, z + 1.6);
    return t;
  }
  // a research board: a CRT that shows a real, sourced fact
  function board(id, x, z, rotDeg) {
    const rot = rotDeg * D2R;
    put('worn_metal_rack', x, z, { rot: rotDeg, solid: true });
    put('vintage_radio_transceiver', x, z, { rot: rotDeg, y: 1.02, s: 1.1 });
    put('classic_laptop', x, z, { rot: rotDeg, y: 0.52, s: 1.0 });
    W.boards.push({ id, x, z, use: { x: x + Math.sin(rot) * 0.95, z: z + Math.cos(rot) * 0.95 }, head: new THREE.Vector3(x, 2.2, z) });
    W.lights.push({ x: x + Math.sin(rot) * 0.5, y: 1.1, z: z + Math.cos(rot) * 0.5, color: '#ffb45a', power: 3 });
    clear(x - 1.4, z - 1.4, x + 1.4, z + 1.4);
  }

  // ---------- ground ----------
  const base = patch('leafy_grass', 5, -110, -110, 110, 110, 0, { color: '#6d8a52' });
  // the road: south gate to the vault
  patch('road_damaged', 6, -3.2, -37, 3.2, 110, 0.02, { color: '#c4c8b4' }); clear(-3.6, -37, 3.6, 60);
  // mining pad
  patch('cracked_concrete', 4, 6, -31, 31, -5, 0.03, { color: '#b9bd9c' }); clear(6, -31, 31, -5);
  // relay pad
  patch('overgrown_concrete_pavers', 3, -33, -31, -9, -11, 0.03, { color: '#a9b48c' }); clear(-33, -31, -9, -11);
  // rail bed
  patch('gravel_floor_02', 3, 33.6, -60, 38.4, 60, 0.03); clear(33.2, -60, 38.8, 60);
  // muddy shack yard and the forecourt of the vault
  patch('brown_mud_leaves_01', 4, -25, 19, -11, 30, 0.025, { color: '#aab084' }); clear(-25, 19, -11, 30);
  patch('concrete_moss', 4, -9, -38, 9, -32, 0.03); clear(-9, -38, 9, -31);

  // ---------- the vault bunker (north end of the road) ----------
  block('concrete_wall_008', 3, -9, 0, -46, 9, 5.2, -38);
  block('concrete_wall_008', 3, -10, 5.2, -47, 10, 5.8, -37.4, { solid: false });
  block('rusty_metal_02', 2, -2.4, 0, -38.0, -1.9, 4.3, -37.7, { solid: false });
  block('rusty_metal_02', 2, 1.9, 0, -38.0, 2.4, 4.3, -37.7, { solid: false });
  block('rusty_metal_02', 2, -2.4, 4.0, -38.0, 2.4, 4.4, -37.7, { solid: false });
  const door = A.object('rollershutter_door#1'); door.scale.set(3.5, 1.68, 1.4); door.position.set(0, 0, -37.86); scene.add(door);
  W.vault = { door, x: 0, z: -37.5, use: { x: 0, z: -36.3 }, head: new THREE.Vector3(0, 4.8, -37.8), open: 0 };
  put('street_lamp_01', -4.9, -36.4, { s: 1.25, solid: 0.25 }); W.lights.push({ x: -4.4, y: 4.2, z: -36.4, color: '#ffc98a', power: 7 });
  put('street_lamp_01', 4.9, -36.4, { s: 1.25, rot: 180, solid: 0.25 }); W.lights.push({ x: 4.4, y: 4.2, z: -36.4, color: '#ffc98a', power: 7 });
  W.lights.push({ x: 0, y: 2.6, z: -35.5, color: '#ffc98a', power: 9 });
  put('security_camera_01', 2.9, -37.7, { y: 4.1, rot: 30, s: 1.6 });
  put('utility_box_01', -6.2, -37.4, { solid: true }); put('utility_box_02', 6.6, -37.4, { solid: true });
  put('modular_industrial_pipes_01', -7.6, -37.82, { s: 1.5 }); put('exterior_aircon_unit#1', 7.9, -37.7, { y: 2.6 });

  // ---------- mining farm (north-east) ----------
  const container = (x, z, alongX, tex) => {
    const L = 6.1, Wd = 2.44, H = 2.6;
    const [hx, hz] = alongX ? [L / 2, Wd / 2] : [Wd / 2, L / 2];
    block(tex, 2.6, x - hx, 0, z - hz, x + hx, H, z + hz);
  };
  container(11.5, -28.5, true, 'container_side');
  container(19.0, -28.6, true, 'rusty_corrugated_iron');
  container(28.6, -20.5, false, 'container_side');
  block('container_side', 2.6, 8.6, 2.6, -29.7, 14.6, 5.2, -27.3, { solid: false }); // one stacked on top
  for (let i = 0; i < 4; i++) put('exterior_aircon_unit#' + (i % 2), 9.4 + i * 1.5, -27.1, { y: 0.9 + (i % 2) * 0.1 });
  put('modular_industrial_pipes_01', 17.6, -27.28, { s: 1.25 }); put('modular_industrial_pipes_01', 20.4, -27.28, { s: 1.25, rot: 0 });
  put('wooden_ladder#0', 15.4, -27.0, { s: 2.2, tilt: -12 });
  // rows of rigs on crates
  for (let row = 0; row < 4; row++) {
    const z = -22.5 + row * 3.6;
    for (let i = 0; i < 6; i++) {
      const x = 9 + i * 1.42;
      if (row === 1 && i === 5) continue; if (row === 3 && i < 1) continue;
      put('wooden_military_crate#0', x, z, { solid: true, rot: (R() - 0.5) * 3 });
      put('mining_rig', x - 0.3, z, { y: 0.42, s: 0.5, rot: 90 + (R() - 0.5) * 8 });
      if (R() > 0.18) put('mining_rig', x + 0.3, z, { y: 0.42, s: 0.5, rot: 90 + (R() - 0.5) * 8 });
      if (R() > 0.6) put('mining_rig', x, z, { y: 0.67, s: 0.5, rot: 90 + (R() - 0.5) * 20 });
    }
    W.lights.push({ x: 12.5, y: 1.0, z: z + 0.8, color: '#ff5a44', power: 1.6 });
  }
  put('steel_frame_shelves_01', 20.0, -22.4, { s: 0.1, solid: true }); put('steel_frame_shelves_01', 21.2, -22.4, { s: 0.1, solid: true });
  put('steel_frame_shelves_01', 20.0, -18.8, { s: 0.1, solid: true });
  put('worn_metal_rack', 21.3, -18.8, { solid: true }); put('worn_metal_rack', 20.3, -15.2, { solid: true });
  put('portable_generator', 24.5, -9.4, { rot: 30, s: 1.5, solid: 0.6 }); put('portable_generator', 26.3, -8.2, { rot: -50, s: 1.5, solid: 0.6 });
  put('old_military_compressor', 23.6, -12.6, { rot: 100, s: 1.2, solid: 0.9 });
  put('propane_tank', 25.4, -11.2, { s: 1.4, solid: 0.3 }); put('propane_tank', 25.9, -11.5, { s: 1.4 }); put('metal_jerrycan_green#2', 24.9, -8.0, { rot: 40, s: 1.3 });
  put('power_box_01', 26.2, -17.6, { y: 1.0, rot: -90, s: 1.5 }); put('power_box_01', 26.2, -19.0, { y: 1.1, rot: -90, s: 1.5 });
  put('Barrel_01', 22.4, -25.6, { solid: 0.4 }); put('barrel_03', 23.2, -26.1, { solid: 0.4 }); put('barrel_03', 23.4, -25.2, { solid: 0.4, rot: 50 });
  put('plastic_crate_02', 16.4, -8.2, { s: 1.4 }); put('plastic_crate_02', 16.6, -8.3, { s: 1.4, y: 0.34, rot: 12 }); put('cardboard_box_01', 17.5, -7.6, { s: 1.5, rot: 30 });
  put('hand_truck', 18.6, -9.4, { rot: 200, solid: 0.4 }); put('old_tyre', 29.6, -7.6, { tilt: 90, y: 0.1, s: 1.2 }); put('old_tyre', 29.9, -8.3, { tilt: 90, y: 0.1, s: 1.2, rot: 40 });
  
  put('street_lamp_01', 6.4, -18, { s: 1.25, solid: 0.25 }); W.lights.push({ x: 6.9, y: 4.2, z: -18, color: '#ffc98a', power: 7 });
  // lean-to office at the back of the pad
  block('corrugated_iron_02', 2, 22.6, 0, -30.6, 27.4, 2.7, -30.3); block('corrugated_iron_02', 2, 22.6, 0, -30.6, 22.9, 2.7, -27.6);
  block('rusty_corrugated_iron', 2, 22.2, 2.7, -30.9, 27.8, 2.85, -27.0, { solid: false });
  block('rusty_metal_02', 2, 27.1, 0, -27.5, 27.3, 2.7, -27.3, { solid: false });

  terminal(2, 'pow', 'RIG ROW A', 17.9, -22.3, 55, 'crate');
  terminal(3, 'merkle', 'RIG ROW C', 8.2, -11.7, 60, 'barrel');
  terminal(4, 'fee', 'GENERATOR BAY', 27.6, -12.6, 20, 'box');
  terminal(5, 'key', 'SITE OFFICE', 24.9, -29.4, 0, 'desk');
  put('metal_stool_01', 25.2, -28.2, { solid: 0.25 });

  // ---------- satellite relay (north-west) ----------
  put('dish_small', -22.5, -22.5, { h: 3.4, rot: -35, solid: 1.4 });
  put('dish_small', -29.6, -22.6, { h: 2.7, rot: -70, solid: 1.1 });
  block('concrete_block_wall_02', 2, -24.2, 0, -24.2, -20.8, 0.5, -20.8, { solid: false });
  put('dish_small', -30.2, -27.2, { h: 2.1, rot: 20, solid: 0.9 });
  put('utility_box_01', -27.4, -17.0, { rot: 90, solid: true }); put('utility_box_02', -27.4, -18.4, { rot: 90, solid: true }); put('utility_box_01', -27.4, -19.8, { rot: 90, solid: true });
  put('power_box_01', -18.2, -26.2, { rot: 45, y: 0.0, s: 1.6, solid: 0.4 });
  put('street_lamp_01', -10.2, -20.5, { s: 1.25, rot: 180, solid: 0.25 }); W.lights.push({ x: -10.7, y: 4.2, z: -20.5, color: '#ffc98a', power: 7 });
  // fenced on the north and west, open towards the road
  for (let i = 0; i < 12; i++) { put('modular_chainlink_fence#12', -32.0 + i * 1.92, -30.6, {}); if (i % 2 === 0) put('modular_chainlink_fence#16', -32.96 + i * 1.92, -30.6, {}); }
  solidBox(-33, -30.75, -10, -30.45);
  for (let i = 0; i < 10; i++) { put('modular_chainlink_fence#12', -32.9, -29.6 + i * 1.92, { rot: 90 }); }
  solidBox(-33.05, -30.6, -32.75, -11.4);
  // relay hut
  block('corrugated_iron_02', 2, -16.8, 0, -29.6, -12.2, 2.6, -29.3); block('corrugated_iron_02', 2, -16.8, 0, -29.6, -16.5, 2.6, -26.4);
  block('rusty_corrugated_iron', 2, -17.2, 2.6, -30.0, -11.8, 2.75, -26.0, { solid: false });
  block('rusty_metal_02', 2, -12.5, 0, -26.6, -12.3, 2.6, -26.4, { solid: false });
  put('worn_metal_rack', -15.9, -28.6, { rot: 90, solid: true }); put('vintage_spacecraft_instrument', -15.9, -28.6, { rot: 90, y: 1.0, s: 1.6 });

  terminal(6, 'seed', 'DISH FEED', -19.4, -19.2, 45, 'box');
  terminal(7, 'expose', 'RELAY CABINET', -26.2, -14.0, 70, 'barrel');
  terminal(8, 'nonce', 'RELAY HUT', -14.2, -28.5, 0, 'desk');
  put('metal_stool_01', -13.9, -27.3, { solid: 0.25 });

  // ---------- rail spur and crane (east) ----------
  const railMat = mat('rusty_metal_02', 1.5), tieMat = mat('weathered_planks', 1.2);
  for (const rx of [35.28, 36.72]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 120), railMat); r.position.set(rx, 0.2, 0); r.castShadow = r.receiveShadow = true; scene.add(r); }
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.14, 0.24), tieMat, 170);
  for (let i = 0; i < 170; i++) { M.compose(P.set(36 + (R() - 0.5) * 0.06, 0.09, -60 + i * 0.7), Q.setFromAxisAngle(UP, (R() - 0.5) * 0.05), S.set(1, 1, 1)); ties.setMatrixAt(i, M); }
  ties.receiveShadow = true; ties.castShadow = false; scene.add(ties);
  put('overhead_crane', 32.0, 6.5, { s: 1.0 }); solidBox(26.0, 4.7, 26.6, 8.3); solidBox(37.6, 4.7, 38.2, 8.3);
  container(36.0, -14.0, false, 'rusty_corrugated_iron'); // a box car body left on the rails
  put('covered_car', 30.2, 16.6, { rot: 18, solid: true });
  put('concrete_road_barrier_02', 32.2, -3.2, { rot: 90, solid: true }); put('concrete_road_barrier_02', 32.3, -1.4, { rot: 84, solid: true });
  put('old_military_crate', 31.2, 25.4, { rot: 20, solid: true }); put('wooden_military_crate#0', 32.4, 27.0, { rot: -30, solid: true });
  put('Barrel_01', 30.6, 27.4, { solid: 0.4 }); put('trashbag', 29.8, 24.6, { s: 1.3 }); put('trashbag', 30.3, 24.1, { s: 1.1, rot: 80 });
  terminal(9, 'multisig', 'CRANE BASE', 28.4, 9.6, 50, 'cart');
  terminal(10, 'addr', 'SIDING', 32.2, 22.6, 45, 'barrel');

  // ---------- the shack (south-west, where you start) ----------
  block('corrugated_iron_02', 2, -24.5, 0, 19.6, -18.2, 2.5, 19.9); block('corrugated_iron_02', 2, -24.5, 0, 19.6, -24.2, 2.5, 23.6);
  block('rusty_corrugated_iron', 2, -25.0, 2.5, 19.1, -17.6, 2.66, 24.2, { solid: false });
  block('rusty_metal_02', 2, -18.5, 0, 23.4, -18.3, 2.5, 23.6, { solid: false });
  block('weathered_planks', 1.2, -24.2, 0, 19.9, -18.4, 0.1, 23.6, { solid: false });
  put('steel_frame_shelves_01', -23.6, 20.6, { s: 0.1, rot: 90, solid: true });
  put('old_military_crate', -19.4, 20.5, { rot: 8, solid: true }); put('cardboard_box_01', -19.6, 20.5, { y: 0.3, s: 1.4, rot: 30 });
  put('metal_jerrycan_green#2', -17.6, 21.2, { s: 1.3, rot: 70 }); put('Barrel_01', -17.0, 20.0, { solid: 0.4 }); put('old_tyre', -16.6, 22.9, { tilt: 90, y: 0.1, s: 1.2 });
  terminal(1, 'xor', 'SHACK RADIO', -21.6, 20.9, 0, 'desk');
  put('metal_stool_01', -21.2, 22.1, { solid: 0.25 });
  board(1, -15.2, 27.6, 40);
  board(2, 5.6, -33.2, 45);
  board(3, -10.6, -13.2, 60);
  board(4, 4.7, -14.6, -90);
  board(5, -6.0, 3.2, 90);
  W.contact = { x: -16.6, z: 24.6, rot: 60 };
  W.spawn = { x: -13.5, z: 28.5 };

  // ---------- along the road ----------
  put('street_lamp_01', -3.9, 12, { s: 1.25, solid: 0.25 }); W.lights.push({ x: -3.4, y: 4.2, z: 12, color: '#ffc98a', power: 7 });
  put('street_lamp_01', 3.9, 30, { s: 1.25, rot: 180, solid: 0.25 }); W.lights.push({ x: 3.4, y: 4.2, z: 30, color: '#ffc98a', power: 7 });
  put('street_lamp_01', 3.9, -4, { s: 1.25, rot: 180, solid: 0.25 });
  put('concrete_road_barrier_02', -1.2, 36.5, { rot: 8, solid: true }); put('concrete_road_barrier_02', 1.0, 37.4, { rot: -14, solid: true });
  put('fire_hydrant:aged', -4.1, 20.5, { solid: 0.25 }); put('metal_trash_can#2', 4.3, 22.0, { solid: 0.35 }); put('trashbag', 4.9, 22.6, { s: 1.2 });
  put('water_manhole_cover#0', 0.6, 8, { y: 0.02 }); put('water_manhole_cover#0', -0.8, -20, { y: 0.02, rot: 30 });
  put('utility_box_01', 4.4, 6.0, { rot: -90, solid: true }); put('korean_public_payphone_01', 4.25, 6.0, { y: 1.15, rot: -90, s: 1.2 });
  put('old_tyre', -4.4, 3.2, { tilt: 90, y: 0.1, s: 1.2 }); put('hand_truck', -4.6, -9.0, { rot: 30, solid: 0.4 });
  put('covered_car', -6.6, -4.0, { rot: 172, solid: true });

  // ---------- perimeter fence ----------
  for (let i = -21; i < 21; i++) {
    const c = i * 1.92 + 0.96;
    if (Math.abs(c) > 4) put('modular_chainlink_fence#12', c, 40, {});   // south side, gap for the road
    put('modular_chainlink_fence#12', c, -47.2, {});
    put('modular_chainlink_fence#12', -40, c, { rot: 90 }); put('modular_chainlink_fence#12', 40.2, c, { rot: 90 });
    if (i % 3 === 0) { put('modular_chainlink_fence#16', c - 0.96, 40, {}); put('modular_chainlink_fence#16', -40, c - 0.96, {}); put('modular_chainlink_fence#16', 40.2, c - 0.96, {}); }
  }
  solidBox(-41, 39.85, -4, 40.15); solidBox(4, 39.85, 41, 40.15); solidBox(-40.15, -48, -39.85, 41); solidBox(40.05, -48, 40.35, 41); solidBox(-41, -47.4, 41, -47.0);
  solidBox(-4, 41.5, 4, 42); // the south gate is blocked by the barriers; the way out comes in a later slice

  // ---------- trees: the shade ----------
  const trees = [[-30, 8, 0.62, 10], [-8, 14, 0.5, 200], [14, 4, 0.56, 80], [22, 30, 0.6, 140], [-34, -4, 0.5, 260], [-28, 36, 0.58, 30], [10, 44, 0.6, 300],
    [-29, 27.5, 0.44, 170], [7, -8, 0.42, 20], [-7, -24, 0.46, 110], [32, -8, 0.5, 280], [-37, -22, 0.5, 200], [12, 18, 0.44, 330], [-18, 2, 0.5, 95], [34, 33, 0.48, 240],
    [-46, 20, 0.7, 0], [-47, -20, 0.66, 120], [46, 30, 0.7, 60], [47, -30, 0.62, 180], [-20, 48, 0.7, 240], [26, 49, 0.66, 20], [-22, -52, 0.7, 100], [24, -53, 0.7, 320], [48, 0, 0.6, 200], [-49, 44, 0.7, 150], [49, 50, 0.7, 10], [-50, -48, 0.7, 70], [50, -52, 0.7, 250]];
  const TREE = opts.lite ? 'jacaranda_tree_lite' : 'jacaranda_tree'; // phones get the 17k-triangle tree (39k on desktop)
  for (const [x, z, s, rot] of trees) { put(TREE, x, z, { s, rot }); if (Math.abs(x) < 40 && Math.abs(z) < 40) W.circles.push({ x, z, r: 0.7 }); clear(x - 1, z - 1, x + 1, z + 1); }
  const firs = [[-36, 14], [-37, 26], [-12, 36], [16, 36], [36, 36], [-36, -36], [-6, -30], [33, -36], [-38, -12], [18, 20], [-30, -6], [8, 16]];
  firs.forEach(([x, z], i) => { put('fir_sapling#' + (i % 3), x + (R() - 0.5) * 2, z + (R() - 0.5) * 2, { s: 2.6 + R() * 1.4, rot: R() * 360, solid: 0.35 }); });
  for (let i = 0; i < 46; i++) { const a = R() * Math.PI * 2, d = 44 + R() * 14; put('fir_sapling#' + (i % 3), Math.cos(a) * d * 1.05, Math.sin(a) * d * 1.05, { s: 3 + R() * 2.2, rot: R() * 360 }); }

  // ---------- rocks, logs, stumps ----------
  [[-33, 2, 0, 0.6], [-9, 22, 2, 0.45], [20, 10, 4, 0.5], [12, 28, 1, 0.55], [-30, 31, 3, 0.6], [26, 36, 5, 0.5], [-5, -27, 2, 0.4], [34, -34, 0, 0.55]].forEach(([x, z, k, s]) => { put('rock_moss_set_01#' + k, x, z, { s, rot: R() * 360, solid: 1.4 * s + 0.2 }); clear(x - 1.5, z - 1.5, x + 1.5, z + 1.5); });
  put('dead_tree_trunk', -12, 6, { s: 1.6, rot: 30, solid: true }); put('dead_tree_trunk', 16, 24, { s: 1.4, rot: 110 }); put('tree_stump_01', -28, 14, { s: 0.9, solid: 0.6 }); put('tree_stump_01', 9, 33, { s: 0.8, rot: 90, solid: 0.5 });
  put('dry_branches_medium_01#2', -10, 9, { s: 1.6, rot: 70 }); put('dry_branches_medium_01#1', 20, 26, { s: 1.6, rot: 10 }); put('dry_branches_medium_01#2', -31, -8, { s: 1.6 });

  // ---------- overgrowth ----------
  const inYard = (x, z) => Math.abs(x) < 39.5 && z < 39.5 && z > -46.5;
  function scatter(n, pick, { x0 = -58, x1 = 58, z0 = -60, z1 = 58, pad = 0, yardOnly = false, outside = false, clump = 0 } = {}) {
    let placed = 0, tries = 0; let cx = 0, cz = 0, left = 0;
    n = Math.round(n * density);
    while (placed < n && tries++ < n * 12) {
      let x, z;
      if (clump && left > 0) { x = cx + (R() - 0.5) * clump; z = cz + (R() - 0.5) * clump; left--; }
      else { x = x0 + R() * (x1 - x0); z = z0 + R() * (z1 - z0); cx = x; cz = z; left = clump ? 5 + Math.floor(R() * 7) : 0; }
      if (isClear(x, z, pad)) continue;
      if (yardOnly && !inYard(x, z)) continue;
      if (outside && inYard(x, z)) continue;
      const [spec, s0, s1, byHeight] = pick(); const v = s0 + R() * (s1 - s0);
      put(spec, x, z, byHeight ? { h: v, rot: R() * 360 } : { s: v, rot: R() * 360 }); placed++;
    }
  }
  const any = (list) => () => list[Math.floor(R() * list.length)];
  // tall dry grass in drifts: it is what catches the light
  const H = (spec, a, b) => [spec, a, b, true];
  scatter(1500, any([H('kn_crops_wheatStageB', 0.75, 1.15), H('kn_crops_wheatStageB', 0.6, 0.9), H('kn_grass_large', 0.55, 0.9), H('kn_grass_large', 0.45, 0.7), H('kn_crops_wheatStageA', 0.4, 0.6)]), { clump: 3.6, pad: -0.3 });
  scatter(900, any([H('kn_grass', 0.3, 0.5), H('kn_grass_large', 0.35, 0.55), H('kn_grass_leafs', 0.3, 0.45), H('kn_grass_leafsLarge', 0.4, 0.6), H('kn_plant_flatShort', 0.3, 0.45)]), { yardOnly: true, pad: -0.6 });
  scatter(60, any([H('kn_flower_yellowA', 0.35, 0.5), H('kn_flower_purpleA', 0.35, 0.5), H('kn_mushroom_tanGroup', 0.2, 0.3)]), { yardOnly: true, clump: 2, pad: 0.2 });
  // ferns and leafy plants
  scatter(420, any([['fern_02#0', 1.1, 1.9], ['fern_02#1', 1.1, 2], ['fern_02#2', 1.4, 2.3], ['fern_02#3', 1.4, 2.3]]), { clump: 4, pad: 0 });
  scatter(150, any([['pachira_aquatica_01#4', 0.9, 1.4], ['pachira_aquatica_01#5', 1, 1.6], ['pachira_aquatica_01#6', 0.8, 1.3], ['pachira_aquatica_01#2', 0.9, 1.3], H('kn_plant_bushDetailed', 0.6, 1.0), H('kn_plant_flatTall', 0.7, 1.1)]), { pad: 0.5 });
  // big shrubs: some inside, thick outside the fence
  scatter(44, any([['shrub_02#0', 0.5, 0.85], ['shrub_02#1', 0.5, 0.8], ['shrub_02#3', 0.5, 0.9], ['pachira_aquatica_01#7', 0.9, 1.3], ['pachira_aquatica_01#3', 1, 1.4]]), { yardOnly: true, pad: 1.4 });
  scatter(130, any([['shrub_02#0', 0.8, 1.3], ['shrub_02#1', 0.8, 1.3], ['shrub_02#2', 0.7, 1.2], ['shrub_02#3', 0.8, 1.3]]), { outside: true });
  // weeds breaking through the hard ground
  const crack = any([H('kn_grass', 0.25, 0.45), H('kn_grass_large', 0.3, 0.55), H('kn_grass_leafs', 0.25, 0.4), H('kn_crops_wheatStageA', 0.3, 0.5), ['fern_02#3', 0.8, 1.2]]);
  const saveClear = W.keepClear; W.keepClear = [];
  for (const r of saveClear.slice(0, 6)) { // only the ground patches
    const n = Math.round(((r.x1 - r.x0) * (r.z1 - r.z0)) / 7 * density);
    for (let i = 0; i < n; i++) {
      // biased to the edges of each patch
      let x = r.x0 + R() * (r.x1 - r.x0), z = r.z0 + R() * (r.z1 - r.z0);
      if (R() < 0.6) { if (R() < 0.5) x = R() < 0.5 ? r.x0 + R() * 0.8 : r.x1 - R() * 0.8; else z = R() < 0.5 ? r.z0 + R() * 0.8 : r.z1 - R() * 0.8; }
      if (collides(W, x, z, 0.5)) continue;
      const [spec, s0, s1, byH] = crack(); const v = s0 + R() * (s1 - s0); put(spec, x, z, byH ? { h: v, rot: R() * 360 } : { s: v, rot: R() * 360 });
    }
  }
  W.keepClear = saveClear;

  // Skip sub-pixel shadows on small ground clutter everywhere; phones drop larger plants/fences too
  const noShadow = opts.lite
    ? /^(kn_|fern|shrub|pachira|weed|rock|dry_branches|modular_chainlink)/
    : /^(kn_grass|kn_crops|kn_flower|kn_mushroom|kn_plant_flatShort|dry_branches)/;
  W.stats = B.build(scene, { noShadow });
  W.screens = screens;
  return W;
}

// ---------- collision ----------
export function collides(W, x, z, r) {
  for (const c of W.circles) { const dx = x - c.x, dz = z - c.z, rr = r + c.r; if (dx * dx + dz * dz < rr * rr) return true; }
  for (const b of W.boxes) { const nx = Math.max(b.x0, Math.min(x, b.x1)), nz = Math.max(b.z0, Math.min(z, b.z1)); const dx = x - nx, dz = z - nz; if (dx * dx + dz * dz < r * r) return true; }
  return false;
}
// push a moving circle out of everything solid; returns the corrected position in `p`
export function resolve(W, p, r) {
  for (let it = 0; it < 3; it++) {
    for (const c of W.circles) {
      const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2), k = (rr - d) / d; p.x += dx * k; p.z += dz * k; }
    }
    for (const b of W.boxes) {
      const nx = Math.max(b.x0, Math.min(p.x, b.x1)), nz = Math.max(b.z0, Math.min(p.z, b.z1));
      let dx = p.x - nx, dz = p.z - nz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else { // centre is inside the box: leave by the nearest side
        const l = p.x - b.x0, rgt = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z, m = Math.min(l, rgt, t, bt);
        if (m === l) p.x = b.x0 - r; else if (m === rgt) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
      }
    }
  }
  p.x = Math.max(-BOUNDS, Math.min(BOUNDS, p.x)); p.z = Math.max(-46, Math.min(BOUNDS + 1.5, p.z));
}

// ---------- walking grid for the AI rivals ----------
export class NavGrid {
  constructor(W, cell = 0.5, half = 48) {
    this.cell = cell; this.half = half; this.n = Math.round((half * 2) / cell);
    const total = this.n * this.n;
    this.blocked = new Uint8Array(total);
    this._g = new Float32Array(total);
    this._from = new Int32Array(total);
    this._seen = new Uint32Array(total);
    this._closed = new Uint32Array(total);
    this._gen = 0;
    this._hf = new Float32Array(total * 2);
    this._hk = new Int32Array(total * 2);
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) {
      const x = -half + (i + 0.5) * cell, z = -half + (j + 0.5) * cell;
      this.blocked[j * this.n + i] = (Math.abs(x) > BOUNDS || z < -46 || z > BOUNDS || collides(W, x, z, 0.42)) ? 1 : 0;
    }
  }
  idx(x, z) { const i = Math.floor((x + this.half) / this.cell), j = Math.floor((z + this.half) / this.cell); return [Math.max(0, Math.min(this.n - 1, i)), Math.max(0, Math.min(this.n - 1, j))]; }
  nearestFree(i, j) {
    if (!this.blocked[j * this.n + i]) return [i, j];
    for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= this.n || b >= this.n) continue;
      if (!this.blocked[b * this.n + a]) return [a, b];
    }
    return [i, j];
  }
  // A* over 8 neighbours; returns a list of {x, z} waypoints (thinned)
  path(x0, z0, x1, z1) {
    const n = this.n; let [si, sj] = this.nearestFree(...this.idx(x0, z0)); let [ti, tj] = this.nearestFree(...this.idx(x1, z1));
    const start = sj * n + si, goal = tj * n + ti;
    if (++this._gen === 0) { this._seen.fill(0); this._closed.fill(0); this._gen = 1; }
    const gen = this._gen, g = this._g, from = this._from, seen = this._seen, closed = this._closed;
    let hf = this._hf, hk = this._hk, hLen = 0;
    const push = (k, f) => {
      if (hLen === hf.length) {
        const nf = new Float32Array(hf.length * 2), nk = new Int32Array(hk.length * 2);
        nf.set(hf); nk.set(hk); hf = this._hf = nf; hk = this._hk = nk;
      }
      let c = hLen++; hf[c] = f; hk[c] = k;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (hf[p] <= hf[c]) break;
        const tf = hf[p], tk = hk[p]; hf[p] = hf[c]; hk[p] = hk[c]; hf[c] = tf; hk[c] = tk; c = p;
      }
    };
    const pop = () => {
      const top = hk[0]; hLen--;
      if (hLen > 0) {
        hf[0] = hf[hLen]; hk[0] = hk[hLen]; let c = 0;
        for (;;) {
          const l = c * 2 + 1, r = l + 1; let m = c;
          if (l < hLen && hf[l] < hf[m]) m = l;
          if (r < hLen && hf[r] < hf[m]) m = r;
          if (m === c) break;
          const tf = hf[m], tk = hk[m]; hf[m] = hf[c]; hk[m] = hk[c]; hf[c] = tf; hk[c] = tk; c = m;
        }
      }
      return top;
    };
    const h = (k) => { const i = k % n, j = (k / n) | 0; const dx = Math.abs(i - ti), dz = Math.abs(j - tj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    seen[start] = gen; g[start] = 0; from[start] = -1; push(start, h(start)); let guard = 0;
    while (hLen > 0 && guard++ < 60000) {
      const k = pop(); if (closed[k] === gen) continue; closed[k] = gen; if (k === goal) break;
      const i = k % n, j = (k / n) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const q = b * n + a; if (this.blocked[q] || closed[q] === gen) continue;
        if (di && dj && (this.blocked[j * n + a] || this.blocked[b * n + i])) continue;
        const ng = g[k] + (di && dj ? 1.414 : 1);
        if (seen[q] !== gen || ng < g[q]) { seen[q] = gen; g[q] = ng; from[q] = k; push(q, ng + h(q)); }
      }
    }
    if (seen[goal] !== gen && goal !== start) return [{ x: x1, z: z1 }];
    const out = []; let k = goal; while (k >= 0 && k !== start) { out.push({ x: -this.half + ((k % n) + 0.5) * this.cell, z: -this.half + (((k / n) | 0) + 0.5) * this.cell }); k = from[k]; }
    out.reverse();
    const thin = out.filter((_, i) => i % 3 === 2 || i === out.length - 1); thin.push({ x: x1, z: z1 });
    return thin;
  }
}
