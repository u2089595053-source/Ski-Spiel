// ---------- Fahrphysik (ohne Grafik). Takt 120 Hz. x quer, s bergab, y Hoehe ----------
const G = 9.81, STEP = 1 / 120;
const PHYS = {
	edgeRate: 7.5, edgeRateTuck: 3.2, edgeTuck: 0.42, // wie schnell und wie weit aufgekantet wird
	turnSlow: 1.55, turnFast: 0.84, // Drehrate (rad/s) langsam / schnell
	grip: 27, gripIce: 15, // groesste Querbeschleunigung
	glide: 0.030, glideIce: 0.016, glideDeep: 0.16, drag: 0.0041, dragTuck: 0.0019, edgeDrag: 0.9, longCarve: 2.6, scrub: 10,
	jump: 3.3, jumpLip: 5.0, crashImpact: 11.5, crashAngle: 1.0, netCrash: 13, brake: 4, maxYaw: 1.25, ...THEME.phys
};
// Eis: rund um die Klamm grosse Flaechen, sonst nur wenige kleine
const iceRich = s => THEME.walls ? 0 : sstep( 790, 830, s ) * ( 1 - sstep( 1010, 1045, s ) ), ICE_RARE = 0.20;
const pisteIce = ( u, s ) => sstep( 0.60, 0.74, vnoise( u * 0.19 + 2.2, s * 0.054 + 7 ) - ICE_RARE * ( 1 - iceRich( s ) ) ) * sstep( 17, 13, Math.abs( u ) );

function newRun( s = RUN0, v = 6 ) {
	const x = centerX( s );
	return { x, s, y: groundHeight( x, s ), vx: 0, vs: v, vy: - v * slopeAt( s ), yaw: 0, edge: 0, tuck: 0, slip: 0, air: false, airT: 0, lean: 0, charge: 0, comp: 0, impact: 0, crash: 0, crashSide: 1, deep: 0, t: 0, events: [], jumpBuffer: 0, hold: 0 };
}
const speedOf = p => Math.hypot( p.vx, p.vs, p.vy );

// Nach einem Sturz neben das Hindernis stellen, nicht direkt davor
function freeSpot( p, lim ) {
	for ( let n = 0; n < 4; n ++ ) {
		let hit = null; for ( let k = Math.floor( p.s / 4 ) - 1, e = k + 5; k <= e && ! hit; k ++ ) hit = ( obstacles.get( k ) || [] ).find( o => o.s > p.s - 2 && o.s < p.s + 15 && Math.abs( p.x - o.x ) < o.r + 1.4 );
		if ( ! hit ) return; const c = centerX( p.s ), w = hit.r + 1.6, side = p.x >= hit.x ? 1 : - 1, free = q => Math.abs( hit.x + q * w - c ) < lim; p.x = hit.x + ( free( side ) ? side : - side ) * w;
	}
}
function crashRun( p, why ) { if ( p.crash > 0 || p.safe > 0 ) return; p.crash = 2.1; p.crashWhy = why; p.crashSide = p.vx - p.edge > 0 ? 1 : - 1; p.events.push( 'crash' ); }

