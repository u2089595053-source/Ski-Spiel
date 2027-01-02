// ---------- Streif: blaue Linien im Schnee, Fanraenge an den Spruengen und im Ziel ----------
function blueLines( c ) {
	const k = new Kit(), m = new THREE.MeshStandardNodeMaterial( { transparent: true, depthWrite: false, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2 } ), wp = positionWorld; m.colorNode = vec3( ...c ); m.opacityNode = smoothstep( 0.5, 0.25, abs( uv().x.sub( 0.5 ) ) ).mul( N( wp.xz.mul( 0.35 ) ).b.mul( 0.9 ).add( 0.35 ) ).mul( 0.85 ).clamp( 0, 1 );
	const strip = ( at, n ) => { const g = new THREE.PlaneGeometry( 1, 1, 2, n ), p = g.attributes.position; for ( let i = 0; i < p.count; i ++ ) { const [ x, s ] = at( p.getX( i ) + 0.5, 0.5 - p.getY( i ) ); p.setXYZ( i, x, groundHeight( x, s ) + 0.05, - s ); } g.computeVertexNormals(); const q = g.attributes.normal; for ( let i = 0; i < q.count; i ++ ) if ( q.getY( i ) < 0 ) q.setXYZ( i, - q.getX( i ), - q.getY( i ), - q.getZ( i ) ); k.frame( 0, 0, 0 ); k.add( m, g ); };
	for ( let a = 0; a < RUN1; a += 100 ) for ( const sd of [ - 1, 1 ] ) strip( ( w, t ) => { const s = a + t * 100; return [ centerX( s ) + sd * ( halfWidth( s ) - 3.2 ) + ( w - 0.5 ) * 0.55, s ]; }, 140 );
	for ( const j of KICKERS ) for ( const d of [ - 0.5, - 9, - 20, - 32 ] ) strip( ( w, t ) => { const s = j.s + d + ( w - 0.5 ) * 0.7; return [ centerX( s ) + ( t - 0.5 ) * 2 * ( halfWidth( s ) - 3.2 ), s ]; }, 70 );
	k.flush( false );
}
function buildStreif() {
	blueLines( [ 0.02, 0.10, 0.62 ] );
	const R = makeRandom( 21 ), list = [], inNet = ( s, sd ) => NETS.some( n => n[ 2 ] === sd && s > n[ 0 ] + 0.5 && s < n[ 1 ] - 0.5 );
	for ( const [ a, b, rows, full ] of THEME.fans ) for ( const sd of [ - 1, 1 ] ) for ( let r = 0; r < rows; r ++ ) for ( let s = a + R(); s < b; s += 0.70 + R() * 0.40 ) {
		if ( R() > full * ( 1 - r * 0.12 ) || ! inNet( s, sd ) || Math.abs( s - RUN1 ) < 7 || Math.abs( s - 4 ) < 8 ) continue;
		const u = sd * ( halfWidth( s ) + 2.75 + r * 0.92 + R() * 0.35 ), x = centerX( s ) + u, q = R(), pose = q < 0.17 ? 0 : q < 0.40 ? 1 : q < 0.62 ? 2 : q < 0.72 ? 3 : q < 0.83 ? 4 : 5;
		// Blick zur Piste, etwas bergauf, den Fahrern entgegen
		list.push( [ x, groundAt( s, u ) - 0.03, - s, ( sd > 0 ? Math.PI / 2 : - Math.PI / 2 ) + sd * ( 0.45 + ( R() - 0.5 ) * 0.7 ), pose, r ] );
	}
	addFans( MOBILE ? list.filter( ( _, i ) => i % 3 ) : list ); addFlags( fanCrowd.filter( f => f.pose === 3 ).map( ( f, i ) => ( { ...f, flag: i * 5 % 8 } ) ) );
}
