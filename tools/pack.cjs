// Shrink the downloaded models into small GLB files for the game.
// Run from the project folder:
//   NODE_PATH="../world-of-hoodcraft/node_modules" node tools/pack.cjs [slug ...]
// Keeps only the colour picture of each material (the game draws at low sharpness, so
// bump and shine maps are wasted), thins heavy meshes, and writes assets/models/<slug>.glb.
const path = require('path');
const fs = require('fs');
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { weld, simplify, prune, dedup, quantize, textureCompress, flatten, join } = require('@gltf-transform/functions');
const { MeshoptSimplifier } = require('meshoptimizer');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const RAW = path.join(ROOT, 'assets', 'raw');
const OUT = path.join(ROOT, 'assets', 'models');

// slug: [triangle budget, texture size, (unused), allowed shape error]
// Pieces of a kit stay separate nodes; the game picks them by name.
// jacaranda_tree_lite.glb (phones) is the same tree thinned harder: tools/thin_tree.py with 0.0009, then this
// script with [10000, 512, false, 1], output renamed. The normal one uses 0.0035 and the budget below.
const T = {
  Television_01: [2000, 512], television_02: [2400, 512], classic_laptop: [4000, 512],
  vintage_radio_transceiver: [6000, 512], vintage_spacecraft_instrument: [5000, 512],
  metal_office_desk: [5000, 512], metal_stool_01: [2500, 256], steel_frame_shelves_01: [4400, 512],
  worn_metal_rack: [5000, 512], portable_generator: [8000, 512], old_military_compressor: [10000, 512],
  power_box_01: [5000, 512], exterior_aircon_unit: [5000, 512], utility_box_01: [4400, 512],
  utility_box_02: [5000, 512], propane_tank: [3000, 256], Barrel_01: [2700, 512], barrel_03: [1500, 512],
  plastic_crate_02: [4000, 256], wooden_military_crate: [4000, 512], old_military_crate: [4000, 512],
  old_tyre: [2900, 256], cardboard_box_01: [2500, 256], metal_trash_can: [4000, 256], trashbag: [3000, 256],
  concrete_road_barrier_02: [4000, 512, true], covered_car: [9000, 512], street_lamp_01: [6000, 512, true],
  street_lamp_02: [6000, 512, true], flood_lights: [8000, 512, true], security_camera_01: [4000, 256],
  overhead_crane: [16000, 512], rollershutter_door: [1200, 512], modular_chainlink_fence: [30000, 512, true],
  modular_electricity_poles: [40000, 512, true], modular_industrial_pipes_01: [12000, 512, true],
  korean_public_payphone_01: [8000, 512], fire_hydrant: [4000, 256], water_manhole_cover: [1500, 256],
  wooden_ladder: [4000, 256], metal_jerrycan_green: [3000, 256], hand_truck: [4000, 256], tool_cart: [8000, 512],
  fern_02: [4200, 512], shrub_03: [12000, 512], shrub_02: [7000, 512], shrub_04: [14000, 512],
  nettle_plant: [5000, 512], weed_plant_02: [3500, 512], shrub_sorrel_01: [3400, 256], dandelion_01: [3500, 512],
  grass_bermuda_01: [30000, 512, true], jacaranda_tree: [26000, 1024, false, 1], tree_stump_01: [5000, 512],
  dead_tree_trunk: [8000, 512], rock_07: [3000, 512], rock_moss_set_01: [9000, 512, true],
  periwinkle_plant: [4500, 512], wild_rooibos_bush: [6000, 512], dry_branches_medium_01: [6000, 512],
  pachira_aquatica_01: [9000, 512], quiver_tree_02: [30000, 1024], fir_sapling: [7000, 512, false, 0.3],
  grass_medium_02: [3000, 512, false, 0.3],
};

function triCount(doc) {
  let n = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const idx = p.getIndices();
    n += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
  }
  return Math.round(n);
}

function colourOnly(doc) {
  for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null); m.setOcclusionTexture(null); m.setMetallicRoughnessTexture(null);
    m.setEmissiveTexture(null);
    // keep metals reading as painted metal without their maps
    m.setMetallicFactor(0); m.setRoughnessFactor(0.85);
  }
}

// Leaf and grass pictures are mostly empty space, stored as black. Seen small, that black
// leaks into the leaves. Fill the empty space with the plant's own average colour.
async function bleed(doc) {
  for (const m of doc.getRoot().listMaterials()) {
    if (m.getAlphaMode() === 'OPAQUE') continue;
    const t = m.getBaseColorTexture(); if (!t) continue;
    const img = sharp(Buffer.from(t.getImage())).ensureAlpha();
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 160) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; }
    if (!n) continue; r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 100) { data[i] = r; data[i + 1] = g; data[i + 2] = b; }
    t.setImage(await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()).setMimeType('image/png');
  }
}

async function packOne(io, src, dst, budget, texSize, err) {
  const doc = await io.read(src);
  const before = triCount(doc);
  colourOnly(doc);
  await bleed(doc);
  await doc.transform(prune(), dedup());
  await doc.transform(flatten());
  await doc.transform(weld());
  if (before > budget * 1.15) {
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: budget / before, error: err || 0.02, lockBorder: false }));
  }
  await doc.transform(
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texSize, texSize], quality: 82 }),
    quantize({ quantizePosition: 14, quantizeTexcoord: 12 }),
  );
  await io.write(dst, doc);
  return [before, triCount(doc), fs.statSync(dst).size];
}

(async () => {
  await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.argv.slice(2);
  const rows = [];
  for (const [slug, [budget, tex, , err]] of Object.entries(T)) {
    if (only.length && !only.includes(slug)) continue;
    const thin = path.join(RAW, 'thin', slug + '.glb');
    const src = fs.existsSync(thin) ? thin : path.join(RAW, 'ph', slug, slug + '.gltf');
    if (!fs.existsSync(src)) { console.log('missing', slug); continue; }
    try {
      const [a, b, bytes] = await packOne(io, src, path.join(OUT, slug + '.glb'), budget, tex, err);
      rows.push({ slug, before: a, after: b, kb: Math.round(bytes / 1024) });
      console.log(slug.padEnd(32), String(a).padStart(8), '->', String(b).padStart(6), 'tris', String(Math.round(bytes / 1024)).padStart(6), 'KB');
    } catch (e) { console.log('FAIL', slug, e.message); }
  }
  const total = rows.reduce((s, r) => s + r.kb, 0);
  console.log('total', Math.round(total / 1024 * 10) / 10, 'MB in', rows.length, 'models');
  fs.writeFileSync(path.join(OUT, '_pack-report.json'), JSON.stringify(rows, null, 1));
})();
