// ---------- Mitfahrer: gleiche Figur mit eigenen Farben, Schatten, Spuren und Namen ----------
const ghosts = new Map(), SHADOW_LAYER = 6;
function cloneRider( suit ) {
	const g = rider.clone(), map = new Map(), a = [], b = []; rider.traverse( o => a.push( o ) ); g.traverse( o => b.push( o ) ); a.forEach( ( o, i ) => map.set( o, b[ i ] ) );
	const parts = Object.fromEntries( Object.entries( riderParts ).map( ( [ k, v ] ) => [ k, Array.isArray( v ) ? v.map( o => map.get( o ) ) : map.get( v ) ] ) ), look = { suit: makeSuit( suit ), alpha: 1 };
	g.traverse( o => { if ( ! o.isMesh ) return; o.userData = {}; o.userData.look = look; o.layers.set( 0 ); o.layers.enable( 2 ); o.layers.enable( SHADOW_LAYER ); } );
	a.forEach( ( o, i ) => { if ( o.isSkinnedMesh ) b[ i ].bind( new THREE.Skeleton( parts.bones, o.skeleton.boneInverses ), o.bindMatrix ); } ); return { g, parts, look };
}
// Schatten: Silhouette aus Sicht der Sonne, als dunkle Flaeche auf den Schnee gelegt
const ghostCam = shadowCam.clone(); ghostCam.layers.set( SHADOW_LAYER );
function makeGhostShadow() {
	const NX = 5, NZ = 12, rt = new THREE.RenderTarget( 256, 256, { depthBuffer: false } ), geo = new THREE.PlaneGeometry( 1, 1, NX - 1, NZ - 1 ), m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ), alpha = uniform( 1 ), q = uv(); let s = float( 0 );
	for ( const [ x, y ] of [ [ 0, 0 ], [ 1, 0.3 ], [ - 0.4, 1 ], [ - 1, - 0.3 ], [ 0.4, - 1 ] ] ) s = s.add( texture( rt.texture, q.add( vec2( x, y ).mul( 0.006 ) ) ).level( 0 ).r ); m.colorNode = vec3( 0.03, 0.07, 0.20 ); m.opacityNode = s.div( 5 ).mul( alpha );
	const mesh = new THREE.Mesh( geo, m ), p = geo.attributes.position, t = geo.attributes.uv, flat = V3( - SUN.x, 0, - SUN.z ).normalize(), len = Math.min( 9, 1.7 * Math.hypot( SUN.x, SUN.z ) / Math.max( 0.1, SUN.y ) + 1.3 ), right = V3(), up = V3(), d = V3(); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add( mesh );
	return { mesh, draw( renderer, c, k ) {
		ghostCam.position.copy( c ).addScaledVector( SUN, 8 ); ghostCam.lookAt( c ); ghostCam.updateMatrixWorld(); right.setFromMatrixColumn( ghostCam.matrixWorld, 0 ); up.setFromMatrixColumn( ghostCam.matrixWorld, 1 ); alpha.value = k;
		for ( let j = 0, i = 0; j < NZ; j ++ ) for ( let n = 0; n < NX; n ++, i ++ ) { const f = lerp( - 0.9, len, j / ( NZ - 1 ) ), w = ( n / ( NX - 1 ) - 0.5 ) * SHADOW_SIZE, x = c.x + flat.x * f - flat.z * w, z = c.z + flat.z * f + flat.x * w, y = groundHeight( x, - z ) + 0.04; p.setXYZ( i, x, y, z ); d.set( x, y, z ).sub( c ); t.setXY( i, d.dot( right ) / SHADOW_SIZE + 0.5, 0.5 - d.dot( up ) / SHADOW_SIZE ); } p.needsUpdate = t.needsUpdate = true;
		const o = scene.overrideMaterial, env = scene.environment; scene.overrideMaterial = shadowMat; scene.environment = null; renderer.setRenderTarget( rt ); renderer.setClearColor( 0x000000, 1 ); renderer.clear(); renderer.render( scene, ghostCam ); renderer.setRenderTarget( null ); scene.overrideMaterial = o; scene.environment = env;
	} };
}
// Figuren werden aufgehoben: neue muessten beim Rennstart erst uebersetzt werden
const ghostPool = [], newGhost = colors => ( { ...cloneRider( colors ), shadow: makeGhostShadow() } );
function addGhost( id, name, colors ) {
	const q = ghostPool.pop() ?? newGhost( colors ), tag = document.createElement( 'div' ), st = { lean: 0, tuck: 0, comp: 0, air: 0, fall: 0, t: id * 7.3, airT: 0, pos: V3(), up: V3( 0, 1, 0 ), fwd: V3( 0, 0, - 1 ), vel: V3(), last: null }; tag.textContent = name; document.getElementById( 'tags' ).append( tag ); q.g.visible = false; scene.add( q.g );
	q.look.suit = makeSuit( colors ); q.look.alpha = 1; const G = { id, name, ...q, st, tag, replay: makeReplay(), pose: null }; G.shadow.mesh.visible = false; ghosts.set( id, G ); return G;
}
function dropGhosts() { for ( const G of ghosts.values() ) { G.g.visible = G.shadow.mesh.visible = false; G.tag.remove(); ghostPool.push( { g: G.g, parts: G.parts, look: G.look, shadow: G.shadow } ); } ghosts.clear(); }
// Einmal je Bild: T = Rennzeit des Gastgebers in ms, me = eigener Fahrer
function stepGhosts( dt, T, me, camera ) {
	for ( const G of ghosts.values() ) {
		const p = G.replay.at( T ), ds = p ? p.s - me.s : 1e9; G.pose = p; const seen = p && ds > - 45 && ds < 420; G.g.visible = seen; G.shadow.mesh.visible = false; if ( ! seen ) { G.st.last = null; continue; }
		if ( ! p.air && p.crash <= 0 ) p.y = groundHeight( p.x, p.s ); p.events = []; p.impact = 0; const st = G.st; st.t += dt; const q = poseRider( st, p, dt, G.g, G.parts ), near = Math.abs( ds ) < 13 && Math.abs( p.x - me.x ) < 13;
		trailRider( st, p, dt, q, G.g, { stamp: near, dust: ds < 90 ? 0.4 : 0 } ); bumpPoles( p );
		const d = Math.hypot( p.x - me.x, p.y - me.y, ds ), c = camera.position.distanceTo( st.pos ); G.look.alpha = Math.min( lerp( 0.6, 1, sstep( 0.4, 1.3, d ) ), lerp( 0.12, 1, sstep( 1.5, 4.5, c ) ) );
	}
}
const _tag = V3();
function drawGhosts( renderer, camera, w, h ) {
	for ( const G of ghosts.values() ) {
		const far = camera.position.distanceTo( G.st.pos ), on = G.g.visible; if ( on && far < 70 ) { G.shadow.mesh.visible = false; for ( const o of ghosts.values() ) o.keep = o.g.visible, o.g.visible = o === G; G.shadow.draw( renderer, _tag.copy( G.st.pos ).addScaledVector( G.st.up, 0.62 ), 0.55 * sstep( 70, 45, far ) * Math.min( 1, G.look.alpha * 1.3 ) * clampN( 1 - ( G.st.pos.y - groundHeight( G.st.pos.x, - G.st.pos.z ) ) / 6, 0.2, 1 ) ); for ( const o of ghosts.values() ) o.g.visible = o.keep; G.shadow.mesh.visible = true; }
		_tag.copy( G.st.pos ); _tag.y += 2.15; _tag.project( camera ); const show = on && _tag.z < 1 && Math.abs( _tag.x ) < 1.1 && Math.abs( _tag.y ) < 1.1 && far > 2.5; G.tag.style.opacity = show ? sstep( 260, 120, far ) : 0; if ( show ) G.tag.style.transform = `translate(-50%,-100%) translate(${ ( ( _tag.x + 1 ) / 2 * w ).toFixed( 1 ) }px,${ ( ( 1 - _tag.y ) / 2 * h ).toFixed( 1 ) }px) scale(${ lerp( 1, 0.75, sstep( 20, 120, far ) ).toFixed( 3 ) })`;
	}
}
