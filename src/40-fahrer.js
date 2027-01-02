// ---------- Fahrer: Koerper aus einem weichen Distanzfeld, als eine Haut ueber ein Skelett gezogen ----------
// Lokale Achsen: x rechts, y nach oben, -z Fahrtrichtung
const V3 = ( x = 0, y = 0, z = 0 ) => new THREE.Vector3( x, y, z );
const THIGH = 0.455, SHIN = 0.415, UARM = 0.29, FARM = 0.27, ANKLE = 0.13, SPINE = 0.47;

function twoBone( a, c, l1, l2, hint ) { // Gelenk zwischen a und c
	const d = c.clone().sub( a ), L = clampN( d.length(), 0.12, ( l1 + l2 ) * 0.995 ); d.normalize();
	const x = ( l1 * l1 - l2 * l2 + L * L ) / ( 2 * L ), h = Math.sqrt( Math.max( 0, l1 * l1 - x * x ) ), p = hint.clone().addScaledVector( d, - hint.dot( d ) ).normalize();
	return a.clone().addScaledVector( d, x ).addScaledVector( p, h );
}
// Alle Gelenke aus wenigen Groessen: lean (Kurvenlage, + = rechts), tuck 0..1, comp (Federn), t (Zeit)
// Ausgleichen in der Luft: kleine, versetzte Armkreise. Nur Haltung, keine Physik. [seitlich, hoch, nach hinten] in Metern
const balance = ( sd, t ) => { const w = t * 7.4 + ( sd > 0 ? 0 : 2.4 ); return [ 0.01 + 0.045 * Math.cos( w ), 0.01 + 0.075 * Math.sin( w ), 0.05 * Math.cos( w ) ]; };
function solvePose( { lean = 0, tuck = 0, comp = 0, t = 0, air = 0, fall = 0, airT = 0, bind = false } ) {
	const al = Math.abs( lean ), sg = Math.sign( lean ) || 1, P = {};
	const st = bind ? 0.20 : lerp( 0.17, 0.155, tuck ) + 0.05 * al, lead = ( bind ? 0 : 0.11 ) * clampN( lean * 1.6, - 1, 1 );
	P.footL = V3( - st, 0, - lead * 0.5 - 0.02 ); P.footR = V3( st, 0, lead * 0.5 - 0.02 );
	if ( ! bind ) { P.footL.z = lean > 0 ? 0.03 : - 0.03 - Math.abs( lead ); P.footR.z = lean > 0 ? - 0.03 - Math.abs( lead ) : 0.03; }
	const edge = lean * 0.96, up = V3( Math.sin( edge ), Math.cos( edge ), 0 );
	P.edge = edge;
	P.ankL = P.footL.clone().addScaledVector( up, ANKLE ); P.ankR = P.footR.clone().addScaledVector( up, ANKLE );
	const h = ( bind ? 0.90 : Math.max( 0.46, lerp( lerp( 0.80 - 0.10 * al, 0.60, tuck ), 0.64, Math.max( air, fall ) * ( 1 - tuck ) ) - comp * 0.07 ) );
	P.hip = V3( Math.sin( lean ) * h, Math.cos( lean ) * h, bind ? 0.10 : lerp( 0.17, 0.27, tuck ) );
	// Huefte knickt, Oberkoerper bleibt aufrechter als die Beine
	const hipRoll = lean * 0.62, chestRoll = lean * 0.40, pitch = bind ? 0.62 : lerp( 0.86 - 0.10 * al, 1.36, tuck );
	const counter = - lean * 0.28;
	P.hipX = V3( Math.cos( hipRoll ), - Math.sin( hipRoll ), 0 ).applyAxisAngle( V3( 0, 1, 0 ), counter * 0.4 );
	P.chestX = V3( Math.cos( chestRoll ), - Math.sin( chestRoll ), 0 ).applyAxisAngle( V3( 0, 1, 0 ), counter );
	const sp = V3( 0, Math.cos( pitch ), - Math.sin( pitch ) ).applyAxisAngle( V3( 0, 0, 1 ), - chestRoll ).applyAxisAngle( V3( 0, 1, 0 ), counter * 0.7 );
	P.chest = P.hip.clone().addScaledVector( sp, SPINE ); P.spine = sp;
	P.hipL = P.hip.clone().addScaledVector( P.hipX, - 0.095 ); P.hipR = P.hip.clone().addScaledVector( P.hipX, 0.095 );
	const fwd = V3( 0, 0.10, - 1 );
	P.kneeL = twoBone( P.hipL, P.ankL, THIGH, SHIN, fwd.clone().add( V3( Math.sin( lean ) * 0.55 - ( bind ? 0 : 0.10 ), 0, 0 ) ) );
	P.kneeR = twoBone( P.hipR, P.ankR, THIGH, SHIN, fwd.clone().add( V3( Math.sin( lean ) * 0.55 + ( bind ? 0 : 0.10 ), 0, 0 ) ) );
	P.shL = P.chest.clone().addScaledVector( P.chestX, - 0.185 ); P.shR = P.chest.clone().addScaledVector( P.chestX, 0.185 );
	const cu = P.chestX.clone().cross( V3( 0, 0, - 1 ) ).negate().normalize(); if ( cu.y < 0 ) cu.negate(); // "oben" des Oberkoerpers
	const hand = sd => {
		if ( bind ) return P.chest.clone().add( V3( sd * 0.56, - 0.34, - 0.14 ) );
		const inner = sd === sg ? al : 0, outer = sd === sg ? 0 : al, sway = Math.sin( t * 2.3 + sd ) * 0.012;
		const carve = P.chest.clone().addScaledVector( P.chestX, sd * ( 0.44 + 0.05 * inner + 0.10 * outer ) ).addScaledVector( cu, - 0.20 - 0.02 * outer + 0.07 * inner + sway ).add( V3( 0, 0, - 0.27 ) );
		carve.addScaledVector( P.chestX, sd * 0.07 * air ).addScaledVector( cu, 0.17 * air + fall * ( 0.28 * Math.sin( t * 11 + sd * 1.7 ) + 0.1 ) ).add( V3( 0, 0, 0.16 * air + fall * 0.35 * Math.sin( t * 9 + sd ) ) );
		const [ ax, ay, az ] = balance( sd, airT ); carve.addScaledVector( P.chestX, sd * ax * air ).addScaledVector( cu, ay * air ).add( V3( 0, 0, az * air ) );
		const tk = P.chest.clone().add( V3( sd * 0.085, - 0.10 + sway * 0.4, - 0.40 ) );
		return carve.lerp( tk, tuck );
	};
	P.handL = hand( - 1 ); P.handR = hand( 1 );
	const el = sd => V3( sd * lerp( 1.0, 0.75, tuck ), - 0.75, 0.55 - tuck * 0.3 );
	P.elL = twoBone( P.shL, P.handL, UARM, FARM, el( - 1 ) ); P.elR = twoBone( P.shR, P.handR, UARM, FARM, el( 1 ) );
	P.neck = P.chest.clone().addScaledVector( sp, 0.07 );
	P.headUp = V3( Math.sin( lean * 0.22 ), 1, lerp( - 0.42, - 0.52, tuck ) ).normalize();
	P.head = P.neck.clone().addScaledVector( P.headUp, 0.115 ).add( V3( 0, 0.01, - 0.075 ) );
	return P;
}
// Knochen: [Name, Ursprung, Zielpunkt, Querachse]
const BONES = [
	[ 'pelvis', P => P.hip, P => P.hip.clone().add( P.spine ), P => P.hipX ], [ 'chest', P => P.chest, P => P.chest.clone().add( P.spine ), P => P.chestX ],
	[ 'thL', P => P.hipL, P => P.kneeL, P => P.hipX ], [ 'shL', P => P.kneeL, P => P.ankL, P => P.hipX ], [ 'thR', P => P.hipR, P => P.kneeR, P => P.hipX ], [ 'shR', P => P.kneeR, P => P.ankR, P => P.hipX ],
	[ 'uaL', P => P.shL, P => P.elL, P => P.chestX ], [ 'faL', P => P.elL, P => P.handL, P => P.chestX ], [ 'uaR', P => P.shR, P => P.elR, P => P.chestX ], [ 'faR', P => P.elR, P => P.handR, P => P.chestX ]
];
const _mA = new THREE.Matrix4();
function frameQuat( out, yDir, xHint ) { const y = yDir.clone().normalize(), z = xHint.clone().cross( y ).normalize(), x = y.clone().cross( z ); return out.setFromRotationMatrix( _mA.makeBasis( x, y, z ) ); }

