// Echtzeittest im Browser mit echten CDN-Dateien: node tools/test-bedienung.mjs <tastatur|touch|leistung> <bildordner>
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { createServer } from 'node:http'; import { execSync } from 'node:child_process';
const require = createRequire( import.meta.url ); let chromium; try { ( { chromium } = require( 'playwright' ) ); } catch { ( { chromium } = require( execSync( 'npm root -g' ).toString().trim() + '/playwright' ) ); }
const mode = process.argv[ 2 ], out = process.argv[ 3 ], touch = mode === 'touch', html = readFileSync( new URL( '../dist/index.html', import.meta.url ) ), srv = createServer( ( q, s ) => { s.setHeader( 'content-type', 'text/html' ); s.end( html ); } ); await new Promise( r => srv.listen( 0, r ) );
const b = await chromium.launch(), ctx = await b.newContext( { viewport: mode === 'tastatur' ? { width: 400, height: 260 } : { width: 740, height: 360 }, hasTouch: touch, isMobile: touch } ), p = await ctx.newPage(), errs = []; let bad = 0;
p.on( 'pageerror', e => errs.push( e.message ) ); p.on( 'console', m => m.type() === 'error' && errs.push( m.text() ) );
const ok = ( n, c, i = '' ) => { if ( ! c ) bad ++; console.log( c ? 'ok    ' : 'FEHLER', n, i ); };
const st = () => p.evaluate( () => { const d = window.skiDebug, r = d.state.run; return { s: r.s, edge: r.edge, tuck: r.tuck, x: r.x, paused: d.state.paused, crash: r.crash, t: r.t, yaw: d.view.yaw, jumped: window.hops | 0 }; } );
const until = ( f, ms = 25000 ) => p.waitForFunction( f, null, { timeout: ms, polling: 50 } ).then( () => true, () => false );
await p.goto( `http://localhost:${ srv.address().port }/#webgl` ); ok( 'startet', await until( () => document.body.classList.contains( 'ready' ), 45000 ) );
if ( mode === 'tastatur' ) {
	await p.keyboard.down( 'ArrowRight' ); ok( 'rechts', await until( () => skiDebug.state.run.edge > 0.5 ) ); await p.keyboard.up( 'ArrowRight' );
	await p.keyboard.down( 'a' ); ok( 'A = links', await until( () => skiDebug.state.run.edge < - 0.5 ) ); await p.keyboard.up( 'a' );
	await p.keyboard.down( 's' ); ok( 'S = Hocke', await until( () => skiDebug.state.run.tuck > 0.7 ) ); await p.keyboard.up( 's' );
	await p.keyboard.press( 'Space' ); ok( 'kurzer Druck auf Leertaste springt', await until( () => skiDebug.state.run.air ) );
	await p.keyboard.press( 'Escape' ); const a = await st(); await p.waitForTimeout( 1500 ); const c = await st(); ok( 'Esc haelt an', a.paused && a.s === c.s ); await p.screenshot( { path: out + '/ui-pause.png' } );
	await p.mouse.move( 40, 200 ); await p.mouse.down(); await p.mouse.move( 90, 200 ); await p.mouse.up(); ok( 'Kamera in Pause drehbar', ( await st() ).yaw !== 0 );
	await p.click( '#outfit' ); ok( 'Outfit', ( await p.textContent( '#outfit' ) ).includes( 'Black' ) ); await p.click( '#resume' ); const s1 = await st(); ok( 'weiter, Kamera zurueck', ! s1.paused && s1.yaw === 0 );
	await p.evaluate( () => skiDebug.physics.crashRun( skiDebug.state.run, 'Test' ) ); ok( 'Sturz und Aufstehen', await until( () => skiDebug.state.run.crash > 0 ) && await until( () => skiDebug.state.run.crash === 0 && skiDebug.state.fall < 0.3, 40000 ) );
	await p.keyboard.press( 'r' ); await p.waitForTimeout( 300 ); ok( 'R startet neu', ( await st() ).s < 25 );
} else if ( touch ) {
	const cdp = await ctx.newCDPSession( p ), at = async a => { const q = await p.locator( `[data-act=${ a }]` ).boundingBox(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, T = ( type, touchPoints ) => cdp.send( 'Input.dispatchTouchEvent', { type, touchPoints } );
	const L = { ...await at( 'left' ), id: 1 }, R = { ...await at( 'right' ), id: 1 }, H = { ...await at( 'tuck' ), id: 2 };
	await p.screenshot( { path: out + '/ui-touch.png' } );
	await T( 'touchStart', [ L ] ); ok( 'links halten', await until( () => skiDebug.state.run.edge < - 0.5 ) );
	await T( 'touchMove', [ R ] ); ok( 'Finger rutscht nach rechts', await until( () => skiDebug.state.run.edge > 0.5 ) );
	await T( 'touchStart', [ R, H ] ); ok( 'zweiter Finger: Hocke + rechts', await until( () => skiDebug.state.run.tuck > 0.7 && skiDebug.state.run.edge > 0.25 ) );
	await T( 'touchEnd', [] ); ok( 'losgelassen', await until( () => Math.abs( skiDebug.state.run.edge ) < 0.1 && skiDebug.state.run.tuck < 0.2 ) );
	await p.evaluate( () => skiDebug.restart() ); await p.touchscreen.tap( ...Object.values( await at( 'jump' ) ) ); ok( 'Sprung antippen', await until( () => skiDebug.state.run.air ) );
	await p.tap( '#pause' ); ok( 'Pause antippen', ( await st() ).paused );
} else {
	await p.evaluate( () => { document.getElementById( 'bench' ).click(); } ); ok( 'Leistungstest laeuft durch', await until( () => document.body.classList.contains( 'paused' ), 65000 ) ); console.log( await p.textContent( '#result' ) );
	const r = await p.evaluate( () => { let off = 0; skiDebug.scene.traverse( o => { if ( o.layers.mask === 32 ) off ++; } ); return { off, rows: document.getElementById( 'result' ).textContent.split( '\n' ).length }; } ); ok( 'alles wiederhergestellt', r.off === 0 && r.rows === 9 ); await p.screenshot( { path: out + '/ui-bench.png' } );
}
ok( 'keine Fehlermeldungen', ! errs.length, errs.join( ' | ' ).slice( 0, 500 ) ); await b.close(); srv.close(); process.exit( bad ? 1 : 0 );
