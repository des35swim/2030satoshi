# Download CC0 models and textures from Poly Haven (https://polyhaven.com, licence CC0).
# python tools/fetch_assets.py            -> everything in the lists below
# Files land in assets/raw/ph/<slug>/ (models) and assets/textures/<slug>/ (textures).
import json, os, sys, urllib.request, concurrent.futures as cf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'asset-fetch/0.1'}
MAX_MB = 90  # skip any model whose geometry file is bigger than this

MODELS = """
Television_01 television_02 classic_laptop vintage_radio_transceiver vintage_spacecraft_instrument
metal_office_desk metal_stool_01 steel_frame_shelves_01 worn_metal_rack
portable_generator old_military_compressor power_box_01 exterior_aircon_unit utility_box_01 utility_box_02
propane_tank Barrel_01 barrel_03 plastic_crate_02 wooden_military_crate old_military_crate old_tyre
cardboard_box_01 metal_trash_can trashbag concrete_road_barrier_02 covered_car street_lamp_01 street_lamp_02
flood_lights security_camera_01 overhead_crane rollershutter_door modular_chainlink_fence
modular_electricity_poles modular_industrial_pipes_01 korean_public_payphone_01 fire_hydrant
water_manhole_cover wooden_ladder metal_jerrycan_green hand_truck tool_cart
fern_02 shrub_03 shrub_02 shrub_04 nettle_plant weed_plant_02 shrub_sorrel_01 dandelion_01
grass_bermuda_01 jacaranda_tree tree_stump_01 dead_tree_trunk rock_07 rock_moss_set_01 periwinkle_plant
wild_rooibos_bush dry_branches_medium_01 pachira_aquatica_01 quiver_tree_02 fir_sapling grass_medium_02
""".split()

TEXTURES = """
forest_ground_04 leafy_grass brown_mud_leaves_01 overgrown_concrete_pavers cracked_concrete road_damaged
gravel_floor_02 concrete_moss concrete_wall_008 concrete_block_wall_02 rusty_corrugated_iron
corrugated_iron_02 container_side rusty_metal_02 painted_metal_shutter mossy_brick metal_plate
weathered_planks metal_grate_rusty
""".split()


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180).read()


def save(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(url)
    with open(path, 'wb') as f:
        f.write(data)


def files(slug):
    return json.loads(get('https://api.polyhaven.com/files/' + slug))


def model(slug, res='1k'):
    try:
        f = files(slug)
        g = f['gltf'][res]['gltf']
        inc = g.get('include', {})
        mb = sum(v.get('size', 0) for k, v in inc.items() if k.endswith('.bin')) / 1e6
        if mb > MAX_MB:
            return f'SKIP {slug}: geometry {mb:.0f} MB'
        out = os.path.join(ROOT, 'assets', 'raw', 'ph', slug)
        save(g['url'], os.path.join(out, slug + '.gltf'))
        for rel, v in inc.items():
            save(v['url'], os.path.join(out, rel.replace('/', os.sep)))
        return f'ok   {slug} ({mb:.1f} MB geometry, {len(inc)} files)'
    except Exception as e:
        return f'FAIL {slug}: {e}'


def tex(slug, res='1k'):
    try:
        f = files(slug)
        out = os.path.join(ROOT, 'assets', 'textures', slug)
        got = []
        for key, name in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('Rough', 'rough')):
            if key in f and res in f[key] and 'jpg' in f[key][res]:
                save(f[key][res]['jpg']['url'], os.path.join(out, name + '.jpg'))
                got.append(name)
        return f'ok   tex {slug} {got}'
    except Exception as e:
        return f'FAIL tex {slug}: {e}'


if __name__ == '__main__':
    with cf.ThreadPoolExecutor(8) as ex:
        jobs = [ex.submit(model, s) for s in MODELS] + [ex.submit(tex, s) for s in TEXTURES]
        for j in jobs:
            print(j.result(), flush=True)
