// ---------- Geometrie-Helfer ----------
class Builder {
	constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
	vert( p, n, t, c = [ 1, 1, 1 ] ) { this.p.push( ...p ); this.n.push( ...n ); this.t.push( ...t ); this.c.push( ...c ); return this.p.length / 3 - 1; }
	quad( a, b, c, d ) { this.i.push( a, b, c, b, d, c ); }
	build() {
		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.p, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( this.n, 3 ) );
		g.setAttribute( 'uv', new THREE.Float32BufferAttribute( this.t, 2 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( this.c, 3 ) ); g.setIndex( this.i ); return g;
	}
}
const scene = new THREE.Scene();

// ---------- Fichtenzweig mit Schnee (Farbe und Alpha getrennt gezeichnet) ----------
function makeBranchTexture() {
	const W = 256, H = 256, [ cc, col ] = canvas( W, H ), [ ca, alp ] = canvas( W, H ), R = makeRandom( 11 );
	col.fillStyle = '#16221a'; col.fillRect( 0, 0, W, H );
	const line = ( x0, y0, x1, y1, w, c ) => { for ( const [ g, s ] of [ [ col, c ], [ alp, '#fff' ] ] ) { g.strokeStyle = s; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo( x0, y0 ); g.lineTo( x1, y1 ); g.stroke(); } };
	const greens = [ '#16261b', '#1d3322', '#27422b', '#122019', '#314b30' ];
	// Stamm des Zweigs laeuft von unten (Ansatz) nach oben (Spitze)
	const twig = ( x, y, a, len ) => {
		line( x, y, x + Math.cos( a ) * len, y - Math.sin( a ) * len, 2.4, '#2b2018' );
		for ( let t = 0; t < len; t += 2.1 ) for ( const sd of [ - 1, 1 ] ) {
			const px = x + Math.cos( a ) * t, py = y - Math.sin( a ) * t, b = a + sd * ( 0.75 + R() * 0.35 ), l = 8 + R() * 7;
			line( px, py, px + Math.cos( b ) * l, py - Math.sin( b ) * l, 1.9, greens[ R() * 5 | 0 ] );
		}
	};
	const ends = [];
	for ( let t = 0.02; t < 0.97; t += 0.075 ) for ( const sd of [ - 1, 1 ] ) {
		const len = ( 1 - t * 0.82 ) * 100 * ( 0.75 + R() * 0.35 ), a = Math.PI / 2 - sd * ( 1.02 - t * 0.35 ), y = H - 6 - t * ( H - 26 );
		twig( 128, y, a, len ); ends.push( [ 128, y, a, len ] );
	}
	twig( 128, H - 4, Math.PI / 2, H - 22 );
	// Schneepolster liegen auf den Zweigen
	for ( const [ x, y, a, len ] of ends ) for ( let t = 6; t < len * 0.93; t += 6 ) {
		if ( R() < 0.14 ) continue;
		const px = x + Math.cos( a ) * t, py = y - Math.sin( a ) * t - 2, r = ( 9.5 - t / len * 4 ) * ( 0.7 + R() * 0.6 );
		const g = 214 + R() * 34 | 0; col.fillStyle = `rgb(${ g - 8 },${ g - 2 },${ Math.min( 255, g + 6 ) })`; alp.fillStyle = '#fff';
		for ( const c of [ col, alp ] ) { c.beginPath(); c.ellipse( px, py, r * 1.15, r * 0.72, - a, 0, TAU ); c.fill(); }
	}
	for ( let y = H - 8; y > 26; y -= 7 ) { const r = 5 + R() * 4; for ( const c of [ col, alp ] ) { c.fillStyle = c === col ? '#e6ecf6' : '#fff'; c.beginPath(); c.arc( 128 + R() * 6 - 3, y, r, 0, TAU ); c.fill(); } }
	const a = col.getImageData( 0, 0, W, H ), b = alp.getImageData( 0, 0, W, H ), d = new Uint8Array( W * H * 4 );
	for ( let y = 0; y < H; y ++ ) for ( let x = 0; x < W; x ++ ) { const s = ( ( H - 1 - y ) * W + x ) * 4, t = ( y * W + x ) * 4; d[ t ] = a.data[ s ]; d[ t + 1 ] = a.data[ s + 1 ]; d[ t + 2 ] = a.data[ s + 2 ]; d[ t + 3 ] = b.data[ s + 3 ]; }
	const tex = finishTexture( new THREE.DataTexture( d, W, H ), true ); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; return tex;
}

