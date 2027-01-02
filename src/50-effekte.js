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
	m.colorNode = mix( vec3( ...THEME.puff[ 0 ] ), vec3( ...THEME.puff[ 1 ] ), smoothstep( - 0.45, 0.5, rr.x.mul( 0.8 ).add( rr.y.mul( 0.6 ) ).add( n.sub( 0.5 ).mul( 0.7 ) ) ).mul( 0.8 ).add( 0.1 ) );
	m.opacityNode = mix( soft, grain, d.z ).mul( d.x ).clamp( 0, 1 );
	const mesh = new THREE.Mesh( g, m ); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add( mesh );
	const P = Array.from( { length: PUFFS }, () => ( { life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0, r: 0, a: 0, w: Math.random() } ) ); let head = 0;
	return {
		get broken() { return A.array.some( Number.isNaN ) || B.array.some( Number.isNaN ); }, // fuer Tests: kaputte Zahlen wuerden als Kaesten gezeichnet
		emit( x, y, z, vx, vy, vz, size, life, alpha, grain ) { if ( FX.dust < 1 && Math.random() >= FX.dust ) return; const p = P[ head = ( head + 1 ) % PUFFS ]; Object.assign( p, { x, y, z, vx, vy, vz, s: size, max: life, life, a: alpha, g: grain, r: Math.random() * TAU } ); },
		step( dt ) {
			for ( let i = 0; i < PUFFS; i ++ ) {
				const p = P[ i ]; if ( p.life <= 0 ) { A.setXYZW( i, 0, - 9999, 0, 0 ); B.setXYZW( i, 0, 0, 0, 0 ); continue; }
				p.life -= dt; const k = Math.exp( - dt * ( p.g ? 0.7 : 2.6 ) ); p.vx = p.vx * k + 0.5 * dt; p.vz *= k; p.vy = p.vy * k - dt * ( p.g ? 8.5 : 1.0 ); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
				const t = 1 - p.life / p.max, sz = p.g ? p.s : p.s * ( 0.35 + 2.1 * Math.sqrt( t ) ); A.setXYZW( i, p.x, p.y, p.z, sz ); B.setXYZW( i, p.a * Math.min( 1, t * 14 ) * Math.max( 0, 1 - t ) ** 1.3, p.r + t, p.g, p.w );
			}
			A.needsUpdate = B.needsUpdate = true;
		}
	};
} )();

// ---------- Einzelne Flocken in der Luft, bei Tempo zu Strichen gezogen ----------
( () => {
	const wet = THEME.below?.flakes, n = ( MOBILE ? 260 : 380 ) * ( THEME.flakes[ 1 ] > 1 || wet ? 4 : 1 ), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry( 1, 1 ), R = makeRandom( 3 ), seed = new Float32Array( n * 3 ).map( R ); g.index = q.index; g.setAttribute( 'position', q.attributes.position ); g.setAttribute( 'uv', q.attributes.uv ); g.setAttribute( 'iSeed', new THREE.InstancedBufferAttribute( seed, 3 ) ); g.instanceCount = n;
	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide } ), box = vec3( 26, 14, 26 ), sd = attribute( 'iSeed', 'vec3' );
	const c = fract( sd.add( vec3( 0.35, - 0.5, 0.25 ).mul( U.time ).div( box ).mul( sd.y.add( 0.6 ) ) ).sub( cameraPosition.div( box ) ) ).sub( 0.5 ).mul( box ).add( cameraPosition );
	const a = cameraViewMatrix.mul( vec4( c, 1 ) ).xyz, b = cameraViewMatrix.mul( vec4( c.add( U.wind.mul( 0.011 ) ), 1 ) ).xyz, d = b.xy.sub( a.xy ), L = length( d ).max( 1e-4 ), dir = d.div( L ), nrm = vec2( dir.y.negate(), dir.x ), sz = sd.z.mul( 0.010 ).add( 0.007 ).mul( wet ? mix( float( THEME.flakes[ 0 ] ), wet[ 0 ], U.deep ) : THEME.flakes[ 0 ] );
	const t = positionGeometry.y.add( 0.5 ), pos = mix( a, b, t ).add( vec3( dir.mul( positionGeometry.y.mul( sz ) ).add( nrm.mul( positionGeometry.x.mul( sz ) ) ), 0 ) );
	m.vertexNode = cameraProjectionMatrix.mul( vec4( pos, 1 ) ); const dz = varying( a.z.negate() );
	m.colorNode = wet ? mix( vec3( ...THEME.flakes[ 2 ] ), vec3( ...wet[ 2 ] ), U.deep ) : vec3( ...THEME.flakes[ 2 ] ); m.opacityNode = smoothstep( 0.5, 0.1, abs( uv().x.sub( 0.5 ) ) ).mul( smoothstep( 1.2, 3, dz ) ).mul( smoothstep( 13, 7, dz ) ).mul( wet ? mix( varying( step( sd.x.add( sd.z ).fract(), 0.25 ) ).mul( 0.42 ), Math.min( 0.95, 0.42 * wet[ 1 ] ), U.deep ) : Math.min( 0.95, 0.42 * THEME.flakes[ 1 ] ) );
	const mesh = new THREE.Mesh( g, m ); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add( mesh );
} )();

