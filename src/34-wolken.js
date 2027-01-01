// ---------- Adelboden: Wolkenmeer. Oben Sonne, unten taucht die Piste hinein ----------
const cloudDeck = [];
function cloudSea( y0, lit, shade ) {
	// geballte Formen, in der Ferne groeber; mehrere Lagen mit Loechern geben weiche Kanten am Hang
	const H = ( x, z ) => { const a = fbm( x * 0.0017 + 7, z * 0.0026, 3 ), b = 1 - Math.abs( fbm( x * 0.0060 + 3, z * 0.0080 + 5, 4 ) * 2 - 1 ), c = 1 - Math.abs( fbm( x * 0.019, z * 0.024 + 2, 3 ) * 2 - 1 ); return ( a - 0.5 ) * 150 + ( b - 0.7 ) * 75 + ( c - 0.7 ) * 20; };
	const g = new THREE.PlaneGeometry( 1, 1, 260, 300 ).rotateX( - Math.PI / 2 ), p = g.attributes.position, hh = new Float32Array( p.count );
	for ( let k = 0; k < p.count; k ++ ) { const u = p.getX( k ) * 2, v = 0.5 - p.getZ( k ), x = Math.sign( u ) * Math.pow( Math.abs( u ), 1.5 ) * 5200, z = 300 - Math.pow( v, 1.7 ) * 7500, h = H( x, z ); hh[ k ] = h; p.setXYZ( k, x, h, z ); }
	g.setAttribute( 'aH', new THREE.BufferAttribute( hh, 1 ) ); g.computeVertexNormals();
	for ( let i = 0; i < 6; i ++ ) {
		const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide } ), wp = positionWorld, q = N( wp.xz.mul( 0.0075 ).add( i * 0.31 ) ), far = length( wp.xz.sub( cameraPosition.xz ) ), n = normalize( normalWorldGeometry ), top = smoothstep( - 55, 55, attribute( 'aH', 'float' ).add( q.b.sub( 0.5 ).mul( 46 ) ) ), sunny = smoothstep( 0.05, 0.75, dot( n, U.sun ) );
		m.colorNode = mix( vec3( ...shade ), vec3( ...lit ), top.mul( 0.45 ).add( sunny.mul( 0.55 ) ) ); m.opacityNode = smoothstep( 0.10 + i * 0.06, 0.50 + i * 0.06, top.mul( 0.6 ).add( q.a.mul( 0.4 ) ) ).mul( i ? 0.5 : 0.92 ).mul( smoothstep( 90, 420, far ) ).mul( U.deep.oneMinus() );
		const e = new THREE.Mesh( g, m ); e.position.y = y0 + i * 5; e.renderOrder = 1; e.frustumCulled = false; scene.add( e ); cloudDeck.push( e );
	}
}
