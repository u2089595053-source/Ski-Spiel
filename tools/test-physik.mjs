// Physiktests ohne Browser: THREE_DIR=<three-Paket> node tools/test-physik.mjs
import { readFileSync as r, writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { pathToFileURL } from 'node:url';
const src = f => r( new URL( '../src/' + f, import.meta.url ), 'utf8' ), a = src( '00-basis.js' ), three = pathToFileURL( ( process.env.THREE_DIR ?? 'node_modules/three' ) + '/build/three.core.js' ).href;
const f = mkdtempSync( tmpdir() + '/phys-' ) + '/p.mjs';
writeFileSync( f, `import * as THREE from '${ three }';\n` + a.slice( a.indexOf( 'const SUN =' ), a.indexOf( '// ---------- Kachelbare Rauschtextur' ) ).replace( /const MOBILE.*/, '' ) + src( '10-gelaende.js' ) + src( '45-physik.js' ) + '\nexport { newRun, physicsStep, botInput, BOT, speedOf, gates, groundHeight, centerX, halfWidth, addObstacle, STEP, KICKERS, PHYS, wrapAngle };' );
const P = await import( pathToFileURL( f ).href ); let bad = 0;
const ok = ( name, c, info = '' ) => { if ( ! c ) bad ++; console.log( c ? 'ok    ' : 'FEHLER', name, info ); };
const run = ( p, fn, T, each ) => { for ( let i = 0; i < T / P.STEP; i ++ ) { P.physicsStep( p, { steer: 0, tuck: false, jump: false, ...fn( p, i * P.STEP ) } ); if ( each ) each( p ); } return p; };
const kmh = p => P.speedOf( p ) * 3.6, log = [];

{ // Testfahrer faehrt die ganze Strecke
	const p = P.newRun(), g = P.gates.map( q => ( { ...q, du: null } ) ); let top = 0, air = 0, n = 0, finite = true, maxImp = 0; const ev = {}; let hops = 0, was = false;
	while ( p.s < 650 && n ++ < 120 * 90 ) { const s0 = p.s; P.physicsStep( p, P.botInput( p ) ); top = Math.max( top, kmh( p ) ); maxImp = Math.max( maxImp, p.impact ); if ( p.air ) air += P.STEP; if ( p.air && ! was ) hops ++; was = p.air; for ( const e of p.events ) ev[ e ] = ( ev[ e ] || 0 ) + 1; p.events.length = 0; finite &&= Number.isFinite( p.x + p.y + p.s ); for ( const q of g ) if ( s0 < q.s && p.s >= q.s ) q.du = ( p.x - P.centerX( p.s ) - q.u ) * q.side; }
	ok( 'Strecke schaffbar', p.s >= 650 && finite, `${ p.t.toFixed( 1 ) } s, Spitze ${ top.toFixed( 0 ) } km/h, Luft ${ air.toFixed( 1 ) } s in ${ hops } Spruengen, haerteste Landung ${ maxImp.toFixed( 1 ) }, ${ JSON.stringify( ev ) }` );
	ok( 'Testfahrer umfaehrt alle Tore aussen', g.every( q => q.du > 0 && q.du < 9 ), g.map( q => q.du?.toFixed( 1 ) ).join( ' ' ) ); ok( 'kein Sturz', ! ev.crash ); ok( 'beide Schanzen heben ab', hops >= 2 && air > 1.2 );
}
{ const t = [ false, true ].map( tuck => kmh( run( P.newRun( 120, 15 ), () => ( { tuck } ), 4 ) ) ); ok( 'Hocke ist schneller', t[ 1 ] > t[ 0 ] + 4, t.map( v => v.toFixed( 0 ) ).join( ' -> ' ) ); }
{ const t = [ false, true ].map( tuck => { const p = P.newRun( 120, 20 ); run( p, () => ( { tuck, steer: 1 } ), 0.8 ); return p.yaw; } ); ok( 'Hocke lenkt traeger', t[ 1 ] < t[ 0 ] * 0.6, t.map( v => v.toFixed( 2 ) ).join( ' -> ' ) ); }
{ const a = P.newRun( 110, 22 ), b = P.newRun( 110, 22 ); run( a, () => ( {} ), 1.6 ); run( b, ( p, t ) => ( { steer: 1 } ), 1.6 ); ok( 'scharfe Kurve bremst gegenueber geradeaus', kmh( b ) < kmh( a ) - 3, `${ kmh( a ).toFixed( 0 ) } vs ${ kmh( b ).toFixed( 0 ) }` ); ok( '... aber nur leicht', kmh( b ) > kmh( a ) * 0.6 ); ok( 'rechts lenken faehrt nach rechts', b.x - P.centerX( b.s ) > 3, ( b.x - P.centerX( b.s ) ).toFixed( 1 ) + ' m' ); }
{ // Gleiche Fahrt mit und ohne Zuschlag: Schwuenge von 0,7 s und 2,2 s
	const go = ( len, a ) => { const k = P.PHYS.longCarve; P.PHYS.longCarve = a; const p = run( P.newRun( 110, 22 ), ( q, t ) => ( { steer: Math.floor( t / len + 0.5 ) % 2 ? - 1 : 1 } ), len * 2.5 ); P.PHYS.longCarve = k; return kmh( p ); }, k = P.PHYS.longCarve, d = [ 0.7, 2.2 ].map( l => go( l, k ) - go( l, 0 ) );
	ok( 'langer Schwung wird leicht schneller, kurzer kaum', d[ 1 ] > 2 && d[ 1 ] < 12 && d[ 0 ] < 1.5, d.map( v => '+' + v.toFixed( 1 ) ).join( ' / ' ) + ' km/h' ); }
{ const p = run( P.newRun( 120, 15 ), () => ( { steer: 1 } ), 3 ); ok( 'kein Drehen gegen den Berg', Math.abs( p.yaw ) < 1.6, p.yaw.toFixed( 2 ) ); }
{ const p = P.newRun( 130, 18 ); let h = 0; run( p, ( q, t ) => ( { jump: t === 0 } ), 1.5, q => h = Math.max( h, q.y - P.groundHeight( q.x, q.s ) ) ); ok( 'Sprung hebt ab und landet', h > 0.4 && h < 2.5 && ! p.air && ! p.crash, h.toFixed( 2 ) + ' m' ); }
{ const p = P.newRun( 130, 20 ); P.addObstacle( P.centerX( 145 ), 145, 0.5 ); let c = 0; run( p, () => ( {} ), 6, q => { c = Math.max( c, q.crash ); } ); ok( 'Baum -> Sturz, danach geht es weiter', c > 2 && p.crash === 0 && p.s > 146, `s=${ p.s.toFixed( 0 ) }` ); }
{ const p = P.newRun( 30, 20 ); let m = 0; run( p, () => ( { steer: - 1 } ), 2.5, q => m = Math.max( m, - ( q.x - P.centerX( q.s ) ) - P.halfWidth( q.s ) ) ); ok( 'Fangnetz haelt', m < 1.7, m.toFixed( 2 ) ); }
{ let hops = 0; const p = P.newRun( 100, 24 ); let w = false; run( p, () => ( {} ), 3, q => { if ( q.air && ! w ) hops ++; w = q.air; } ); ok( 'kein Zittern auf normaler Piste', hops <= 2, hops + ' Abheber' ); }
{ let crash = 0, n = 0; let seed = 7; const R = () => ( seed = seed * 16807 % 2147483647 ) / 2147483647; for ( let k = 0; k < 40; k ++ ) { const p = P.newRun( 15 + R() * 500, 5 + R() * 30 ); let st = 0; run( p, () => { if ( R() < 0.02 ) st = [ - 1, 0, 1 ][ R() * 3 | 0 ]; return { steer: st, tuck: R() < 0.5, jump: R() < 0.004 }; }, 8, q => { if ( ! Number.isFinite( q.x + q.y + q.s + q.vx + q.vy + q.vs + q.yaw ) || q.y < P.groundHeight( q.x, q.s ) - 0.3 ) n ++; for ( const e of q.events ) if ( e === 'crash' ) crash ++; q.events.length = 0; } ); } ok( 'wilde Eingaben bleiben stabil', n === 0, `${ crash } Stuerze in 40 Fahrten` ); }
console.log( bad ? bad + ' Fehler' : 'alle Tests bestanden' ); process.exit( bad ? 1 : 0 );