// Hoehe 1 (wird skaliert); rings/perRing steuern den Detailgrad
function spruceGeometry( seed, rings, perRing, seg ) {
	const b = new Builder(), R = makeRandom( seed );
	// Stamm
	for ( let j = 0; j <= 1; j ++ ) for ( let i = 0; i <= 5; i ++ ) { const a = i / 5 * TAU, r = j ? 0.003 : 0.017; b.vert( [ Math.cos( a ) * r, j * 0.97 - 0.03, Math.sin( a ) * r ], [ Math.cos( a ), 0, Math.sin( a ) ], [ 0.5, 0.012 ], [ 0.9, 0.8, 0.7 ] ); }
	for ( let i = 0; i < 5; i ++ ) b.quad( i, i + 1, i + 6, i + 7 );
	for ( let k = 0; k < rings; k ++ ) {
		const t = k / ( rings - 1 ), y = 0.09 + Math.pow( t, 0.92 ) * 0.885, L0 = 0.205 * Math.pow( 1 - t, 0.82 ) + 0.022, n = Math.max( 4, Math.round( perRing * ( 1 - t * 0.45 ) ) ), ph = R() * TAU;
		for ( let q = 0; q < n; q ++ ) {
			const a = ph + ( q + R() * 0.5 ) / n * TAU, L = L0 * ( 0.78 + R() * 0.42 ), w = Math.max( 0.022, L * 0.50 ), droop = lerp( 0.50, - 0.25, t ) + R() * 0.16, roof = 0.42 + R() * 0.2;
			const dx = Math.cos( a ), dz = Math.sin( a ), yy = y + ( R() - 0.5 ) * 0.02, rows = [];
			for ( let j = 0; j <= seg; j ++ ) {
				const f = j / seg, out = L * f * ( 1 - 0.10 * f ), dy = - L * droop * ( f + 0.55 * f * f ) + ( f > 0.7 ? L * 0.07 : 0 ), row = [];
				for ( let m = - 1; m <= 1; m ++ ) {
					const px = dx * out - dz * m * w, pz = dz * out + dx * m * w, py = yy + dy - Math.abs( m ) * w * roof;
					const nx = dx * 0.55 - dz * m * 0.5, nz = dz * 0.55 + dx * m * 0.5, l = Math.hypot( nx, 0.75, nz ), ao = ( 0.30 + 0.70 * f ) * ( 0.72 + 0.28 * t );
					row.push( b.vert( [ px, py, pz ], [ nx / l, 0.75 / l, nz / l ], [ 0.5 + m * 0.5, f ], [ ao, ao, ao ] ) );
				}
				rows.push( row );
			}
			for ( let j = 0; j < seg; j ++ ) for ( let m = 0; m < 2; m ++ ) b.quad( rows[ j ][ m ], rows[ j ][ m + 1 ], rows[ j + 1 ][ m ], rows[ j + 1 ][ m + 1 ] );
		}
	}
	return b.build();
}
// Ferne Baeume: gezackte Kegel
function farSpruceGeometry() {
	const b = new Builder();
	for ( let k = 0; k < 4; k ++ ) {
		const y0 = 0.05 + k * 0.215, y1 = Math.min( 1, y0 + 0.42 ), r = 0.185 * ( 1 - k * 0.235 ), c = b.vert( [ 0, y1, 0 ], [ 0, 1, 0 ], [ 0, 1 ], [ 1, 1, 1 ] ), ring = [];
		for ( let i = 0; i < 8; i ++ ) { const a = ( i + k * 0.5 ) / 8 * TAU, q = i % 2 ? 1 : 0.6; ring.push( b.vert( [ Math.cos( a ) * r * q, y0 + ( i % 2 ? 0 : 0.05 ), Math.sin( a ) * r * q ], [ Math.cos( a ) * 0.85, 0.5, Math.sin( a ) * 0.85 ], [ 0, 0 ], i % 2 ? [ 0.55, 0.55, 0.55 ] : [ 0, 0, 0 ] ) ); }
		for ( let i = 0; i < 8; i ++ ) b.i.push( c, ring[ ( i + 1 ) % 8 ], ring[ i ] );
	}
	return b.build();
}

const isClear = ( x, s, r ) => hutSpots.every( h => Math.hypot( x - h.x, s - h.s ) > r );
const hutSpots = [ { s: 420, u: - 32 }, { s: 445, u: - 41 }, { s: 1535, u: - 34 }, { s: 1566, u: 37 } ].map( h => ( { ...h, x: centerX( h.s ) + h.u } ) );

