// ---------- Dynamische Spur-Textur: laeuft als Kachel-Fenster mit dem Fahrer mit ----------
const TRACK_SIZE = 30, TRACK_RES = 1024;
const trackRT = new THREE.RenderTarget( TRACK_RES, TRACK_RES, { depthBuffer: false, generateMipmaps: false } );
trackRT.texture.wrapS = trackRT.texture.wrapT = THREE.RepeatWrapping;
const trackScene = new THREE.Scene(), trackCam = new THREE.OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
const MAXQ = 24;
function quadBatch( frag, blending ) {
	const g = new THREE.BufferGeometry();
	const p = new THREE.BufferAttribute( new Float32Array( MAXQ * 4 * 3 ), 3 ).setUsage( THREE.DynamicDrawUsage );
	const q = new THREE.BufferAttribute( new Float32Array( MAXQ * 4 * 4 ), 4 ).setUsage( THREE.DynamicDrawUsage );
	g.setAttribute( 'position', p ); g.setAttribute( 'aData', q );
	const idx = []; for ( let i = 0; i < MAXQ; i ++ ) idx.push( i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2 ); g.setIndex( idx );
	const m = new THREE.MeshBasicNodeMaterial( { depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false } );
	m.vertexNode = vec4( positionGeometry.x.mul( 2 ).sub( 1 ), positionGeometry.y.mul( - 2 ).add( 1 ), 0.5, 1 );
	m.fragmentNode = frag( varying( attribute( 'aData', 'vec4' ) ) );
	if ( blending ) { m.transparent = true; m.blending = THREE.CustomBlending; m.blendEquation = THREE.MaxEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; }
	const mesh = new THREE.Mesh( g, m ); mesh.frustumCulled = false; trackScene.add( mesh );
	let n = 0;
	return {
		mesh,
		// Viereck in Weltmetern, mit Kopien an den Kachelraendern
		add( pts, data ) {
			const ox = Math.floor( pts[ 0 ] / TRACK_SIZE ), oz = Math.floor( pts[ 1 ] / TRACK_SIZE );
			for ( let cx = - 1; cx <= 1; cx ++ ) for ( let cz = - 1; cz <= 1; cz ++ ) {
				const v = []; for ( let i = 0; i < 4; i ++ ) v.push( pts[ i * 2 ] / TRACK_SIZE - ox + cx, pts[ i * 2 + 1 ] / TRACK_SIZE - oz + cz );
				const xs = [ v[ 0 ], v[ 2 ], v[ 4 ], v[ 6 ] ], zs = [ v[ 1 ], v[ 3 ], v[ 5 ], v[ 7 ] ];
				if ( Math.max( ...xs ) < 0 || Math.min( ...xs ) > 1 || Math.max( ...zs ) < 0 || Math.min( ...zs ) > 1 || n >= MAXQ ) continue;
				for ( let i = 0; i < 4; i ++ ) { p.setXYZ( n * 4 + i, v[ i * 2 ], v[ i * 2 + 1 ], 0 ); q.setXYZW( n * 4 + i, ...data[ i ] ); }
				n ++;
			}
		},
		flush() { g.setDrawRange( 0, n * 6 ); mesh.visible = n > 0; p.needsUpdate = q.needsUpdate = true; n = 0; }
	};
}
const eraseBatch = quadBatch( () => vec4( 0, 0, 0, 1 ), false );
// aData: x = Querabstand (m), y = Tiefe 0..1, z = Seite des Schneewalls, w = Breite
const stampBatch = quadBatch( d => {
	const ax = abs( d.x ), groove = smoothstep( d.w.add( 0.045 ), d.w.sub( 0.022 ), ax ).mul( d.y );
	const e = ax.sub( d.w.add( 0.07 ) ).div( 0.045 ), side = d.x.mul( d.z ).mul( 5 ).add( 0.55 ).clamp( 0.15, 1 );
	return vec4( groove, exp( e.mul( e ).negate() ).mul( side ).mul( d.y ), 0, 1 );
}, true );
eraseBatch.mesh.renderOrder = 0; stampBatch.mesh.renderOrder = 1;

