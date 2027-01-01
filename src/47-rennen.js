// ---------- Rennen: Zeit, Tore, Ziel (ohne Grafik) ----------
const PENALTY = 3, COUNT = 0.75; // Sekunden je verpasstem Tor, Sekunden je Countdown-Schritt
const newRace = ( phase = 'lauf' ) => ( { phase, wait: phase === 'start' ? 3 * COUNT : 0, time: 0, missed: 0, passed: 0, next: 0, events: [] } );
const gateOk = ( g, u ) => { const d = ( u - g.u ) * g.side; return d > - 0.25 && d < g.w + 0.25; };
// Nach jedem Physiktakt: s0, x0 = Ort vor dem Takt
function raceStep( r, p, s0, x0, dt = STEP ) {
	if ( r.phase !== 'lauf' ) return;
	while ( r.next < gates.length && p.s >= gates[ r.next ].s ) {
		const g = gates[ r.next ], f = clampN( ( g.s - s0 ) / Math.max( 1e-6, p.s - s0 ), 0, 1 ), u = lerp( x0, p.x, f ) - centerX( g.s ), ok = gateOk( g, u );
		if ( ok ) r.passed ++; else r.missed ++; r.events.push( { type: ok ? 'tor' : 'verpasst', i: r.next, u } ); r.next ++;
	}
	if ( p.s >= RUN1 ) { r.time += dt * clampN( ( RUN1 - s0 ) / Math.max( 1e-6, p.s - s0 ), 0, 1 ); r.phase = 'ziel'; p.finish = true; r.events.push( { type: 'ziel' } ); } else r.time += dt;
}
const totalTime = r => r.time + r.missed * PENALTY;
const clock = t => { const h = Math.floor( t * 100 + 1e-6 ), m = Math.floor( h / 6000 ), s = Math.floor( h / 100 ) % 60; return `${ m }:${ String( s ).padStart( 2, '0' ) },${ String( h % 100 ).padStart( 2, '0' ) }`; };
// Im Ziel schwingt der Fahrer von selbst ab
const finishInput = ( r, p ) => ( { steer: speedOf( p ) < 24 && ! p.air ? 1 : 0, tuck: false, jump: false } );
