const ui = id => document.getElementById( id );
const state = { run: null, s: RUN0, v: 0, lean: 0, tuck: 0, comp: 0, air: 0, fall: 0, t: 0, paused: false, bot: false, pos: V3(), up: V3( 0, 1, 0 ), fwd: V3( 0, 0, - 1 ), vel: V3( 0, 0, - 5 ), last: null, fade: 1, shake: 0, airT: 0 };
const view = { yaw: 0, pitch: 0, zoom: 1, pos: V3(), look: V3(), dir: V3( 0, - 0.4, - 1 ).normalize(), roll: 0, drop: 0, ready: false };
const camera = new THREE.PerspectiveCamera( 60, 1, 0.12, 9000 );

// ---------- Eingabe ----------
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'tuck', KeyS: 'tuck', Space: 'jump', KeyR: 'restart', Escape: 'pause' };
const held = { left: new Set(), right: new Set(), tuck: new Set(), jump: new Set() }; let jumpEdge = false;
const press = ( a, src ) => { if ( a === 'jump' && ! held.jump.size ) jumpEdge = true; held[ a ]?.add( src ); ui( 'hint' ).classList.add( 'gone' ); }, release = src => { for ( const k in held ) held[ k ].delete( src ); };
function readInput() {
	if ( state.bot ) return botInput( state.run );
	const i = { steer: ( held.right.size ? 1 : 0 ) - ( held.left.size ? 1 : 0 ), tuck: held.tuck.size > 0, jump: jumpEdge }; jumpEdge = false; return i;
}
function restart() { state.run = newRun(); state.last = null; view.ready = false; state.fall = state.air = state.shake = 0; state.tumble = 0; syncState( 1 / 60 ); }

