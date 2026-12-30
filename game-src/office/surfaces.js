// What each surface is made of. No drawing here, so the light baker can read it too.
// size = metres covered by one texture repeat, tint = how much light/dark grain shifts per colour channel
const S = (layer, size, rough, o = {}) => ({ layer, size, rough, metal: 0, bump: 0.5, vary: 0, tint: [1, 1, 1], ...o });
export const SURF = {
  paint: S('paint', 0.8, 0.62, { bump: 0.5 }), tile: S('tile', 0.6, 0.13, { bump: 0.35, vary: 1 }), greytile: S('greytile', 0.3, 0.25, { bump: 0.4, vary: 1 }), walltile: S('walltile', 0.3, 0.12, { bump: 0.35, vary: 1 }),
  ceil: S('ceil', 0.6, 0.85, { bump: 0.5, vary: 0.35 }), plaster: S('paint', 1.1, 0.8, { bump: 0.3 }), carpet: S('carpet', 0.4, 0.95, { bump: 1 }), turf: S('turf', 0.45, 0.9, { bump: 1.2 }),
  woodDark: S('wood', 0.9, 0.27, { bump: 0.1, tint: [1.25, 1, 0.9] }), wood: S('wood', 0.7, 0.45, { bump: 0.15, tint: [0.8, 1, 1.3] }), oak: S('oak', 0.6, 0.42, { bump: 0.25, tint: [0.9, 1, 1.15] }),
  plastic: S('grain', 0.12, 0.42, { bump: 0.35 }), powder: S('grain', 0.09, 0.38, { bump: 0.4 }), gloss: S('smooth', 0.5, 0.2, { bump: 0.15 }), satin: S('smooth', 0.5, 0.36, { bump: 0.2 }), ceramic: S('smooth', 0.5, 0.1, { bump: 0.05 }),
  mesh: S('mesh', 0.09, 0.7, { bump: 1 }), fabric: S('fabric', 0.16, 0.92, { bump: 0.9 }), cloth: S('fabric', 0.1, 0.85, { bump: 0.35 }), leather: S('leather', 0.16, 0.5, { bump: 0.22 }),
  metal: S('brushed', 0.4, 0.3, { metal: 1, bump: 0.15 }), chrome: S('smooth', 0.5, 0.14, { metal: 1, bump: 0.05 }), brass: S('brushed', 0.3, 0.28, { metal: 1, bump: 0.15 }),
  laminate: S('laminate', 0.5, 0.34, { bump: 0.15 }), granite: S('granite', 0.55, 0.16, { bump: 0.05 }), marble: S('marble', 0.95, 0.1, { bump: 0.03, tint: [0.9, 1, 1.1] }),
  leaf: S('leaf', 0.12, 0.45, { bump: 0.5, tint: [1.2, 1, 1] }), poster: S('smooth', 0.7, 0.09, { bump: 0.25 }), dark: S('smooth', 0.7, 0.05, { bump: 0.12 }), screen: S('grain', 0.1, 0.22, { bump: 0.05 }), paper: S('paint', 0.5, 0.8, { bump: 0.2 }),
};
export const SURF_NAMES = Object.keys(SURF);
export const surfId = n => { const i = SURF_NAMES.indexOf(n); if (i < 0) throw new Error('Unknown surface: ' + n); return i; };

// default surface for the plain colours used by simple furniture
const BY = {
  powder: ['#1c1c1f', '#17171a', '#202024', '#19191b', '#1d1d20', '#2a2a2d', '#1c1c1e', '#222'], metal: ['#b9bcc0', '#a9adb0', '#8f9497', '#c6c8ca', '#aeb0b0'], brass: ['#c9a13a', '#b9a67a', '#c9b889', '#c9a565'],
  woodDark: ['#40200f', '#36190f', '#33160d', '#3f1d12', '#220d07', '#38190f', '#26100a', '#4a2a1e', '#472519', '#4b2519', '#2c150e', '#573326', '#3a2016', '#5f3021', '#3a1a10', '#1e110c'], oak: ['#4d2f1f', '#523322', '#472b1c', '#6a4330', '#6a4030', '#5f3829', '#2a1a14'], wood: ['#b9854a', '#cbb894'],
  laminate: ['#a9aeab', '#8f9694', '#e6dfcd', '#e2dccb', '#d9d2c2'], satin: ['#efefec', '#f4f4f2', '#e4e2dc'],
};
const GUESS = {}; for (const k in BY) BY[k].forEach(c => { GUESS[c] = k; });
export const guess = c => GUESS[c] || 'satin';
