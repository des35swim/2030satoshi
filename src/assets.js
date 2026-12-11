// Loads the GLB models and hands out pieces of them, each standing on the ground at its own centre.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// models whose see-through parts are leaves or wire mesh (cut out, not blended)
const CUTOUT = /fern|shrub|nettle|weed|dandelion|grass|jacaranda|periwinkle|rooibos|pachira|quiver|fir_|branches|chainlink|sorrel/;

export const STATIC_MODELS = `Television_01 television_02 classic_laptop vintage_radio_transceiver vintage_spacecraft_instrument
metal_office_desk metal_stool_01 steel_frame_shelves_01 worn_metal_rack portable_generator old_military_compressor
power_box_01 exterior_aircon_unit utility_box_01 utility_box_02 propane_tank Barrel_01 barrel_03 plastic_crate_02
wooden_military_crate old_military_crate old_tyre cardboard_box_01 metal_trash_can trashbag concrete_road_barrier_02
covered_car street_lamp_01 street_lamp_02 flood_lights security_camera_01 overhead_crane rollershutter_door
modular_chainlink_fence modular_electricity_poles modular_industrial_pipes_01 korean_public_payphone_01 fire_hydrant
water_manhole_cover wooden_ladder metal_jerrycan_green hand_truck tool_cart fern_02 shrub_03 shrub_02 shrub_04
nettle_plant weed_plant_02 shrub_sorrel_01 dandelion_01 grass_bermuda_01 jacaranda_tree tree_stump_01 dead_tree_trunk
rock_07 rock_moss_set_01 periwinkle_plant wild_rooibos_bush dry_branches_medium_01 pachira_aquatica_01 quiver_tree_02
fir_sapling grass_medium_02 mining_rig dish_large dish_small
kn_grass kn_grass_large kn_grass_leafs kn_grass_leafsLarge kn_crops_wheatStageA kn_crops_wheatStageB kn_plant_bushDetailed kn_plant_flatTall
kn_plant_flatShort kn_flower_yellowA kn_flower_purpleA kn_mushroom_tanGroup`.split(/\s+/);
export const CHAR_MODELS = ['char_hunter', 'char_contact', 'agent_robot'];

// 16 models in STATIC_MODELS are kept for sheet.html / modding but not placed in District 1.
const UNUSED_YARD_MODELS = new Set([
  'modular_electricity_poles', 'quiver_tree_02', 'flood_lights', 'periwinkle_plant',
  'wild_rooibos_bush', 'shrub_04', 'nettle_plant', 'shrub_03', 'dandelion_01',
  'street_lamp_02', 'weed_plant_02', 'grass_medium_02', 'rock_07', 'shrub_sorrel_01',
  'grass_bermuda_01', 'dish_large',
]);
export const YARD_MODELS = STATIC_MODELS.filter((n) => !UNUSED_YARD_MODELS.has(n));

export class Assets {
  constructor() { this.gltf = {}; this.cache = {}; this.loader = new GLTFLoader(); this.tex = {}; this.texLoader = new THREE.TextureLoader(); }

  async load(names, onProgress) {
    let done = 0;
    await Promise.all(names.map(async (n) => {
      try {
        const g = await this.loader.loadAsync(`assets/models/${n}.glb`);
        this.prepare(n, g); this.gltf[n] = g;
      } catch (e) { console.error('model failed', n, e.message || e); }
      done++; if (onProgress) onProgress(done / names.length);
    }));
  }

