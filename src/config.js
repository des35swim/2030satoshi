// One place for the name and version. The owner picked the name on 2026-12-07 (domain 2030satoshi.xyz).
export const GAME_TITLE = '2030 SATOSHI';
export const GAME_TAGLINE = 'Recover the key before the machines do.';
export const VERSION = '0.3.1';

// Look settings (see PLAN.md, "The look").
export const LOOK = {
  ppm: 30,            // game pixels per metre of world
  elevation: 36,      // camera tilt in degrees above the ground
  yaw: 45,            // camera turn in degrees
  exposure: 1.0,
  dither: 0.055,      // strength of the checker dither
  paletteMix: 0.9,    // 1 = only palette colours, 0 = smooth colour
};

// Colours sampled from the reference picture (design-refs/look/ref-palette.json) ...
export const REF_PALETTE = ['#060b09', '#0e1c16', '#111d12', '#101d18', '#102018', '#132019', '#14221c', '#142318', '#192315', '#16251c', '#1b261c', '#192820', '#1a2918', '#232818', '#1c2b22', '#222a1f', '#1f2e1c', '#1f2f26', '#2a2d1e', '#253223', '#343221', '#27372b', '#2d371b', '#2e3825', '#2e3d2f', '#393e27', '#474028', '#244656', '#384637', '#474c31', '#495441', '#5b5833', '#5a644e', '#6b683d', '#7a774c', '#778c83', '#928958', '#aea06c', '#c2bd95', '#ebe0b1'];
// ... plus a few accents the game needs that his picture has only a dot of (screens, LEDs, clothes, rust).
export const ACCENT_PALETTE = ['#63ffa6', '#2fc272', '#177a48', '#ff5a44', '#b3372a', '#f4a63c', '#3a2e24', '#5a4632', '#8d8466',
  '#35708a', '#8fd2d6', '#2f5aa6', '#5d92d8', '#1c3566', '#e9b48e', '#b97d5c', '#7d4f3a', '#f7f1da', '#8e73c6', '#5b4692',
  '#6c726c', '#9da39c', '#3c423f', '#d8d2a4', '#8fa35a', '#5f7a3a', '#3f5a2a'];
