// ---------- Zuschauer: Menschen aus weichen Koerperformen, in vier Feinheiten, jubelnd ----------
// Blick nach -z, Fuesse bei y = 0. arm: Hand rechts/links [seitlich, hoch, nach vorn]
const FAN_POSES = [
	{ r: [ 0.24, 0.98, 0.16 ], l: [ 0.24, 0.98, 0.16 ], long: 0, wide: 1 }, // Haende in den Taschen
	{ r: [ 0.045, 1.33, 0.34 ], l: [ 0.045, 1.30, 0.34 ], long: 1, wide: 0.9 }, // klatscht
	{ r: [ 0.36, 1.93, 0.10 ], l: [ 0.34, 1.90, 0.12 ], long: 0, wide: 1.05 }, // beide Arme hoch
	{ r: [ 0.30, 1.86, 0.14 ], l: [ 0.26, 0.96, 0.10 ], long: 1, wide: 0.92 }, // ein Arm hoch, mit Fahne
	{ r: [ 0.10, 1.50, 0.26 ], l: [ 0.25, 1.00, 0.14 ], long: 0, wide: 1 }, // ruft, Hand am Mund
	{ r: [ 0.10, 1.24, 0.27 ], l: [ 0.11, 1.18, 0.25 ], long: 1, wide: 0.88 } // Arme vor dem Koerper
];
const fanCrowd = [], fanSets = []; let fanAt = 1e9, fanShade = null, fanWarm = true; // fanWarm: beim Laden jede Stufe einmal zeichnen, damit nichts erst im Rennen uebersetzt wird