// inp: steer -1..1, tuck, jump (nur im Moment des Druecks wahr)
function physicsStep( p, inp, dt = STEP ) {
	p.t += dt; p.safe = Math.max( 0, ( p.safe || 0 ) - dt );
	const u = p.x - centerX( p.s ), hw = halfWidth( p.s ), ice = pisteIce( u, p.s ), deep = sstep( 0, 3, Math.abs( u ) - hw );
	if ( p.finish && speedOf( p ) < 0.4 && ! p.air ) { p.vx = p.vs = p.vy = 0; p.slip *= 0.9; p.edge *= 0.95; p.lean *= 0.97; p.comp *= 0.96; return; }
	p.deep = deep; if ( inp.jump ) p.jumpBuffer = 0.14; p.jumpBuffer -= dt;

	if ( p.crash > 0 ) { // Sturz: rutscht aus, danach geht es an Ort und Stelle weiter
		p.crash -= dt; const k = Math.exp( - dt * ( p.air ? 0.3 : 2.4 ) ); p.vx *= k; p.vs *= k;
		p.vy -= G * dt; p.x += p.vx * dt; p.s += p.vs * dt; p.y += p.vy * dt; const g = groundHeight( p.x, p.s ); p.air = p.y > g + 0.05; if ( p.y <= g ) { p.y = g; p.vy = Math.max( p.vy, 0 ) * 0; }
		if ( p.crash <= 0 ) { const c = centerX( p.s ), lim = hw - 3; p.x = clampN( p.x, c - lim, c + lim ); freeSpot( p, lim ); p.y = groundHeight( p.x, p.s ); p.vx = 0; p.vs = 6; p.vy = 0; p.yaw = Math.atan( ( centerX( p.s + 2 ) - c ) / 2 ); p.edge = p.tuck = p.slip = p.lean = p.charge = p.hold = 0; p.air = false; p.crash = 0; p.safe = 1.2; p.events.push( 'up' ); }
		return;
	}

	const want = clampN( inp.steer, - 1, 1 );
	p.tuck += ( ( inp.tuck ? 1 : 0 ) - p.tuck ) * ( 1 - Math.exp( - dt * 6 ) );
	const edgeMax = lerp( 1, PHYS.edgeTuck, p.tuck ), rate = lerp( PHYS.edgeRate, PHYS.edgeRateTuck, p.tuck );
	p.edge += ( want * edgeMax - p.edge ) * ( 1 - Math.exp( - dt * rate ) );
	const vh = Math.hypot( p.vx, p.vs );

	if ( p.air ) {
		p.airT += dt; p.yaw += p.edge * 0.55 * dt * ( p.yaw * p.edge > 0 && Math.abs( p.yaw ) > PHYS.maxYaw ? 0 : 1 ); const k = 1 - PHYS.dragTuck * 0.6 * speedOf( p ) * dt; p.vx *= k; p.vs *= k; p.vy -= G * dt;
		p.x += p.vx * dt; p.s += p.vs * dt; p.y += p.vy * dt; p.lean += ( p.edge * 0.22 - p.lean ) * ( 1 - Math.exp( - dt * 5 ) );
		const g = groundHeight( p.x, p.s ); if ( p.airT <= 0.06 ) p.y = Math.max( p.y, g ); // direkt nach dem Abheben nicht einsinken
		if ( p.y <= g && p.airT > 0.06 ) {
			const n = groundNormal( p.x, p.s, 1.4 ), vn = p.vx * n.x + p.vy * n.y - p.vs * n.z; // z = -s
			p.y = g; p.air = false; p.impact = Math.max( 0, - vn ); p.vx -= n.x * vn; p.vy -= n.y * vn; p.vs += n.z * vn;
			const a = Math.abs( wrapAngle( p.yaw - Math.atan2( p.vx, p.vs ) ) );
			if ( p.airT > 0.25 ) p.events.push( 'land' );
			if ( p.impact > PHYS.crashImpact || ( a > PHYS.crashAngle && vh > 9 ) ) crashRun( p, p.impact > PHYS.crashImpact ? 'Landung' : 'quer' );
			else { const loss = 1 - 0.010 * p.impact; p.vx *= loss; p.vs *= loss; } p.comp = Math.max( p.comp, p.impact * 0.42 );
		}
		return obstaclesStep( p );
	}

	// ----- am Boden -----
	const n = groundNormal( p.x, p.s, 1.4 );
	let v = Math.hypot( vh, p.vy );
	// Drehen: je schneller, desto groesser der Bogen; nie gegen den Berg
	const fall = Math.atan( ( centerX( p.s + 3 ) - centerX( p.s - 3 ) ) / 6 ), rel = p.yaw - fall, turn = lerp( PHYS.turnSlow, PHYS.turnFast, sstep( 6, 32, v ) ) * lerp( 1, 0.9, deep );
	const guard = rel * p.edge > 0 ? 1 - sstep( PHYS.maxYaw * 0.55, PHYS.maxYaw, Math.abs( rel ) ) : 1;
	p.yaw += p.edge * turn * guard * dt - rel * ( 1 - Math.abs( want ) ) * 0.55 * dt;
	// Fahrtrichtung folgt den Ski, soweit die Kanten greifen
	let dir = Math.atan2( p.vx, p.vs ), slip = wrapAngle( p.yaw - dir ); const grip = lerp( PHYS.grip, PHYS.gripIce, ice ) * lerp( 1, 0.8, deep ) * lerp( 0.62, 1, Math.max( Math.abs( p.edge ), 1 - Math.abs( want ) ) ) * ( p.finish ? 0.12 : 1 );
	const maxTurn = grip / Math.max( v, 4 ) * dt, d = clampN( slip * ( 1 - Math.exp( - dt * 14 ) ), - maxTurn, maxTurn ); dir += d; slip -= d; p.slip = slip;
	const lat = d / dt * v; // Querbeschleunigung
	// Kraefte laengs
	// Richtung im Grundriss bleibt erhalten, nur die Hangneigung kommt dazu
	const sx = Math.sin( dir ), cz = Math.cos( dir ), along = new THREE.Vector3( sx, ( - n.x * sx + n.z * cz ) / n.y, - cz ).normalize();
	const drift = sstep( 0.10, 0.60, Math.abs( slip ) ), mu = lerp( lerp( PHYS.glide, PHYS.glideIce, ice ), PHYS.glideDeep, deep );
	let acc = - G * along.y - mu * G * n.y - lerp( PHYS.drag, PHYS.dragTuck, p.tuck ) * v * v - PHYS.edgeDrag * p.edge * p.edge - PHYS.scrub * drift;
	if ( p.finish ) acc -= PHYS.brake; // Auslauf
	else if ( v < 7 ) acc += 4 * ( 1 - v / 7 ); // anschieben
	// Lange, saubere Schwuenge werden allmaehlich etwas schneller, solange sich die Fahrt noch dreht
	const clean = Math.abs( p.edge ) > 0.45 && Math.abs( slip ) < 0.13 && v > 9; p.hold = clean ? p.hold + dt : Math.max( 0, p.hold - dt * 4 );
	acc += PHYS.longCarve * sstep( 0.4, 1.3, p.hold ) * Math.min( 1, guard * 4 );
	v = Math.max( p.finish ? 0 : 1.5, v + acc * dt );
	// Sauberer Schwung laedt auf, beim Umkanten gibt es Schub
	if ( clean ) p.charge = Math.min( 1, p.charge + dt * 0.9 ); else if ( drift > 0.4 ) p.charge = Math.max( 0, p.charge - dt * 2 );
	if ( p.charge > 0.25 && Math.abs( p.edge ) < 0.22 ) { v += 1.3 * p.charge; p.events.push( 'boost' ); p.charge = 0; }
	p.lean += ( clampN( Math.atan( lat / G ) * 0.86 + p.edge * 0.10, - 0.98, 0.98 ) - p.lean ) * ( 1 - Math.exp( - dt * 10 ) );
	p.comp *= Math.exp( - dt * 5 ); p.airT = 0;

	p.vx = along.x * v; p.vy = along.y * v; p.vs = - along.z * v;
	// Abheben?
	const h = Math.hypot( p.vx, p.vs ), ex = p.vx / h * 1.5, es = p.vs / h * 1.5, H = ( x, s ) => terrainHeight( x, s, false ), h0 = H( p.x, p.s ), back = ( h0 - H( p.x - ex, p.s - es ) ) / 1.5, ahead = ( H( p.x + ex, p.s + es ) - h0 ) / 1.5, lip = KICKERS.some( k => k.s - p.s > - 0.5 && k.s - p.s < 5 && Math.abs( p.x - centerX( p.s ) - k.u ) < k.w );
	if ( p.jumpBuffer > 0 ) { p.vy = Math.max( p.vy, back * h ) + ( lip ? PHYS.jumpLip : PHYS.jump ); p.air = true; p.airT = 0; p.jumpBuffer = 0; p.events.push( 'jump' ); }
	else if ( ( ahead - back ) / 1.5 * h * h < - ( G + 4.5 ) ) { p.vy = back * h; p.air = true; p.airT = 0; }
	p.x += p.vx * dt; p.s += p.vs * dt;
	if ( p.air ) p.y += p.vy * dt; else p.y = groundHeight( p.x, p.s );
	obstaclesStep( p );
}
const wrapAngle = a => Math.atan2( Math.sin( a ), Math.cos( a ) );