// Distanzfelder
const smin = ( a, b, k ) => { const h = Math.max( k - Math.abs( a - b ), 0 ) / k; return Math.min( a, b ) - h * h * k * 0.25; };
function capsule( p, a, b, r1, r2 ) {
	const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, px = p.x - a.x, py = p.y - a.y, pz = p.z - a.z, h = clampN( ( px * bx + py * by + pz * bz ) / ( bx * bx + by * by + bz * bz + 1e-9 ), 0, 1 );
	return Math.hypot( px - bx * h, py - by * h, pz - bz * h ) - lerp( r1, r2, h );
}
// Oberflaeche aus Distanzfeld (Surface Nets)
function meshSDF( f, lo, hi, st ) {
	const nx = Math.ceil( ( hi.x - lo.x ) / st ), ny = Math.ceil( ( hi.y - lo.y ) / st ), nz = Math.ceil( ( hi.z - lo.z ) / st ), D = new Float32Array( nx * ny * nz ), p = V3(), id = ( i, j, k ) => ( k * ny + j ) * nx + i, Q = 4;
	// Bloecke weit weg von der Oberflaeche ueberspringen
	for ( let K = 0; K < nz; K += Q ) for ( let J = 0; J < ny; J += Q ) for ( let I = 0; I < nx; I += Q ) {
		const c = f( p.set( lo.x + ( I + 1.5 ) * st, lo.y + ( J + 1.5 ) * st, lo.z + ( K + 1.5 ) * st ) ), far = Math.abs( c ) > st * 5;
		for ( let k = K; k < Math.min( nz, K + Q ); k ++ ) for ( let j = J; j < Math.min( ny, J + Q ); j ++ ) for ( let i = I; i < Math.min( nx, I + Q ); i ++ ) D[ id( i, j, k ) ] = far ? c : f( p.set( lo.x + i * st, lo.y + j * st, lo.z + k * st ) );
	}
	const vi = new Int32Array( D.length ).fill( - 1 ), pos = [], nor = [], idx = [];
	for ( let k = 0; k < nz - 1; k ++ ) for ( let j = 0; j < ny - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {
		let n = 0, x = 0, y = 0, z = 0;
		for ( let e = 0; e < 12; e ++ ) {
			const ax = e >> 2, u = e & 1, v = e >> 1 & 1, c0 = ax === 0 ? [ 0, u, v ] : ax === 1 ? [ u, 0, v ] : [ u, v, 0 ], a = D[ id( i + c0[ 0 ], j + c0[ 1 ], k + c0[ 2 ] ) ], c1 = c0.slice(); c1[ ax ] = 1; const b = D[ id( i + c1[ 0 ], j + c1[ 1 ], k + c1[ 2 ] ) ];
			if ( a < 0 === b < 0 ) continue; const t = a / ( a - b ); c0[ ax ] = t; x += c0[ 0 ]; y += c0[ 1 ]; z += c0[ 2 ]; n ++;
		}
		if ( ! n ) continue;
		vi[ id( i, j, k ) ] = pos.length / 3; const P = V3( lo.x + ( i + x / n ) * st, lo.y + ( j + y / n ) * st, lo.z + ( k + z / n ) * st ), e = 0.004; pos.push( P.x, P.y, P.z );
		const g = V3( f( p.set( P.x + e, P.y, P.z ) ) - f( p.set( P.x - e, P.y, P.z ) ), f( p.set( P.x, P.y + e, P.z ) ) - f( p.set( P.x, P.y - e, P.z ) ), f( p.set( P.x, P.y, P.z + e ) ) - f( p.set( P.x, P.y, P.z - e ) ) ).normalize(); nor.push( g.x, g.y, g.z );
	}
	for ( let k = 1; k < nz - 1; k ++ ) for ( let j = 1; j < ny - 1; j ++ ) for ( let i = 1; i < nx - 1; i ++ ) {
		const a = D[ id( i, j, k ) ] < 0;
		const q = ( b, v0, v1, v2, v3 ) => { if ( a === b < 0 || Math.min( v0, v1, v2, v3 ) < 0 ) return; a ? idx.push( v0, v1, v2, v0, v2, v3 ) : idx.push( v0, v2, v1, v0, v3, v2 ); };
		const v = ( x, y, z ) => vi[ id( i - x, j - y, k - z ) ];
		q( D[ id( i + 1, j, k ) ], v( 0, 1, 1 ), v( 0, 0, 1 ), v( 0, 0, 0 ), v( 0, 1, 0 ) ); q( D[ id( i, j + 1, k ) ], v( 1, 0, 1 ), v( 1, 0, 0 ), v( 0, 0, 0 ), v( 0, 0, 1 ) ); q( D[ id( i, j, k + 1 ) ], v( 1, 1, 0 ), v( 0, 1, 0 ), v( 0, 0, 0 ), v( 1, 0, 0 ) );
	}
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( nor, 3 ) ); g.setIndex( idx ); return g;
}

