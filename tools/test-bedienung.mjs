// Echtzeittest im Browser mit echten CDN-Dateien: node tools/test-bedienung.mjs <tastatur|touch|stile|leistung|rennen|hoch|grafik> <bildordner>
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { createServer } from 'node:http'; import { execSync } from 'node:child_process';
const require = createRequire( import.meta.url ); let chromium; try { ( { chromium } = require( 'playwright' ) ); } catch { ( { chromium } = require( execSync( 'npm root -g' ).toString().trim() + '/playwright' ) ); }
const mode = process.argv[ 2 ], out = process.argv[ 3 ], touch = [ 'touch', 'stile', 'hoch' ].includes( mode ), html = readFileSync( new URL( '../dist/index.html', import.meta.url ) ), srv = createServer( ( q, s ) => { s.setHeader( 'content-type', 'text/html' ); s.end( html ); } ); await new Promise( r => srv.listen( 0, r ) );
const b = await chromium.launch(), ctx = await b.newContext( { viewport: mode === 'tastatur' ? { width: 360, height: 220 } : mode === 'hoch' ? { width: 390, height: 760 } : { width: 740, height: 360 }, hasTouch: touch, isMobile: touch } ), p = await ctx.newPage(), errs = []; let bad = 0;
p.on( 'pageerror', e => errs.push( e.message ) ); p.on( 'console', m => m.type() === 'error' && errs.push( m.text() ) );
const ok = ( n, c, i = '' ) => { if ( ! c ) bad ++; console.log( c ? 'ok    ' : 'FEHLER', n, i ); };
const st = () => p.evaluate( () => { const d = window.skiDebug, r = d.state.run; return { s: r.s, edge: r.edge, tuck: r.tuck, x: r.x, paused: d.state.paused, crash: r.crash, t: r.t, yaw: d.view.yaw, jumped: window.hops | 0 }; } );
const press = id => p.evaluate( i => document.getElementById( i ).click(), id );
const until = ( f, ms = 25000 ) => p.waitForFunction( f, null, { timeout: ms, polling: 50 } ).then( () => true, () => false );
// Der Stil-Test prueft nur die Tasten, dafuer muss das 3D-Bild nicht laufen
const still = mode === 'stile', ready = () => still ? until( () => window.skiDebug, 45000 ).then( async r => { await p.evaluate( () => document.body.classList.add( 'ready' ) ); await p.addStyleTag( { content: '#load{display:none!important}' } ); return r; } ) : until( () => document.body.classList.contains( 'ready' ), 45000 );
if ( still ) await p.addInitScript( () => { window.skiManual = true; } );
await p.goto( `http://localhost:${ srv.address().port }/#webgl` ); ok( 'startet', await ready() );
const cdp = await ctx.newCDPSession( p ), at = async a => { const q = await p.locator( `[data-act=${ a }] .ico` ).boundingBox(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, T = ( type, touchPoints ) => cdp.send( 'Input.dispatchTouchEvent', { type, touchPoints } );
const skip = t => p.evaluate( x => skiDebug.skip( x ), t ); // Wartezeit ohne Bild rechnen, gleicher Spielcode
const running = async () => await skip( 2.3 ) || until( () => skiDebug.state.race.phase === 'lauf' ), phase = () => p.evaluate( () => document.body.dataset.phase );
if ( [ 'tastatur', 'touch' ].includes( mode ) ) { await press( 'go' ); ok( 'Start-Knopf, Countdown, los', await running() ); }
if ( mode === 'grafik' ) {
	await press( 'go' ); await running(); await press( 'pause' ); await p.click( '#gfx' ); ok( 'Grafikmenue offen', await p.isVisible( '#gfxMenu' ) && ! await p.isVisible( '#menu' ) ); await p.screenshot( { path: out + '/ui-grafik.png' } );
	const fx = () => p.evaluate( () => ( { ...skiDebug.FX, mode: skiDebug.GFX.mode, level: skiDebug.GFX.level, off: Object.keys( skiDebug.GFX.off ).length } ) ), pick = s => p.evaluate( q => document.querySelector( q ).click(), s ), frame = () => p.evaluate( () => new Promise( f => requestAnimationFrame( () => requestAnimationFrame( f ) ) ) );
	await pick( '[data-level="0"]' ); const a = await fx(); await frame(); ok( 'Niedrig', a.mode === 'fest' && a.level === 0 && ! a.ao && ! a.rays && ! a.mirror && ! a.blur );
	await pick( '[data-level="2"]' ); const c = await fx(); await frame(); ok( 'Hoch', c.ao === 11 && c.rays === 14 && c.mirror === 2 && c.level === 2 );
	const sw = await p.evaluate( () => [ ...document.querySelectorAll( '[data-fx]' ) ].map( b => b.dataset.fx ).map( k => { const hit = () => { document.querySelector( `[data-fx=${ k }]` ).click(); return skiDebug.FX[ k ]; }; return hit() === 0 && hit() > 0; } ) ); await frame(); ok( `alle ${ sw.length } Schalter aus und wieder an`, sw.length === 14 && sw.every( Boolean ), sw.join() ); ok( 'zurueckgeschaltet = nicht mehr angepasst', ( await fx() ).off === 0 );
	await p.evaluate( () => document.querySelectorAll( '[data-fx]' ).forEach( b => document.querySelector( `[data-fx=${ b.dataset.fx }]` ).click() ) ); await frame(); ok( 'Bild ohne alle Effekte', Object.entries( await fx() ).filter( ( [ k ] ) => ! [ 'mode', 'level', 'off' ].includes( k ) ).every( ( [ , v ] ) => v === 0 ) );
	await pick( '[data-level="0"]' ); await pick( '[data-fx=mirror]' ); const m = await fx(); ok( 'einzelner Effekt auf Niedrig zuschaltbar', m.mirror === 1 && m.off === 1 ); await frame();
	const auto = await p.evaluate( () => { const d = skiDebug, G = d.GFX, out = []; document.querySelector( '[data-level="-1"]' ).click(); G.level = 1; G.top = 2; d.scaleTo( 1.4 ); for ( let i = 0; i < 9; i ++ ) d.auto.judge( 60 ); out.push( d.auto.wish, G.level ); d.auto.switchLevel(); out.push( G.level ); d.scaleTo( 0.8 ); for ( let i = 0; i < 4; i ++ ) d.auto.judge( 47 ); out.push( d.auto.wish, G.level ); d.auto.switchLevel(); out.push( G.level, G.top ); d.scaleTo( 1.4 ); for ( let i = 0; i < 12; i ++ ) d.auto.judge( 60 ); d.auto.switchLevel(); out.push( G.level ); return out.join(); } );
	ok( 'Automatik: hoch, dann runter, kein Pendeln', auto === '1,1,2,-1,2,1,1,1', auto );
	await pick( '[data-level="0"]' ); await pick( '[data-fx=ao]' ); await p.reload(); await ready(); const z = await fx(); ok( 'Auswahl bleibt nach Neuladen', z.level === 0 && z.mode === 'fest' && z.ao > 0, JSON.stringify( z ) );
} else if ( mode === 'rennen' || mode === 'hoch' ) { // ganzer Ablauf; die Mitte der Strecke wird uebersprungen, weil hier ohne Grafikkarte gerechnet wird
	await p.waitForTimeout( 400 ); ok( 'Startbild, Fahrer steht', await phase() === 'bereit' && ( await st() ).s === 15 && await p.isVisible( '#go' ) ); await p.screenshot( { path: `${ out }/ui-${ mode }-1start.png` } );
	const inside = id => p.evaluate( i => { const q = document.getElementById( i ).getBoundingClientRect(); return q.width > 0 && q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight; }, id ); ok( 'Start-Knopf ganz im Bild', await inside( 'go' ) );
	if ( mode === 'hoch' ) await p.tap( '#go' ); else await p.keyboard.press( 'Enter' ); ok( 'Countdown', await until( () => /^[123]$/.test( document.getElementById( 'count' ).textContent ) ) ); const c = await st(); ok( 'steht im Countdown, Uhr steht', c.s === 15 && await p.textContent( '#time' ) === '0:00,00' ); await p.screenshot( { path: `${ out }/ui-${ mode }-2count.png` } );
	ok( 'faehrt los, Uhr laeuft', await running() && await until( () => skiDebug.state.race.time > 0.3 && skiDebug.state.run.s > 16 ) );
	await p.evaluate( () => { const r = skiDebug.state.run; r.s = 36; r.x = skiDebug.physics.centerX( 36 ) - 5; } ); ok( 'Tor verpasst wird gemeldet', await until( () => document.getElementById( 'missed' ).textContent.includes( '+3 s' ) ) ); await p.screenshot( { path: `${ out }/ui-${ mode }-3tor.png` } );
	await p.evaluate( () => { const d = skiDebug, r = d.state.run; d.state.race.next = 12; d.state.race.passed = 11; r.s = 1480; r.x = d.physics.centerX( 1480 ); r.y = d.physics.groundHeight( r.x, r.s ); r.vs = 30; r.air = false; d.view.ready = false; } );
	await skip( 4 ); ok( 'Ziel: Ergebnis erscheint', await until( () => document.body.classList.contains( 'done' ), 40000 ) ); const res = await p.evaluate( () => ( { t: skiDebug.state.race.time, total: document.getElementById( 'total' ).textContent, pen: document.getElementById( 'rPen' ).textContent, gates: document.getElementById( 'rGates' ).textContent, best: + localStorage.getItem( 'ski.best.steilklamm' ), txt: document.getElementById( 'newBest' ).textContent } ) );
	ok( 'Ergebnis rechnet richtig', res.pen === '+3 s' && res.gates === '11 von 12' && Math.abs( res.best - res.t - 3 ) < 0.01 && res.txt.includes( 'erste' ), JSON.stringify( res ) ); ok( 'Nochmal-Knopf ganz im Bild', await inside( 'again' ) ); await p.screenshot( { path: `${ out }/ui-${ mode }-4ziel.png` } );
	const again = await p.evaluate( async () => { document.getElementById( 'again' ).click(); const d = skiDebug.state, r = { phase: d.race.phase, s: d.run.s, missed: d.race.missed, t0: performance.now() }; await new Promise( f => requestAnimationFrame( () => requestAnimationFrame( f ) ) ); return { ...r, t0: Math.round( performance.now() - r.t0 ), nach: d.race.phase, panel: getComputedStyle( document.getElementById( 'finish' ) ).display }; } );
	ok( 'Nochmal: wieder Countdown', again.phase === 'start' && again.s === 15 && again.missed === 0 && again.panel === 'none', JSON.stringify( again ) );
} else if ( mode === 'tastatur' ) {
	await p.keyboard.down( 'ArrowRight' ); ok( 'rechts', await until( () => skiDebug.state.run.edge > 0.5 ) ); await p.keyboard.up( 'ArrowRight' );
	await p.keyboard.down( 'a' ); ok( 'A = links', await until( () => skiDebug.state.run.edge < - 0.5 ) ); await p.keyboard.up( 'a' );
	await p.keyboard.down( 's' ); ok( 'S = Hocke', await until( () => skiDebug.state.run.tuck > 0.7 ) ); await p.keyboard.up( 's' );
	await p.keyboard.press( 'Space' ); ok( 'kurzer Druck auf Leertaste springt', await until( () => skiDebug.state.run.air ) );
	await p.keyboard.press( 'Escape' ); const a = await st(); await p.waitForTimeout( 1500 ); const c = await st(); ok( 'Esc haelt an', a.paused && a.s === c.s ); await p.screenshot( { path: out + '/ui-pause.png' } );
	await p.mouse.move( 40, 200 ); await p.mouse.down(); await p.mouse.move( 90, 200 ); await p.mouse.up(); ok( 'Kamera in Pause drehbar', ( await st() ).yaw !== 0 );
	await p.click( '#outfit' ); ok( 'Outfit', ( await p.textContent( '#outfit' ) ).includes( 'Black' ) ); await p.click( '#resume' ); const s1 = await st(); ok( 'weiter, Kamera zurueck', ! s1.paused && s1.yaw === 0 );
	await p.evaluate( () => skiDebug.physics.crashRun( skiDebug.state.run, 'Test' ) ); ok( 'Sturz und Aufstehen', await until( () => skiDebug.state.run.crash > 0 ) && await skip( 4 ) === undefined && await until( () => skiDebug.state.run.crash === 0 && skiDebug.state.fall < 0.3, 40000 ) );
	await p.keyboard.press( 'r' ); await p.waitForTimeout( 300 ); ok( 'R startet neu', ( await st() ).s < 25 );
} else if ( mode === 'stile' ) {
	await p.evaluate( () => document.getElementById( 'pause' ).click() );
	// Alle drei Stile: wechseln, anzeigen, jede Taste reagiert an ihrem Symbol
	for ( const want of [ 2, 0, 1 ] ) {
		await press( 'padStyle' ); await p.screenshot( { path: `${ out }/ui-stil${ want }.png` } ); await press( 'resume' ); const res = [];
		for ( const a of [ 'left', 'right', 'tuck', 'jump' ] ) { await T( 'touchStart', [ { ...await at( a ), id: 1 } ] ); res.push( await p.evaluate( () => [ ...document.querySelectorAll( '.key.on' ) ].map( k => k.dataset.act ).join() ) === a ); await T( 'touchEnd', [] ); }
		ok( `Stil ${ want }: alle vier Tasten`, res.every( Boolean ) && await p.evaluate( w => document.getElementById( 'pad' ).className === 's' + w, want ), res.join() ); await press( 'pause' );
	}
	await press( 'padStyle' ); await p.reload(); await ready(); ok( 'Auswahl bleibt nach Neuladen', await p.evaluate( () => document.getElementById( 'pad' ).className ) === 's2' );
} else if ( touch ) {
	const L = { ...await at( 'left' ), id: 1 }, R = { ...await at( 'right' ), id: 1 }, H = { ...await at( 'tuck' ), id: 2 };
	await p.screenshot( { path: out + '/ui-touch.png' } );
	await T( 'touchStart', [ L ] ); ok( 'links halten', await until( () => skiDebug.state.run.edge < - 0.5 ) );
	await T( 'touchMove', [ R ] ); ok( 'Finger rutscht nach rechts', await until( () => skiDebug.state.run.edge > 0.5 ) );
	await T( 'touchStart', [ R, H ] ); ok( 'zweiter Finger: Hocke + rechts', await until( () => skiDebug.state.run.tuck > 0.7 && skiDebug.state.run.edge > 0.25 ) );
	await T( 'touchEnd', [] ); ok( 'losgelassen', await until( () => Math.abs( skiDebug.state.run.edge ) < 0.1 && skiDebug.state.run.tuck < 0.2 ) );
	await p.evaluate( () => skiDebug.restart() ); await running(); await p.touchscreen.tap( ...Object.values( await at( 'jump' ) ) ); ok( 'Sprung antippen', await until( () => skiDebug.state.run.air ) );
	await p.tap( '#pause' ); ok( 'Pause antippen', ( await st() ).paused );
} else {
	await p.evaluate( () => { document.getElementById( 'bench' ).click(); } ); ok( 'Leistungstest laeuft durch', await until( () => document.body.classList.contains( 'paused' ), 80000 ) ); console.log( await p.textContent( '#result' ) );
	const r = await p.evaluate( () => { let off = 0; skiDebug.scene.traverse( o => { if ( o.layers.mask === 32 ) off ++; } ); return { off, rows: document.getElementById( 'result' ).textContent.split( '\n' ).length }; } ); ok( 'alles wiederhergestellt', r.off === 0 && r.rows === 13 ); await p.screenshot( { path: out + '/ui-bench.png' } );
}
ok( 'keine Fehlermeldungen', ! errs.length, errs.join( ' | ' ).slice( 0, 500 ) ); await b.close(); srv.close(); process.exit( bad ? 1 : 0 );