// ---------- Schatten des Fahrers als projizierte Silhouette ----------
const shadowRT = new THREE.RenderTarget( 512, 512, { depthBuffer: false } );
const SHADOW_SIZE = 3.4;
const shadowCam = new THREE.OrthographicCamera( - SHADOW_SIZE / 2, SHADOW_SIZE / 2, SHADOW_SIZE / 2, - SHADOW_SIZE / 2, 0.1, 20 );
shadowCam.layers.set( 1 );
const shadowMat = new THREE.MeshBasicNodeMaterial( { color: 0xffffff, side: THREE.DoubleSide, fog: false } );
const shadowRight = uniform( new THREE.Vector3() ), shadowUp = uniform( new THREE.Vector3() ), shadowCenter = uniform( new THREE.Vector3() );
const riderShadow = Fn( () => {
	const r = float( 1 ).toVar(), d = positionWorld.sub( shadowCenter ), along = dot( d, U.sun ).negate();
	const p = vec2( dot( d, shadowRight ), dot( d, shadowUp ) ).div( SHADOW_SIZE );
	If( max( abs( p.x ), abs( p.y ) ).lessThan( 0.5 ).and( along.greaterThan( - 1.3 ) ).and( along.lessThan( 14 ) ), () => {
		const q = vec2( p.x.add( 0.5 ), float( 0.5 ).sub( p.y ) ), b = along.max( 0 ).mul( 0.0016 ).add( 0.0022 );
		let s = float( 0 );
		for ( const [ x, y ] of [ [ 0, 0 ], [ 1, 0.3 ], [ - 0.4, 1 ], [ - 1, - 0.3 ], [ 0.4, - 1 ], [ 1.6, - 1.5 ], [ - 1.6, 1.5 ] ] ) s = s.add( texture( shadowRT.texture, q.add( vec2( x, y ).mul( b ) ) ).level( 0 ).r );
		r.assign( s.div( 7 ).oneMinus() );
	} );
	return r;
} );
function renderRiderShadow( renderer, scene, center ) {
	shadowCenter.value.copy( center );
	shadowCam.position.copy( center ).addScaledVector( SUN, 8 ); shadowCam.lookAt( center ); shadowCam.updateMatrixWorld();
	shadowRight.value.setFromMatrixColumn( shadowCam.matrixWorld, 0 ); shadowUp.value.setFromMatrixColumn( shadowCam.matrixWorld, 1 );
	const o = scene.overrideMaterial, env = scene.environment; scene.overrideMaterial = shadowMat; scene.environment = null;
	renderer.setRenderTarget( shadowRT ); renderer.setClearColor( 0x000000, 1 ); renderer.clear(); renderer.render( scene, shadowCam );
	renderer.setRenderTarget( null ); scene.overrideMaterial = o; scene.environment = env;
}

// ---------- Schnee-Material ----------
const N = ( p, l ) => { const t = texture( noiseTex, p ); return l === undefined ? t : t.level( l ); };
const deriv = p => N( p ).rg.sub( 0.498 );

// Weisses Glitzern einzelner Kristalle
const hash3 = Fn( ( [ p ] ) => { const q = fract( p.mul( vec3( 0.1031, 0.1030, 0.0973 ) ) ).toVar(); q.addAssign( dot( q, q.yzx.add( 33.33 ) ) ); return fract( q.xxy.add( q.yzz ).mul( q.zyx ) ); } );
const glitter = Fn( ( [ wp, V, dist ] ) => {
	const lod = floor( log2( dist.mul( 0.5 ).max( 1 ) ) ), cell = pow( float( 2 ), lod ).mul( 0.014 );
	const c = wp.xz.div( cell ), id = floor( c ), f = fract( c ).sub( 0.5 );
	const r = hash3( vec3( fract( id.div( 512 ) ).mul( 512 ), lod.mul( 7.1 ) ) );
	const tw = fract( r.x.add( dot( V, r.sub( 0.5 ) ).mul( 26 ) ) );
	return smoothstep( 0.982, 1, tw ).mul( smoothstep( 0.42, 0.1, length( f.add( r.yz.sub( 0.5 ).mul( 0.4 ) ) ) ) ).mul( smoothstep( 60, 8, dist ) );
} );

