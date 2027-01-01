// ---------- Fahrphysik (ohne Grafik). Takt 120 Hz. x quer, s bergab, y Hoehe ----------
const G = 9.81, STEP = 1 / 120;
const PHYS = {
	edgeRate: 7.5, edgeRateTuck: 3.2, edgeTuck: 0.42, // wie schnell und wie weit aufgekantet wird
	turnSlow: 1.55, turnFast: 0.84, // Drehrate (rad/s) langsam / schnell
	grip: 27, gripIce: 15, // groesste Querbeschleunigung
	glide: 0.030, glideIce: 0.016, glideDeep: 0.16, drag: 0.0041, dragTuck: 0.0019, edgeDrag: 0.9, longCarve: 2.6, scrub: 10,
	jump: 3.3, jumpLip: 5.0, crashImpact: 11.5, crashAngle: 1.0, maxYaw: 1.25
};
const pisteIce = ( u, s ) => sstep( 0.60, 0.74, vnoise( u * 0.19 + 2.2, s * 0.054 + 7 ) ) * sstep( 17, 13, Math.abs( u ) );

function newRun( s = RUN0, v = 6 ) {
	const x = centerX( s );
	return { x, s, y: groundHeight( x, s ), vx: 0, vs: v, vy: - v * slopeAt( s ), yaw: 0, edge: 0, tuck: 0, slip: 0, air: false, airT: 0, lean: 0, charge: 0, comp: 0, impact: 0, crash: 0, crashSide: 1, deep: 0, t: 0, events: [], jumpBuffer: 0, hold: 0 };
}
const speedOf = p => Math.hypot( p.vx, p.vs, p.vy );

function crashRun( p, why ) { if ( p.crash > 0 || p.safe > 0 ) return; p.crash = 2.1; p.crashWhy = why; p.crashSide = p.vx - p.edge > 0 ? 1 : - 1; p.events.push( 'crash' ); }

