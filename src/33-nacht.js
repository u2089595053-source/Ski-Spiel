// ---------- Nachtslalom: Flutlicht, Kippstangen, Zielraum ----------
const floods = ( k, M, spots, c = [ 0.85, 0.94, 1.15 ], cone = true ) => { const pts = [], lampM = glowM( c, 9 ), cm = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending } ); const v = uv().y, V = normalize( cameraPosition.sub( positionWorld ) ); cm.colorNode = vec3( ...c ).mul( pow( v, 2.2 ).mul( 0.085 ) ).mul( pow( abs( dot( normalize( normalWorldGeometry ), V ) ), 1.5 ) ); for ( const [ s, sd, H = 15 ] of spots ) { const u = sd * ( halfWidth( s ) + 5 ), x = centerX( s ) + u, y = groundAt( s, u ); k.frame( x, y, - s ); k.add( M.iron, new THREE.CylinderGeometry( 0.14, 0.26, H, 10 ), 0, H / 2, 0 ); k.box( M.iron, 2.9, 1.5, 0.15, - sd * 0.2, H, 0, sd * 0.5 ); for ( let i = 0; i < 8; i ++ ) { const a = sd * 0.5, q = ( i % 4 - 1.5 ) * 0.68; k.add( lampM, new THREE.CylinderGeometry( 0.28, 0.28, 0.14, 14 ).rotateX( Math.PI / 2 ), - sd * 0.2 + q * Math.cos( a ) + 0.14 * Math.sin( a ), H + ( i < 4 ? 0.34 : - 0.34 ), 0.14 * Math.cos( a ) - q * Math.sin( a ), a ); } pts.push( [ x, y + H, - s ] ); if ( cone ) { const L = Math.hypot( u, H ) * 1.05, g = new THREE.CylinderGeometry( 0.7, 7.5, L, 28, 1, true ); g.translate( 0, - L / 2, 0 ); k.add( cm, g, 0, H, 0, 0, 0, - sd * Math.atan2( Math.abs( u ), H ) * 0.95 ); } } halos( pts, c, 9, 0.9 ); };
// Kippstangen: innere Stange mit Fahne, kippt bei Beruehrung weg und federt zurueck
const poles = [];
function addPoles( list ) {
	// Lichtstab: leuchtet von innen und wirft einen Schein auf den Schnee
	const V = vec3, pools = [], cyl = ( r, h, y ) => new THREE.CylinderGeometry( r, r, h, 10 ).translate( 0, y, 0 ), add = ( g, geo, m ) => { const e = new THREE.Mesh( geo, m ); e.castShadow = e.receiveShadow = true; g.add( e ); };
	const cs = [ [ 0.0, 0.85, 0.62 ], [ 0.85, 0.02, 0.55 ] ], tube = cs.map( c => { const m = std( V( ...c ) ); m.emissiveNode = V( ...c ).add( 0.06 ).mul( 1.5 ); return m; } ), base = std( V( 0.02 ) ), a = cyl( 0.042, 1.75, 0.98 ), b = cyl( 0.055, 0.24, 0.02 ), cap = cyl( 0.05, 0.07, 1.88 );
	const make = ( g, i ) => { add( g, a, tube[ i % 2 ] ); add( g, b, base ); add( g, cap, base ); pools[ i % 2 ] ??= []; pools[ i % 2 ].push( i ); };
	list.forEach( ( { s, u, side }, i ) => { const x = centerX( s ) + u, g = new THREE.Group(); make( g, i ); g.position.set( x, groundAt( s, u ), - s ); g.rotation.order = 'YXZ'; scene.add( g ); poles.push( { g, x, s, side, a: 0, v: 0 } ); } );
	pools.forEach( ( l, c ) => { const k = new Kit(), m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending } ), r = length( uv().sub( 0.5 ) ).mul( 2 ); m.colorNode = V( ...cs[ c ] ).mul( pow( smoothstep( 1, 0, r ), 2.2 ).mul( 0.34 ) ); for ( const i of l ) { const { s, u } = list[ i ], x = centerX( s ) + u, g = new THREE.PlaneGeometry( 5, 5, 6, 6 ).rotateX( - Math.PI / 2 ), p = g.attributes.position; for ( let n = 0; n < p.count; n ++ ) p.setY( n, groundHeight( x + p.getX( n ), s - p.getZ( n ) ) + 0.05 ); k.frame( x, 0, - s ); k.add( m, g ); } k.flush( false ); halos( l.map( i => { const { s, u } = list[ i ]; return [ centerX( s ) + u, groundAt( s, u ) + 1, - s ]; } ), cs[ c ], 2.6, 0.28 ); } );
}
const bumpPoles = ( p, own = false ) => { if ( ! p.air ) for ( const q of poles ) if ( Math.abs( p.s - q.s ) < 0.9 && Math.abs( p.x - q.x ) < 0.62 && q.a < 0.3 ) { q.v = 9; if ( own ) cue( 'stange' ); } };
function stepPoles( dt, p ) {
	bumpPoles( p, true );
	for ( const q of poles ) {
		if ( ! q.a && ! q.v ) continue; for ( let n = Math.ceil( dt / 0.008 ), h = dt / ( n || 1 ); n > 0; n -- ) { q.v += ( - 130 * q.a - 7 * q.v ) * h; q.a = Math.min( 1.45, q.a + q.v * h ); } if ( Math.abs( q.a ) + Math.abs( q.v ) < 0.01 ) q.a = q.v = 0; q.g.rotation.x = - q.a;
	}
}
function buildNight() {
	const k = new Kit(), M = { iron: std( vec3( 0.02 ), { roughness: 0.5, metalness: 0.4 } ) }, spots = []; for ( let s = 20, i = 0; s < RUN1 + 60; s += 52, i ++ ) spots.push( [ s, i % 2 ? - 1 : 1, 13 ] );
	for ( let i = 0; i < spots.length; i += 4 ) { floods( k, M, spots.slice( i, i + 4 ), [ 0.85, 1.0, 1.1 ] ); k.flush(); }
	// Zuschauer saeumen nur die letzten Meter und den Zielraum
	const R = makeRandom( 12 ), ppl = []; for ( const sd of [ - 1, 1 ] ) for ( let s = RUN1 - 70; s < RUN1 + 80; s += 0.75 ) for ( let r = 0; r < 2; r ++ ) if ( R() < 0.62 && Math.abs( s - RUN1 ) > 5 ) { const u = sd * ( halfWidth( s ) + 2.6 + r * 1.1 + R() * 0.4 ); ppl.push( fanSpot( R, s, u, r ) ); }
	addFans( ppl, 12 ); addFlags( fanFlags() );
}