const treeGroups = []; let farForest = null;
function updateTreeLod( s ) {
	const k = MOBILE ? 1 : 1.7;
	for ( const g of treeGroups ) { const d = Math.max( 0, g.a - s, s - g.b ), l = d < 45 * k ? 0 : d < 150 * k ? 1 : 2; if ( l === g.on ) continue; g.lods[ g.on ].visible = false; g.lods[ l ].visible = true; g.on = l; }
}
function addTrees() {
	const R = makeRandom( 77 ), branch = makeBranchTexture();
	const mat = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, roughness: 0.85, alphaTest: 0.45 } );
	const t = texture( branch ), ao = attribute( 'color', 'vec3' ), dist = length( cameraPosition.sub( positionWorld ) );
	const snowy = smoothstep( 0.25, 0.6, t.g );
	mat.colorNode = vec4( t.rgb.mul( mix( ao.mul( 0.95 ), vec3( 1 ), snowy.mul( 0.55 ) ) ), t.a.mul( dist.mul( 0.012 ).add( 1 ) ) );
	mat.aoNode = ao.r;
	const back = pow( max( dot( normalize( positionWorld.sub( cameraPosition ) ), U.sun ), 0 ), 3 );
	mat.emissiveNode = mix( vec3( 0.05, 0.07, 0.02 ), vec3( 0.55, 0.40, 0.28 ), snowy ).mul( back ).mul( ao.r ).mul( 0.5 );
	// Normale nicht spiegeln: Zweige sollen von beiden Seiten gleich beleuchtet sein
	mat.normalNode = normalize( cameraViewMatrix.mul( vec4( normalize( normalWorld ).mul( select( frontFacing, 1, - 1 ) ), 0 ) ).xyz );

	const near = [ spruceGeometry( 5, 20, 7, 2 ), spruceGeometry( 8, 18, 7, 2 ) ], mid = spruceGeometry( 21, 14, 6, 1 );
	const low = spruceGeometry( 33, 8, 5, 1 ), buckets = new Map(), put = ( key, geo, M ) => { if ( ! buckets.has( key ) ) buckets.set( key, { geo, list: [] } ); buckets.get( key ).list.push( M ); };
	const q = new THREE.Quaternion(), E = new THREE.Euler();
	const mtx = ( x, y, s, h, w ) => new THREE.Matrix4().compose( new THREE.Vector3( x, y, - s ), q.setFromEuler( E.set( ( R() - 0.5 ) * 0.06, R() * TAU, ( R() - 0.5 ) * 0.06 ) ), new THREE.Vector3( h * w, h, h * w ) );
	const wells = [];
	for ( let i = 0; i < 10500; i ++ ) {
		const s = i < 5200 ? lerp( - 60, 775, R() ) : lerp( 775, S1 - 5, R() ), side = R() < 0.56 ? - 1 : 1, a = 3.5 + Math.pow( R(), 1.35 ) * 98, u = side * ( halfWidth( s ) + a ), x = centerX( s ) + u;
		let dens = sstep( 0.36, 0.60, fbm( x * 0.021 + ( side > 0 ? 60 : 0 ), s * 0.017, 2 ) );
		// rechts Luecken lassen, damit Abendsonne auf die Piste faellt
		if ( side > 0 ) dens = 0.10 + 0.9 * sstep( 0.30, 0.46, vnoise( s * 0.021, 3.3 ) );
		if ( R() > dens || ! isClear( x, s, 13 ) || a < 11 * gorge( s ) || ( Math.abs( s - RUN1 ) < 14 && a < 9 ) || ( MOBILE && a > 45 && i % 2 ) ) continue;
		const min2 = a < 45 ? 3.1 : 3.9;
		if ( wells.some( w => Math.abs( w[ 1 ] - s ) < min2 && Math.hypot( w[ 0 ] - x, w[ 1 ] - s ) < min2 ) ) continue;
		wells.push( [ x, s ] ); if ( a < 72 ) addObstacle( x, s, 0.42 );
		const h = 8 + R() * 11 + ( R() < 0.15 ? - 4 : 0 ), y = groundHeight( x, s ) - 0.35, chunk = Math.floor( ( s + 70 ) / 62 );
		if ( a < ( MOBILE ? 18 : 30 ) ) { const v = R() * 2 | 0; put( `n${ v }_${ chunk }`, near[ v ], mtx( x, y, s, h, 0.9 + R() * 0.35 ) ); } else put( `m_${ chunk }`, mid, mtx( x, y, s, h, 1 + R() * 0.35 ) );
	}
	// Tannen auf der Piste
	HAZARDS.filter( h => h.h ).forEach( ( h, i ) => { const x = centerX( h.s ) + h.u; put( `h${ i % 2 }_${ h.s > 1000 }`, near[ i % 2 ], mtx( x, groundHeight( x, h.s ) - 0.3, h.s, h.h, 1.25 ) ); } );
	for ( const { geo, list } of buckets.values() ) {
		// Jede Gruppe gibt es in bis zu drei Detailstufen, sichtbar ist immer nur eine
		const lods = ( geo === mid ? [ mid, mid, low ] : [ geo, mid, low ] ).map( ( g, l, all ) => {
			if ( l && g === all[ l - 1 ] ) return null;
			const im = new THREE.InstancedMesh( g, mat, list.length ); list.forEach( ( M, i ) => im.setMatrixAt( i, M ) );
			im.castShadow = im.receiveShadow = true; im.visible = ! l; im.computeBoundingSphere(); scene.add( im ); return im;
		} );
		lods[ 1 ] ??= lods[ 0 ]; let a = 1e9, b = - 1e9; for ( const M of list ) { a = Math.min( a, - M.elements[ 14 ] ); b = Math.max( b, - M.elements[ 14 ] ); } treeGroups.push( { lods, a, b, on: 0 } );
	}

	// Ferner Wald auf allen Bergflanken
	const fg = farSpruceGeometry(), fm = new THREE.MeshStandardNodeMaterial( { roughness: 0.95, side: THREE.DoubleSide } );
	const sn = attribute( 'color', 'vec3' ).r, vis = varying( attribute( 'aVis', 'float' ) ), speck = N( positionWorld.xy.add( positionWorld.z ).mul( 0.13 ) ).a;
	fm.colorNode = mix( vec3( 0.028, 0.045, 0.038 ), vec3( 0.62, 0.66, 0.74 ), smoothstep( 0.45, 0.9, sn.mul( 0.55 ).add( speck.mul( 0.55 ) ) ) );
	fm.receivedShadowNode = Fn( () => float( 0 ) ); fm.emissiveNode = fm.colorNode.mul( farGlow( normalize( normalWorld ), vis ) );
	const list = [], visA = [];
	for ( let i = 0; i < 75000 && list.length < ( MOBILE ? 6500 : 11000 ); i ++ ) {
		const s = lerp( - 250, 3300 + DL, Math.pow( R(), 0.85 ) ), wide = s > 1100 + DL ? 2400 : 1500, x = centerX( s ) + ( R() * 2 - 1 ) * wide, u = Math.abs( x - centerX( s ) );
		if ( u < 118 && s < S1 + 10 ) continue;
		if ( u < 22 && s < 900 + DL ) continue;
		const y = farHeight( x, s ), dens = forestAt( x, s );
		const e = 14, sl = Math.hypot( farHeight( x + e, s ) - farHeight( x - e, s ), farHeight( x, s + e ) - farHeight( x, s - e ) ) / ( 2 * e );
		if ( sl > 1.05 || R() > dens ) continue;
		const h = 14 + R() * 13; list.push( mtx( x, y - 1.5, s, h, 1.15 + R() * 0.5 ) ); visA.push( sunVisible( x, y + h * 0.5, s ) );
	}
	const gf = fg.clone(); gf.setAttribute( 'aVis', new THREE.InstancedBufferAttribute( new Float32Array( visA ), 1 ) );
	const im = new THREE.InstancedMesh( gf, fm, list.length ); list.forEach( ( M, i ) => im.setMatrixAt( i, M ) ); im.receiveShadow = true; im.frustumCulled = false; scene.add( im ); farForest = im;
}