// Physik -> sichtbarer Zustand, einmal je Bild
function syncState( dt ) {
	const st = state, p = st.run, k = r => 1 - Math.exp( - dt * r ); st.t += dt; U.time.value = st.t;
	st.s = p.s; st.v = speedOf( p ); st.pos.set( p.x, p.y, - p.s ); st.vel.set( p.vx, p.vy, - p.vs );
	st.lean += ( p.lean - st.lean ) * k( 26 ); st.tuck = p.tuck * ( p.crash > 0 ? 0 : 1 ); st.comp = p.comp + vnoise( st.t * 3.1, 1 ) * 0.9 - 0.45; st.air += ( ( p.air && p.airT > 0.05 ? 1 : 0 ) - st.air ) * k( 9 ); st.fall += ( ( p.crash > 0 ? 1 : 0 ) - st.fall ) * k( p.crash > 0 ? 14 : 6 );
	if ( p.air ) st.airT = p.airT; else st.airT += dt; // Bewegung laeuft beim Landen weich aus
	const e = 0.4, n = groundNormal( p.x + Math.sin( p.yaw ) * 0.4, p.s + Math.cos( p.yaw ) * 0.4, 1.1 );
	if ( p.air && p.crash <= 0 ) { const h = Math.hypot( p.vx, p.vs ) || 1, sl = clampN( p.vy / h + 0.12, - 1, 0.5 ), q = V3( - sl * p.vx / h, 1, sl * p.vs / h ).normalize(); st.up.lerp( q, k( 3 ) ).normalize(); } else st.up.lerp( n, k( 18 ) ).normalize();
	const yaw = p.yaw + st.lean * 0.05; st.fwd.set( Math.sin( yaw ), 0, - Math.cos( yaw ) ); st.fwd.addScaledVector( st.up, - st.fwd.dot( st.up ) ).normalize(); const right = st.fwd.clone().cross( st.up ).normalize();
	rider.quaternion.setFromRotationMatrix( _mA.makeBasis( right, st.up, st.fwd.clone().negate() ) ); rider.position.copy( st.pos ).addScaledVector( st.up, 0.016 );
	if ( st.fall > 0.01 ) { // Sturz: kippt auf die Seite, rollt und steht am Ende wieder auf
		const c = p.crash > 0 ? 2.1 - p.crash : 2.1, roll = p.crashSide * st.fall * ( 1.45 + ( p.crash > 0 ? sstep( 0, 1.2, c ) * TAU : 0 ) ), spin = p.crashSide * sstep( 0, 1.5, c ) * 2.6 * st.fall;
		rider.quaternion.multiply( new THREE.Quaternion().setFromAxisAngle( V3( 0, 1, 0 ), spin ) ).multiply( new THREE.Quaternion().setFromAxisAngle( V3( 0, 0, 1 ), - roll ) );
		rider.position.addScaledVector( st.up, 0.26 * st.fall ).sub( V3( 0, 0.62 * st.fall, 0 ).applyQuaternion( rider.quaternion ) ).addScaledVector( st.up, 0.06 * st.fall );
	}
	const P = solvePose( { lean: st.lean * ( 1 - st.fall ), tuck: st.tuck, comp: st.comp, t: st.t, air: st.air, fall: st.fall, airT: st.airT } ); P.tuck = st.tuck; P.leanV = st.lean * ( 1 - st.fall ); applyPose( P ); rider.updateMatrixWorld( true );

	// Spuren
	const al = Math.abs( st.lean ), sl = Math.abs( p.slip ), foot = [ P.footL, P.footR ].map( f => f.clone().add( V3( 0, 0, 0.25 ) ).applyMatrix4( rider.matrixWorld ) ), outer = st.lean > 0 ? 0 : 1, down = ! p.air;
	if ( down && st.last ) foot.forEach( ( f, i ) => {
		const l = st.last[ i ], d = f.clone().sub( l ); if ( d.length() > 5 ) return; d.y = 0; d.normalize(); const nx = - d.z * 0.25, nz = d.x * 0.25, w = lerp( 0.05, 0.030, al ) + Math.min( 0.12, sl * 0.2 ) + st.fall * 0.08, dep = ( i === outer ? 1 : 0.72 ) * lerp( 0.62, 1, al );
		const sg = - Math.sign( st.lean ) * al, a = [ 0.25, dep, sg, w ], b = [ - 0.25, dep, sg, w ]; stampBatch.add( [ l.x + nx, l.z + nz, l.x - nx, l.z - nz, f.x + nx, f.z + nz, f.x - nx, f.z - nz ], [ a, b, a, b ] );
	} );
	st.last = down ? foot : null;
	// Schneestaub: Carven, Driften, Landen, Sturz, Tiefschnee
	const o = foot[ outer ], sd = - Math.sign( st.lean || 1 ), R = Math.random, fast = sstep( 3, 14, st.v ), power = Math.max( sstep( 0.25, 0.9, al ), sstep( 0.10, 0.5, sl ) * 1.15, p.deep * 0.9, st.fall ) * fast, cnt = down ? ( 0.4 * fast + power * 4.2 ) * dt * 60 : 0;
	const puff = ( n, out0, up, size, al2 ) => { for ( let i = 0; i < n; i ++ ) { if ( R() > n - i ) break; const out = ( 1.5 + R() * 4.5 ) * out0, fw = 0.35 + R() * 0.3, j = ( R() - 0.3 ) * 1.1, tr = R() * dt; spray.emit( o.x - st.fwd.x * j - st.vel.x * tr, o.y + 0.05 - st.vel.y * tr, o.z - st.fwd.z * j - st.vel.z * tr, st.vel.x * fw + right.x * sd * out, st.vel.y * fw + 0.5 + R() * up, st.vel.z * fw + right.z * sd * out, size * ( 0.5 + R() ), 0.45 + R() * 0.75, al2, 0 ); } };
	puff( cnt, 0.25 + power, 2.2 * power, 0.22 + 0.24 * power, 0.16 + 0.55 * Math.min( 1, power ) );
	for ( let i = 0; i < cnt * 1.3; i ++ ) { if ( R() > cnt * 1.3 - i ) break; const out = ( 1 + R() * 7 ) * power, tr = R() * dt; spray.emit( o.x - st.fwd.x * R() * 0.7 - st.vel.x * tr, o.y + 0.03 - st.vel.y * tr, o.z - st.fwd.z * R() * 0.7 - st.vel.z * tr, st.vel.x * ( 0.5 + R() * 0.35 ) + right.x * sd * out, st.vel.y * 0.6 + 1 + R() * 4 * power, st.vel.z * ( 0.5 + R() * 0.35 ) + right.z * sd * out, 0.012 + R() * R() * 0.035, 0.3 + R() * 0.6, 0.9, 1 ); }
	for ( const ev of p.events ) if ( ev === 'land' ) { st.shake = Math.min( 1, p.impact / 9 ); for ( let i = 0; i < 26; i ++ ) { const a = R() * TAU, q = 1 + R() * 3.5; spray.emit( st.pos.x + Math.cos( a ) * 0.3, st.pos.y + 0.05, st.pos.z + Math.sin( a ) * 0.3, st.vel.x * 0.55 + Math.cos( a ) * q, st.vel.y * 0.5 + 0.6 + R() * 2, st.vel.z * 0.55 + Math.sin( a ) * q, 0.3 + R() * 0.5, 0.5 + R() * 0.7, 0.55, 0 ); } } else if ( ev === 'crash' ) st.shake = 1;
	p.events.length = 0; st.shake *= Math.exp( - dt * 5 );
	spray.step( dt ); U.rider.value.copy( st.pos ); U.speed.value = st.v; U.wind.value.copy( st.vel ); updateTreeLod( st.s );
	st.fade = Math.min( sstep( RUN1, RUN1 - 16, st.s ), 1 ); camStep( dt );
}
let acc = 0;
function advance( dt ) { acc = Math.min( acc + dt, 0.1 ); let n = 0; while ( acc >= STEP ) { physicsStep( state.run, readInput() ); acc -= STEP; n ++; } if ( n ) { if ( state.run.s > RUN1 ) restart(); else syncState( n * STEP ); } return n * STEP; }

