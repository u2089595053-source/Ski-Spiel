// Physiktests ohne Browser: THREE_DIR=<three-Paket> node tools/test-physik.mjs [wengen|schladming]
import { readFileSync as r, writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { pathToFileURL } from 'node:url';
const src = f => r( new URL( '../src/' + f, import.meta.url ), 'utf8' ), a = src( '00-basis.js' ), three = pathToFileURL( ( process.env.THREE_DIR ?? 'node_modules/three' ) + '/build/three.core.js' ).href;
const f = mkdtempSync( tmpdir() + '/phys-' ) + '/p.mjs';
writeFileSync( f, `import * as THREE from '${ three }';\n` + a.slice( a.indexOf( 'const SUN =' ), a.indexOf( '// ---------- Kachelbare Rauschtextur' ) ).replace( /const MOBILE.*/, '' ) + src( '03-thema.js' ) + src( '10-gelaende.js' ) + src( '45-physik.js' ) + src( '47-rennen.js' ) + '\nexport { THEME, TRACK, pisteIce, newRace, raceStep, totalTime, clock, finishInput, gateOk, HAZARDS, RUN1, carveEnv, newRun, physicsStep, botInput, BOT, speedOf, gates, groundHeight, centerX, halfWidth, addObstacle, STEP, KICKERS, PHYS, wrapAngle };' );
globalThis.skiLook = process.argv[ 2 ]; const P = await import( pathToFileURL( f ).href ); let bad = 0;
const ok = ( name, c, info = '' ) => { if ( ! c ) bad ++; console.log( c ? 'ok    ' : 'FEHLER', name, info ); };
const run = ( p, fn, T, each ) => { for ( let i = 0; i < T / P.STEP; i ++ ) { P.physicsStep( p, { steer: 0, tuck: false, jump: false, ...fn( p, i * P.STEP ) } ); if ( each ) each( p ); } return p; };
const kmh = p => P.speedOf( p ) * 3.6, log = [];

{ // Testfahrer faehrt das ganze Rennen
	const p = P.newRun( undefined, 5 ), r = P.newRace(), ev = {}, us = []; let top = 0, air = 0, n = 0, finite = true, maxImp = 0, hops = 0, was = false; const kick = P.KICKERS.map( () => 0 );
	while ( r.phase === 'lauf' && n ++ < 120 * 120 ) { const s0 = p.s, x0 = p.x; P.physicsStep( p, P.botInput( p ) ); P.raceStep( r, p, s0, x0 ); top = Math.max( top, kmh( p ) ); maxImp = Math.max( maxImp, p.impact ); if ( p.air ) { air += P.STEP; P.KICKERS.forEach( ( k, i ) => { if ( p.s > k.s && p.s < k.s + 40 ) kick[ i ] += P.STEP; } ); } if ( p.air && ! was ) hops ++; was = p.air; for ( const e of p.events ) { ev[ e ] = ( ev[ e ] || 0 ) + 1; if ( e === 'crash' ) console.log( '       Sturz bei', p.s.toFixed( 0 ), p.crashWhy ); } p.events.length = 0; for ( const e of r.events ) if ( e.type !== 'ziel' ) { const g = P.gates[ e.i ]; us.push( ( ( e.u - g.u ) * g.side ).toFixed( 1 ) ); } r.events.length = 0; finite &&= Number.isFinite( p.x + p.y + p.s ); }
	ok( 'Rennen bis ins Ziel', r.phase === 'ziel' && finite, `${ P.clock( r.time ) }, Spitze ${ top.toFixed( 0 ) } km/h, haerteste Landung ${ maxImp.toFixed( 1 ) }, ${ JSON.stringify( ev ) }` );
	const [ lo, hi ] = { wengen: [ 60, 90 ], schladming: [ 42, 65 ] }[ P.THEME.name.toLowerCase() ] ?? [ 50, 70 ]; ok( `Fahrzeit ${ lo } bis ${ hi } s`, r.time > lo && r.time < hi ); ok( 'Testfahrer trifft alle Tore', r.missed === 0 && r.passed === P.gates.length, us.join( ' ' ) ); ok( 'kein Sturz', ! ev.crash ); ok( 'alle Schanzen heben ab', kick.every( k => k > 0.35 ), kick.map( k => k.toFixed( 1 ) + ' s' ).join( ', ' ) );
	const s1 = p.s; for ( let i = 0; i < 120 * 9; i ++ ) P.physicsStep( p, P.finishInput( r, p ) ); ok( 'haelt im Auslauf an', P.speedOf( p ) === 0 && p.s < P.RUN1 + 92 && ! p.crash, `nach ${ ( p.s - s1 ).toFixed( 0 ) } m` );
}
if ( process.argv[ 2 ] && process.argv[ 2 ] !== 'steilklamm' ) { // die uebrigen Pruefungen gelten der gemeinsamen Physik und laufen auf Steilklamm
	const hw = P.gates.every( g => Math.abs( g.u ) < P.halfWidth( g.s ) && Math.abs( g.u + g.side * g.w ) < P.halfWidth( g.s ) ); ok( 'alle Tore auf der Piste', hw ); ok( 'Erstes Tor mit Anlauf', P.gates[ 0 ].s - P.newRun().s >= 45 );
	console.log( bad ? bad + ' Fehler' : 'alle Tests bestanden' ); process.exit( bad ? 1 : 0 );
}
{ // Eis: in der Klamm wie gehabt, sonst selten
	const share = ( a, b ) => { let n = 0, m = 0; for ( let s = a; s < b; s += 1 ) for ( let u = - 12; u <= 12; u += 0.5 ) { m ++; if ( P.pisteIce( u, s ) > 0.5 ) n ++; } return n / m; }, g = share( 830, 1010 ), o = ( share( 0, 790 ) * 790 + share( 1045, 1500 ) * 455 ) / 1245; ok( 'Eis ausserhalb der Klamm selten', o > 0.01 && o < 0.08 && g > 0.15, `Klamm ${ ( g * 100 ).toFixed( 0 ) } %, sonst ${ ( o * 100 ).toFixed( 1 ) } %` );
	ok( 'Erstes Tor mit Anlauf', P.gates[ 0 ].s - P.newRun().s >= 45, `${ P.gates[ 0 ].s - P.newRun().s } m` );
}
{ // Torwertung an beiden Raendern
	const g = P.gates[ 0 ]; const t = [ - 0.5, 0.2, g.w - 0.2, g.w + 0.6 ].map( d => P.gateOk( g, g.u + d * g.side ) ); ok( 'Tor nur zwischen den Fahnen', t.join() === 'false,true,true,false' );
	const r = P.newRace(), p = P.newRun( 20, 20 ); while ( p.s < 140 ) { const s0 = p.s, x0 = p.x; P.physicsStep( p, { steer: 0, tuck: false, jump: false } ); P.raceStep( r, p, s0, x0 ); } ok( 'geradeaus verpasst die Tore, +3 s je Tor', r.missed === 3 && Math.abs( P.totalTime( r ) - r.time - 9 ) < 1e-9, r.missed + ' verpasst' ); ok( 'Zeitanzeige', P.clock( 61.239 ) === '1:01,23' && P.clock( 9.05 ) === '0:09,05' );
}
for ( const h of P.HAZARDS ) { // Frontal auf jedes Hindernis: genau ein Sturz, dann daran vorbei
	const p = P.newRun( h.s - 25, 16 ); p.x = P.centerX( p.s ) + h.u; let n = 0; for ( let i = 0; i < 120 * 9 && p.s < h.s + 25; i ++ ) { const aim = P.centerX( h.s ) + h.u - p.x, before = n === 0; P.physicsStep( p, { steer: before ? Math.max( - 1, Math.min( 1, ( Math.atan2( aim, h.s - p.s ) - Math.atan2( p.vx, p.vs ) ) * 6 ) ) : 0, tuck: false, jump: false } ); for ( const e of p.events ) if ( e === 'crash' ) n ++; p.events.length = 0; } ok( `Hindernis bei ${ h.s }`, n === 1 && p.s > h.s + 20, `${ n } Sturz, s=${ p.s.toFixed( 0 ) }` );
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