// ---------- Felsen mit Schneehaube ----------
function addRocks() {
	const R = makeRandom( 5 ), mat = new THREE.MeshStandardNodeMaterial( { flatShading: false } );
	const wp = positionWorld, n0 = normalize( normalWorld ), a = N( wp.xy.mul( 0.33 ) ), b = N( wp.zy.mul( 0.33 ) ), w = abs( n0.x );
	const t = mix( a, b, w ), nW = normalize( n0.add( vec3( t.r.sub( 0.498 ), t.g.sub( 0.498 ), t.r.sub( 0.498 ) ).mul( 1.3 ) ) ).toVar();
	const snow = smoothstep( 0.50, 0.66, nW.y.add( t.b.sub( 0.5 ).mul( 0.35 ) ) );
	mat.normalNode = normalize( cameraViewMatrix.mul( vec4( mix( nW, normalize( n0.add( vec3( 0, 0.5, 0 ) ) ), snow ), 0 ) ).xyz );
	mat.colorNode = mix( mix( vec3( 0.07, 0.07, 0.08 ), vec3( 0.25, 0.23, 0.22 ), t.b ), vec3( 0.88, 0.90, 0.94 ), snow ); mat.roughnessNode = mix( float( 0.72 ), float( 0.85 ), snow );
	for ( let v = 0; v < 3; v ++ ) {
		let g = new THREE.IcosahedronGeometry( 1, 5 ); const p = g.attributes.position, pts = []; for ( let i = 0; i < 16; i ++ ) pts.push( new THREE.Vector3( R() - 0.5, R() - 0.5, R() - 0.5 ).normalize().multiplyScalar( 0.72 + R() * 0.28 ) );
		const d = new THREE.Vector3(), cache = new Map();
		for ( let i = 0; i < p.count; i ++ ) {
			d.fromBufferAttribute( p, i ).normalize(); let r = 1.25;
			for ( const q of pts ) { const c = d.dot( q ) / q.lengthSq(); if ( c > 0 ) r = Math.min( r, 1 / c ); } // Schnitt mit Ebenen: kantiger Brocken
			r *= 0.95 + 0.10 * fbm( d.x * 4 + 9, d.y * 4 + d.z * 3, 3 ); p.setXYZ( i, d.x * r, d.y * r * 0.85, d.z * r );
		}
		// Gemeinsame Normalen gleicher Punkte
		g.computeVertexNormals(); const nn = g.attributes.normal, key = i => [ p.getX( i ), p.getY( i ), p.getZ( i ) ].map( k => k.toFixed( 3 ) ).join();
		for ( let i = 0; i < p.count; i ++ ) { const k = key( i ); if ( ! cache.has( k ) ) cache.set( k, new THREE.Vector3() ); cache.get( k ).add( d.fromBufferAttribute( nn, i ) ); }
		for ( let i = 0; i < p.count; i ++ ) { d.copy( cache.get( key( i ) ) ).normalize(); nn.setXYZ( i, d.x, d.y, d.z ); }
		const list = [];
		for ( let i = 0; i < 26; i ++ ) {
			const cluster = [ 120, 285, 345, 540, 610 ][ R() * 5 | 0 ], s = cluster + ( R() - 0.5 ) * 34, side = cluster === 345 || R() < 0.6 ? - 1 : 1, x = centerX( s ) + side * ( halfWidth( s ) + 5 + R() * 14 ), r = 0.8 + R() * R() * 4.2;
			list.push( new THREE.Matrix4().compose( ( addObstacle( x, s, r * 0.95 ), new THREE.Vector3( x, groundHeight( x, s ) + r * 0.12, - s ) ), new THREE.Quaternion().setFromEuler( new THREE.Euler( R() * 0.5, R() * TAU, R() * 0.5 ) ), new THREE.Vector3( r * 1.2, r, r ) ) );
		}
		// Felsen der unteren Haelfte, in der Klamm und auf der Piste (eigener Zufall, damit oben alles bleibt, wie es war)
		const Q = makeRandom( 50 + v ), low = [], rock = ( x, s, r, sink = 0.12 ) => low.push( new THREE.Matrix4().compose( new THREE.Vector3( x, groundHeight( x, s ) + r * sink, - s ), new THREE.Quaternion().setFromEuler( new THREE.Euler( Q() * 0.5, Q() * TAU, Q() * 0.5 ) ), new THREE.Vector3( r * 1.2, r, r ) ) );
		for ( let i = 0; i < 20; i ++ ) { const s = [ 830, 1045, 1180, 1345, 1400 ][ Q() * 5 | 0 ] + ( Q() - 0.5 ) * 30, x = centerX( s ) + ( Q() < 0.5 ? - 1 : 1 ) * ( halfWidth( s ) + 6 + Q() * 14 ), r = 0.8 + Q() * Q() * 4; addObstacle( x, s, r * 0.95 ); rock( x, s, r ); }
		for ( let i = 0; i < 22; i ++ ) { const s = lerp( 866, 1006, Q() ), x = centerX( s ) + ( Q() < 0.5 ? - 1 : 1 ) * ( halfWidth( s ) + ( i % 3 ? 2.9 + Q() * 0.7 : 9 + Q() * 5 ) ); rock( x, s, 0.7 + Q() * ( i % 3 ? 0.7 : 1.8 ), - 0.25 ); }
		HAZARDS.filter( h => h.r ).forEach( ( h, i ) => { if ( i === v ) rock( centerX( h.s ) + h.u, h.s, h.r, 0.2 ); } );
		for ( const part of [ list, low ] ) { const im = new THREE.InstancedMesh( g, mat, part.length ); part.forEach( ( M, i ) => im.setMatrixAt( i, M ) ); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add( im ); }
	}
}

