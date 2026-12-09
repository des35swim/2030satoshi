# Credits and licences

Everything in the game is either CC0 (public domain, free for commercial use, no credit required),
the studio's own generated models, or an open-licence font. Nothing was drawn in code.

## Poly Haven (polyhaven.com) — CC0

Models (64), each shrunk for the game with `tools/pack.cjs` (colour map only, fewer triangles):

Television_01, television_02, classic_laptop, vintage_radio_transceiver, vintage_spacecraft_instrument, metal_office_desk, metal_stool_01, steel_frame_shelves_01, worn_metal_rack, portable_generator, old_military_compressor, power_box_01, exterior_aircon_unit, utility_box_01, utility_box_02, propane_tank, Barrel_01, barrel_03, plastic_crate_02, wooden_military_crate, old_military_crate, old_tyre, cardboard_box_01, metal_trash_can, trashbag, concrete_road_barrier_02, covered_car, street_lamp_01, street_lamp_02, flood_lights, security_camera_01, overhead_crane, rollershutter_door, modular_chainlink_fence, modular_electricity_poles, modular_industrial_pipes_01, korean_public_payphone_01, fire_hydrant, water_manhole_cover, wooden_ladder, metal_jerrycan_green, hand_truck, tool_cart, fern_02, shrub_03, shrub_02, shrub_04, nettle_plant, weed_plant_02, shrub_sorrel_01, dandelion_01, grass_bermuda_01, jacaranda_tree, tree_stump_01, dead_tree_trunk, rock_07, rock_moss_set_01, periwinkle_plant, wild_rooibos_bush, dry_branches_medium_01, pachira_aquatica_01, quiver_tree_02, fir_sapling, grass_medium_02

Ground and wall textures (19):

brown_mud_leaves_01, concrete_block_wall_02, concrete_moss, concrete_wall_008, container_side, corrugated_iron_02, cracked_concrete, forest_ground_04, gravel_floor_02, leafy_grass, metal_grate_rusty, metal_plate, mossy_brick, overgrown_concrete_pavers, painted_metal_shutter, road_damaged, rusty_corrugated_iron, rusty_metal_02, weathered_planks

## Kenney (kenney.nl) — CC0

- Nature Kit: crops_wheatStageA, crops_wheatStageB, flower_purpleA, flower_yellowA, grass, grass_large, grass_leafs, grass_leafsLarge, mushroom_tanGroup, plant_bushDetailed, plant_flatShort, plant_flatTall
- Space Kit: satelliteDish (as `dish_small`), satelliteDish_large (as `dish_large`, packed but not placed)

## Robot rivals — CC0

- `agent_robot.glb`: "RobotExpressive" by Tomás Laulhé, modifications by Don McCurdy. CC0 1.0.

## Own models

- `char_hunter`, `char_contact`, `char_extra_a`, `char_extra_b`: the studio's own generated character models.
- `mining_rig.glb`: the studio's own mining rig model.

## Fonts — SIL Open Font License 1.1

- DotGothic16 (Fontworks Inc.), latin subset.
- Pixelify Sans (Stefie Justprince), latin subset.

## Code

- three.js r186, MIT licence, in `vendor/three`.
- BIP-39 English word list (2,048 words) in `src/bip39_words.js`: the standard list from the BIP-39 specification,
  copied from the `@scure/bip39` package v1.6.0 (MIT licence, Paul Miller). Commercial use allowed.

## Look reference (not shipped, not copied)

- Eddie Lee's isometric pixel diorama, reposted by @threejs. Forty colours were sampled from his picture to
  build the game's palette (`design-refs/look/ref-palette.json`). No model, texture or pixel of his is used.

## Facts on the research boards

- Each line shows its source on the board itself.