// ---------- Kamera ----------
// follow: groesster Schwenk (rad), soft: wie schnell er erreicht wird, spring: Traegheit, roll: Neigung in Kurven
const CAM = { follow: 0.34, soft: 1.0, spring: 2.6, roll: 0.03 };
function camStep( dt ) {
	const st = state, p = st.run, port = camera.aspect < 1, D = ( port ? 4.7 : 4.5 ) * view.zoom, k = r => view.ready ? 1 - Math.exp( - dt * r ) : 1;
	// Ruhige Fuehrung: Blick bleibt an der Piste, schwingt begrenzt und gedaempft mit der Fahrtrichtung mit
	const L = 16, c = Math.atan( ( centerX( p.s + L ) - centerX( p.s ) ) / L ), rel = p.crash > 0 ? 0 : wrapAngle( Math.atan2( p.vx, Math.max( p.vs, 0.1 ) ) - c ), goal = c + CAM.follow * Math.tanh( rel / CAM.soft );
	if ( ! view.ready ) { view.ang = goal; view.angV = 0; view.slope = null; }
	for ( let n = Math.ceil( dt / 0.01 ), h = dt / ( n || 1 ), w = CAM.spring; n > 0; n -- ) { view.angV += ( w * w * ( goal - view.ang ) - 2 * w * view.angV ) * h; view.ang += view.angV * h; }
	const fx = Math.sin( view.ang ), fs = Math.cos( view.ang ), hang = ( terrainHeight( p.x + fx * L, p.s + fs * L, false ) - terrainHeight( p.x - fx * 4, p.s - fs * 4, false ) ) / ( L + 4 );
	view.slope = view.slope === null ? hang : view.slope + ( hang - view.slope ) * k( p.air ? 0.8 : 2 ); view.dir.set( fx, view.slope, - fs ).normalize();
	const d = view.dir.clone().applyAxisAngle( V3( 0, 1, 0 ), view.yaw ), side = d.clone().cross( V3( 0, 1, 0 ) ).normalize(); d.applyAxisAngle( side, - view.pitch );
	view.drop += ( ( p.air ? 0 : clampN( p.comp, 0, 3 ) * 0.05 ) - view.drop ) * k( 12 );
	const focus = st.pos.clone().addScaledVector( st.up.clone().lerp( V3( 0, 1, 0 ), 0.75 ), 0.75 ), free = clampN( Math.abs( view.yaw ) + Math.abs( view.pitch ) * 2, 0, 1 ); focus.y -= view.drop;
	const q = focus.clone().addScaledVector( d, - D ).add( V3( 0, lerp( 1.05, 0.25, free ) * view.zoom, 0 ) ), gh = groundHeight( q.x, - q.z ) + 0.55; if ( q.y < gh ) q.y = gh;
	view.pos.copy( q ); view.look.copy( focus ).addScaledVector( d, lerp( port ? 5.5 : 5.0, 0, free ) ).add( V3( 0, lerp( port ? 1.9 : 2.2, 0.15, free ), 0 ) );
	view.roll += ( st.lean * CAM.roll * ( 1 - free ) - view.roll ) * k( 2.5 ); view.ready = true; applyCamera();
}
function applyCamera() {
	camera.position.copy( view.pos ); camera.up.set( 0, 1, 0 ); camera.lookAt( view.look ); camera.rotateZ( - view.roll + Math.sin( state.t * 47 ) * 0.006 * state.shake ); camera.rotateX( Math.sin( state.t * 39 ) * 0.006 * state.shake );
	const port = camera.aspect < 1, f = ( port ? 70 : 57 ) + sstep( 14, 42, state.v ) * 8; if ( Math.abs( f - camera.fov ) > 0.01 ) { camera.fov = camera.fov + ( f - camera.fov ) * 0.12; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
}

// ---------- Aufbau ----------
const bytes = id => { const b = atob( ui( id ).textContent.trim() ), a = new Uint8Array( b.length ); for ( let i = 0; i < b.length; i ++ ) a[ i ] = b.charCodeAt( i ); ui( id ).remove(); return a; };
async function start() {
	const tell = async t => { ui( 'loadText' ).textContent = t; await new Promise( r => setTimeout( r, 20 ) ); };
	const renderer = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance', forceWebGL: location.hash === '#webgl' } );
	await renderer.init(); ui( 'stage' ).appendChild( renderer.domElement );
	renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 0.50;
	const backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

	await tell( 'Himmel wird geladen' );
	const ENV = 0.62, h = new HDRLoader().parse( bytes( 'envData' ).buffer ), env = new THREE.DataTexture( h.data, h.width, h.height, THREE.RGBAFormat, h.type );
	env.mapping = THREE.EquirectangularReflectionMapping; env.minFilter = env.magFilter = THREE.LinearFilter; env.flipY = true; env.needsUpdate = true; scene.environment = env; scene.environmentIntensity = ENV;
	const bmp = await createImageBitmap( new Blob( [ bytes( 'skyData' ) ], { type: 'image/jpeg' } ), { imageOrientation: 'flipY' } ), sky = new THREE.Texture( bmp ); sky.flipY = false; sky.wrapS = THREE.RepeatWrapping; sky.minFilter = sky.magFilter = THREE.LinearFilter; sky.generateMipmaps = false; sky.needsUpdate = true;
	const sm = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide, depthWrite: false, fog: false } );
	sm.colorNode = Fn( () => {
		const d = normalize( positionWorld.sub( cameraPosition ) ), el = asin( d.y.clamp( - 1, 1 ) ).div( Math.PI / 2 ), v = pow( texture( sky, vec2( atan( d.z, d.x ).div( TAU ).add( 0.5 ), el.clamp( 0.002, 0.998 ) ) ).rgb, vec3( 2.2 ) ).min( 0.94 );
		const c = v.mul( 1.5 ).div( v.oneMinus() ).mul( ENV ).mul( mix( vec3( 1.35, 1.5, 2.1 ), vec3( 2.5, 1.6, 1.5 ), smoothstep( 0.42, 0.02, el ) ) ), s = max( dot( d, U.sun ), 0 );
		return mix( c, hazeColor( d ), smoothstep( 0.13, 0.0, el ).mul( 0.6 ) ).add( vec3( 1, 0.74, 0.46 ).mul( smoothstep( 0.99965, 0.9999, s ).mul( 60 ).add( pow( s, 300 ).mul( 1.6 ) ) ) );
	} )();
	const dome = new THREE.Mesh( new THREE.SphereGeometry( 8000, 48, 24 ), sm ); dome.renderOrder = - 10; dome.frustumCulled = false; scene.add( dome );
	scene.fogNode = hazeNode();

	await tell( 'Berg wird geformt' );
	const snowM = makeSnowMaterial(), ROWS = nearS.length - 1, CH = 6;
	for ( let c = 0; c < CH; c ++ ) { const a = Math.round( ROWS * c / CH ), b = Math.round( ROWS * ( c + 1 ) / CH ), m = new THREE.Mesh( gridGeometry( nearGrid, a, b ), snowM ); m.receiveShadow = true; scene.add( m ); }
	// Ferne Berge: unter der feinen Piste ausgespart bzw. abgesenkt
	const inside = k => { const x = farGrid.pos[ k * 3 ], s = - farGrid.pos[ k * 3 + 2 ]; return Math.abs( x - centerX( s ) ) < 96 && s > S0 + 20 && s < S1 - 20; };
	for ( let k = 0; k < farGrid.nx * farGrid.ns; k ++ ) if ( inside( k ) ) farGrid.pos[ k * 3 + 1 ] -= 9;
	const fm = new THREE.Mesh( gridGeometry( farGrid, 0, farGrid.ns - 1, ( i, j ) => { const k = j * farGrid.nx + i; return inside( k ) && inside( k + 1 ) && inside( k + farGrid.nx ) && inside( k + farGrid.nx + 1 ); } ), makeMountainMaterial() ); fm.receiveShadow = true; fm.frustumCulled = false; scene.add( fm );
	await tell( 'Wald wächst' ); addTrees(); addRocks();
	await tell( 'Piste wird gesichert' ); addNets(); addGates( gates ); addHuts();
	await tell( 'Fahrer macht sich bereit' ); buildRider();

	// Abendsonne mit einmal berechneter, grosser Schattenkarte
	const sun = new THREE.DirectionalLight( new THREE.Color( 1.0, 0.70, 0.45 ), 10.5 ), box = new THREE.Box3(), mid = V3( centerX( 330 ), profile( 330 ), - 330 ); sun.target.position.copy( mid ); sun.position.copy( mid ).addScaledVector( SUN, 400 ); scene.add( sun, sun.target );
	const sc = sun.shadow.camera; sc.up.copy( V3( 0, Math.cos( 0.41 ), - Math.sin( 0.41 ) ) ); { const o = new THREE.Object3D(); const m = new THREE.Matrix4().lookAt( sun.position, mid, sc.up ); o.quaternion.setFromRotationMatrix( m ).invert(); const p = V3(); for ( let s = - 20; s <= 700; s += 12 ) for ( let u = - 50; u <= 46; u += 12 ) for ( const t of [ 0, 17 ] ) { const x = centerX( s ) + u; p.set( x, groundHeight( x, s ) + t, - s ).sub( sun.position ).applyQuaternion( o.quaternion ); box.expandByPoint( p ); } }
	Object.assign( sc, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: Math.max( 1, - box.max.z - 60 ), far: - box.min.z + 20 } ); sc.updateProjectionMatrix();
	const mx = MOBILE ? 4096 : Math.min( 8192, 8192 ), ratio = ( box.max.y - box.min.y ) / ( box.max.x - box.min.x ); sun.castShadow = true; sun.shadow.mapSize.set( mx, clampN( Math.round( mx * ratio * 1.4 / 256 ) * 256, 1024, 4096 ) ); sun.shadow.bias = - 0.0006; sun.shadow.normalBias = 0.12; sun.shadow.radius = 1.6; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;

	const pipeline = makePipeline( renderer, camera );
	renderer.setRenderTarget( trackRT ); renderer.setClearColor( 0x000000, 1 ); renderer.clear(); renderer.setRenderTarget( null );

	// ---------- Groesse und automatische Aufloesung ----------
	// scale = gerechnete Pixel je CSS-Pixel; out = Pixel der Leinwand je CSS-Pixel
	let scale = MOBILE ? 1.0 : 1.2, ceiling = 2, out = 1;
	const resize = () => { const w = innerWidth, h = innerHeight; if ( ! w || ! h ) return; camera.aspect = w / h; camera.updateProjectionMatrix(); out = Math.min( devicePixelRatio, Math.max( 1, Math.sqrt( ( MOBILE ? 1.9e6 : 3.6e6 ) / ( w * h ) ) ) ); renderer.setPixelRatio( out ); renderer.setSize( w, h ); setScale( scale ); };
	const setScale = s => { scale = clampN( s, 0.75, Math.min( out, 1.7 ) ); pipeline.setScale( scale / out ); };
	addEventListener( 'resize', resize ); resize();

	// ---------- Bild ----------
	const vpOld = new THREE.Matrix4(), vp = new THREE.Matrix4(), calcVP = m => m.copy( camera.projectionMatrix ).multiply( camera.matrixWorldInverse ); let moved = 0;
	const tracks = () => {
		const r = state.pos, h = TRACK_SIZE / 2; eraseBatch.add( [ r.x - h, r.z - h, r.x + h, r.z - h, r.x - h, r.z - h + 6, r.x + h, r.z - h + 6 ], [ [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ] ] );
		eraseBatch.flush(); stampBatch.flush(); renderer.autoClear = false; renderer.setRenderTarget( trackRT ); renderer.render( trackScene, trackCam ); renderer.setRenderTarget( null ); renderer.autoClear = true;
	};
	let target = null;
	const draw = () => {
		if ( state.paused ) camStep( 0 ); calcVP( vp ); if ( ! moved || ! view.old ) vpOld.copy( vp ); prevVP.value.copy( vpOld ); camWorld.value.copy( camera.matrixWorld ); projInv.value.copy( camera.projectionMatrixInverse ); dome.position.copy( camera.position );
		blurAmount.value = moved ? 0.85 * STEP / moved : 0;
		tracks();
		renderRiderShadow( renderer, scene, state.pos.clone().addScaledVector( state.up, 0.62 ).add( V3( state.up.x, 0, 0 ) ) );
		renderer.setRenderTarget( target ); pipeline.render(); renderer.setRenderTarget( null ); ui( 'fade' ).style.opacity = 1 - state.fade; ui( 'speed' ).textContent = Math.round( state.v * 3.6 );
	};

	const after = () => { vpOld.copy( vp ); view.old = true; };

	// ---------- Bedienung ----------
	const el = renderer.domElement, pts = new Map(); let pinch = 0, tap = 0;
	el.addEventListener( 'pointerdown', e => { pts.set( e.pointerId, [ e.clientX, e.clientY ] ); try { el.setPointerCapture( e.pointerId ); } catch {} const n = performance.now(); if ( pts.size === 1 ) { if ( n - tap < 300 ) resetView(); tap = n; } pinch = 0; } );
	el.addEventListener( 'pointermove', e => { if ( ! state.paused ) return; const p = pts.get( e.pointerId ); if ( ! p ) return; const dx = e.clientX - p[ 0 ], dy = e.clientY - p[ 1 ]; p[ 0 ] = e.clientX; p[ 1 ] = e.clientY; if ( pts.size === 1 ) { view.yaw -= dx * 0.006; view.pitch = clampN( view.pitch + dy * 0.004, - 0.5, 1.1 ); } else if ( pts.size === 2 ) { const [ a, b ] = [ ...pts.values() ], d = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ); if ( pinch ) view.zoom = clampN( view.zoom * pinch / d, 0.35, 3 ); pinch = d; } } );
	for ( const t of [ 'pointerup', 'pointercancel' ] ) el.addEventListener( t, e => { pts.delete( e.pointerId ); pinch = 0; } );
	el.addEventListener( 'wheel', e => { e.preventDefault(); view.zoom = clampN( view.zoom * Math.exp( e.deltaY * 0.001 ), 0.35, 3 ); }, { passive: false } );
	const pause = on => { state.paused = on ?? ! state.paused; document.body.classList.toggle( 'paused', state.paused ); document.body.classList.remove( 'showpad' ); for ( const k in held ) held[ k ].clear(); if ( ! state.paused ) resetView(); };
	const resetView = () => { view.yaw = view.pitch = 0; view.zoom = 1; };
	ui( 'pause' ).onclick = () => pause(); ui( 'resume' ).onclick = () => pause( false ); ui( 'restart' ).onclick = () => { restart(); pause( false ); };
	let fit = 0; ui( 'outfit' ).onclick = () => { fit = ( fit + 1 ) % OUTFITS.length; setOutfit( fit ); ui( 'outfit' ).textContent = 'Outfit: ' + OUTFITS[ fit ].name; };
	// Tastenstil: wechselbar, wird gemerkt (falls der Browser das Speichern erlaubt)
	const store = { get: k => { try { return localStorage.getItem( k ); } catch { return null; } }, set: ( k, v ) => { try { localStorage.setItem( k, v ); } catch { /* ohne Speicher gilt die Wahl bis zum Neuladen */ } } };
	let padStyle = + ( store.get( 'ski.tasten' ) ?? 1 ); if ( ! PADS[ padStyle ] ) padStyle = 1;
	const drawPad = () => { ui( 'pad' ).className = 's' + padStyle; ui( 'pad' ).innerHTML = padHTML( padStyle ); ui( 'padStyle' ).textContent = 'Tasten: ' + PADS[ padStyle ]; }; drawPad();
	ui( 'padStyle' ).onclick = () => { padStyle = ( padStyle + 1 ) % PADS.length; store.set( 'ski.tasten', padStyle ); drawPad(); document.body.classList.add( 'showpad' ); };
	addEventListener( 'keydown', e => { const a = KEYS[ e.code ]; if ( ! a || e.metaKey || e.ctrlKey || e.altKey ) return; if ( state.paused && a !== 'pause' && a !== 'restart' ) return; e.preventDefault(); if ( e.repeat ) return; if ( a === 'pause' ) pause(); else if ( a === 'restart' ) { restart(); pause( false ); } else press( a, e.code ); } );
	addEventListener( 'keyup', e => release( e.code ) ); addEventListener( 'blur', () => { for ( const k in held ) held[ k ].clear(); } );
	// Touch: ein Finger darf von links nach rechts rutschen, mehrere Finger gleichzeitig
	const pad = ui( 'pad' ), hit = e => document.elementFromPoint( e.clientX, e.clientY )?.closest?.( '[data-act]' )?.dataset.act, show = () => pad.querySelectorAll( '[data-act]' ).forEach( b => b.classList.toggle( 'on', held[ b.dataset.act ].size > 0 ) );
	pad.addEventListener( 'pointerdown', e => { const a = hit( e ); if ( ! a ) return; e.preventDefault(); e.target.releasePointerCapture?.( e.pointerId ); press( a, e.pointerId ); show(); } );
	addEventListener( 'pointermove', e => { if ( ! Object.values( held ).some( h => h.has( e.pointerId ) ) ) return; const a = hit( e ); if ( a && ! held[ a ].has( e.pointerId ) ) { release( e.pointerId ); press( a, e.pointerId ); show(); } } );
	for ( const t of [ 'pointerup', 'pointercancel' ] ) addEventListener( t, e => { release( e.pointerId ); show(); } );
	for ( const t of [ 'touchstart', 'touchend', 'contextmenu', 'dblclick' ] ) pad.addEventListener( t, e => e.preventDefault(), { passive: false } );
	if ( matchMedia( '(any-pointer: coarse)' ).matches ) document.body.classList.add( 'touch' );

	// ---------- Leistungstest: nacheinander Teile abschalten und Bildzeit messen ----------
	const ofKind = f => { const l = []; scene.traverse( o => { if ( o.isMesh && f( o ) ) l.push( o ); } ); return l; };
	const hide = f => { const l = ofKind( f ).filter( o => o.visible ); l.forEach( o => o.visible = false ); return () => l.forEach( o => o.visible = true ); };
	let bench = null;
	ui( 'bench' ).onclick = () => {
		pause( false ); state.bot = true; restart(); ui( 'result' ).textContent = ''; const keep = scale, trees = new Set( treeGroups.flatMap( g => g.lods ) ), plain = new THREE.MeshStandardNodeMaterial( { color: 0xdde4ee } );
		const simple = m => () => { const l = ofKind( o => o.material === m ); l.forEach( o => o.material = plain ); return () => l.forEach( o => o.material = m ); };
		bench = { i: - 1, t: 0, rows: [], keep, tests: [ [ 'Alles an', () => () => {} ], [ 'Ohne Bäume an der Piste', () => { for ( const t of trees ) t.layers.set( 5 ); return () => { for ( const t of trees ) t.layers.set( 0 ); }; } ], [ 'Ohne fernen Wald', () => hide( o => o === farForest ) ], [ 'Ohne Fahrer', () => { rider.visible = false; return () => { rider.visible = true; }; } ], [ 'Schnee ohne Details', simple( snowM ) ], [ 'Berge ohne Details', simple( fm.material ) ], [ 'Ohne Schneestaub', () => hide( o => o.renderOrder >= 5 ) ], [ 'Halbe Auflösung', () => { setScale( 0.75 ); return () => setScale( 1.5 ); } ] ] };
		setScale( 1.5 ); document.body.classList.add( 'bench' );
	};
	const benchStep = ( dt, cpu ) => {
		const b = bench; b.t += dt; if ( b.i >= 0 && b.t > 0.9 ) { b.n ++; b.sum += dt; b.cpu += cpu; }
		if ( b.i >= 0 && b.t < 2.9 ) return; if ( b.i >= 0 ) { b.undo(); b.rows.push( `${ b.tests[ b.i ][ 0 ] }: ${ ( b.sum / Math.max( 1, b.n ) * 1000 ).toFixed( 1 ) } ms (Rechnen ${ ( b.cpu / Math.max( 1, b.n ) ).toFixed( 1 ) })` ); }
		b.i ++; b.t = b.n = b.sum = b.cpu = 0; ui( 'result' ).textContent = b.rows.join( '\n' );
		if ( b.i < b.tests.length ) { b.undo = b.tests[ b.i ][ 1 ](); ui( 'benchNow' ).textContent = `Leistungstest ${ b.i + 1 }/${ b.tests.length }`; return; }
		bench = null; state.bot = false; setScale( b.keep ); document.body.classList.remove( 'bench' ); ui( 'result' ).textContent = `${ backend }, ${ innerWidth }×${ innerHeight }, Pixel ${ devicePixelRatio }\n` + b.rows.join( '\n' ); restart(); pause( true );
	};

	restart(); await tell( 'Licht wird gesetzt' ); if ( ! window.skiManual ) { draw(); after(); }
	window.skiDebug = { camera, state, view, rider, scene, sun, seek( s, act ) { state.bot = true; if ( ! act && state.run.s > s ) restart(); view.old = false; for ( let i = 0; i < 3000 && ( act ? i < s * 60 : state.run.s < s ); i ++ ) { calcVP( vpOld ); if ( act ) state.bot = false; for ( let k = 0; k < 2; k ++ ) physicsStep( state.run, act ? act( state.run, i / 60 ) : readInput() ); moved = 2 * STEP; syncState( moved ); if ( act || state.run.s > s - 24 ) tracks(); else stampBatch.flush(); } view.old = true; }, physics: { newRun, physicsStep, crashRun }, restart, draw, setOutfit, async capture() { const w = innerWidth, h = innerHeight; target ??= new THREE.RenderTarget( w, h ); draw(); const d = await renderer.readRenderTargetPixelsAsync( target, 0, 0, w, h ), [ c, g ] = canvas( w, h ), im = g.createImageData( w, h ), row = d.length / h, gl = backend !== 'WebGPU'; for ( let y = 0; y < h; y ++ ) im.data.set( d.subarray( y * row, y * row + w * 4 ), ( gl ? h - 1 - y : y ) * w * 4 ); g.putImageData( im, 0, 0 ); return c.toDataURL(); }, backend, info: () => renderer.info.render };
	document.body.classList.add( 'ready' );
	if ( location.hash === '#test' || window.skiManual ) return;
	let last = performance.now(), frames = 0, mark = last, low = 0, high = 0, warm = 4, cpuSum = 0;
	renderer.setAnimationLoop( () => {
		const now = performance.now(), raw = ( now - last ) / 1000, dt = Math.min( 0.1, raw ); last = now; const c0 = performance.now(); moved = state.paused ? 0 : advance( dt ); draw(); after(); frames ++; cpuSum += performance.now() - c0;
		if ( bench ) { benchStep( raw, performance.now() - c0 ); mark = now; frames = cpuSum = 0; return; }
		if ( now - mark < 1000 ) return;
		const fps = frames * 1000 / ( now - mark ); frames = 0; mark = now; ui( 'fps' ).textContent = `${ Math.round( fps ) } Bilder/s · ${ backend } · Auflösung ${ scale.toFixed( 2 ) } · ${ ( cpuSum / Math.max( 1, Math.round( fps ) ) ).toFixed( 1 ) } ms`; cpuSum = 0;
		if ( warm > 0 ) { warm --; return; } // Anlauf-Ruckler nicht werten
		low = fps < 52 ? low + 1 : 0; high = fps > 57 ? high + 1 : 0; ceiling += 0.002;
		if ( low >= 2 ) { ceiling = scale * 0.97; setScale( scale * 0.9 ); low = high = 0; } else if ( high >= 3 && scale * 1.07 < ceiling ) { setScale( scale * 1.07 ); high = 0; }
	} );
	document.addEventListener( 'visibilitychange', () => { last = mark = performance.now(); frames = low = high = cpuSum = 0; warm = 2; if ( document.hidden && ! bench ) pause( true ); } );
}
start().catch( e => { console.error( e ); document.body.classList.add( 'failed' ); ui( 'loadText' ).textContent = 'Das hat nicht geklappt: ' + e.message; } );