function makeSnowMaterial() {
	const m = new THREE.MeshStandardNodeMaterial( { metalness: 0 } );
	const wp = positionWorld, c = uv(), u = c.x, s = c.y;
	const toCam = cameraPosition.sub( wp ), dist = length( toCam ), V = toCam.div( dist );
	const n0 = normalize( normalWorld );

	// Alles in einem Durchlauf: xyz = Neigung (du, ds) + Spurtiefe, w = Eis
	const surf = Fn( () => {
		const piste = smoothstep( 19, 13, abs( u ) );
		const slopeXZ = vec2( 0 ).toVar(), groove = float( 0 ).toVar();
		// Verwehungen und Buckel
		slopeXZ.addAssign( deriv( wp.xz.mul( 0.055 ) ).mul( 0.34 ) );
		slopeXZ.addAssign( deriv( wp.xz.mul( vec2( 0.34, 0.21 ) ) ).mul( mix( float( 0.42 ), float( 0.24 ), piste ) ) );
		// Koernung
		slopeXZ.addAssign( deriv( wp.xz.mul( 1.9 ) ).mul( smoothstep( 45, 4, dist ).mul( 0.30 ) ) );
		// Laengsrillen: gezogene Streifen in Fahrtrichtung
		const st1 = deriv( vec2( u.mul( 0.42 ), s.mul( 0.018 ) ) ), st2 = deriv( vec2( u.mul( 1.35 ).add( 0.3 ), s.mul( 0.035 ) ) );
		slopeXZ.x.addAssign( st1.x.mul( 0.50 ).add( st2.x.mul( 0.55 ) ).mul( piste ) );
		// Walzenrillen (Cord), stellenweise abgefahren
		const cordMask = smoothstep( 0.42, 0.62, N( vec2( u.mul( 0.05 ), s.mul( 0.012 ) ) ).b ).mul( piste ).mul( smoothstep( 17, 5, dist ) ).mul( smoothstep( 0.040, 0.014, fwidth( u ) ) );
		slopeXZ.x.addAssign( cos( u.mul( TAU / 0.11 ) ).mul( cordMask ).mul( 0.17 ) );
		// Alte Spuren frueherer Fahrer
		const old = ( amp, len, ph, off ) => {
			const a = s.mul( TAU / len ).add( ph ), d = u.sub( sin( a ).mul( amp ).add( off ) ).div( sqrt( cos( a ).mul( amp * TAU / len ).pow( 2 ).add( 1 ) ) );
			const near = d.sub( sign( d ).mul( 0.17 ) ), w = max( fwidth( u ).mul( 0.9 ), 0.045 ), g = exp( near.div( w ).pow( 2 ).negate() ).mul( float( 0.045 ).div( w ) );
			slopeXZ.x.addAssign( near.div( w ).mul( g ).mul( 0.75 ) ); groove.addAssign( g.mul( 0.5 ) );
		};
		old( 5.5, 97, 0.6, 1 ); old( 7.5, 84, 2.1, - 1.5 ); old( 3, 150, 4, 3 ); old( 6.5, 90, 5.2, 0 );

		// Frische Spur des Fahrers: Parallaxe + Normalen aus der Spur-Textur
		const rd = wp.xz.sub( U.rider.xz ), fresh = float( 0 ).toVar(), bermV = float( 0 ).toVar();
		If( max( abs( rd.x ), abs( rd.y ) ).lessThan( 13.5 ), () => {
			const Vp = V.sub( n0.mul( dot( V, n0 ) ) ).xz.div( dot( V, n0 ).max( 0.22 ) );
			const H = p => { const t = texture( trackRT.texture, p.div( TRACK_SIZE ) ).level( 0 ); return t.g.mul( 0.035 ).sub( t.r.mul( 0.075 ) ); };
			const p = wp.xz.toVar(), depth = float( 0 ).toVar();
			for ( let i = 0; i < 5; i ++ ) { depth.assign( mix( depth, H( p ), 0.5 ) ); p.assign( wp.xz.add( Vp.mul( depth ) ) ); }
			const e = 0.042, hx = H( p.add( vec2( e, 0 ) ) ).sub( H( p.sub( vec2( e, 0 ) ) ) ), hz = H( p.add( vec2( 0, e ) ) ).sub( H( p.sub( vec2( 0, e ) ) ) );
			const fade = smoothstep( 13.5, 11, max( abs( rd.x ), abs( rd.y ) ) );
			slopeXZ.mulAssign( texture( trackRT.texture, p.div( TRACK_SIZE ) ).level( 0 ).r.mul( 0.6 ).oneMinus() );
			slopeXZ.addAssign( vec2( hx, hz.negate() ).div( 2 * e ).mul( fade ).mul( 1.15 ) );
			const t = texture( trackRT.texture, p.div( TRACK_SIZE ) ).level( 0 ); fresh.assign( t.r.mul( fade ) ); bermV.assign( t.g.mul( fade ) );
		} );
		const ice = smoothstep( 0.60, 0.80, N( vec2( u.mul( 0.032 ).add( 0.37 ), s.mul( 0.009 ) ) ).a ).mul( piste ).mul( smoothstep( 0.3, 0.6, N( vec2( u.mul( 0.21 ), s.mul( 0.05 ) ) ).b ) );
		return vec4( slopeXZ, groove.min( 1 ).mul( 0.6 ).add( fresh ).min( 1 ), ice.mul( 0.8 ).sub( bermV.mul( 0.5 ) ).max( 0 ) );
	} )().toVar( 'snowSurf' );

	// Neigung -> Weltnormale. x = quer, y = bergab (-z)
	const k = surf.w.mul( 0.55 ).oneMinus();
	const nW = normalize( n0.sub( normalize( vec3( 1, n0.x.div( n0.y ).negate(), 0 ) ).mul( surf.x.mul( k ) ) ).add( normalize( vec3( 0, n0.z.div( n0.y ).negate(), 1 ) ).mul( surf.y.mul( k ) ) ) ).toVar( 'snowN' );
	const tone = N( wp.xz.mul( 0.021 ) ).b, fine = N( vec2( u.mul( 0.9 ), s.mul( 0.03 ) ) ).a;
	const base = mix( vec3( 0.84, 0.875, 0.93 ), vec3( 0.93, 0.94, 0.955 ), tone.mul( 0.6 ).add( fine.mul( 0.4 ) ) );
	const iceCol = vec3( 0.50, 0.63, 0.78 );
	// Dezente Pistenmarkierung (blaue Lebensmittelfarbe im Weltcup)
	let lips = float( 0 ); for ( const k of KICKERS ) lips = lips.add( smoothstep( 0.50, 0.42, abs( s.sub( k.s - 0.55 ) ) ).add( smoothstep( 0.22, 0.15, abs( abs( u.sub( k.u ) ).sub( k.w - 0.25 ) ) ).mul( step( k.s - k.len, s ) ).mul( step( s, k.s - 0.3 ) ) ).mul( step( abs( u.sub( k.u ) ), k.w ) ) );
	const mark = smoothstep( 0.16, 0.07, abs( abs( u ).sub( 11.5 ) ).add( N( wp.xz.mul( 0.7 ) ).b.sub( 0.5 ).mul( 0.16 ) ) ).mul( 0.42 ).mul( smoothstep( 0.35, 0.55, N( wp.xz.mul( 0.9 ) ).a ) );
	// Klamm: wo es steil ist, schaut Fels heraus. Dazu rote Ziellinie
	const rn = N( vec2( s.mul( 0.11 ), wp.y.mul( 0.17 ) ) ), rf = N( vec2( s.mul( 0.5 ), wp.y.mul( 0.9 ) ) ), cliff = smoothstep( 0.86, 0.66, normalWorldGeometry.y.add( rn.b.sub( 0.5 ).mul( 0.5 ) ).add( rf.a.sub( 0.5 ).mul( 0.42 ) ) ).mul( smoothstep( 10.2, 11.4, abs( u ) ) ).mul( smoothstep( GORGE[ 0 ], GORGE[ 1 ], s ) ).mul( smoothstep( GORGE[ 3 ], GORGE[ 2 ], s ) );
	const rockCol = mix( vec3( 0.035, 0.037, 0.046 ), vec3( 0.24, 0.225, 0.225 ), smoothstep( 0.15, 0.95, rn.a.mul( 0.62 ).add( rf.b.mul( 0.38 ) ) ) ), goal = smoothstep( 0.42, 0.34, abs( s.sub( RUN1 ) ) ).mul( step( abs( u ), halfWidth( RUN1 ) ) ).mul( 0.85 );
	const bumpy = normalize( nW.add( vec3( rn.r.sub( 0.498 ).add( rf.r.sub( 0.498 ) ), rf.g.sub( 0.498 ), rn.g.sub( 0.498 ) ).mul( cliff.mul( 1.5 ) ) ) ); m.normalNode = normalize( cameraViewMatrix.mul( vec4( bumpy, 0 ) ).xyz );
	m.colorNode = mix( mix( mix( mix( base, iceCol, surf.w.mul( 0.75 ) ), vec3( 0.16, 0.30, 0.72 ), mark.add( lips.mul( 0.75 ) ).min( 0.8 ) ).mul( mix( vec3( 1 ), vec3( 0.56, 0.68, 0.90 ), surf.z ) ), vec3( 0.75, 0.04, 0.03 ), goal ), rockCol, cliff );
	m.roughnessNode = mix( float( 0.78 ), float( 0.20 ), surf.w );
	m.aoNode = surf.z.mul( 0.45 ).oneMinus();
	// Streulicht im Schnee: Licht laeuft ueber die Schattengrenze und schimmert gegen die Sonne
	const ndl = dot( nW, U.sun ), wrap = smoothstep( - 0.35, 0.30, ndl ).mul( smoothstep( 0.55, 0.0, ndl ) );
	const through = pow( max( dot( V.negate(), U.sun ), 0 ), 5 );
	const lit = varying( attribute( 'aSun', 'float' ) );
	const sss = vec3( 0.36, 0.40, 0.56 ).mul( wrap.mul( 0.34 ) ).add( vec3( 1, 0.66, 0.42 ).mul( through.mul( 0.22 ) ) );
	m.emissiveNode = sss.add( vec3( 1, 0.93, 0.82 ).mul( glitter( wp, V, dist ) ).mul( smoothstep( 0, 0.3, ndl ).mul( 3 ).add( 0.3 ) ) ).mul( lit ).mul( cliff.oneMinus() );
	m.receivedShadowNode = Fn( ( [ sh ] ) => sh.mul( riderShadow() ).mul( lit ) );
	return m;
}

