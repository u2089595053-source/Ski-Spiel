// ---------- Schneestaub: weiche Wolken und koernige Spritzer ----------
const PUFFS = MOBILE ? 420 : 620;
const spray = ( () => {
	const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry( 1, 1 ); g.index = q.index; g.setAttribute( 'position', q.attributes.position ); g.setAttribute( 'uv', q.attributes.uv ); g.instanceCount = PUFFS;
	const A = new THREE.InstancedBufferAttribute( new Float32Array( PUFFS * 4 ), 4 ).setUsage( THREE.DynamicDrawUsage ), B = new THREE.InstancedBufferAttribute( new Float32Array( PUFFS * 4 ), 4 ).setUsage( THREE.DynamicDrawUsage );
	g.setAttribute( 'iPos', A ); g.setAttribute( 'iData', B );
	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide } );
	const ip = attribute( 'iPos', 'vec4' ), id = attribute( 'iData', 'vec4' ), c = cos( id.y ), s = sin( id.y ), o = positionGeometry.xy, r = vec2( o.x.mul( c ).sub( o.y.mul( s ) ), o.x.mul( s ).add( o.y.mul( c ) ) ).mul( ip.w );
	m.vertexNode = cameraProjectionMatrix.mul( cameraViewMatrix.mul( vec4( ip.xyz, 1 ) ).add( vec4( r, 0, 0 ) ) );
	const d = varying( id ), rr = varying( r.div( ip.w.max( 0.001 ) ) ), p = uv().sub( 0.5 ), l = length( p ).mul( 2 );
	const n = N( p.mul( 0.34 ).add( d.w ) ).b, n2 = N( p.mul( 0.9 ).add( d.w.mul( 1.7 ) ) ).a;
	const soft = smoothstep( 1, 0.1, l.add( n.sub( 0.5 ).mul( 1.1 ) ) ).mul( n2.mul( 0.9 ).add( 0.45 ) ), grain = smoothstep( 0.9, 0.5, l );
	m.colorNode = mix( vec3( 0.42, 0.52, 0.86 ), vec3( 2.5, 1.95, 1.5 ), smoothstep( - 0.45, 0.5, rr.x.mul( 0.8 ).add( rr.y.mul( 0.6 ) ).add( n.sub( 0.5 ).mul( 0.7 ) ) ).mul( 0.8 ).add( 0.1 ) );
	m.opacityNode = mix( soft, grain, d.z ).mul( d.x ).clamp( 0, 1 );
	const mesh = new THREE.Mesh( g, m ); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add( mesh );
	const P = Array.from( { length: PUFFS }, () => ( { life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0, r: 0, a: 0, w: Math.random() } ) ); let head = 0;
	return {
		emit( x, y, z, vx, vy, vz, size, life, alpha, grain ) { const p = P[ head = ( head + 1 ) % PUFFS ]; Object.assign( p, { x, y, z, vx, vy, vz, s: size, max: life, life, a: alpha, g: grain, r: Math.random() * TAU } ); },
		step( dt ) {
			for ( let i = 0; i < PUFFS; i ++ ) {
				const p = P[ i ]; if ( p.life <= 0 ) { A.setXYZW( i, 0, - 9999, 0, 0 ); B.setXYZW( i, 0, 0, 0, 0 ); continue; }
				p.life -= dt; const k = Math.exp( - dt * ( p.g ? 0.7 : 2.6 ) ); p.vx = p.vx * k + 0.5 * dt; p.vz *= k; p.vy = p.vy * k - dt * ( p.g ? 8.5 : 1.0 ); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
				const t = 1 - p.life / p.max, sz = p.g ? p.s : p.s * ( 0.35 + 2.1 * Math.sqrt( t ) ); A.setXYZW( i, p.x, p.y, p.z, sz ); B.setXYZW( i, p.a * Math.min( 1, t * 14 ) * ( 1 - t ) ** 1.3, p.r + t, p.g, p.w );
			}
			A.needsUpdate = B.needsUpdate = true;
		}
	};
} )();

// ---------- Einzelne Flocken in der Luft, bei Tempo zu Strichen gezogen ----------
( () => {
	const n = MOBILE ? 260 : 380, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry( 1, 1 ), R = makeRandom( 3 ), seed = new Float32Array( n * 3 ).map( R ); g.index = q.index; g.setAttribute( 'position', q.attributes.position ); g.setAttribute( 'uv', q.attributes.uv ); g.setAttribute( 'iSeed', new THREE.InstancedBufferAttribute( seed, 3 ) ); g.instanceCount = n;
	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide } ), box = vec3( 26, 14, 26 ), sd = attribute( 'iSeed', 'vec3' );
	const c = fract( sd.add( vec3( 0.35, - 0.5, 0.25 ).mul( U.time ).div( box ).mul( sd.y.add( 0.6 ) ) ).sub( cameraPosition.div( box ) ) ).sub( 0.5 ).mul( box ).add( cameraPosition );
	const a = cameraViewMatrix.mul( vec4( c, 1 ) ).xyz, b = cameraViewMatrix.mul( vec4( c.add( U.wind.mul( 0.011 ) ), 1 ) ).xyz, d = b.xy.sub( a.xy ), L = length( d ).max( 1e-4 ), dir = d.div( L ), nrm = vec2( dir.y.negate(), dir.x ), sz = sd.z.mul( 0.010 ).add( 0.007 );
	const t = positionGeometry.y.add( 0.5 ), pos = mix( a, b, t ).add( vec3( dir.mul( positionGeometry.y.mul( sz ) ).add( nrm.mul( positionGeometry.x.mul( sz ) ) ), 0 ) );
	m.vertexNode = cameraProjectionMatrix.mul( vec4( pos, 1 ) ); const dz = varying( a.z.negate() );
	m.colorNode = vec3( 1.25, 1.12, 1.05 ); m.opacityNode = smoothstep( 0.5, 0.1, abs( uv().x.sub( 0.5 ) ) ).mul( smoothstep( 1.2, 3, dz ) ).mul( smoothstep( 13, 7, dz ) ).mul( 0.42 );
	const mesh = new THREE.Mesh( g, m ); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add( mesh );
} )();