// Outfits: a Anzug, b Akzent, c helle Flaechen, bib Startnummer-Trikot, num Ziffer, hat Muetze, pom Bommel
const OUTFITS = [
	{ name: 'Blau', a: 0x0b52e0, b: 0xff7a1a, c: 0xf2f5f8, bib: 0xf2f5f8, num: 0x0b1f5c, hat: 0xd4121c, pom: 0xffffff, gear: 0xff7a1a },
	{ name: 'All Black', a: 0x111216, b: 0x24262c, c: 0x1a1b20, bib: 0x17181c, num: 0xd9dce2, hat: 0x0e0f12, pom: 0x1d1f24, gear: 0x141519 },
	{ name: 'Rot', a: 0xc8141c, b: 0x0b1a3a, c: 0xf2f3f5, bib: 0xf2f3f5, num: 0x10131a, hat: 0xd4121c, pom: 0xffffff, gear: 0xc8141c }
];
const SUIT = Object.fromEntries( [ 'a', 'b', 'c', 'bib', 'num', 'hat', 'pom', 'gear' ].map( k => [ k, uniform( new THREE.Color( OUTFITS[ 0 ][ k ] ) ).onObjectUpdate( ( { object } ) => object.userData.look?.suit[ k ] ) ] ) ); // jede Figur bringt ihre Farben mit
const makeSuit = c => Object.fromEntries( Object.keys( SUIT ).map( k => [ k, new THREE.Color( c[ k ] ) ] ) ), ownLook = { suit: makeSuit( OUTFITS[ 0 ] ), alpha: 1 };
const lookAlpha = uniform( 1 ).onObjectUpdate( ( { object } ) => object.userData.look?.alpha ?? 1 ), solid = fract( fract( dot( screenCoordinate.xy, vec2( 0.06711056, 0.00583715 ) ) ).mul( 52.9829189 ) ).lessThan( lookAlpha ); // nahe Mitfahrer werden fein gerastert durchsichtig
const SUIT_PARTS = [ [ 'a', 'Anzug' ], [ 'b', 'Streifen und Ski' ], [ 'c', 'Helle Flächen' ], [ 'bib', 'Trikot' ], [ 'num', 'Startnummer' ], [ 'hat', 'Mütze' ], [ 'pom', 'Bommel' ], [ 'gear', 'Bindung und Stöcke' ] ];
function setColors( c ) { for ( const k in ownLook.suit ) ownLook.suit[ k ].setHex( c[ k ] ); }
function setOutfit( i ) { setColors( OUTFITS[ i ] ); }

function makeBibTexture() {
	const [ c, g ] = canvas( 512, 512 ); g.fillStyle = '#000'; g.fillRect( 0, 0, 512, 512 ); g.fillStyle = '#0f0'; g.fillRect( 0, 0, 512, 62 ); g.fillRect( 0, 470, 512, 42 );
	g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 330px "Arial Black", "Avenir Next", Arial, sans-serif'; g.fillText( '7', 256, 282 );
	g.fillStyle = '#00f'; g.font = '800 40px "Avenir Next", Arial, sans-serif'; g.fillText( 'ABENDFAHRT', 256, 34 );
	const t = new THREE.CanvasTexture( c ); t.anisotropy = 8; return t;
}