// ---------- Berge in der Ferne ----------
const farGlow = ( n, lit ) => vec3( 4.4, 2.35, 1.45 ).mul( max( dot( n, uniform( SUN_FAR ) ), 0 ) ).mul( lit );
function makeMountainMaterial() {
	const m = new THREE.MeshStandardNodeMaterial( { metalness: 0 } );
	const wp = positionWorld, n0 = normalize( normalWorld ), lit = varying( attribute( 'aSun', 'float' ) );
	const wq = wp.xz.add( vec2( 0.45, - 0.38 ).mul( wp.y ) );
	const d = deriv( wq.mul( 0.0042 ) ).mul( 0.9 ).add( deriv( wq.mul( 0.017 ) ).mul( 0.7 ) ).add( deriv( wq.mul( 0.055 ) ).mul( 0.45 ) );
	const nW = normalize( n0.add( vec3( d.x, 0, d.y ).mul( smoothstep( 0.98, 0.80, n0.y ).mul( 1.1 ).add( 0.25 ) ) ) ).toVar();
	const rockN = N( vec2( wp.x.mul( 0.0046 ).add( wp.z.mul( 0.0031 ) ), wp.y.mul( 0.0052 ).add( wp.x.mul( 0.0017 ) ) ) ).b, r2 = N( wp.xz.mul( 0.011 ) ).a;
	const rock = smoothstep( 0.72, 0.56, nW.y.add( rockN.sub( 0.5 ).mul( 0.22 ) ).add( r2.sub( 0.5 ).mul( 0.16 ) ) );
	m.normalNode = normalize( cameraViewMatrix.mul( vec4( nW, 0 ) ).xyz );
	const forest = varying( attribute( 'aForest', 'float' ) ), sp = N( wp.xz.mul( 0.047 ) ).a;
	const ground = mix( vec3( 0.86, 0.885, 0.93 ), mix( vec3( 0.10, 0.105, 0.125 ), vec3( 0.30, 0.27, 0.26 ), rockN ), rock );
	m.colorNode = mix( ground, vec3( 0.06, 0.08, 0.085 ), smoothstep( 0.35, 0.75, forest.mul( 0.75 ).add( sp.sub( 0.5 ).mul( 0.9 ) ) ).mul( 0.85 ) );
	m.emissiveNode = m.colorNode.mul( farGlow( nW, lit ) );
	m.roughnessNode = float( 0.9 );
	m.receivedShadowNode = Fn( () => float( 0 ) );
	return m;
}