// ---------- Nachbearbeitung ----------
const prevVP = uniform( new THREE.Matrix4() ), camWorld = uniform( new THREE.Matrix4() ), projInv = uniform( new THREE.Matrix4() ), blurAmount = uniform( 1 );
function makePipeline( renderer, camera ) {
	const sp = pass( scene, camera, { samples: 4 } ); sp.setMRT( mrt( { output: vec4( squeeze( output.rgb.max( 0 ) ), output.a ) } ) ); const colT = sp.getTextureNode( 'output' ), depT = sp.getTextureNode( 'depth' ), suv = screenUV;
	const blurred = Fn( () => {
		const vp = getViewPosition( suv, depT.sample( suv ).r, projInv ), w = camWorld.mul( vec4( vp, 1 ) ).xyz;
		const pc = prevVP.mul( vec4( w, 1 ) ), pUV = getScreenPositionFromClip( pc );
		// Fahrer (Alpha 0) bleibt scharf und faerbt nicht auf den Schnee ab
		const own = colT.sample( suv ).a, keep = own.mul( smoothstep( 0.4, 2.4, length( w.sub( U.rider ) ) ).mul( 0.75 ).add( 0.25 ) );
		const v = suv.sub( pUV ).mul( blurAmount ).mul( keep ).toVar(), l = length( v ); v.mulAssign( min( float( 0.055 ).div( l.max( 1e-5 ) ), 1 ) );
		const j = fract( sin( dot( suv, vec2( 1271.9, 3117.7 ) ) ).mul( 4375.5 ) ).sub( 0.5 );
		const sum = vec4( colT.sample( suv ).rgb, 1 ).mul( 0.35 ).toVar(), n = MOBILE ? 7 : 9;
		for ( let i = 0; i < n; i ++ ) { const t = colT.sample( suv.sub( v.mul( float( i ).add( j ).div( n - 1 ) ) ).clamp( 0.001, 0.999 ) ), g = mix( float( 1 ), t.a, own ); sum.addAssign( vec4( t.rgb, 1 ).mul( g ) ); }
		return vec4( unsqueeze( sum.rgb.div( sum.a ) ), 1 );
	} )();
	const glow = bloom( vec4( unsqueeze( colT.rgb ).min( 14 ), 1 ), 0.11, 0.5, 4.5 );
	const graded = Fn( () => {
		const c = blurred.rgb.add( glow.rgb ).toVar(), q = suv.sub( 0.5 );
		c.mulAssign( dot( q, q ).mul( 0.55 ).oneMinus() );
		const t = renderOutput( vec4( c, 1 ), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace ).rgb.toVar(), l = dot( t, vec3( 0.2126, 0.7152, 0.0722 ) );
		t.assign( mix( vec3( l ), t, 1.14 ) ); // Saettigung
		t.addAssign( mix( vec3( - 0.012, 0.0, 0.034 ), vec3( 0.012, 0.002, - 0.008 ), smoothstep( 0.15, 0.8, l ) ) ); // kalte Schatten, warme Lichter
		t.assign( mix( t, t.mul( t ).mul( t.mul( - 2 ).add( 3 ) ), 0.20 ) );
		return vec4( t.clamp( 0, 1 ), 1 );
	} )();
	// Szene in variabler Aufloesung, danach in einem Durchgang scharf hochgerechnet (Catmull-Rom, 5 Abfragen)
	const low = rtt( graded, null, null, { type: THREE.UnsignedByteType, depthBuffer: false } ), px = uniform( new THREE.Vector2( 1, 1 ) );
	const up = Fn( () => {
		const q = screenUV.mul( px ), c = floor( q.sub( 0.5 ) ).add( 0.5 ), f = q.sub( c ), f2 = f.mul( f ), f3 = f2.mul( f );
		const w0 = f2.sub( f3.add( f ).mul( 0.5 ) ), w1 = f3.mul( 1.5 ).sub( f2.mul( 2.5 ) ).add( 1 ), w3 = f3.sub( f2 ).mul( 0.5 ), w2 = w0.add( w1 ).add( w3 ).oneMinus(), w12 = w1.add( w2 );
		const t0 = c.sub( 1 ).div( px ), t12 = c.add( w2.div( w12 ) ).div( px ), t3 = c.add( 2 ).div( px ), S = ( x, y, w ) => vec4( low.sample( vec2( x, y ) ).rgb, 1 ).mul( w );
		const r = S( t12.x, t0.y, w12.x.mul( w0.y ) ).add( S( t0.x, t12.y, w0.x.mul( w12.y ) ) ).add( S( t12.x, t12.y, w12.x.mul( w12.y ) ) ).add( S( t3.x, t12.y, w3.x.mul( w12.y ) ) ).add( S( t12.x, t3.y, w12.x.mul( w3.y ) ) );
		return vec4( r.rgb.div( r.a ).clamp( 0, 1 ), 1 );
	} )();
	const pl = new THREE.RenderPipeline( renderer, up ), dbs = new THREE.Vector2(); pl.outputColorTransform = false;
	pl.setScale = k => { sp.setResolutionScale( k ); low.setResolutionScale( k ); glow.setResolutionScale( k * 0.5 ); renderer.getDrawingBufferSize( dbs ); px.value.set( Math.floor( dbs.x * k ), Math.floor( dbs.y * k ) ); }; return pl;
}