const BARRIERS = [ ...NETS, ...WALLS ];
function obstaclesStep( p ) {
	const c = centerX( p.s ), u = p.x - c, over = p.y - groundHeight( p.x, p.s );
	for ( const [ s0, s1, sd, off ] of BARRIERS ) { // Fangnetz federt zurueck
		const edge = halfWidth( p.s ) + off - 0.35, pen = u * sd - edge, m = THEME.center ? ( centerX( p.s + 1 ) - centerX( p.s - 1 ) ) / 2 + sd * ( halfWidth( p.s + 1 ) - halfWidth( p.s - 1 ) ) / 2 : 0; if ( p.s < s0 || p.s > s1 || pen < 0 || pen > 1.4 || over > ( THEME.netOver ?? 1.9 ) ) continue;
		p.x = c + sd * edge; const q = Math.hypot( 1, m ), out = ( p.vx - m * p.vs ) * sd / q, along = ( p.vx * m + p.vs ) / q * 0.86; // zerlegt in quer zum Rand und am Rand entlang
		if ( out > 0 ) { p.events.push( 'net' ); p.vx = ( - sd * out * 0.35 + m * along ) / q; p.vs = ( sd * out * 0.35 * m + along ) / q; p.yaw = Math.atan2( p.vx, p.vs ); if ( out > PHYS.netCrash ) crashRun( p, 'Netz' ); }
	}
	if ( over < 7 ) for ( let k = Math.floor( p.s / 4 ) - 1, e = k + 2; k <= e; k ++ ) for ( const o of obstacles.get( k ) || [] ) {
		const dx = p.x - o.x, ds = p.s - o.s, r = o.r + 0.3, q = dx * dx + ds * ds; if ( q > r * r ) continue;
		const l = Math.sqrt( q ) || 1, nx = dx / l, ns = ds / l, vn = p.vx * nx + p.vs * ns; p.x = o.x + nx * r; p.s = o.s + ns * r; if ( vn < 0 ) { p.vx -= nx * vn * 1.3; p.vs -= ns * vn * 1.3; if ( vn < - 3 ) crashRun( p, 'Hindernis' ); }
	}
	if ( Math.abs( u ) > 85 ) { crashRun( p, 'abseits' ); p.crash = Math.min( p.crash, 0.3 ); }
}