// ---------- Fangnetze, Stangen, Richtungstore ----------
function addNets() {
	const [ c, g ] = canvas( 128, 128 ); g.clearRect( 0, 0, 128, 128 ); g.strokeStyle = '#fff'; g.lineWidth = 4.2;
	for ( let i = - 128; i <= 256; i += 32 ) { g.beginPath(); g.moveTo( i, 0 ); g.lineTo( i + 128, 128 ); g.moveTo( i, 128 ); g.lineTo( i + 128, 0 ); g.stroke(); }
	const d = g.getImageData( 0, 0, 128, 128 ).data, a = new Uint8Array( 128 * 128 * 4 ); for ( let i = 0; i < 128 * 128; i ++ ) { a[ i * 4 ] = a[ i * 4 + 1 ] = a[ i * 4 + 2 ] = 255; a[ i * 4 + 3 ] = d[ i * 4 + 3 ]; }
	const tex = finishTexture( new THREE.DataTexture( a, 128, 128 ) );
	const mat = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 0.6 } );
	const band = smoothstep( 0.965, 0.975, uv().y ).add( smoothstep( 0.03, 0.02, uv().y ) ).min( 1 );
	mat.colorNode = vec3( 0.95, 0.13, 0.045 ); mat.opacityNode = max( texture( tex, vec2( uv().x.mul( 2.6 ), uv().y.mul( 5.2 ) ) ).a, band ).mul( 0.95 );
	const back = pow( max( dot( normalize( positionWorld.sub( cameraPosition ) ), U.sun ), 0 ), 2 ); mat.emissiveNode = vec3( 1.1, 0.14, 0.03 ).mul( back.mul( 0.45 ).add( 0.05 ) );
	const poles = [], R = makeRandom( 9 );
	for ( const [ s0, s1, side, off ] of NETS ) {
		const b = new Builder(); let prev = null;
		for ( let s = s0; s <= s1; s += 1 ) {
			const k = ( s - s0 ) % 3, x = centerX( s ) + side * ( halfWidth( s ) + off ), y = groundHeight( x, s ) - 0.1, sag = k ? - 0.07 : 0, lean = side * 0.22, n = [ - side, 0.15, 0 ];
			const p0 = b.vert( [ x, y, - s ], n, [ s, 0 ] ), p1 = b.vert( [ x + lean + ( k ? side * 0.05 : 0 ), y + 1.95 + sag, - s ], n, [ s, 1 ] );
			if ( prev !== null ) b.quad( prev, p0, prev + 1, p1 ); prev = p0;
			if ( ! k ) poles.push( new THREE.Matrix4().compose( new THREE.Vector3( x - side * 0.03, y, - s ), new THREE.Quaternion().setFromEuler( new THREE.Euler( 0, 0, - side * 0.11 ) ), new THREE.Vector3( 1, 2.15, 1 ) ) );
		}
		const m = new THREE.Mesh( b.build(), mat ); m.receiveShadow = true; m.renderOrder = 2; scene.add( m );
	}
	const pg = new THREE.CylinderGeometry( 0.019, 0.022, 1, 7 ); pg.translate( 0, 0.5, 0 );
	const pm = new THREE.MeshStandardNodeMaterial( { roughness: 0.45 } ); pm.colorNode = mix( vec3( 0.90, 0.28, 0.04 ), vec3( 0.9 ), step( 0.86, positionGeometry.y ) );
	const im = new THREE.InstancedMesh( pg, pm, poles.length ); poles.forEach( ( M, i ) => im.setMatrixAt( i, M ) ); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add( im );
	// Randstangen
	const edge = []; for ( let s = 0; s < 1590; s += 14 ) for ( const sd of [ - 1, 1 ] ) { const x = centerX( s ) + sd * ( halfWidth( s ) - 0.4 ); edge.push( new THREE.Matrix4().compose( new THREE.Vector3( x, groundHeight( x, s ) - 0.1, - s ), new THREE.Quaternion().setFromEuler( new THREE.Euler( ( R() - 0.5 ) * 0.1, 0, ( R() - 0.5 ) * 0.1 ) ), new THREE.Vector3( 0.7, 1.35, 0.7 ) ) ); }
	const ie = new THREE.InstancedMesh( pg, pm, edge.length ); edge.forEach( ( M, i ) => ie.setMatrixAt( i, M ) ); ie.castShadow = ie.receiveShadow = true; ie.frustumCulled = false; scene.add( ie );
}
function addGates( list ) {
	const pole = new THREE.CylinderGeometry( 0.016, 0.016, 1.9, 8 ); pole.translate( 0, 0.9, 0 );
	const cloth = new THREE.PlaneGeometry( 0.78, 0.52, 10, 6 ), cp = cloth.attributes.position; for ( let i = 0; i < cp.count; i ++ ) cp.setZ( i, Math.sin( cp.getX( i ) * 9 + cp.getY( i ) * 3 ) * 0.022 ); cloth.computeVertexNormals();
	const mats = [ vec3( 0.78, 0.03, 0.03 ), vec3( 0.03, 0.11, 0.55 ) ].map( c => { const m = new THREE.MeshStandardNodeMaterial( { roughness: 0.55, side: THREE.DoubleSide } ); m.colorNode = c; m.emissiveNode = c.mul( 0.22 ); return m; } );
	list.forEach( ( { s, u, side, w }, i ) => { for ( const at of [ u, u + side * w ] ) {
		const m = mats[ i % 2 ], x = centerX( s ) + at, grp = new THREE.Group(); grp.position.set( x, groundHeight( x, s ) - 0.08, - s );
		for ( const dx of [ - 0.42, 0.42 ] ) { const p = new THREE.Mesh( pole, m ); p.position.x = dx; p.rotation.z = side * 0.03; p.castShadow = p.receiveShadow = true; grp.add( p ); }
		const f = new THREE.Mesh( cloth, m ); f.position.y = 1.42; f.castShadow = f.receiveShadow = true; grp.add( f ); scene.add( grp );
	} } );
	// Orange Faehnchen saeumen jede Schanze, nur zur Orientierung
	const fm = new THREE.MeshStandardNodeMaterial( { roughness: 0.55, side: THREE.DoubleSide } ); fm.colorNode = vec3( 0.95, 0.24, 0.02 ); fm.emissiveNode = vec3( 0.30, 0.07, 0.005 );
	for ( const k of KICKERS ) for ( const sd of [ - 1, 1 ] ) for ( let i = 0; i < 3; i ++ ) {
		const s = k.s - i * k.len * 0.45, x = centerX( s ) + k.u + sd * ( k.w + 1.5 ), grp = new THREE.Group(); grp.position.set( x, groundHeight( x, s ) - 0.08, - s );
		const p = new THREE.Mesh( pole, fm ), f = new THREE.Mesh( cloth, fm ); p.scale.y = i ? 1 : 1.35; f.position.set( sd * 0.39, i ? 1.5 : 2.15, 0 ); for ( const o of [ p, f ] ) { o.castShadow = o.receiveShadow = true; grp.add( o ); } scene.add( grp );
	}
	// Gleiche Faehnchen warnen bergauf vor jedem Hindernis
	for ( const h of HAZARDS ) for ( const sd of [ - 1, 1 ] ) {
		const s = h.s - 9, x = centerX( s ) + h.u + sd * ( ( h.r ?? 1 ) * 0.5 + 0.2 ), grp = new THREE.Group(), p = new THREE.Mesh( pole, fm ), f = new THREE.Mesh( cloth, fm ); grp.position.set( x, groundHeight( x, s ) - 0.08, - s ); grp.rotation.z = - sd * 0.25; f.position.set( sd * 0.39, 1.5, 0 ); for ( const o of [ p, f ] ) { o.castShadow = o.receiveShadow = true; grp.add( o ); } scene.add( grp );
	}
}

