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

// ---------- Aufloesung nachregeln ----------
// Bildrate einer Sekunde ohne die paar laengsten Bilder: einzelne Haenger (Nachladen, Schattenwechsel) zaehlen nicht
const steadyFps = dts => { const l = [ ...dts ].sort( ( a, b ) => a - b ), n = l.length > 12 ? l.length - 3 : l.length, sum = l.slice( 0, n ).reduce( ( a, b ) => a + b, 0 ); return sum > 0 ? n / sum : 60; };
// Runter nach 2 schwachen Sekunden, rauf nach 3 guten. Was zu viel war, wird nach einer ruhigen Zeit erneut probiert, mit jedem Fehlversuch spaeter
function makeTuner( get, set ) {
	let low = 0, high = 0, calm = 0, ceiling = Infinity, hold = 8, probing = false;
	return { reset( h = 8 ) { low = high = calm = 0; ceiling = Infinity; hold = h; probing = false; }, step( fps ) {
		const s = get(); low = fps < 54 ? low + 1 : 0; high = fps > 57 ? high + 1 : 0; calm = fps > 57 ? calm + 1 : 0;
		if ( low >= 2 ) { if ( probing ) hold = Math.min( 120, hold * 2 ); probing = false; ceiling = s * 0.98; set( s * 0.92 ); low = high = calm = 0; return; }
		if ( calm >= hold && s * 1.07 >= ceiling ) { if ( probing ) hold = Math.max( 4, hold / 2 ); ceiling = s * 1.07 + 0.001; probing = true; calm = 0; }
		if ( high >= 3 && s * 1.07 < ceiling ) { set( s * 1.07 ); high = 0; }
	} };
}
