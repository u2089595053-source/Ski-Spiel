// ---------- Stimmung und Form je Strecke. Nur Zahlen, damit die Physik es ohne Grafik laden kann ----------
// haze: Dunst kalt/warm/Richtung Sonne, Dichte, Grenze. glow: Licht auf fernen Bergen. sky null = Himmelsfoto, sonst [Zenit, Horizont, Art]
const THEMES = {
	steilklamm: { sun: [ 0.88, 0.21, - 0.40 ], sunColor: [ 1.0, 0.70, 0.45 ], sunPower: 10.5, sunFar: [ 0.80, 0.30, 0.50 ], env: 0.62, exposure: 0.50, sky: null, haze: [ [ 0.50, 0.64, 1.10 ], [ 1.20, 0.90, 1.02 ], [ 1.8, 0.945, 0.45 ], 0.00013, 0.86 ], glow: [ 4.4, 2.35, 1.45 ], spark: 1, air: [ 2.3, 1.25, 0.62 ], puff: [ [ 0.42, 0.52, 0.86 ], [ 2.5, 1.95, 1.5 ] ], flakes: [ 1, 1, [ 1.25, 1.12, 1.05 ] ], grade: { sat: 1.14, cool: [ - 0.012, 0.0, 0.034 ], warm: [ 0.012, 0.002, - 0.008 ], contrast: 0.20 } },
	...( typeof DRAFTS === 'undefined' ? {} : DRAFTS )
};
const THEME = { ...THEMES.steilklamm, ...THEMES[ globalThis.skiLook ] };
SUN.set( ...THEME.sun ).normalize(); SUN_FAR.set( ...THEME.sunFar ).normalize();