// ---------- Nachbearbeitung ----------
const prevVP = uniform( new THREE.Matrix4() ), camWorld = uniform( new THREE.Matrix4() ), projInv = uniform( new THREE.Matrix4() ), blurAmount = uniform( 1 );
function makePipeline( renderer, camera, sun ) {
	const sp = pass( scene, camera, { samples: 4 } ); sp.setMRT( mrt( { output: vec4( squeeze( output.rgb.max( 0 ) ), output.a ) } ) ); const colT = sp.getTextureNode( 'output' ), depT = sp.getTextureNode( 'depth' ), suv = screenUV;
	const viewAt = uv => getViewPosition( uv, depT.sample( uv ).r, projInv ), projY = uniform( 1 ), halfPx = uniform( new THREE.Vector2( 1, 1 ) ), px = uniform( new THREE.Vector2( 1, 1 ) );
	let parts = [], scaleNow = 1;

	// Umgebungsschatten und Lichtstrahlen in halber Aufloesung: r = Verdeckung, g = Entfernung, b = Licht in der Luft
	const airAndOcclusion = ( ao, rays ) => {
		const raw = rtt( Fn( () => {
			const p = viewAt( suv ).toVar(), dist = p.z.negate(), cell = floor( suv.mul( halfPx ) ), dither = fract( cell.x.mul( 0.25 ).add( fract( cell.y.mul( 0.25 ) ).mul( 4 ).mul( 0.3125 ) ) ).add( fract( cell.y.mul( 0.5 ) ).mul( 0.125 ) ), occ = float( 1 ).toVar(), air = float( 0 ).toVar();
			if ( ao ) If( dist.lessThan( 70 ), () => {
				const e = vec2( 1, 0 ).div( halfPx ), g = vec2( 0, 1 ).div( halfPx ), l = p.sub( viewAt( suv.sub( e ) ) ), r = viewAt( suv.add( e ) ).sub( p ), d = p.sub( viewAt( suv.sub( g ) ) ), u = viewAt( suv.add( g ) ).sub( p );
				const nx = select( abs( l.z ).lessThan( abs( r.z ) ), l, r ), ny = select( abs( d.z ).lessThan( abs( u.z ) ), d, u ), n0 = normalize( nx.cross( ny ) ), n = n0.mul( sign( dot( n0, p ) ).negate() ).toVar();
				const R = mix( float( 0.55 ), 1.6, smoothstep( 4, 40, dist ) ), rad = R.mul( projY ).div( dist ).mul( 0.5 ).min( 0.16 ), sum = float( 0 ).toVar();
				for ( let i = 0; i < ao; i ++ ) {
					const a = dither.mul( TAU ).add( i * 2.4 ), k = float( i + 0.5 ).add( dither.sub( 0.5 ) ).div( ao ).max( 0.06 ), o = vec2( cos( a ).mul( halfPx.y ).div( halfPx.x ), sin( a ) ).mul( k.mul( rad ) ), v = viewAt( suv.add( o ).clamp( 0.001, 0.999 ) ).sub( p ), q = dot( v, v );
					sum.addAssign( max( dot( v, n ).sub( dist.mul( 0.004 ).add( 0.015 ) ), 0 ).div( q.add( 0.02 ) ).mul( smoothstep( R.mul( R ).mul( 2.5 ), 0, q ) ).mul( R ) );
				}
				occ.assign( sum.mul( 1.5 / ao ).oneMinus().clamp( 0, 1 ) ); occ.assign( mix( occ, 1, smoothstep( 35, 70, dist ) ) );
			} );
			if ( rays ) {
				const w = camWorld.mul( vec4( p, 1 ) ).xyz, d = w.sub( cameraPosition ), L = length( d ), dir = d.div( L ), D = L.min( 110 ), lit = float( 0 ).toVar();
				for ( let i = 0; i < rays; i ++ ) {
					const t = float( i ).add( dither ).div( rays ), at = cameraPosition.add( dir.mul( D.mul( t.mul( t ).mul( 0.6 ).add( t.mul( 0.4 ) ) ) ) ), q = lightShadowMatrix( sun ).mul( vec4( at, 1 ) ), c = q.xyz.div( q.w );
					lit.addAssign( texture( sun.shadow.map.depthTexture, vec2( c.x, c.y.oneMinus() ) ).compare( c.z ).r.mul( t.mul( 1.2 ).add( 0.4 ) ) ); // z faellt ausserhalb der Karte auf "beleuchtet"
				}
				const s = max( dot( dir, U.sun ), 0 ); air.assign( lit.div( rays ).mul( D.div( 110 ) ).mul( pow( s, 4 ).mul( 0.5 ).add( 0.035 ) ) );
			}
			return vec4( occ, dist.min( 500 ), air, 1 );
		} )(), null, null, { type: THREE.HalfFloatType, depthBuffer: false } );
		// Vier weiche Abfragen glaetten das 4x4-Muster, ohne ueber Tiefenkanten zu laufen
		const soft = rtt( Fn( () => {
			const m = raw.sample( suv ), sum = vec4( 0 ).toVar(); for ( const [ x, y ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ - 1, 1 ], [ 1, 1 ] ] ) { const t = raw.sample( suv.add( vec2( x, y ).div( halfPx ) ) ), k = exp( abs( t.g.sub( m.g ) ).div( m.g.mul( 0.04 ).add( 0.05 ) ).negate() ).add( 0.001 ); sum.addAssign( vec4( t.r.mul( k ), 0, t.b.mul( k ), k ) ); }
			return vec4( sum.r.div( sum.a ), m.g, sum.b.div( sum.a ), 1 );
		} )(), null, null, { type: THREE.HalfFloatType, depthBuffer: false } );
		parts.push( [ raw, 0.5 ], [ soft, 0.5 ] ); return soft;
	};

	const build = () => {
		for ( const [ p ] of parts ) p.dispose(); parts = [];
		const half = FX.ao || FX.rays ? airAndOcclusion( FX.ao, FX.rays ) : null;
		const moved = () => {
			if ( ! FX.blur ) return unsqueeze( colT.sample( suv ).rgb );
			const vp = viewAt( suv ), w = camWorld.mul( vec4( vp, 1 ) ).xyz, pc = prevVP.mul( vec4( w, 1 ) ), pUV = getScreenPositionFromClip( pc );
			// Fahrer (Alpha 0) bleibt scharf und faerbt nicht auf den Schnee ab
			const own = colT.sample( suv ).a.clamp( 0, 1 )/* additives Leuchten hebt Alpha ueber 1 */, keep = own.mul( smoothstep( 0.4, 2.4, length( w.sub( U.rider ) ) ).mul( 0.75 ).add( 0.25 ) );
			const v = suv.sub( pUV ).mul( blurAmount ).mul( keep ).toVar(), l = length( v ); v.mulAssign( min( float( 0.055 ).div( l.max( 1e-5 ) ), 1 ) );
			const j = fract( sin( dot( suv, vec2( 1271.9, 3117.7 ) ) ).mul( 4375.5 ) ).sub( 0.5 ), sum = vec4( colT.sample( suv ).rgb, 1 ).mul( 0.35 ).toVar(), n = FX.blur;
			for ( let i = 0; i < n; i ++ ) { const t = colT.sample( suv.sub( v.mul( float( i ).add( j ).div( n - 1 ) ) ).clamp( 0.001, 0.999 ) ), g = mix( float( 1 ), t.a.clamp( 0, 1 ), own ); sum.addAssign( vec4( t.rgb, 1 ).mul( g ) ); }
			return unsqueeze( sum.rgb.div( sum.a ) );
		};
		const glow = FX.glow ? bloom( vec4( unsqueeze( colT.rgb ).min( 14 ), 1 ), 0.11, 0.5, 4.5 ) : null; if ( glow ) parts.push( [ glow, 0.5 ] );
		const graded = Fn( () => {
			const c = moved().toVar(), q = suv.sub( 0.5 );
			if ( half ) { const h = half.sample( suv ); if ( FX.ao ) c.mulAssign( mix( vec3( 0.22, 0.27, 0.40 ), vec3( 1 ), h.r ) ); if ( FX.rays ) c.addAssign( vec3( ...THEME.air ).mul( U.deep.oneMinus() ).mul( h.b ).mul( dot( c, vec3( 0.3 ) ).mul( 0.7 ).add( 1 ).reciprocal() ) );/* heller Schnee wird kaum ueberstrahlt */ }
			if ( glow ) c.addAssign( glow.rgb );
			c.mulAssign( dot( q, q ).mul( 0.55 ).oneMinus() );
			if ( FX.lines ) { // feine Striche vom Fluchtpunkt nach aussen, erst ab etwa 100 km/h
				const r = vec2( q.x.mul( px.x ).div( px.y ), q.y.add( 0.06 ) ), a = atan( r.y, r.x ).mul( 460 / TAU ), id = floor( a ), tick = floor( U.time.mul( 16 ) ), h = fract( sin( id.mul( 127.1 ).add( tick.mul( 311.7 ) ) ).mul( 43758.5 ) ), from = fract( h.mul( 57.3 ) ).mul( 0.25 ).add( 0.42 );
				c.addAssign( vec3( 1.5, 1.35, 1.25 ).mul( smoothstep( 0.93, 0.995, h ) ).mul( smoothstep( 0.5, 0.15, abs( fract( a ).sub( 0.5 ) ) ) ).mul( smoothstep( from, from.add( 0.4 ), length( r ) ) ).mul( smoothstep( 27, 42, U.speed ) ).mul( 0.13 ) );
			}
			const t = renderOutput( vec4( c, 1 ), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace ).rgb.toVar();
			if ( FX.grade ) { // Farbstimmung der Strecke: Saettigung, kalte Schatten, warme Lichter, Kontrast
				const l = dot( t, vec3( 0.2126, 0.7152, 0.0722 ) ); t.assign( mix( vec3( l ), t, GRADE.sat ) ); t.addAssign( mix( vec3( ...GRADE.cool ), vec3( ...GRADE.warm ), smoothstep( 0.15, 0.8, l ) ) );
				t.assign( mix( t, t.mul( t ).mul( t.mul( - 2 ).add( 3 ) ), GRADE.contrast ) );
			}
			return vec4( t.clamp( 0, 1 ), 1 );
		} )();
		// Szene in variabler Aufloesung, danach in einem Durchgang scharf hochgerechnet (Catmull-Rom, 5 Abfragen)
		const low = rtt( graded, null, null, { type: THREE.UnsignedByteType, depthBuffer: false } ); parts.push( [ low, 1 ] );
		return Fn( () => {
			const q = screenUV.mul( px ), c = floor( q.sub( 0.5 ) ).add( 0.5 ), f = q.sub( c ), f2 = f.mul( f ), f3 = f2.mul( f );
			const w0 = f2.sub( f3.add( f ).mul( 0.5 ) ), w1 = f3.mul( 1.5 ).sub( f2.mul( 2.5 ) ).add( 1 ), w3 = f3.sub( f2 ).mul( 0.5 ), w2 = w0.add( w1 ).add( w3 ).oneMinus(), w12 = w1.add( w2 );
			const t0 = c.sub( 1 ).div( px ), t12 = c.add( w2.div( w12 ) ).div( px ), t3 = c.add( 2 ).div( px ), S = ( x, y, w ) => vec4( low.sample( vec2( x, y ) ).rgb, 1 ).mul( w );
			const r = S( t12.x, t0.y, w12.x.mul( w0.y ) ).add( S( t0.x, t12.y, w0.x.mul( w12.y ) ) ).add( S( t12.x, t12.y, w12.x.mul( w12.y ) ) ).add( S( t3.x, t12.y, w3.x.mul( w12.y ) ) ).add( S( t12.x, t3.y, w12.x.mul( w3.y ) ) ), out = r.rgb.div( r.a ).toVar();
			if ( FX.fringe ) { // Farbsaeume nur am Rand und nur bei sehr hohem Tempo
				const e = screenUV.sub( 0.5 ), k = smoothstep( 0.05, 0.3, dot( e, e ) ).mul( smoothstep( 31, 43, U.speed ) ), o = e.mul( k.mul( 0.0065 ) ); out.assign( mix( out, vec3( low.sample( screenUV.sub( o ) ).r, out.g, low.sample( screenUV.add( o ) ).b ), smoothstep( 0, 0.15, k ) ) );
			}
			return vec4( out.clamp( 0, 1 ), 1 );
		} )();
	};
	const keepRays = FX.rays; FX.rays = 0; // die Schattenkarte entsteht erst mit dem ersten Bild
	const pl = new THREE.RenderPipeline( renderer, build() ), dbs = new THREE.Vector2(); pl.outputColorTransform = false; FX.rays = keepRays;
	pl.setScale = k => { scaleNow = k; sp.setResolutionScale( k ); for ( const [ p, f ] of parts ) p.setResolutionScale( k * f ); renderer.getDrawingBufferSize( dbs ); px.value.set( Math.floor( dbs.x * k ), Math.floor( dbs.y * k ) ); halfPx.value.set( Math.max( 1, Math.floor( dbs.x * k * 0.5 ) ), Math.max( 1, Math.floor( dbs.y * k * 0.5 ) ) ); };
	pl.rebuild = () => { pl.outputNode = build(); pl.needsUpdate = true; pl.setScale( scaleNow ); };
	pl.frame = () => { projY.value = camera.projectionMatrix.elements[ 5 ]; };
	return pl;
}
