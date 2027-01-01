// ---------- Gerechneter Himmel: Farbverlauf, Wolken, Sterne, Mond, Polarlicht. Liefert [Umgebungslicht, Himmelsfarbe] ----------
function makeSky() {
	const k = THEME.sky, W = 64, H = 32, d = new Float32Array( W * H * 4 ), top = k.top, hor = k.horizon, gnd = k.ground, v = new THREE.Vector3();
	for ( let j = 0; j < H; j ++ ) for ( let i = 0; i < W; i ++ ) { const el = ( ( j + 0.5 ) / H - 0.5 ) * Math.PI, az = ( ( i + 0.5 ) / W - 0.5 ) * TAU; v.set( Math.cos( el ) * Math.cos( az ), Math.sin( el ), Math.cos( el ) * Math.sin( az ) ); const t = Math.pow( Math.max( 0, v.y ), 0.55 ), g = sstep( 0.02, - 0.06, v.y ), s = Math.pow( Math.max( 0, v.dot( SUN ) ), 24 ) * k.halo; for ( let c = 0; c < 3; c ++ ) d[ ( j * W + i ) * 4 + c ] = lerp( lerp( hor[ c ], top[ c ], t ), gnd[ c ], g ) + s * THEME.sunColor[ c ]; d[ ( j * W + i ) * 4 + 3 ] = 1; }
	const env = new THREE.DataTexture( d, W, H, THREE.RGBAFormat, THREE.FloatType ); env.mapping = THREE.EquirectangularReflectionMapping; env.minFilter = env.magFilter = THREE.LinearFilter; env.needsUpdate = true;
	const color = Fn( () => {
		const q = normalize( positionWorld.sub( cameraPosition ) ), y = q.y.max( 0 ), c = mix( vec3( ...hor ), vec3( ...top ), pow( y, 0.55 ) ).toVar(), s = max( dot( q, U.sun ), 0 ), p = q.xz.div( y.add( 0.22 ) );
		if ( k.clouds ) { const n = N( p.mul( vec2( 0.05, 0.11 ) ) ).a.mul( 0.6 ).add( N( p.mul( vec2( 0.17, 0.33 ) ) ).b.mul( 0.4 ) ); c.assign( mix( c, vec3( ...k.cloudColor ), smoothstep( 0.48, 0.80, n ).mul( k.clouds ).mul( smoothstep( 0.02, 0.2, y ) ) ) ); }
		if ( k.stars ) { const g = p.mul( 70 ), id = floor( g ), h = fract( sin( dot( id, vec2( 127.1, 311.7 ) ) ).mul( 43758.5 ) ), o = fract( g ).sub( 0.5 ); c.addAssign( vec3( 0.9, 0.95, 1.2 ).mul( smoothstep( 0.972, 1, h ) ).mul( smoothstep( 0.22, 0.05, length( o ) ) ).mul( k.stars ).mul( smoothstep( 0.06, 0.3, y ) ) ); }
		if ( k.aurora ) { // Vorhaenge: schmale Baender, nach oben auslaufend
			for ( const [ f, off, amp ] of [ [ 1.0, 0.42, 1 ], [ 1.7, 0.60, 0.6 ] ] ) { const az = atan( q.x, q.z.negate() ), wob = N( vec2( az.mul( 0.10 * f ).add( U.time.mul( 0.0015 ) ), off ) ).a.sub( 0.5 ).mul( 0.55 ), low = float( 0.03 ).add( off * 0.24 ).add( wob ), e = y.sub( low ), ray = N( vec2( az.mul( 1.3 * f ).add( U.time.mul( 0.004 ) ), 0.3 ) ).b.mul( 0.75 ).add( 0.35 ); const band = smoothstep( 0, 0.035, e ).mul( exp( e.max( 0 ).mul( - 7 ) ) ).mul( ray ); c.addAssign( mix( vec3( 0.10, 1.0, 0.42 ), vec3( 0.55, 0.16, 0.85 ), smoothstep( 0.04, 0.26, e ) ).mul( band ).mul( k.aurora * amp ) ); } }
		if ( k.ring ) { // 22-Grad-Ring mit Nebensonnen, wie er in Eisnebel entsteht
			const ang = acos( dot( q, U.sun ).clamp( - 1, 1 ) ).mul( 180 / Math.PI ), r = ang.sub( 22 ), band = smoothstep( - 1.1, 0, r ).mul( exp( r.max( 0 ).mul( - 0.34 ) ) ), tint = mix( vec3( 1.5, 0.72, 0.42 ), vec3( 0.85, 1.05, 1.25 ), smoothstep( - 0.6, 2.2, r ) ), dogs = exp( q.y.sub( U.sun.y ).abs().mul( - 26 ) ); c.addAssign( tint.mul( band ).mul( dogs.mul( 2.6 ).add( 0.42 ) ).mul( k.ring ) ); c.addAssign( vec3( 1.2, 1.05, 0.85 ).mul( exp( ang.mul( - 0.22 ) ).mul( 0.9 ) ) ); }
		c.assign( mix( c, hazeColor( q ), smoothstep( k.fogTo ?? 0.13, 0, q.y ).mul( k.fogMix ?? 0.6 ) ) );
		if ( THEME.below ) c.assign( mix( c, mix( vec3( ...THEME.below.haze ), vec3( ...THEME.below.top ), pow( y, 0.7 ) ), U.deep ) );
		return c.add( vec3( ...THEME.sunColor ).mul( U.deep.oneMinus() ).mul( pow( s, 300 ).mul( k.disc * 0.05 ).add( smoothstep( k.discSize ?? 0.99965, ( k.discSize ?? 0.99965 ) + 0.0002, s ).mul( k.disc ) ) ) );
	} )();
	return [ env, color ];
}