// ---------- Ideallinie und einfacher Testfahrer ----------
// Torlauf-Abschnitte: [Anfang, Wellenlaenge, Tore]. Je schneller die Stelle, desto weiter stehen die Tore auseinander.
const AMP = 7, ZONES = THEME.gates ? [] : [ [ 15, 92, 5 ], [ 470, 120, 3 ], [ 1030, 144, 4 ] ];
const zoneEnv = ( [ a, w, n ], s ) => sstep( a, a + 0.22 * w, s ) * ( 1 - sstep( a + ( n / 2 - 0.22 ) * w, a + n / 2 * w, s ) );
const carveEnv = s => THEME.town?.( s ) > 0.1 ? 1 : THEME.gates ? ( gates.some( g => g.s > s - 15 && g.s < s + 15 ) ? 1 : 0 ) : ZONES.reduce( ( m, z ) => Math.max( m, zoneEnv( z, s ) ), 0 );
// eigene Torliste: weicher Bogen von Tormitte zu Tormitte
const lateral = s => { if ( ! THEME.gates ) return zoneLateral( s ); const g = THEME.gates, i = g.findIndex( q => q[ 0 ] > s ); if ( i < 0 ) return g.length ? g.at( - 1 )[ 1 ] * ( 1 - sstep( 0, 40, s - g.at( - 1 )[ 0 ] ) ) : 0; const [ s0, c0 ] = i ? g[ i - 1 ] : [ g[ 0 ][ 0 ] - 30, 0 ], [ s1, c1 ] = g[ i ]; return lerp( c0, c1, 0.5 - 0.5 * Math.cos( Math.PI * clampN( ( s - s0 ) / ( s1 - s0 ), 0, 1 ) ) ); };
const zoneLateral = s => ZONES.reduce( ( m, z ) => m + AMP * zoneEnv( z, s ) * Math.sin( ( s - z[ 0 ] ) * TAU / z[ 1 ] ), 0 );
// Wege um die Hindernisse
const DODGE = THEME.hazards ? [] : [ [ 690, 5.2, 20 ], [ 731, 1.2, 16 ], [ 1330, - 3.6, 18 ], [ 1368, 1.0, 16 ] ], dodge = s => DODGE.reduce( ( m, [ c, a, w ] ) => m + a * bump( s, c, w ), 0 );
// Tor = zwei gleiche Fahnen, dazwischen durch. u = innere Fahne, w = Breite nach aussen
const gates = []; for ( const [ a, w, n ] of ZONES ) for ( let k = 0; k < n; k ++ ) { const sd = k % 2 ? - 1 : 1, s = a + w * ( 0.25 + k * 0.5 ), u = AMP - 2.6; gates.push( { s, u: sd * u, side: sd, w: Math.min( 8, halfWidth( s ) - 1 - u ) } ); }
for ( const [ s, c, w ] of THEME.gates ?? [] ) { const sd = Math.sign( c ), u = sd * Math.abs( c ) - sd * w / 2; gates.push( { s, u, side: sd, w } ); }
const BOT = { near: 7.4, look: 0.58, wide: 1.60, edge: 0.07, slip: 0.08, gain: 5.3, ...THEME.bot };
function botInput( p ) {
	const L = BOT.near + speedOf( p ) * BOT.look, want = Math.atan2( centerX( p.s + L ) + lateral( p.s + L ) * BOT.wide * ( 1 - ( THEME.town?.( p.s + L ) ?? 0 ) ) + dodge( p.s + L ) * 1.15 - p.x, L ), e = wrapAngle( want - Math.atan2( p.vx, p.vs ) - p.edge * BOT.edge - p.slip * BOT.slip ); // rechnet die laufende Drehung voraus
 return { steer: clampN( e * BOT.gain, - 1, 1 ), tuck: carveEnv( p.s ) < 0.3 && carveEnv( p.s + 45 ) < 0.3 && Math.abs( dodge( p.s + 15 ) ) < 0.4, jump: false };
}
