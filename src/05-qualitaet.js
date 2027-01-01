// ---------- Grafikeffekte und Qualitaetsstufen ----------
// [Schluessel, Name, Niedrig, Mittel, Hoch]. Zahlen sind Feinheitsstufen, 0 = aus
const EFFECTS = [
	[ 'ao', 'Umgebungsschatten', 0, 7, 11 ], [ 'rays', 'Lichtstrahlen', 0, 8, 14 ], [ 'mirror', 'Spiegelung auf Eis', 0, 1, 2 ], [ 'blur', 'Bewegungsunschärfe', 0, 7, 9 ],
	[ 'glow', 'Leuchten', 1, 1, 1 ], [ 'grade', 'Farbstimmung', 1, 1, 1 ], [ 'fringe', 'Farbsäume bei Tempo', 0, 1, 1 ], [ 'lines', 'Tempolinien', 0, 1, 1 ], [ 'zoom', 'Zoom bei Tempo', 1, 1, 1 ],
	[ 'shadow', 'Schatten', 1, 1, 1 ], [ 'tracks', 'Skispuren', 1, 1, 1 ], [ 'glitter', 'Schneeglitzern', 1, 1, 1 ], [ 'sss', 'Streulicht im Schnee', 1, 1, 1 ], [ 'dust', 'Schneestaub', 0.5, 1, 1 ]
];
const LEVELS = [ 'Niedrig', 'Mittel', 'Hoch' ], SCALE_CAP = [ 1.0, 1.4, 1.7 ];
const GFX = { mode: 'auto', level: MOBILE ? 1 : 2, top: 2, off: {} }, FX = {};
const fxUniform = Object.fromEntries( [ 'mirror', 'tracks', 'glitter', 'sss' ].map( k => [ k, uniform( 1 ) ] ) );
// Berechnet, was gerade gilt: Stufe plus einzelne Schalter (off: false = bewusst an, true = bewusst aus)
function resolveFx() {
	for ( const [ k, , ...v ] of EFFECTS ) FX[ k ] = GFX.off[ k ] === true ? 0 : GFX.off[ k ] === false ? ( v[ GFX.level ] || v[ 1 ] ) : v[ GFX.level ];
	for ( const k in fxUniform ) fxUniform[ k ].value = FX[ k ] ? 1 : 0;
}
resolveFx();
// Farbstimmung je Strecke
const GRADE = { sat: 1.14, cool: [ - 0.012, 0.0, 0.034 ], warm: [ 0.012, 0.002, - 0.008 ], contrast: 0.20 };
