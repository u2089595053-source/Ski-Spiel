// ---------- Nachtslalom: Flutlicht, Kippstangen, Zielraum ----------
const floods = ( k, M, spots, c = [ 0.85, 0.94, 1.15 ], cone = true ) => { const pts = [], lampM = glowM( c, 9 ), cm = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending } ); const v = uv().y, V = normalize( cameraPosition.sub( positionWorld ) ); cm.colorNode = vec3( ...c ).mul( pow( v, 2.2 ).mul( 0.085 ) ).mul( pow( abs( dot( normalize( normalWorldGeometry ), V ) ), 1.5 ) ); for ( const [ s, sd, H = 15 ] of spots ) { const u = sd * ( halfWidth( s ) + 5 ), x = centerX( s ) + u, y = groundAt( s, u ); k.frame( x, y, - s ); k.add( M.iron, new THREE.CylinderGeometry( 0.14, 0.26, H, 10 ), 0, H / 2, 0 ); k.box( M.iron, 2.9, 1.5, 0.15, - sd * 0.2, H, 0, sd * 0.5 ); for ( let i = 0; i < 8; i ++ ) k.add( lampM, new THREE.CylinderGeometry( 0.28, 0.28, 0.14, 14 ).rotateX( Math.PI / 2 ), - sd * 0.2 + ( i % 4 - 1.5 ) * 0.68, H + ( i < 4 ? 0.34 : - 0.34 ), 0.14 ); pts.push( [ x, y + H, - s ] ); if ( cone ) { const L = Math.hypot( u, H ) * 1.05, g = new THREE.CylinderGeometry( 0.7, 7.5, L, 28, 1, true ); g.translate( 0, - L / 2, 0 ); k.add( cm, g, 0, H, 0, 0, 0, - sd * Math.atan2( Math.abs( u ), H ) * 0.95 ); } } halos( pts, c, 9, 0.9 ); };
// Kippstangen: innere Stange mit Fahne, kippt bei Beruehrung weg und federt zurueck
const poles = [];
function addPoles( list ) {
	const mats = [ [ 0.85, 0.02, 0.03 ], [ 0.02, 0.10, 0.85 ] ].map( c => { const m = std( vec3( ...c ), { roughness: 0.4, side: THREE.DoubleSide } ); m.emissiveNode = vec3( ...c ).mul( 0.9 ); return m; } ), stick = new THREE.CylinderGeometry( 0.024, 0.024, 2, 8 ), flag = new THREE.PlaneGeometry( 0.56, 0.36 ); stick.translate( 0, 0.9, 0 ); flag.translate( 0, 1.5, 0.03 );
	list.forEach( ( { s, u, side }, i ) => { const x = centerX( s ) + u, g = new THREE.Group(); for ( const q of [ stick, flag ] ) { const m = new THREE.Mesh( q, mats[ i % 2 ] ); m.castShadow = m.receiveShadow = true; g.add( m ); } g.position.set( x, groundAt( s, u ), - s ); g.rotation.order = 'YXZ'; scene.add( g ); poles.push( { g, x, s, side, a: 0, v: 0 } ); } );
}
function stepPoles( dt, p ) {
	for ( const q of poles ) {
		if ( ! p.air && Math.abs( p.s - q.s ) < 0.9 && Math.abs( p.x - q.x ) < 0.62 && q.a < 0.3 ) { q.v = 9; cue( 'stange' ); }
		if ( ! q.a && ! q.v ) continue; for ( let n = Math.ceil( dt / 0.008 ), h = dt / ( n || 1 ); n > 0; n -- ) { q.v += ( - 130 * q.a - 7 * q.v ) * h; q.a = Math.min( 1.45, q.a + q.v * h ); } if ( Math.abs( q.a ) + Math.abs( q.v ) < 0.01 ) q.a = q.v = 0; q.g.rotation.x = - q.a;
	}
}
function buildNight() {
	const k = new Kit(), M = { iron: std( vec3( 0.02 ), { roughness: 0.5, metalness: 0.4 } ) }, spots = []; for ( let s = 20, i = 0; s < RUN1 + 60; s += 52, i ++ ) spots.push( [ s, i % 2 ? - 1 : 1, 13 ] );
	for ( let i = 0; i < spots.length; i += 4 ) { floods( k, M, spots.slice( i, i + 4 ), [ 0.85, 1.0, 1.1 ] ); k.flush(); }
	// Zuschauer saeumen nur die letzten Meter und den Zielraum
	const R = makeRandom( 12 ), ppl = []; for ( const sd of [ - 1, 1 ] ) for ( let s = RUN1 - 70; s < RUN1 + 80; s += 0.75 ) for ( let r = 0; r < 2; r ++ ) if ( R() < 0.62 && Math.abs( s - RUN1 ) > 5 ) { const u = sd * ( halfWidth( s ) + 2.6 + r * 1.1 + R() * 0.4 ); ppl.push( [ centerX( s ) + u, groundAt( s, u ), - s ] ); } crowd( ppl );
}