const rider = new THREE.Group(), riderParts = {};
function buildRider() {
	const B = solvePose( { bind: true } );
	const C = ( f, a, b, r1, r2 ) => capsule( f, a, b, r1, r2 ), at = ( a, b, t ) => a.clone().lerp( b, t );
	const pre = {}; for ( const s of [ 'L', 'R' ] ) {
		const sd = s === 'L' ? - 1 : 1, hp = B[ 'hip' + s ], kn = B[ 'knee' + s ], an = B[ 'ank' + s ], sh = B[ 'sh' + s ], el = B[ 'el' + s ], ha = B[ 'hand' + s ];
		pre[ s ] = { glute: hp.clone().add( V3( sd * 0.012, 0.005, 0.055 ) ), hp, kn, an, calf: at( kn, an, 0.30 ).add( V3( 0, 0, 0.028 ) ), quad: at( hp, kn, 0.42 ).add( V3( sd * 0.012, 0.018, - 0.02 ) ), sh, el, ha, delt: sh.clone().addScaledVector( B.chestX, sd * 0.022 ), fa: at( el, ha, 0.28 ) };
	}
	const waist = at( B.hip, B.chest, 0.45 ), back = V3( 0, 0.5, 0.8 ).normalize(), ribs = at( B.hip, B.chest, 0.74 ), latL = at( B.chest, B.hip, 0.24 ).addScaledVector( B.chestX, - 0.10 ), latR = at( B.chest, B.hip, 0.24 ).addScaledVector( B.chestX, 0.10 );
	const nL = at( B.neck, B.chest, 0.2 ), trL = at( B.chest, B.shL, 0.72 ).addScaledVector( B.spine, 0.012 ), trR = at( B.chest, B.shR, 0.72 ).addScaledVector( B.spine, 0.012 ), colTop = B.neck.clone().addScaledVector( B.headUp, 0.022 ), colLow = B.neck.clone().addScaledVector( B.headUp, - 0.012 );
	const chA = B.chest.clone().addScaledVector( B.chestX, - 0.115 ), chB = B.chest.clone().addScaledVector( B.chestX, 0.115 ), nTop = B.neck.clone().addScaledVector( B.headUp, 0.05 ), rearDir = V3( 0, 0, 1 ).addScaledVector( B.spine, - B.spine.z ).normalize(), rel = V3();
	for ( const q of [ pre.L, pre.R ] ) { q.cap = q.kn.clone().add( V3( 0, 0.004, - 0.014 ) ); q.w1 = at( q.el, q.ha, 0.80 ); q.w2 = at( q.el, q.ha, 0.97 ); q.tri = at( q.sh, q.el, 0.42 ).add( V3( 0, 0.004, 0.014 ) ); q.ham = at( q.hp, q.kn, 0.45 ).add( V3( 0, - 0.01, 0.026 ) ); }
	const bodySDF = p => {
		let d = C( p, B.hipL, B.hipR, 0.092, 0.092 );
		d = smin( d, C( p, B.hip, waist, 0.106, 0.108 ), 0.07 ); d = smin( d, C( p, waist, ribs, 0.108, 0.128 ), 0.07 );
		d = smin( d, C( p, latL, latR, 0.108, 0.108 ), 0.07 ); d = smin( d, C( p, chA, chB, 0.082, 0.082 ), 0.07 );
		d = smin( d, C( p, B.chest, nTop, 0.066, 0.053 ), 0.05 ); d = smin( d, Math.min( C( p, nL, trL, 0.050, 0.046 ), C( p, nL, trR, 0.050, 0.046 ) ), 0.06 );
		// Trikotsaum steht leicht ab, Rueckgrat und Schulterblaetter zeichnen sich ab
		rel.copy( p ).sub( B.hip ); const su = rel.dot( B.spine ) / SPINE, rx = rel.x, rear = sstep( 0.02, 0.10, rel.dot( rearDir ) );
		d -= 0.0065 * sstep( 0.18, 0.205, su ) * ( 1 - sstep( 1.02, 1.10, su ) ) * ( 1 - sstep( 0.15, 0.19, Math.abs( rx ) ) );
		d += rear * ( 0.0075 * Math.exp( - ( ( rx / 0.020 ) ** 2 ) ) * sstep( 0.1, 0.35, su ) * ( 1 - sstep( 0.95, 1.1, su ) ) - 0.007 * Math.exp( - ( ( ( Math.abs( rx ) - 0.085 ) / 0.035 ) ** 2 ) - ( ( su - 0.82 ) / 0.13 ) ** 2 ) );
		d = smin( d, C( p, colLow, colTop, 0.066, 0.061 ), 0.012 );
		for ( const q of [ pre.L, pre.R ] ) {
			let l = C( p, q.hp, q.kn, 0.087, 0.060 ); l = smin( l, C( p, q.quad, q.quad, 0.079, 0.079 ), 0.06 ); l = smin( l, C( p, q.glute, q.glute, 0.087, 0.087 ), 0.06 );
			l = smin( l, C( p, q.ham, q.ham, 0.071, 0.071 ), 0.05 ); l = smin( l, C( p, q.kn, q.an, 0.055, 0.046 ), 0.035 ); l = smin( l, C( p, q.cap, q.cap, 0.057, 0.057 ), 0.02 ); l = smin( l, C( p, q.calf, q.calf, 0.060, 0.060 ), 0.05 ); d = smin( d, l, 0.045 );
			let a = C( p, q.delt, q.el, 0.064, 0.045 ); a = smin( a, C( p, q.el, q.ha, 0.043, 0.033 ), 0.03 ); a = smin( a, C( p, q.tri, q.tri, 0.050, 0.050 ), 0.04 ); a = smin( a, C( p, q.fa, q.fa, 0.044, 0.044 ), 0.04 ); a = smin( a, C( p, q.w1, q.w2, 0.041, 0.042 ), 0.010 ); d = smin( d, a, 0.05 );
		}
		return d;
	};
	const geo = meshSDF( bodySDF, V3( - 0.80, 0.04, - 0.85 ), V3( 0.80, 1.60, 0.42 ), MOBILE ? 0.0130 : 0.0098 );
	// Gewichte: Abstand zu jedem Knochen
	const segs = BONES.map( ( [ n, a, b ] ) => n === 'pelvis' ? [ B.hip, at( B.hip, B.chest, 0.18 ), 0.12 ] : n === 'chest' ? [ at( B.hip, B.chest, 0.62 ), B.neck, 0.12 ] : [ a( B ), b( B ), n.startsWith( 'th' ) ? 0.076 : n.startsWith( 'sh' ) ? 0.052 : 0.042 ] );
	const pos = geo.attributes.position, sI = [], sW = [], zone = [], band = [], p = V3(), ax1 = V3(), rad = V3(), out1 = V3(), crs = V3();
	// Lage rund um Arm/Bein: Querabstand zur Streifenmitte (m) und ob die Seite nach aussen zeigt
	const dorsal = B.chestX.clone().cross( B.spine ).normalize(); if ( dorsal.y + dorsal.z < 0 ) dorsal.negate();
	const limb = ( a, b, out, x ) => { ax1.copy( b ).sub( a ); const t = clampN( rad.copy( x ).sub( a ).dot( ax1 ) / ax1.lengthSq(), 0, 1 ); rad.addScaledVector( ax1, - t ); ax1.normalize(); out1.copy( out ).addScaledVector( ax1, - out.dot( ax1 ) ).normalize(); crs.crossVectors( ax1, out1 ); return [ rad.dot( crs ), rad.dot( out1 ) ]; };
	for ( let i = 0; i < pos.count; i ++ ) {
		p.fromBufferAttribute( pos, i ); const w = segs.map( ( [ a, b, r ], k ) => [ Math.exp( - Math.max( capsule( p, a, b, r, r ), - 0.004 ) / 0.022 ), k ] );
		const leg = Math.max( w[ 2 ][ 0 ], w[ 3 ][ 0 ], w[ 4 ][ 0 ], w[ 5 ][ 0 ] ), arm = Math.max( ...w.slice( 6 ).map( q => q[ 0 ] ) ), tor = Math.max( w[ 0 ][ 0 ], w[ 1 ][ 0 ] );
		const top = w.slice().sort( ( a, b ) => b[ 0 ] - a[ 0 ] ).slice( 0, 4 ), n = top.reduce( ( a, b ) => a + b[ 0 ], 0 ); for ( const [ v, k ] of top ) { sI.push( k ); sW.push( v / n ); }
		const rel = p.clone().sub( B.hip ), su = rel.dot( B.spine ) / SPINE;
		const lg = p.x < 0 ? pre.L : pre.R, kneeY = lg.kn.y, legT = p.y > kneeY ? clampN( ( lg.hp.y - p.y ) / ( lg.hp.y - kneeY ), 0, 1 ) : 1 + clampN( ( kneeY - p.y ) / ( kneeY - lg.an.y ), 0, 1 );
		const ar = p.x < 0 ? pre.L : pre.R, sdv = V3( Math.sign( p.x ), 0, 0 ); let bn;
		if ( arm > leg ) { const kU = capsule( p, ar.sh, ar.el, 0, 0 ), kF = capsule( p, ar.el, ar.ha, 0, 0 ), f = sstep( - 0.03, 0.03, kU - kF ), u = limb( ar.sh, ar.el, dorsal, p ), v = limb( ar.el, ar.ha, dorsal, p ); bn = [ lerp( u[ 0 ], v[ 0 ], f ), lerp( u[ 1 ], v[ 1 ], f ) ]; } else { const f = sstep( 0.04, - 0.04, p.y - kneeY ), u = limb( lg.hp, lg.kn, sdv, p ), v = limb( lg.kn, lg.an, sdv, p ); bn = [ lerp( u[ 0 ], v[ 0 ], f ), lerp( u[ 1 ], v[ 1 ], f ) ]; }
		band.push( ...bn ); zone.push( su, arm / ( arm + tor + 1e-6 ), leg / ( leg + tor + arm + 1e-6 ), legT );
	}
	geo.setAttribute( 'skinIndex', new THREE.Uint16BufferAttribute( sI, 4 ) ); geo.setAttribute( 'skinWeight', new THREE.Float32BufferAttribute( sW, 4 ) ); geo.setAttribute( 'aZone', new THREE.Float32BufferAttribute( zone, 4 ) ); geo.setAttribute( 'aBand', new THREE.Float32BufferAttribute( band, 2 ) ); geo.setAttribute( 'aRest', geo.attributes.position.clone() ); geo.setAttribute( 'aRestN', geo.attributes.normal.clone() );

	const mat = new THREE.MeshPhysicalNodeMaterial( { roughness: 0.48, sheen: 0.25, sheenRoughness: 0.5 } );
	const z = varying( attribute( 'aZone', 'vec4' ) ), r = varying( attribute( 'aRest', 'vec3' ) ), rn = varying( attribute( 'aRestN', 'vec3' ) );
	const aa = ( e, x ) => smoothstep( e.sub( fwidth( x ).add( 0.004 ) ), e.add( fwidth( x ).add( 0.004 ) ), x );
	const torso = aa( float( 0.20 ), z.x ).mul( aa( float( 0.52 ), z.y ).oneMinus() ).mul( aa( float( 0.45 ), z.z ).oneMinus() );
	const bibUV = vec2( r.x.div( 0.40 ).add( 0.5 ), z.x.sub( 0.20 ).div( 0.86 ) ), bt = texture( makeBibTexture(), bibUV.clamp( 0.01, 0.99 ) ), onBack = smoothstep( 0.0, 0.2, rn.z.add( rn.y.mul( 0.6 ) ) );
	const bib = mix( mix( SUIT.bib, SUIT.b, bt.g ), SUIT.num, bt.r.mul( onBack ) ), bibT = mix( bib, SUIT.c, bt.b.mul( onBack ).mul( 0.95 ) );
	const ax = abs( r.x ), side = abs( rn.x ).mul( step( 0, r.x.mul( rn.x ) ) );
	// Lange Seitenstreifen an Bein und Arm, Keil am Schienbein
	const bd = varying( attribute( 'aBand', 'vec2' ) ), line = ( w, o ) => aa( float( w ), abs( bd.x.sub( o ) ) ).oneMinus().mul( step( 0, bd.y ) );
	const isArm = aa( float( 0.5 ), z.y ), isLeg = aa( float( 0.5 ), z.z );
	const start = aa( float( 0.30 ), z.w.sub( abs( bd.x ).mul( 7 ) ) ); // Streifen beginnt spitz unter der Huefte
	const legStripe = line( 0.022, 0 ).mul( isLeg ).mul( start ), armStripe = line( 0.017, 0 ).mul( isArm ), pin = line( 0.030, 0 ).sub( line( 0.026, 0 ) ).mul( isLeg ).mul( start ).add( line( 0.024, 0 ).sub( line( 0.021, 0 ) ).mul( isArm ) );
	const wedge = aa( float( 0 ), z.w.sub( 1.18 ).sub( side.mul( 0.55 ) ) ).mul( aa( float( 0.5 ), z.z ) ), thin = aa( float( - 0.07 ), z.w.sub( 1.18 ).sub( side.mul( 0.55 ) ) ).mul( aa( float( 0.5 ), z.z ) );
	let col = mix( SUIT.a, SUIT.b, legStripe.max( armStripe ) );
	col = mix( col, SUIT.c, pin.clamp( 0, 1 ) );
	col = mix( mix( col, SUIT.b, thin ), SUIT.c, wedge );
	col = mix( col, SUIT.a, aa( float( 1.10 ), z.x ).mul( step( z.y, 0.4 ) ) );
	col = mix( col, bibT, torso );
	mat.colorNode = col;
	// Feine Falten an Gelenken + Stoff
	const fold = N( vec2( r.x.add( r.z ).mul( 1.3 ), r.y.mul( 3.6 ) ) ), fab = N( r.xy.mul( 9 ) ), bend = smoothstep( 0.35, 0, abs( z.w.sub( 1 ) ) ).add( smoothstep( 0.35, 0, z.x.abs() ) ).min( 1 ).mul( 0.5 ).add( 0.25 );
	const pert = vec3( fold.r.sub( 0.498 ), fold.g.sub( 0.498 ), fold.r.sub( 0.498 ) ).mul( bend ).mul( 0.75 ).add( vec3( fab.rg.sub( 0.498 ), 0 ).mul( 0.05 ) );
	mat.normalNode = normalize( cameraViewMatrix.mul( vec4( normalize( normalWorld ).add( pert ), 0 ) ).xyz );
	mat.roughnessNode = mix( float( 0.58 ), float( 0.72 ), torso );
	mat.aoNode = smoothstep( - 0.3, 0.6, rn.y.add( 0.35 ) ).mul( 0.4 ).add( 0.6 );
	const body = new THREE.SkinnedMesh( geo, mat ), bones = BONES.map( ( [ n, a, b, x ] ) => { const o = new THREE.Bone(); o.name = n; o.position.copy( a( B ) ); frameQuat( o.quaternion, b( B ).clone().sub( a( B ) ), x( B ) ); rider.add( o ); return o; } );
	rider.add( body ); rider.updateMatrixWorld( true ); body.bind( new THREE.Skeleton( bones ) ); body.frustumCulled = false; riderParts.bones = bones;

	// ----- starre Teile -----
	const M = ( o ) => new THREE.MeshPhysicalNodeMaterial( o ), white = M( { color: 0xeef0f2, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.15 } ), navy = M( { color: 0x0b1a3a, roughness: 0.3, clearcoat: 0.6 } ), red = M( { roughness: 0.3, clearcoat: 0.6 } ), black = M( { color: 0x0c0d10, roughness: 0.5 } ), metal = M( { color: 0xb8bcc4, roughness: 0.3, metalness: 0.9 } ), leather = M( { color: 0x101522, roughness: 0.62 } );
	red.colorNode = SUIT.gear;
	const mesh = ( g, m, par ) => { const e = new THREE.Mesh( g, m ); par.add( e ); return e; };
	// Kopf
	const head = new THREE.Group(); rider.add( head ); riderParts.head = head;
	const face = mesh( new THREE.SphereGeometry( 0.092, 24, 20 ), M( { color: 0xc98f6e, roughness: 0.6 } ), head ); face.scale.set( 0.9, 1.12, 1.02 ); face.position.set( 0, - 0.018, - 0.018 );
	const beanie = new THREE.Group(); head.add( beanie );
	// Haare am Nacken, Ohren, Kinn
	const hair = M( { roughness: 0.75 } ); hair.colorNode = vec3( 0.16, 0.085, 0.04 ).mul( N( vec2( uv().x.mul( 9 ), uv().y.mul( 0.5 ) ) ).b.mul( 1.3 ).add( 0.35 ) );
	const hm = mesh( new THREE.SphereGeometry( 0.098, 40, 28 ), hair, head ); hm.scale.set( 0.95, 1.02, 0.98 ); hm.position.set( 0, - 0.010, 0.016 );
	for ( const sd of [ - 1, 1 ] ) { const e = mesh( new THREE.SphereGeometry( 0.022, 16, 12 ), face.material, head ); e.scale.set( 0.45, 1.2, 0.8 ); e.position.set( sd * 0.090, - 0.022, 0.0 ); }
	const km = M( { roughness: 0.92, sheen: 0.6, sheenRoughness: 0.8 } ), ka = uv().x.mul( TAU * 34 ), rows = uv().y.mul( 150 );
	km.colorNode = SUIT.hat.mul( sin( ka ).mul( 0.22 ).add( sin( rows ).mul( 0.10 ) ).add( 0.80 ) );
	const capG = new THREE.SphereGeometry( 0.112, 64, 40, 0, TAU, 0, Math.PI * 0.56 ), cap = capG.attributes.position; for ( let i = 0; i < cap.count; i ++ ) { const y = cap.getY( i ), rr = 1 + Math.sin( Math.atan2( cap.getZ( i ), cap.getX( i ) ) * 34 ) * 0.010; cap.setXYZ( i, cap.getX( i ) * rr * 0.97, y * 1.22 + ( y > 0.08 ? 0.006 : 0 ), cap.getZ( i ) * rr * 1.08 ); } capG.computeVertexNormals();
	mesh( capG, km, beanie ).position.set( 0, 0.028, 0.008 );
	const cuff = mesh( new THREE.TorusGeometry( 0.108, 0.020, 18, 96 ), km, beanie ); cuff.rotation.x = Math.PI / 2; cuff.scale.set( 0.98, 1.09, 1.5 ); cuff.position.set( 0, 0.030, 0.008 );
	const pg = new THREE.IcosahedronGeometry( 0.050, 14 ), pp = pg.attributes.position; for ( let i = 0; i < pp.count; i ++ ) { const x = pp.getX( i ), y = pp.getY( i ), w = pp.getZ( i ), k = 0.78 + hash2( Math.round( x * 900 ) + 500, Math.round( y * 900 ) + Math.round( w * 900 ) * 131 ) * 0.42; pp.setXYZ( i, x * k, y * k, w * k ); } pg.computeVertexNormals();
	const pom = M( { roughness: 1 } ); pom.colorNode = SUIT.pom; mesh( pg, pom, beanie ).position.set( 0, 0.190, 0.012 );
	// Skibrille: gewoelbtes Glas + Band
	const lensM = M( { color: 0x1a0d04, roughness: 0.06, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, iridescenceIOR: 1.9 } );
	const lens = new THREE.SphereGeometry( 0.116, 32, 16, Math.PI * 1.5 - 1.0, 2.0, Math.PI * 0.385, Math.PI * 0.25 ); mesh( lens, lensM, head ).scale.set( 1, 1, 1.12 );
	const rim = mesh( new THREE.SphereGeometry( 0.112, 32, 16, Math.PI * 1.5 - 1.1, 2.2, Math.PI * 0.36, Math.PI * 0.30 ), black, head ); rim.scale.set( 1, 1, 1.11 );
	const sm = M( { roughness: 0.7 } ); sm.colorNode = mix( SUIT.b, vec3( 0.02 ), smoothstep( 0.28, 0.25, abs( uv().y.sub( 0.5 ) ) ) );
	const strap = mesh( new THREE.CylinderGeometry( 0.1255, 0.1255, 0.034, 64, 1, true ), sm, head ); strap.scale.set( 0.985, 1, 1.16 ); strap.position.set( 0, 0.008, 0.012 ); riderParts.strap = strap;

	// Haende + Stoecke
	const gloveSDF = q => {
		let d = smin( capsule( q, V3( - 0.016, - 0.004, 0.004 ), V3( 0.016, - 0.004, 0.004 ), 0.032, 0.032 ), capsule( q, V3( 0, - 0.072, 0 ), V3( 0, - 0.02, 0 ), 0.038, 0.032 ), 0.03 );
		for ( let f = 0; f < 4; f ++ ) { const x = ( f - 1.5 ) * 0.0175, r = f === 3 || f === 0 ? 0.0105 : 0.0115; let g = capsule( q, V3( x, 0.018, 0.020 ), V3( x * 1.04, 0.042, 0.004 ), r, r ); g = smin( g, capsule( q, V3( x * 1.04, 0.042, 0.004 ), V3( x, 0.028, - 0.024 ), r, r * 0.95 ), 0.008 ); d = smin( d, g, 0.008 ); }
		return smin( d, capsule( q, V3( - 0.030, - 0.012, - 0.012 ), V3( - 0.012, 0.016, - 0.036 ), 0.0135, 0.012 ), 0.012 );
	}, gg = meshSDF( gloveSDF, V3( - 0.09, - 0.13, - 0.09 ), V3( 0.09, 0.09, 0.09 ), MOBILE ? 0.0062 : 0.0048 );
	riderParts.hands = [ 0, 1 ].map( () => { const h = new THREE.Group(); rider.add( h ); mesh( gg, leather, h ); const c = mesh( new THREE.CylinderGeometry( 0.047, 0.044, 0.026, 28 ), red, h ); c.position.y = - 0.075; return h; } );
	riderParts.poles = [ 0, 1 ].map( () => {
		const g = new THREE.Group(); rider.add( g ); const s = mesh( new THREE.CylinderGeometry( 0.0085, 0.0062, 1.14, 10 ), red, g ); s.position.y = - 0.55; const gr = mesh( new THREE.CylinderGeometry( 0.016, 0.014, 0.13, 12 ), black, g ); gr.position.y = 0.0; const k = mesh( new THREE.SphereGeometry( 0.019, 12, 10 ), black, g ); k.position.y = 0.07;
		const ba = mesh( new THREE.CylinderGeometry( 0.012, 0.030, 0.022, 16 ), black, g ); ba.position.y = - 1.07; const ti = mesh( new THREE.CylinderGeometry( 0.005, 0.0015, 0.05, 8 ), metal, g ); ti.position.y = - 1.14; return g;
	} );
	// Schuhe, Bindung, Ski
	const bootG = meshSDF( q => { const sole = Math.max( Math.abs( q.x ) - 0.038, Math.abs( q.y - 0.052 ) - 0.022, Math.abs( q.z + 0.03 ) - 0.140 ) - 0.014; let d = smin( sole, capsule( q, V3( 0, 0.072, 0.055 ), V3( 0, 0.068, - 0.115 ), 0.052, 0.042 ), 0.035 ); d = smin( d, capsule( q, V3( 0, 0.10, 0.045 ), V3( 0, 0.30, - 0.030 ), 0.060, 0.064 ), 0.04 ); return Math.max( d, q.y - 0.315 ); }, V3( - 0.12, 0, - 0.24 ), V3( 0.12, 0.36, 0.17 ), MOBILE ? 0.0098 : 0.0078 );
	const bm = M( { roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1 } ); bm.colorNode = mix( mix( vec3( 0.02, 0.022, 0.028 ), SUIT.c, smoothstep( 0.066, 0.069, positionGeometry.y ) ), SUIT.b, smoothstep( 0.275, 0.278, positionGeometry.y ) );
	const sg = new Builder(), SL = 1.98, NS = 48, skiP = [];
	for ( let i = 0; i <= NS; i ++ ) {
		const f = i / NS, z0 = lerp( 0.86, - 1.12, f ), wd = ( 0.034 + 0.020 * Math.pow( Math.abs( f - 0.44 ) / 0.5, 1.9 ) ) * Math.sqrt( clampN( ( 1 - f ) / 0.045, 0.02, 1 ) ) * Math.sqrt( clampN( ( f + 0.006 ) / 0.02, 0.1, 1 ) );
		const y = 0.17 * Math.pow( clampN( ( f - 0.885 ) / 0.115, 0, 1 ), 1.9 ) + 0.018 * Math.pow( clampN( ( 0.04 - f ) / 0.04, 0, 1 ), 2 ), th = 0.013;
		skiP.push( [ z0, wd, y, th ] );
	}
	const strip = ( fn, n ) => { let prev = - 1; skiP.forEach( ( [ z0, wd, y, th ], i ) => { const [ a, b ] = fn( z0, wd, y, th ), v = sg.vert( a, n, [ 0, i / NS ] ); sg.vert( b, n, [ 1, i / NS ] ); if ( prev >= 0 ) sg.quad( prev, prev + 1, v, v + 1 ); prev = v; } ); };
	strip( ( z0, w, y, t ) => [ [ - w * 0.9, y + t, z0 ], [ w * 0.9, y + t, z0 ] ], [ 0, 1, 0 ] ); strip( ( z0, w, y ) => [ [ w, y, z0 ], [ - w, y, z0 ] ], [ 0, - 1, 0 ] );
	strip( ( z0, w, y, t ) => [ [ w * 0.9, y + t, z0 ], [ w, y, z0 ] ], [ 1, 0.2, 0 ] ); strip( ( z0, w, y, t ) => [ [ - w, y, z0 ], [ - w * 0.9, y + t, z0 ] ], [ - 1, 0.2, 0 ] );
	const km2 = M( { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide } ); { const v = uv().y, h = uv().x, dia = fract( v.mul( 7 ).add( h.mul( 0.35 ) ) ), dust = smoothstep( 0.52, 0.86, N( vec2( h.mul( 0.25 ), v.mul( 2.2 ) ) ).a );
		const top = mix( mix( SUIT.b, SUIT.c, step( 0.62, v ).mul( step( dia, 0.45 ) ).mul( step( v, 0.84 ) ) ), SUIT.a, step( v, 0.30 ) ); km2.colorNode = mix( select( normalGeometry.y.greaterThan( 0.9 ), top, vec3( 0.05 ) ), vec3( 0.9, 0.92, 0.96 ), dust.mul( step( 0.5, normalGeometry.y ) ).mul( 0.6 ) ); km2.roughnessNode = mix( float( 0.2 ), float( 0.8 ), dust ); }
	const skiG = sg.build();
	riderParts.feet = [ 0, 1 ].map( () => {
		const g = new THREE.Group(); rider.add( g ); mesh( skiG, km2, g ); const box = ( m, w, h, d, y, z0 ) => { const e = mesh( new THREE.BoxGeometry( w, h, d ), m, g ); e.position.set( 0, y, z0 ); };
		box( black, 0.064, 0.018, 0.50, 0.022, - 0.02 ); box( red, 0.066, 0.048, 0.075, 0.052, - 0.245 ); box( metal, 0.05, 0.018, 0.05, 0.082, - 0.235 ); box( red, 0.060, 0.062, 0.095, 0.058, 0.185 ); box( black, 0.046, 0.022, 0.06, 0.098, 0.17 );
		const b = new THREE.Group(); b.position.y = 0.012; g.add( b ); mesh( bootG, bm, b ); for ( const y of [ 0.105, 0.165, 0.225, 0.268 ] ) { const k = mesh( new THREE.BoxGeometry( 0.050, 0.013, 0.014 ), metal, b ); k.position.set( 0.03, y, - 0.058 - ( y - 0.1 ) * 0.22 ); k.rotation.y = - 0.7; } return g;
	} );
	rider.traverse( o => { if ( o.isMesh ) { o.userData.look = ownLook; o.material.maskNode = solid; o.castShadow = false; o.receiveShadow = true; o.layers.enable( 1 ); o.frustumCulled = false; o.material.mrtNode = mrt( { output: vec4( squeeze( output.rgb.max( 0 ) ), 0 ) } ); } } );
	riderParts.strap.scale.set( 0.94, 1, 1.07 ); scene.add( rider );
}