// ---------- Start- und Zielbogen: breiter Balken, flache Beine laufen nach unten schraeg nach innen ----------
const peaks = ( g, x, y, w, h ) => { g.beginPath(); [ [ 0, 1 ], [ 0.3, 0.3 ], [ 0.4, 0.5 ], [ 0.6, 0 ], [ 1, 1 ], [ 0.72, 1 ], [ 0.6, 0.62 ], [ 0.5, 0.82 ], [ 0.42, 0.72 ], [ 0.3, 1 ] ].forEach( ( [ a, b ], i ) => g[ i ? 'lineTo' : 'moveTo' ]( x + a * w, y + b * h ) ); g.closePath(); g.fill(); };
const ARCH_STYLES = [
	{ name: 'Weltcup-Rot', side: 0xa80f17, glow: 0.5, text: '#fff', paint( g, W, H ) { g.fillStyle = '#d8141e'; g.fillRect( 0, 0, W, H ); } },
	{ name: 'Nachtblau', side: 0x0a1230, glow: 0.24, text: '#fff', accent: '#ff8a2a', paint( g, W, H, B ) { g.fillStyle = '#111d4a'; g.fillRect( 0, 0, W, H ); g.fillStyle = '#ff7a1a'; g.fillRect( 0, B * 0.9, W, B * 0.1 ); } },
	{ name: 'Abendglut', side: 0x8c1434, glow: 0.45, text: '#fff', paint( g, W, H, B ) { const f = g.createLinearGradient( 0, 0, W, 0 ); f.addColorStop( 0, '#a3123f' ); f.addColorStop( 0.5, '#e2361d' ); f.addColorStop( 1, '#f58a1f' ); g.fillStyle = f; g.fillRect( 0, 0, W, H ); g.fillStyle = '#5a0d2e66'; g.beginPath(); g.moveTo( 0, B ); for ( let i = 0; i <= 60; i ++ ) g.lineTo( i / 60 * W, B * ( 0.95 - 0.62 * vnoise( i * 0.55, 4 ) * ( i % 2 ? 1 : 0.55 ) ) ); g.lineTo( W, B ); g.fill(); } },
	{ name: 'Rot-Weiss', side: 0xa80f17, glow: 0.4, text: '#c9141d', leg: '#fff', paint( g, W, H, B ) { g.fillStyle = '#c9141d'; g.fillRect( 0, 0, W, H ); g.fillStyle = '#f6f4f1'; g.beginPath(); g.moveTo( W * 0.2, 0 ); g.lineTo( W * 0.8, 0 ); g.lineTo( W * 0.8 - B * 0.6, B ); g.lineTo( W * 0.2 + B * 0.6, B ); g.fill(); g.fillStyle = '#16245a'; for ( const d of [ - 1, 1 ] ) { const x = W / 2 + d * W * 0.3; g.beginPath(); g.moveTo( x, 0 ); g.lineTo( x + d * B * 0.25, 0 ); g.lineTo( x - d * B * 0.35, B ); g.lineTo( x - d * B * 0.6, B ); g.fill(); } } }
];
const arches = [];
function addArches( style = 0 ) {
	const st = ARCH_STYLES[ style ]; for ( const a of arches ) scene.remove( a ); arches.length = 0;
	// W: Breite oben, H: Hoehe, B: Balkenhoehe, lean: wie weit die Beine nach innen laufen
	const arch = ( s, W, H, B, lean, label ) => {
		const X = W / 2, top = B * 1.25, foot = B * 0.8, px = 3072 / W, [ c, g ] = canvas( 3072, Math.round( H * px ) ), b = B * px; st.paint( g, 3072, c.height, b );
		g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = st.text; const font = k => `italic 900 ${ k }px "Avenir Next", "Arial Black", Arial, sans-serif`;
		g.font = font( b * 0.62 ); g.fillText( 'STEILKLAMM', 1536, b * 0.5 ); const half = g.measureText( 'STEILKLAMM' ).width / 2; g.fillStyle = st.accent ?? st.leg ?? st.text; g.font = font( b * 0.5 );
		for ( const d of [ - 1, 1 ] ) { const at = 1536 + d * ( st.leg ? 1536 * 0.775 : half + ( 1536 - half ) * 0.5 ); g.fillText( label, at, b * 0.5 ); }
		for ( const d of [ - 1, 1 ] ) { // Beine: Bergzeichen und Schriftzug laengs
			const y0 = b * 1.15, y1 = c.height * 0.93, mid = y => 1536 + d * px * ( X - lean * y / c.height - lerp( top, foot, y / c.height ) / 2 ); g.fillStyle = st.leg ?? st.text; peaks( g, mid( y0 + b * 0.3 ) - b * 0.36, y0, b * 0.72, b * 0.5 );
			const m = ( y0 + b * 0.75 + y1 ) / 2, L = y1 - y0 - b * 0.9; g.save(); g.translate( mid( m ), m ); g.rotate( - Math.PI / 2 + d * Math.atan( ( lean - ( top - foot ) / 2 ) / H ) ); let k = b * 0.42; g.font = font( k ); k *= Math.min( 1, L / g.measureText( 'STEILKLAMM' ).width ); g.font = font( k ); g.fillText( 'STEILKLAMM', 0, 0 ); g.restore();
		}
		const tex = new THREE.CanvasTexture( c ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
		const sh = new THREE.Shape(), t = B / H; // innere Ecke unter dem Balken
		const pts = [ [ - X, H ], [ X, H ], [ X - lean, - 2 ], [ X - lean - foot, - 2 ], [ X - lean * t - lerp( top, foot, t ), H - B ], [ - X + lean * t + lerp( top, foot, t ), H - B ], [ - X + lean + foot, - 2 ], [ - X + lean, - 2 ] ]; pts.forEach( ( q, i ) => sh[ i ? 'lineTo' : 'moveTo' ]( ...q ) ); sh.closePath();
		const D = B * 0.42, geo = new THREE.ExtrudeGeometry( sh, { depth: D, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 } ); geo.translate( 0, 0, - D / 2 );
		const pg = positionGeometry, map = texture( tex, vec2( pg.x.mul( sign( normalGeometry.z ) ).div( W ).add( 0.5 ), pg.y.div( H ) ) ).rgb, face = new THREE.MeshStandardNodeMaterial( { roughness: 0.5 } ), body = new THREE.MeshStandardNodeMaterial( { color: st.side, roughness: 0.55 } ); face.colorNode = map; face.emissiveNode = map.mul( st.glow );
		const cx = centerX( s ), grp = new THREE.Group(), feet = [ - X + lean, X - lean ].map( u => groundHeight( cx + u, s ) ); grp.position.set( cx, Math.max( ...feet ), - s ); grp.rotation.y = - Math.atan( ( centerX( s + 3 ) - centerX( s - 3 ) ) / 6 );
		const put = ( q, m, x = 0, y = 0 ) => { const e = new THREE.Mesh( q, m ); e.position.set( x, y, 0 ); e.castShadow = e.receiveShadow = true; grp.add( e ); }; put( geo, [ face, body ] );
		const block = new THREE.MeshStandardNodeMaterial( { color: 0x141b33, roughness: 0.7 } ); for ( const d of [ - 1, 1 ] ) put( new THREE.BoxGeometry( foot * 1.7, B * 0.3 + 1, D * 2.2 ), block, d * ( X - lean - foot / 2 ), groundHeight( cx + d * ( X - lean - foot / 2 ), s ) - Math.max( ...feet ) + B * 0.15 - 0.5 ); // Gewichte an den Fuessen
		scene.add( grp ); arches.push( grp );
	};
	arch( RUN0 + 13, 15, 5.4, 1.25, 1.7, 'START' ); arch( RUN1, 37, 10, 2.5, 3.4, 'ZIEL' );
}

// ---------- Holzhuetten am Pistenrand ----------
function addHuts() {
	const wood = new THREE.MeshStandardNodeMaterial( { roughness: 0.85 } ), lp = positionLocal;
	const plank = fract( lp.y.mul( 4.2 ) ), grain = N( vec2( lp.x.add( lp.z ).mul( 0.16 ), lp.y.mul( 2.4 ) ) );
	wood.colorNode = mix( vec3( 0.085, 0.045, 0.026 ), vec3( 0.25, 0.135, 0.07 ), grain.b ).mul( smoothstep( 0, 0.10, plank ).mul( 0.75 ).add( 0.25 ) );
	const stone = new THREE.MeshStandardNodeMaterial( { roughness: 0.9 } ); stone.colorNode = mix( vec3( 0.16, 0.155, 0.15 ), vec3( 0.48, 0.46, 0.43 ), N( lp.xy.add( lp.z ).mul( 0.5 ) ).a );
	const snow = new THREE.MeshStandardNodeMaterial( { roughness: 0.8 } ); snow.colorNode = vec3( 0.90, 0.92, 0.95 );
	const win = new THREE.MeshStandardNodeMaterial( { roughness: 0.15 } ); win.colorNode = vec3( 0.05 ); win.emissiveNode = vec3( 3.4, 1.7, 0.55 ).mul( N( lp.xy.mul( 0.4 ) ).b.mul( 0.8 ).add( 0.4 ) );
	const frame = new THREE.MeshStandardNodeMaterial( { color: 0xd9d2c4, roughness: 0.7 } );
	for ( const h of hutSpots ) {
		const g = new THREE.Group(), box = ( m, w, hh, d, x, y, z, rz = 0 ) => { const e = new THREE.Mesh( new THREE.BoxGeometry( w, hh, d ), m ); e.position.set( x, y, z ); e.rotation.z = rz; e.castShadow = e.receiveShadow = true; g.add( e ); return e; };
		const W = 7.4, D = 8.6, pitch = 0.42, top = 4.6;
		box( stone, W + 0.1, 3.4, D + 0.1, 0, - 0.3, 0 ); box( wood, W, 3.3, D, 0, 3.0, 0 );
		const sh = new THREE.Shape(); sh.moveTo( - W / 2, 0 ); sh.lineTo( W / 2, 0 ); sh.lineTo( 0, W / 2 * Math.tan( pitch ) ); sh.closePath();
		const gable = new THREE.Mesh( new THREE.ExtrudeGeometry( sh, { depth: D, bevelEnabled: false } ), wood ); gable.position.set( 0, top, - D / 2 ); gable.castShadow = gable.receiveShadow = true; g.add( gable );
		for ( const sd of [ - 1, 1 ] ) {
			const L = W / 2 / Math.cos( pitch ) + 1.0, cx = sd * L / 2 * Math.cos( pitch ), cy = top + W / 2 * Math.tan( pitch ) - L / 2 * Math.sin( pitch );
			box( wood, L, 0.16, D + 1.8, cx, cy + 0.10, 0, - sd * pitch );
			const s = new THREE.Mesh( new THREE.BoxGeometry( L + 0.14, 0.5, D + 2.0, 14, 3, 18 ), snow ), p = s.geometry.attributes.position;
			for ( let i = 0; i < p.count; i ++ ) { const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i ), ex = sstep( L / 2 + 0.07, L / 2 - 0.4, Math.abs( x ) * ( x * sd > 0 ? 1 : 0 ) ), ez = sstep( D / 2 + 1, D / 2 + 0.5, Math.abs( z ) ); if ( y > 0 ) p.setY( i, - 0.25 + ( y + 0.25 ) * ( 0.35 + 0.65 * ex * ez ) + vnoise( x * 1.1, z * 0.8 ) * 0.12 * ex ); }
			s.geometry.computeVertexNormals(); s.position.set( cx + sd * Math.sin( pitch ) * 0.3, cy + 0.43, 0 ); s.rotation.z = - sd * pitch; s.castShadow = s.receiveShadow = true; g.add( s );
		}
		for ( const [ x, y ] of [ [ - 2.1, 2.9 ], [ 0.1, 2.9 ], [ 2.2, 2.9 ], [ - 1, 5.05 ], [ 1, 5.05 ] ] ) for ( const z of [ - 1, 1 ] ) { box( frame, 1.02, 1.12, 0.1, x, y, z * ( D / 2 + 0.01 ) ); for ( const dx of [ - 0.22, 0.22 ] ) box( win, 0.37, 0.92, 0.12, x + dx, y, z * ( D / 2 + 0.01 ) ); for ( const dx of [ - 0.78, 0.78 ] ) box( stone, 0.42, 1.1, 0.07, x + dx, y, z * ( D / 2 + 0.03 ) ).material = shutter; }
		for ( const z of [ - 2.6, 0, 2.6 ] ) { box( frame, 0.1, 1.12, 1.02, W / 2 + 0.01, 2.9, z ); for ( const dz of [ - 0.22, 0.22 ] ) box( win, 0.12, 0.92, 0.37, W / 2 + 0.01, 2.9, z + dz ); }
		box( stone, 0.9, 2.1, 0.9, 1.7, top + 1.5, - 1.8 ); box( snow, 1.0, 0.28, 1.0, 1.7, top + 2.65, - 1.8 );
		g.position.set( h.x, groundHeight( h.x, h.s ) + 0.4, - h.s ); g.rotation.y = - 0.25; scene.add( g );
	}
}
const shutter = new THREE.MeshStandardNodeMaterial( { color: 0x5a1410, roughness: 0.7 } );