// inp: steer -1..1, tuck, jump (nur im Moment des Druecks wahr)
function physicsStep( p, inp, dt = STEP ) {
	p.t += dt; p.safe = Math.max( 0, ( p.safe || 0 ) - dt );
	const u = p.x - centerX( p.s ), hw = halfWidth( p.s ), ice = pisteIce( u, p.s ), deep = sstep( 0, 3, Math.abs( u ) - hw );
	p.deep = deep; if ( inp.jump ) p.jumpBuffer = 0.14; p.jumpBuffer -= dt;

	if ( p.crash > 0 ) { // Sturz: rutscht aus, danach geht es an Ort und Stelle weiter
		p.crash -= dt; const k = Math.exp( - dt * ( p.air ? 0.3 : 2.4 ) ); p.vx *= k; p.vs *= k;
		p.vy -= G * dt; p.x += p.vx * dt; p.s += p.vs * dt; p.y += p.vy * dt; const g = groundHeight( p.x, p.s ); p.air = p.y > g + 0.05; if ( p.y <= g ) { p.y = g; p.vy = Math.max( p.vy, 0 ) * 0; }
		if ( p.crash <= 0 ) { const c = centerX( p.s ), lim = hw - 3; p.x = clampN( p.x, c - lim, c + lim ); p.y = groundHeight( p.x, p.s ); p.vx = 0; p.vs = 6; p.vy = 0; p.yaw = Math.atan( ( centerX( p.s + 2 ) - c ) / 2 ); p.edge = p.tuck = p.slip = p.lean = p.charge = p.hold = 0; p.air = false; p.crash = 0; p.safe = 1.2; p.events.push( 'up' ); }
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
		const g = groundHeight( p.x, p.s );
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
	let dir = Math.atan2( p.vx, p.vs ), slip = wrapAngle( p.yaw - dir ); const grip = lerp( PHYS.grip, PHYS.gripIce, ice ) * lerp( 1, 0.8, deep ) * lerp( 0.62, 1, Math.max( Math.abs( p.edge ), 1 - Math.abs( want ) ) );
	const maxTurn = grip / Math.max( v, 4 ) * dt, d = clampN( slip * ( 1 - Math.exp( - dt * 14 ) ), - maxTurn, maxTurn ); dir += d; slip -= d; p.slip = slip;
	const lat = d / dt * v; // Querbeschleunigung
	// Kraefte laengs
	// Richtung im Grundriss bleibt erhalten, nur die Hangneigung kommt dazu
	const sx = Math.sin( dir ), cz = Math.cos( dir ), along = new THREE.Vector3( sx, ( - n.x * sx + n.z * cz ) / n.y, - cz ).normalize();
	const drift = sstep( 0.10, 0.60, Math.abs( slip ) ), mu = lerp( lerp( PHYS.glide, PHYS.glideIce, ice ), PHYS.glideDeep, deep );
	let acc = - G * along.y - mu * G * n.y - lerp( PHYS.drag, PHYS.dragTuck, p.tuck ) * v * v - PHYS.edgeDrag * p.edge * p.edge - PHYS.scrub * drift;
	if ( v < 7 ) acc += 4 * ( 1 - v / 7 ); // anschieben
	// Lange, saubere Schwuenge werden allmaehlich etwas schneller, solange sich die Fahrt noch dreht
	const clean = Math.abs( p.edge ) > 0.45 && Math.abs( slip ) < 0.13 && v > 9; p.hold = clean ? p.hold + dt : Math.max( 0, p.hold - dt * 4 );
	acc += PHYS.longCarve * sstep( 0.4, 1.3, p.hold ) * Math.min( 1, guard * 4 );
	v = Math.max( 1.5, v + acc * dt );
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

function obstaclesStep( p ) {
	const c = centerX( p.s ), u = p.x - c, over = p.y - groundHeight( p.x, p.s );
	for ( const [ s0, s1, sd, off ] of NETS ) { // Fangnetz federt zurueck
		const edge = halfWidth( p.s ) + off - 0.35, pen = u * sd - edge; if ( p.s < s0 || p.s > s1 || pen < 0 || pen > 1.4 || over > 1.9 ) continue;
		p.x = c + sd * edge; const out = p.vx * sd; if ( out > 0 ) { p.events.push( 'net' ); p.vx = - sd * out * 0.35; p.vs *= 0.86; p.yaw = Math.atan2( p.vx, p.vs ); if ( out > 13 ) crashRun( p, 'Netz' ); }
	}
	if ( over < 7 ) for ( let k = Math.floor( p.s / 4 ) - 1, e = k + 2; k <= e; k ++ ) for ( const o of obstacles.get( k ) || [] ) {
		const dx = p.x - o.x, ds = p.s - o.s, r = o.r + 0.3, q = dx * dx + ds * ds; if ( q > r * r ) continue;
		const l = Math.sqrt( q ) || 1, nx = dx / l, ns = ds / l, vn = p.vx * nx + p.vs * ns; p.x = o.x + nx * r; p.s = o.s + ns * r; if ( vn < 0 ) { p.vx -= nx * vn * 1.3; p.vs -= ns * vn * 1.3; if ( vn < - 3 ) crashRun( p, 'Hindernis' ); }
	}
	if ( Math.abs( u ) > 85 ) { crashRun( p, 'abseits' ); p.crash = Math.min( p.crash, 0.3 ); }
}

// ---------- Ideallinie und einfacher Testfahrer ----------
const WAVE = 92, AMP = 7;
const carveEnv = s => 1 - sstep( 240, 272, s ) * ( 1 - sstep( 420, 452, s ) );
const lateral = s => AMP * carveEnv( s ) * sstep( RUN0, RUN0 + 30, s ) * Math.sin( ( s - RUN0 ) * TAU / WAVE );
const pathX = s => centerX( s ) + lateral( s );
const gates = []; for ( let k = 0; k < 14; k ++ ) { const s = RUN0 + WAVE * ( 0.25 + k * 0.5 ), e = carveEnv( s ); if ( e > 0.95 && s < 620 && ! ( s > 225 && s < 480 ) ) { const sd = k % 2 ? - 1 : 1; gates.push( { s, u: sd * ( AMP - 1.75 ), side: sd } ); } }
const BOT = { near: 7.4, look: 0.58, wide: 1.60, edge: 0.07, slip: 0.08, gain: 5.3 };
function botInput( p ) {
	const L = BOT.near + speedOf( p ) * BOT.look, want = Math.atan2( centerX( p.s + L ) + lateral( p.s + L ) * BOT.wide - p.x, L ), e = wrapAngle( want - Math.atan2( p.vx, p.vs ) - p.edge * BOT.edge - p.slip * BOT.slip ); // rechnet die laufende Drehung voraus
 return { steer: clampN( e * BOT.gain, - 1, 1 ), tuck: carveEnv( p.s ) < 0.3, jump: false };
}