function fanShape( pose ) {
	const C = capsule, w = pose.wide, arms = [ [ 1, pose.r ], [ - 1, pose.l ] ].map( ( [ sd, h ] ) => { const sh = V3( sd * 0.185 * w, 1.405, 0.01 ), ha = V3( sd * h[ 0 ], h[ 1 ], - h[ 2 ] ), el = twoBone( sh, ha, 0.29, 0.27, V3( sd * 0.8, - 0.7, 0.55 ) ), d = ha.clone().sub( el ).normalize(); return { sh, el, ha, tip: ha.clone().addScaledVector( d, 0.075 ), wr: ha.clone().addScaledVector( d, - 0.05 ), th: ha.clone().add( V3( - sd * 0.035, 0.03, - 0.025 ) ) }; } );
	const v = V3, legs = [ 1, - 1 ].map( sd => ( { hp: v( sd * 0.088, 0.90, 0 ), kn: v( sd * 0.105, 0.50, - 0.025 ), an: v( sd * 0.112, 0.16, 0.012 ), he: v( sd * 0.114, 0.062, 0.045 ), to: v( sd * 0.135, 0.056, - 0.135 ), sole: v( sd * 0.112, 0.26, 0.012 ) } ) );
	const A = [ v( - 0.075 * w, 0.90, 0 ), v( 0.075 * w, 0.90, 0 ), v( - 0.06 * w, 1.10, 0 ), v( 0.06 * w, 1.10, 0 ), v( - 0.10 * w, 1.30, 0 ), v( 0.10 * w, 1.30, 0 ), v( 0, 1.40, 0.01 ), v( 0, 1.515, - 0.004 ), v( 0, 1.43, 0.085 ), v( 0, 1.50, 0.075 ) ];
	const head = [ v( 0, 1.675, 0.012 ), v( 0, 1.600, - 0.022 ), v( 0, 1.648, - 0.092 ), v( 0, 1.618, - 0.110 ), v( 0, 1.566, - 0.060 ), v( 0.082, 1.628, 0.008 ), v( 0.036, 1.612, - 0.062 ), v( 0, 1.50, 0.0 ), v( 0, 1.60, 0 ), v( 0, 1.688, 0.012 ), v( 0, 1.812, 0.016 ), v( 0.062, 1.60, 0.035 ), v( 0.085, 1.42, 0.03 ), v( 0, 1.62, 0.035 ), v( 0, 1.43, 0.085 ) ], m = V3();
	return {
		// Gruppen: Jacke, Hose, Handschuhe und Stiefel
		jacket( p ) {
			let d = smin( C( p, A[ 0 ], A[ 1 ], 0.118 * w, 0.118 * w ), C( p, A[ 2 ], A[ 3 ], 0.120 * w, 0.120 * w ), 0.10 ); d = smin( d, C( p, A[ 4 ], A[ 5 ], 0.116, 0.116 ), 0.10 ); d = smin( d, C( p, arms[ 0 ].sh, arms[ 1 ].sh, 0.074, 0.074 ), 0.07 ); d = smin( d, C( p, A[ 6 ], A[ 7 ], 0.092, 0.080 ), 0.04 ); d = smin( d, C( p, A[ 8 ], A[ 9 ], 0.060, 0.050 ), 0.05 ); // Kragen, Kapuze im Nacken
			for ( const a of arms ) { let q = smin( C( p, a.sh, a.el, 0.072, 0.060 ), C( p, a.el, a.wr, 0.060, 0.050 ), 0.03 ); d = smin( d, q, 0.04 ); }
			return Math.max( d, 0.80 - p.y );
		},
		pants( p ) { let d = 9; for ( const l of legs ) d = Math.min( d, smin( C( p, l.hp, l.kn, 0.098, 0.074 ), C( p, l.kn, l.an, 0.074, 0.072 ), 0.04 ) ); return d; },
		dark( p ) { let d = 9; for ( const l of legs ) d = Math.min( d, smin( C( p, l.he, l.to, 0.060, 0.054 ), C( p, l.he, l.sole, 0.064, 0.070 ), 0.04 ) ); d = Math.max( d, 0.004 - p.y ); for ( const a of arms ) d = Math.min( d, smin( C( p, a.ha, a.tip, 0.046, 0.036 ), C( p, a.wr, a.th, 0.030, 0.021 ), 0.02 ) ); return d; },
		skin( p ) { m.set( Math.abs( p.x ), p.y, p.z ); let d = C( m, head[ 0 ], head[ 1 ], 0.089, 0.066 ); d = smin( d, C( m, head[ 4 ], head[ 4 ], 0.028, 0.028 ), 0.05 ); d = smin( d, C( m, head[ 6 ], head[ 6 ], 0.030, 0.030 ), 0.03 ); d = smin( d, C( m, head[ 2 ], head[ 3 ], 0.009, 0.0145 ), 0.022 ); d = smin( d, C( m, head[ 5 ], head[ 5 ], 0.021, 0.021 ), 0.012 ); d += 0.007 * Math.exp( - ( ( ( m.x - 0.033 ) / 0.018 ) ** 2 ) - ( ( p.y - 1.642 ) / 0.015 ) ** 2 ) * ( p.z < 0 ? 1 : 0 ); return Math.min( d, C( p, head[ 7 ], head[ 8 ], 0.060, 0.055 ) ); },
		hat( p ) { const cut = 1.672 - p.y - ( p.z + 0.02 ) * 0.28, r = C( p, head[ 9 ], head[ 9 ], 0.103, 0.103 ) + 0.10 * Math.max( 0, p.y - 1.70 ) * - 0.12, cuff = Math.abs( cut + 0.022 ) - 0.022; return Math.min( Math.max( r, cut ), Math.max( r - 0.011, cuff ) ); },
		pom( p ) { return C( p, head[ 10 ], head[ 10 ], 0.036, 0.036 ); },
		hair( p ) { m.set( Math.abs( p.x ), p.y, p.z ); const top = p.y - 1.69 + ( p.z + 0.02 ) * 0.28; let d = Math.max( C( m, head[ 13 ], head[ 13 ], 0.090, 0.090 ), - p.z - 0.0 + 0.004 ); if ( pose.long ) d = smin( d, smin( C( m, head[ 11 ], head[ 12 ], 0.040, 0.030 ), C( m, head[ 13 ], head[ 14 ], 0.082, 0.058 ), 0.04 ), 0.03 ); return Math.max( d, top ); },
		arms, hand: arms[ 0 ].ha
	};
}
// Eine Figur: Koerper grob, Kopf fein. Zonen je Ecke statt Texturen
function fanGeometry( pose, st, sh, fat = 0 ) {
	const F = fanShape( pose ), K = [ 'jacket', 'pants', 'hat', 'skin', 'dark', 'hair', 'pom' ], body = p => Math.min( F.jacket( p ), F.pants( p ), F.dark( p ) ) - fat, top = p => Math.min( F.skin( p ), F.hat( p ), F.pom( p ), F.hair( p ) ) - fat * 0.5;
	const parts = [ meshSDF( body, V3( - 0.62 - st, - 2 * st, - 0.46 - st ), V3( 0.62 + 2 * st, 2.06 + 2 * st, 0.24 + 2 * st ), st ), meshSDF( top, V3( - 0.14 - 1.5 * sh, 1.40 - sh, - 0.16 - sh ), V3( 0.14 + 2 * sh, 1.86 + 2 * sh, 0.18 + 2 * sh ), sh ) ], pos = [], nor = [], a = [], b = [], idx = [], p = V3(); let o = 0;
	parts.forEach( ( g, part ) => { const P = g.attributes.position, Q = g.attributes.normal; for ( let i = 0; i < P.count; i ++ ) {
		p.fromBufferAttribute( P, i ); pos.push( p.x, p.y, p.z ); nor.push( Q.getX( i ), Q.getY( i ), Q.getZ( i ) ); let z = 0, m = 9; K.forEach( ( k, n ) => { if ( ( n === 2 || n === 3 || n > 4 ) !== ( part === 1 ) ) return; const d = F[ k ]( p ); if ( d < m ) { m = d; z = n; } } );
		const arm = part ? 0 : Math.max( ...F.arms.map( q => sstep( 0.10, 0.02, Math.min( capsule( p, q.el, q.tip, 0.05, 0.04 ), capsule( p, q.th, q.th, 0.02, 0.02 ) ) ) * 1 + 0.45 * sstep( 0.10, 0.02, capsule( p, q.sh, q.el, 0.06, 0.06 ) ) * clampN( p.clone().sub( q.sh ).length() / 0.29, 0, 1 ) ) );
		a.push( ...[ 0, 1, 2, 3 ].map( n => z === n ? 1 : 0 ) ); b.push( z === 4 ? 1 : 0, z === 5 ? 1 : 0, z === 6 ? 1 : 0, Math.min( 1, arm ) * Math.sign( p.x || 1 ) );
	} for ( const i of g.index.array ) idx.push( i + o ); o += P.count; } );
	return { pos: new THREE.Float32BufferAttribute( pos, 3 ), nor: new THREE.Float32BufferAttribute( nor, 3 ), a: new THREE.Float32BufferAttribute( a, 4 ), b: new THREE.Float32BufferAttribute( b, 4 ), idx: new THREE.BufferAttribute( new Uint16Array( idx ), 1 ), hand: F.hand };
}
function fanMaterial( fine ) {
	const m = new THREE.MeshStandardNodeMaterial( { roughness: 0.8 } ), iP = attribute( 'iP', 'vec4' ), iQ = attribute( 'iQ', 'vec4' ), iJ = attribute( 'iJ', 'vec4' ), iH = attribute( 'iH', 'vec4' ), A = attribute( 'aA', 'vec4' ), B = attribute( 'aB', 'vec4' ), t = U.time.mul( iQ.z.mul( 2.2 ).add( 5.2 ) ).add( iQ.y.mul( TAU ) ), joy = iQ.z;
	// Huepfen, Wiegen und Armbewegung; Fuesse bleiben am Boden
	const g = positionGeometry, h = g.y.div( 1.8 ), sway = sin( t.mul( 0.43 ) ).mul( 0.030 ).mul( h ), arm = abs( B.w ), wave = sin( t.add( B.w.mul( 0.7 ) ) ), up = abs( sin( t.mul( 0.5 ) ) ).mul( joy ).mul( 0.06 );
	const q = g.add( vec3( sway.add( wave.mul( arm ).mul( joy.mul( 0.085 ).add( 0.012 ) ).mul( sign( B.w ) ) ), up.add( cos( t ).mul( arm ).mul( joy ).mul( 0.05 ) ).sub( B.z.mul( step( 0.55, iQ.y ) ).mul( 0.065 ) ), wave.mul( arm ).mul( joy ).mul( 0.03 ) ) ).mul( iQ.x );
	const c = cos( iP.w ), s = sin( iP.w ), turn = v => vec3( v.x.mul( c ).add( v.z.mul( s ) ), v.y, v.z.mul( c ).sub( v.x.mul( s ) ) ); m.positionNode = turn( q ).add( iP.xyz );
	const n = varying( turn( normalGeometry ) ), r = varying( g ), rn = varying( normalGeometry ), a = varying( A ), b = varying( B ), jk = varying( iJ ), ht = varying( iH ), id = varying( iQ.y ), k = varying( iQ.w );
	const jacket = jk.rgb, two = step( 0.5, fract( id.mul( 7 ) ) ), yoke = smoothstep( 1.245, 1.255, r.y ).mul( two ).mul( step( r.y, 1.70 ) ), zip = smoothstep( 0.010, 0.006, abs( r.x ) ).mul( step( rn.z, - 0.3 ) ).mul( step( 0.82, r.y ) );
	const skin = mix( mix( vec3( 0.80, 0.50, 0.37 ), vec3( 0.62, 0.34, 0.22 ), smoothstep( 0.45, 0.80, k ) ), vec3( 0.16, 0.075, 0.042 ), smoothstep( 0.82, 0.95, k ) );
	let face = skin;
	if ( fine ) {
		const x = abs( r.x ), front = step( r.z, - 0.03 ), el = ( cx, cy, w, h ) => length( vec2( x.sub( cx ).div( w ), r.y.sub( cy ).div( h ) ) ), lids = el( 0.033, 1.641, 0.0165, 0.0078 );
		face = mix( face, face.mul( vec3( 1.18, 0.72, 0.70 ) ), smoothstep( 1.3, 0.2, el( 0.046, 1.612, 0.028, 0.022 ) ).mul( 0.65 ).add( smoothstep( 1.3, 0.2, el( 0, 1.616, 0.018, 0.014 ) ).mul( 0.5 ) ).min( 1 ) ); // rote Wangen und Nase von der Kaelte
		face = mix( face, skin.mul( 0.55 ), smoothstep( 1.5, 0.9, lids ).mul( front ) ); face = mix( face, vec3( 0.75 ), smoothstep( 1.0, 0.8, lids ).mul( front ) ); face = mix( face, vec3( 0.045, 0.030, 0.022 ), smoothstep( 1.0, 0.75, el( 0.033, 1.641, 0.0075, 0.0085 ) ).mul( front ) );
		face = mix( face, vec3( 0.07, 0.045, 0.03 ), smoothstep( 1.1, 0.7, el( 0.034, 1.659, 0.021, 0.0042 ) ).mul( front ).mul( 0.85 ) );
		const open = step( 0.45, k.mul( 13 ).fract() ), mouth = el( 0, x.mul( x ).mul( 11 ).add( 1.5785 ), 0.025, mix( float( 0.0065 ), 0.0125, open ) ); face = mix( face, skin.mul( vec3( 0.85, 0.42, 0.40 ) ), smoothstep( 1.25, 1.0, mouth ).mul( front ) ); face = mix( face, mix( skin.mul( vec3( 0.5, 0.2, 0.2 ) ), vec3( 0.8, 0.78, 0.74 ), step( 1.584, r.y ).mul( open ) ), smoothstep( 0.85, 0.7, mouth ).mul( front ).mul( open ) );
	}
	const shades = step( 0.62, fract( id.mul( 13 ) ) ), lens = smoothstep( 0.0275, 0.0245, abs( r.y.sub( 1.643 ) ).add( abs( r.x ).sub( 0.033 ).abs().mul( 0.25 ) ) ).mul( smoothstep( - 0.012, - 0.022, r.z ) ).mul( shades ).mul( a.w ); face = mix( face, vec3( 0.018, 0.02, 0.026 ), lens );
	const around = atan( r.x, r.z.sub( 0.012 ) ), knit = fine ? sin( around.mul( 46 ) ).mul( 0.16 ).add( sin( r.y.mul( 420 ) ).mul( 0.07 ) ).add( 0.80 ) : float( 0.80 ), ring = step( 1.70, r.y ).mul( step( r.y, 1.722 ) ).mul( step( 0.4, fract( id.mul( 5 ) ) ) ), hat = mix( ht.rgb, vec3( 0.85 ), ring ).mul( knit ), hair = mix( mix( vec3( 0.035, 0.022, 0.015 ), vec3( 0.16, 0.085, 0.04 ), fract( id.mul( 3 ) ) ), vec3( 0.42, 0.28, 0.13 ), step( 0.75, fract( id.mul( 11 ) ) ) ).mul( step( 0.8, k ).oneMinus().mul( 0.7 ).add( 0.3 ) );
	const coat = mix( mix( jacket, mix( vec3( 0.03 ), vec3( 0.75 ), step( 0.6, fract( id.mul( 17 ) ) ) ), yoke ), vec3( 0.04 ), zip.mul( 0.8 ) ), pants = vec3( jk.w ).mul( vec3( 0.9, 0.95, 1.1 ) ), pomC = mix( ht.rgb, vec3( 0.85 ), 0.6 ), sum = a.x.add( a.y ).add( a.z ).add( a.w ).add( b.x ).add( b.y ).add( b.z ).max( 0.01 );
	const ao = smoothstep( - 0.9, 0.35, rn.y ).mul( 0.35 ).add( 0.65 ).mul( smoothstep( - 0.1, 0.8, r.y ).mul( 0.35 ).add( 0.65 ) );
	m.colorNode = coat.mul( a.x ).add( pants.mul( a.y ) ).add( hat.mul( a.z ) ).add( face.mul( a.w ) ).add( vec3( 0.022, 0.022, 0.026 ).mul( b.x ) ).add( hair.mul( b.y ) ).add( pomC.mul( b.z ) ).div( sum ).mul( ao );
	// Steppjacke, Falten, Strick
	const quilt = step( 0.45, fract( id.mul( 19 ) ) ), rib = sin( r.y.mul( 62 ) ), cloth = N( vec2( r.x.add( r.z ).mul( 1.7 ).add( id ), r.y.mul( 2.1 ) ) ), fuzz = N( r.xy.mul( 11 ).add( r.z ) );
	const bumpN = vec3( cloth.r.sub( 0.498 ), rib.mul( 0.30 ).mul( quilt ).add( cloth.g.sub( 0.498 ) ), cloth.r.sub( 0.498 ) ).mul( a.x.mul( 0.9 ).add( a.y.mul( 0.7 ) ) ).add( vec3( fuzz.rg.sub( 0.498 ), 0 ).mul( b.z.mul( 1.6 ).add( b.y.mul( 0.9 ) ).add( a.z.mul( 1.1 ) ) ) );
	m.normalNode = normalize( cameraViewMatrix.mul( vec4( normalize( normalize( n ).add( bumpN ) ), 0 ) ).xyz ); m.envMapIntensity = 0.85; m.roughnessNode = mix( mix( float( 0.97 ), mix( float( 0.8 ), 0.45, quilt ), a.x ), 0.12, lens ); return m;
}
// Orte [x, y, z, Drehung, Haltung]. Farben und Groesse wuerfelt der Platz aus
function addFans( list, seed = 7 ) {
	const R = makeRandom( seed ), lc = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; }, pick = l => l[ R() * l.length | 0 ], coats = [ '#b3161d', '#a31422', '#1a3f8f', '#15294f', '#1d1f24', '#26282d', '#e2e4e6', '#c9a227', '#2f5d43', '#d8612a', '#5b2a55', '#3f7ea6', '#6e6a62', '#8d1f3a', '#0f6a72', '#54443a' ].map( lc ), hats = [ '#b3161d', '#e6e6e6', '#1b1d22', '#1a3f8f', '#8d1f3a', '#c9a227', '#3b3d42', '#2f5d43', '#d8612a', '#7d8fa1' ].map( lc );
	for ( const [ x, y, z, yaw, pose, row = 0 ] of list ) fanCrowd.push( { s: - z, x, pose, row, P: [ x, y, z, yaw ], Q: [ 0.90 + R() * 0.15, R(), pose === 0 ? R() * 0.15 : pose === 5 ? 0.25 : 0.5 + R() * 0.5, R() ], J: [ ...pick( coats ), pick( [ 0.02, 0.03, 0.05, 0.10, 0.22 ] ) ], H: [ ...pick( hats ), 1 ] } );
	const steps = [ [ 0.052, 0.022, 0 ], [ 0.088, 0.042, 0.004 ], [ 0.115, 0.075, 0.022 ], [ 0.15, 0.115, 0.042 ] ], mats = [ fanMaterial( true ), fanMaterial( false ) ];
	mats.push( mats[ 1 ], mats[ 1 ] ); const shadow = mats[ 1 ].clone(); shadow.positionNode = mats[ 1 ].positionNode; shadow.colorWrite = shadow.depthWrite = false;
	const build = ( geo, n, mat ) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.idx; g.setAttribute( 'position', geo.pos ); g.setAttribute( 'normal', geo.nor ); g.setAttribute( 'aA', geo.a ); g.setAttribute( 'aB', geo.b ); const at = {}; for ( const k of 'PQJH' ) { at[ k ] = new THREE.InstancedBufferAttribute( new Float32Array( n * 4 ), 4 ); at[ k ].setUsage( THREE.DynamicDrawUsage ); g.setAttribute( 'i' + k, at[ k ] ); } const e = new THREE.Mesh( g, mat ); e.frustumCulled = false; scene.add( e ); return { e, g, at, n: 0 }; };
	fanShade = new THREE.Group(); scene.add( fanShade );
	FAN_POSES.forEach( ( pose, i ) => { const mine = fanCrowd.filter( f => f.pose === i ), n = Math.max( 1, mine.length ); steps.forEach( ( [ a, b, fat ], l ) => { const geo = fanGeometry( pose, a, b, fat ); pose.hand = V3( geo.hand.x, geo.hand.y, geo.hand.z ); ( fanSets[ i ] ??= [] )[ l ] = build( geo, n, mats[ l ] ); fanSets[ i ][ l ].e.receiveShadow = true;
		if ( l === 3 ) { const q = build( geo, n, shadow ); mine.forEach( f => putFan( q, f ) ); q.g.instanceCount = q.n; q.e.castShadow = true; fanShade.add( q.e ); } } ); } );
	stepFans( RUN0 );
}
const putFan = ( q, f ) => { for ( const k of 'PQJH' ) q.at[ k ].array.set( f[ k ], q.n * 4 ); q.n ++; };
// Feinheit nach Entfernung, alle paar Meter neu verteilt. Wer hinter der Kamera steht, wird nicht gezeichnet
function stepFans( s ) {
	if ( ! fanSets.length || Math.abs( s - fanAt ) < 2.5 ) return; fanAt = s;
	for ( const l of fanSets ) for ( const q of l ) q.n = 0;
	const near = MOBILE ? [ 15, 42, 110, 260 ] : [ 20, 55, 130, 320 ]; // hintere Reihen sind verdeckt und brauchen weniger
	for ( const f of fanCrowd ) { const d = f.s - s, e = d * ( 1 + f.row * 0.5 ) + f.row * 4; if ( d < - 9 || d > near[ 3 ] ) continue; putFan( fanSets[ f.pose ][ e < near[ 0 ] && f.row < 2 ? 0 : e < near[ 1 ] ? 1 : e < near[ 2 ] ? 2 : 3 ], f ); }
	for ( const l of fanSets ) for ( const q of l ) { q.g.instanceCount = q.n || ( fanWarm ? 1 : 0 ); q.e.visible = fanWarm || q.n > 0; for ( const k of 'PQJH' ) q.at[ k ].needsUpdate = true; }
}
// Fahnen an Stangen, wehen im Wind. Farben der Laender, von Hand gezeichnet
function addFlags( list ) {
	if ( ! list.length ) return; const [ c, g ] = canvas( 1024, 512 ), bars = ( i, cols, vert ) => { const x = i % 4 * 256, y = ( i >> 2 ) * 256; cols.forEach( ( k, n ) => { g.fillStyle = k; vert ? g.fillRect( x + n * 256 / cols.length, y, 256 / cols.length + 1, 256 ) : g.fillRect( x, y + n * 256 / cols.length, 256, 256 / cols.length + 1 ); } ); }, cross = ( i, bg, a, b ) => { const x = i % 4 * 256, y = ( i >> 2 ) * 256; g.fillStyle = bg; g.fillRect( x, y, 256, 256 ); for ( const [ k, w ] of [ [ a, 64 ], [ b, 32 ] ] ) { g.fillStyle = k; g.fillRect( x + 88 - w / 2, y, w * 0.7, 256 ); g.fillRect( x, y + 128 - w / 2, 256, w ); } };
	bars( 0, [ '#c8102e', '#ffffff', '#c8102e' ] ); bars( 1, [ '#16181c', '#c8102e', '#f2b705' ] ); bars( 2, [ '#00843d', '#ffffff', '#c8102e' ], true ); bars( 3, [ '#12307d', '#ffffff', '#d21034' ], true ); bars( 4, [ '#c8102e', '#ffffff', '#c8102e' ] ); cross( 5, '#ba0c2f', '#ffffff', '#00205b' ); cross( 6, '#0a5189', '#f2b705', '#f2b705' ); g.fillStyle = '#d52b1e'; g.fillRect( 768, 256, 256, 256 ); g.fillStyle = '#fff'; g.fillRect( 872, 304, 48, 160 ); g.fillRect( 816, 360, 160, 48 );
	const tex = new THREE.CanvasTexture( c ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
	const cloth = new THREE.PlaneGeometry( 1.25, 0.82, 12, 5 ).translate( 0.625, 0, 0 ), pole = new THREE.CylinderGeometry( 0.011, 0.014, 2.3, 6 ), make = ( geo, mat ) => { const q = new THREE.InstancedBufferGeometry(); q.index = geo.index; for ( const k of [ 'position', 'normal', 'uv' ] ) q.setAttribute( k, geo.attributes[ k ] ); q.setAttribute( 'iP', new THREE.InstancedBufferAttribute( new Float32Array( list.flatMap( f => f.P ) ), 4 ) ); q.setAttribute( 'iF', new THREE.InstancedBufferAttribute( new Float32Array( list.flatMap( f => [ f.flag, f.Q[ 1 ], f.Q[ 2 ], f.Q[ 0 ] ] ) ), 4 ) ); q.instanceCount = list.length; const e = new THREE.Mesh( q, mat ); e.frustumCulled = false; e.castShadow = e.receiveShadow = true; scene.add( e ); };
	const H = FAN_POSES[ 3 ].hand, place = ( v, m ) => { const iP = attribute( 'iP', 'vec4' ), iF = attribute( 'iF', 'vec4' ), t = U.time.mul( iF.z.mul( 2.2 ).add( 5.2 ) ).add( iF.y.mul( TAU ) ), tilt = sin( t.mul( 0.5 ) ).mul( 0.22 ), q = vec3( v.x.mul( cos( tilt ) ).sub( v.y.mul( sin( tilt ) ) ), v.y.mul( cos( tilt ) ).add( v.x.mul( sin( tilt ) ) ), v.z ).add( vec3( H.x, H.y, H.z ) ).mul( iF.w ), c = cos( iP.w ), s = sin( iP.w ); m.positionNode = vec3( q.x.mul( c ).add( q.z.mul( s ) ), q.y, q.z.mul( c ).sub( q.x.mul( s ) ) ).add( iP.xyz ); return iF; };
	const cm = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, roughness: 0.75 } ), g0 = positionGeometry, fl = attribute( 'iF', 'vec4' ), ph = U.time.mul( 8 ).add( fl.y.mul( TAU ) ).sub( g0.x.mul( 6.5 ) ), amp = g0.x.mul( 0.11 ); place( vec3( g0.x, g0.y.add( 1.15 ).sub( g0.x.mul( g0.x ).mul( 0.10 ) ).add( cos( ph.mul( 0.7 ) ).mul( amp ).mul( 0.35 ) ), sin( ph ).mul( amp ) ), cm );
	const fi = varying( fl.x ), i = floor( fi.add( 0.5 ) ), col = texture( tex, vec2( uv().x.mul( 0.98 ).add( 0.01 ).add( i.mod( 4 ) ).div( 4 ), uv().y.mul( 0.98 ).add( 0.01 ).add( floor( i.div( 4 ) ).oneMinus() ).div( 2 ) ) ).rgb; cm.colorNode = col.mul( varying( cos( ph ) ).mul( 0.16 ).add( 0.84 ) ); cm.emissiveNode = col.mul( 0.10 );
	const pm = new THREE.MeshStandardNodeMaterial( { roughness: 0.5 } ); pm.colorNode = vec3( 0.55 ); place( g0.add( vec3( 0, 0.55, 0 ) ), pm ); make( cloth, cm ); make( pole, pm );
}
// Platz und Haltung eines Fans: Blick zur Piste, etwas bergauf, den Fahrern entgegen
const fanSpot = ( R, s, u, row ) => { const q = R(), sd = Math.sign( u ); return [ centerX( s ) + u, groundAt( s, u ) - 0.03, - s, sd * ( Math.PI / 2 + 0.45 + ( R() - 0.5 ) * 0.7 ), q < 0.17 ? 0 : q < 0.40 ? 1 : q < 0.62 ? 2 : q < 0.72 ? 3 : q < 0.83 ? 4 : 5, row ]; };
const fanFlags = () => fanCrowd.filter( f => f.pose === 3 ).map( ( f, i ) => ( { ...f, flag: i * 5 % 8 } ) );