function applyPose( P, parts = riderParts ) {
	BONES.forEach( ( [ , a, b, x ], i ) => { const o = parts.bones[ i ]; o.position.copy( a( P ) ); frameQuat( o.quaternion, b( P ).clone().sub( a( P ) ), x( P ) ); } );
	const q = parts.head; q.position.copy( P.head ); const x = P.chestX.clone().lerp( V3( 1, 0, 0 ), 0.6 ), up = P.headUp.clone().add( V3( 0, 0, 0.36 ) ); frameQuat( q.quaternion, up, x );
	[ [ P.footL, 0 ], [ P.footR, 1 ] ].forEach( ( [ f, i ] ) => { const g = parts.feet[ i ]; g.position.copy( f ); g.rotation.set( 0, 0, - P.edge ); } );
	[ [ P.elL, P.handL, - 1 ], [ P.elR, P.handR, 1 ] ].forEach( ( [ e, h, sd ], i ) => {
		const d = h.clone().sub( e ).normalize(), g = parts.hands[ i ]; g.position.copy( h ).addScaledVector( d, 0.055 ); frameQuat( g.quaternion, d, P.chestX );
		const pl = parts.poles[ i ], dir = V3( sd * lerp( 0.20, 0.10, P.tuck ), lerp( - 0.62, - 0.02, P.tuck ), lerp( 0.72, 1, P.tuck ) ); dir.applyAxisAngle( V3( 0, 0, 1 ), - P.leanV * 0.35 );
		pl.position.copy( g.position ); frameQuat( pl.quaternion, dir.negate(), P.chestX );
	} );
}