  prepare(name, g) {
    const cut = CUTOUT.test(name);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (cut) { m.alphaTest = 0.3; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide;
          // leaves let some light through: lift them a little even when they face away from the sun
          if (m.map && !/chainlink/.test(name)) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = /grass/.test(name) ? 0.32 : 0.16; m.color.setScalar(/grass/.test(name) ? 1.5 : 1.15); } }
        else if (m.transparent) { m.transparent = false; m.opacity = 1; }
        if (/^kn_/.test(name) && !m.userData.toned) { // calm Kenney's toy colours down to the yard's dry greens
          m.userData.toned = true; const hsl = {}; m.color.getHSL(hsl);
          if (hsl.s > 0.25 && hsl.h > 0.2 && hsl.h < 0.55) m.color.setHSL(0.2 + (hsl.h - 0.2) * 0.25, 0.42, Math.min(0.34, hsl.l * 0.62));
          else if (hsl.l > 0.45) m.color.setHSL(0.13, 0.26, hsl.l * 0.6); // dry stalks, not white sticks
          m.side = THREE.DoubleSide; m.roughness = 1; m.metalness = 0; }
        if (/^dish_/.test(name) && !m.userData.toned) { // weathered paint, not showroom white
          m.userData.toned = true; const hsl = {}; m.color.getHSL(hsl);
          if (hsl.l > 0.5) m.color.setHSL(0.2, 0.12, 0.34); else m.color.multiplyScalar(0.7);
          m.roughness = 1; m.metalness = 0; }
        if (m.map) m.map.anisotropy = 1;
        m.envMapIntensity = 0;
      }
    });
  }

  // 'slug' = whole model, 'slug#2' = third top-level piece, 'slug:text' = piece whose name contains text
  // Returns { subs: [{geometry, material, matrix}], size: Vector3 } with the piece centred, base on y = 0.
  piece(spec) {
    if (this.cache[spec]) return this.cache[spec];
    const [slug, sel] = spec.split(/[#:]/);
    const g = this.gltf[slug];
    if (!g) { console.error('no model', slug); return (this.cache[spec] = { subs: [], size: new THREE.Vector3(1, 1, 1) }); }
    g.scene.updateMatrixWorld(true);
    let roots = [g.scene];
    if (spec.includes('#')) roots = [g.scene.children[+sel]];
    else if (spec.includes(':')) roots = g.scene.children.filter((c) => sel.split('|').some((s) => (s.endsWith('$') ? c.name === s.slice(0, -1) : c.name.includes(s))));
    roots = roots.filter(Boolean);
    const box = new THREE.Box3();
    const meshes = [];
    for (const r of roots) r.traverse((o) => { if (o.isMesh) { meshes.push(o); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
    if (!meshes.length) console.error('empty piece', spec, g.scene.children.map((c) => c.name).join(','));
    const c = box.getCenter(new THREE.Vector3());
    const shift = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
    const subs = meshes.map((o) => ({ geometry: o.geometry, material: o.material, matrix: shift.clone().multiply(o.matrixWorld) }));
    return (this.cache[spec] = { subs, size: box.getSize(new THREE.Vector3()) });
  }

  pieceNames(slug) { return this.gltf[slug] ? this.gltf[slug].scene.children.map((c) => c.name) : []; }

  // a plain object of a piece (for one-off things that move, like the vault door)
  object(spec) {
    const p = this.piece(spec); const grp = new THREE.Group();
    for (const s of p.subs) { const m = new THREE.Mesh(s.geometry, s.material); m.applyMatrix4(s.matrix); m.castShadow = m.receiveShadow = true; grp.add(m); }
    return grp;
  }

  // an animated character: { root, mixer, actions, height }
  character(name) {
    const g = this.gltf[name];
    const root = SkeletonUtils.clone(g.scene);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      // people keep a little of their own colour in the shade so they read against the dark ground
      if (/^char_/.test(name) && o.material.map && !o.material.userData.lift) { o.material.userData.lift = true; o.material.emissive = new THREE.Color('#ffffff'); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = name === 'char_hunter' ? 0.5 : 0.28; } } });
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of g.animations) actions[clip.name.toLowerCase().replace(/\.\d+$/, '')] = mixer.clipAction(clip);
    const box = new THREE.Box3().setFromObject(root);
    return { root, mixer, actions, height: box.max.y - box.min.y, minY: box.min.y };
  }

  // tiling photo texture set (Poly Haven): { map, normalMap }
  ground(slug, repeatX, repeatY, withNormal = true) {
    const load = (file, srgb) => {
      const baseKey = `${slug}/${file}`;
      let base = this.tex[baseKey];
      if (!base) {
        base = this.texLoader.load(`assets/textures/${slug}/${file}.jpg`);
        base.wrapS = base.wrapT = THREE.RepeatWrapping;
        if (srgb) base.colorSpace = THREE.SRGBColorSpace;
        this.tex[baseKey] = base;
      }
      const repKey = `${baseKey}|${repeatX}|${repeatY}`;
      if (this.tex[repKey]) return this.tex[repKey];
      // First consumer uses base directly; subsequent differing repeats clone the wrapper (sharing Texture.source)
      const t = base.userData.claimed ? base.clone() : base;
      base.userData.claimed = true;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      this.tex[repKey] = t;
      return t;
    };
    return { map: load('diff', true), normalMap: withNormal ? load('nor', false) : null };
  }
}

// Collects placements and turns them into a few instanced meshes (one per model part and map square).
export class Batcher {
  constructor(assets, cell = 40) { this.assets = assets; this.cell = cell; this.groups = new Map(); }
  add(spec, matrix) {
    const p = this.assets.piece(spec);
    const e = matrix.elements;
    const key0 = Math.floor(e[12] / this.cell) + ',' + Math.floor(e[14] / this.cell);
    p.subs.forEach((s, i) => {
      const key = spec + '|' + i + '|' + key0;
      let g = this.groups.get(key);
      if (!g) { g = { sub: s, list: [] }; this.groups.set(key, g); }
      g.list.push(matrix.clone().multiply(s.matrix));
    });
    return p;
  }
  build(parent, { shadows = true, noShadow = null } = {}) {
    let tris = 0, draws = 0; const by = {};
    for (const [key, g] of this.groups) {
      const m = new THREE.InstancedMesh(g.sub.geometry, g.sub.material, g.list.length);
      g.list.forEach((mx, i) => m.setMatrixAt(i, mx));
      m.instanceMatrix.needsUpdate = true;
      m.castShadow = shadows && !(noShadow && noShadow.test(key)); m.receiveShadow = true;
      m.computeBoundingSphere();
      parent.add(m); draws++;
      const n = g.sub.geometry.index ? g.sub.geometry.index.count : g.sub.geometry.attributes.position.count;
      tris += (n / 3) * g.list.length; const slug = key.split(/[|#:]/)[0]; by[slug] = (by[slug] || 0) + (n / 3) * g.list.length;
    }
    const out = { tris: Math.round(tris), draws }; Object.defineProperty(out, 'by', { value: by, enumerable: false }); // per-model totals, for tuning
    return out;
  }
}
