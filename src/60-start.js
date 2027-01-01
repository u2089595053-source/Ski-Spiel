// ---------- Autopilot: Schwuenge, dann Hocke ueber Kuppe und Steilstueck ----------
const WAVE = 92, AMP = 7;
const carveEnv = s => 1 - sstep( 262, 300, s ) * ( 1 - sstep( 408, 446, s ) );
const lateral = s => AMP * carveEnv( s ) * sstep( RUN0, RUN0 + 30, s ) * Math.sin( ( s - RUN0 ) * TAU / WAVE );
const pathX = s => centerX( s ) + lateral( s );
const gates = []; for ( let k = 0; k < 14; k ++ ) { const s = RUN0 + WAVE * ( 0.25 + k * 0.5 ), e = carveEnv( s ); if ( e > 0.95 && s < 700 ) { const sd = k % 2 ? - 1 : 1; gates.push( { s, u: sd * ( AMP - 1.75 ), side: sd } ); } }

const ui = id => document.getElementById( id );
const state = { s: RUN0, v: 20, lean: 0, tuck: 0, comp: 0, t: 0, paused: false, pos: V3(), up: V3( 0, 1, 0 ), fwd: V3( 0, 0, - 1 ), vel: V3(), last: null, fade: 1 };
const view = { yaw: 0, pitch: 0, zoom: 1, pos: V3(), look: V3(), dir: V3( 0, 0, - 1 ), roll: 0, ready: false };
const camera = new THREE.PerspectiveCamera( 60, 1, 0.12, 9000 );
const _q = new THREE.Quaternion(), _w = V3();

function simStep( dt ) {
	const st = state; st.t += dt; U.time.value = st.t;
	const e = 0.6, s = st.s, dx = ( pathX( s + e ) - pathX( s - e ) ) / ( 2 * e ), ddx = ( pathX( s + 3 ) - 2 * pathX( s ) + pathX( s - 3 ) ) / 9, env = carveEnv( s );
	const vt = lerp( 32, 22.5, env ); st.v += ( vt - st.v ) * ( 1 - Math.exp( - dt * 0.8 ) );
	const dy = groundHeight( pathX( s + e ), s + e ) - groundHeight( pathX( s - e ), s - e ), len = Math.hypot( 1, dx, dy / ( 2 * e ) );
	st.s += st.v * dt / len;
	const kappa = ddx / Math.pow( 1 + dx * dx, 1.5 ), target = clampN( Math.atan( kappa * st.v * st.v / 9.81 ) * 0.90, - 0.98, 0.98 );
	st.lean += ( target - st.lean ) * ( 1 - Math.exp( - dt * 9 ) ); st.tuck += ( ( 1 - env ) * sstep( 0.75, 0.35, Math.abs( st.lean ) ) - st.tuck ) * ( 1 - Math.exp( - dt * 3.5 ) );
	const x = pathX( st.s ), y = groundHeight( x, st.s ), z = - st.s; _w.set( x, y, z );
	st.vel.copy( _w ).sub( st.pos ).divideScalar( dt ); if ( st.vel.length() > 80 ) st.vel.set( 0, 0, - st.v ); st.pos.copy( _w );
	st.up.lerp( groundNormal( pathX( st.s + 0.5 ), st.s + 0.5, 1.1 ), 1 - Math.exp( - dt * 16 ) ).normalize();
	st.comp += ( clampN( vnoise( st.t * 3.1, 1 ) * 1.4 - 0.7 + Math.abs( st.lean ) * 0.3, - 1, 1 ) - st.comp ) * ( 1 - Math.exp( - dt * 8 ) );
	// Ausrichtung: Ski zeigen leicht staerker in die Kurve als die Bahn
	const yaw = Math.atan( dx ) + st.lean * 0.10; st.fwd.set( Math.sin( yaw ), 0, - Math.cos( yaw ) ); st.fwd.addScaledVector( st.up, - st.fwd.dot( st.up ) ).normalize();
	const right = st.fwd.clone().cross( st.up ).normalize(); rider.quaternion.setFromRotationMatrix( _mA.makeBasis( right, st.up, st.fwd.clone().negate() ) ); rider.position.copy( st.pos ).addScaledVector( st.up, 0.016 );
	const P = solvePose( { lean: st.lean, tuck: st.tuck, comp: st.comp, t: st.t } ); P.tuck = st.tuck; P.leanV = st.lean; applyPose( P ); rider.updateMatrixWorld( true );

	// Spuren in den Schnee druecken
	const al = Math.abs( st.lean ), foot = [ P.footL, P.footR ].map( f => f.clone().add( V3( 0, 0, 0.25 ) ).applyMatrix4( rider.matrixWorld ) ), outer = st.lean > 0 ? 0 : 1;
	if ( st.last ) foot.forEach( ( f, i ) => {
		const l = st.last[ i ], d = f.clone().sub( l ); if ( d.length() > 3 ) return; d.y = 0; d.normalize(); const nx = - d.z * 0.25, nz = d.x * 0.25, w = lerp( 0.05, 0.030, al ), dep = ( i === outer ? 1 : 0.72 ) * lerp( 0.62, 1, al );
		const a = [ 0.25, dep, - Math.sign( st.lean ) * al, w ], b = [ - 0.25, dep, - Math.sign( st.lean ) * al, w ];
		stampBatch.add( [ l.x + nx, l.z + nz, l.x - nx, l.z - nz, f.x + nx, f.z + nz, f.x - nx, f.z - nz ], [ a, b, a, b ] );
	} );
	st.last = foot;
	// Spritzer vom Aussenski weg aus der Kurve
	const o = foot[ outer ], sd = - Math.sign( st.lean || 1 ), R = Math.random, power = sstep( 0.25, 0.9, al ), cnt = ( 0.4 + power * 4.2 ) * dt * 60;
	for ( let i = 0; i < cnt; i ++ ) { if ( R() > cnt - i ) break; const out = ( 1.5 + R() * 4.5 ) * ( 0.25 + power ), fw = 0.35 + R() * 0.3, j = ( R() - 0.3 ) * 1.1; spray.emit( o.x - st.fwd.x * j, o.y + 0.05, o.z - st.fwd.z * j, st.vel.x * fw + right.x * sd * out, st.vel.y * fw + 0.5 + R() * 2.2 * power, st.vel.z * fw + right.z * sd * out, 0.22 + R() * 0.42 * ( 0.5 + power ), 0.45 + R() * 0.75, 0.16 + 0.55 * power, 0 ); }
	for ( let i = 0; i < cnt * 1.3; i ++ ) { if ( R() > cnt * 1.3 - i ) break; const out = ( 1 + R() * 7 ) * power; spray.emit( o.x - st.fwd.x * R() * 0.7, o.y + 0.03, o.z - st.fwd.z * R() * 0.7, st.vel.x * ( 0.5 + R() * 0.35 ) + right.x * sd * out, st.vel.y * 0.6 + 1 + R() * 4 * power, st.vel.z * ( 0.5 + R() * 0.35 ) + right.z * sd * out, 0.012 + R() * R() * 0.035, 0.3 + R() * 0.6, 0.9, 1 ); }
	spray.step( dt ); U.rider.value.copy( st.pos ); U.speed.value = st.v; U.wind.value.copy( st.vel );
	st.fade = Math.min( sstep( RUN1, RUN1 - 16, st.s ), sstep( RUN0 - 1, RUN0 + 10, st.s ) );
	if ( st.s > RUN1 ) { st.s = RUN0; st.last = null; st.pos.set( pathX( RUN0 ), groundHeight( pathX( RUN0 ), RUN0 ), - RUN0 ); view.ready = false; }
	camStep( dt );
}
function camStep( dt ) {
	const st = state, port = camera.aspect < 1, D = ( port ? 4.7 : 4.5 ) * view.zoom, k = view.ready ? 1 - Math.exp( - dt * 5 ) : 1;
	const s2 = st.s + 4, ahead = V3( pathX( s2 ) * 0.6 + ( centerX( s2 ) + lateral( st.s ) * 0.9 ) * 0.4, 0, - s2 ); ahead.y = groundHeight( ahead.x, s2 ); ahead.sub( st.pos ).normalize();
	const sm = V3( st.vel.x * 0.5, st.vel.y, st.vel.z ).normalize().lerp( ahead, 0.5 ); view.dir.lerp( sm, k ).normalize();
	const d = view.dir.clone().applyAxisAngle( V3( 0, 1, 0 ), view.yaw ), side = d.clone().cross( V3( 0, 1, 0 ) ).normalize(); d.applyAxisAngle( side, - view.pitch );
	const focus = st.pos.clone().addScaledVector( st.up, 0.75 ), free = clampN( Math.abs( view.yaw ) + Math.abs( view.pitch ) * 2, 0, 1 );
	const p = focus.clone().addScaledVector( d, - D ).add( V3( 0, lerp( 1.05, 0.25, free ) * view.zoom, 0 ) ), gh = groundHeight( p.x, - p.z ) + 0.55; if ( p.y < gh ) p.y = gh;
	view.pos.copy( p ); const look = focus.clone().addScaledVector( d, lerp( port ? 5.5 : 5.0, 0, free ) ).add( V3( 0, lerp( port ? 1.9 : 2.2, 0.15, free ), 0 ) ); view.look.copy( look );
	view.roll += ( st.lean * 0.10 * ( 1 - free ) - view.roll ) * k; view.ready = true; applyCamera();
}
function applyCamera() {
	camera.position.copy( view.pos ); camera.up.set( 0, 1, 0 ); camera.lookAt( view.look ); camera.rotateZ( - view.roll );
	const port = camera.aspect < 1, f = ( port ? 72 : 59 ) + sstep( 20, 34, state.v ) * 7; if ( Math.abs( f - camera.fov ) > 0.01 ) { camera.fov = f; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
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
	let scale = 1.1, ceiling = 2, out = 1;
	const resize = () => { const w = innerWidth, h = innerHeight; if ( ! w || ! h ) return; camera.aspect = w / h; camera.updateProjectionMatrix(); out = Math.min( devicePixelRatio, Math.max( 1, Math.sqrt( ( MOBILE ? 3.0e6 : 4.2e6 ) / ( w * h ) ) ) ); renderer.setPixelRatio( out ); renderer.setSize( w, h ); setScale( scale ); };
	const setScale = s => { scale = clampN( s, 0.75, Math.min( out, 1.7 ) ); pipeline.setScale( scale / out ); };
	addEventListener( 'resize', resize ); resize();

	// ---------- Bild ----------
	const vpOld = new THREE.Matrix4(), vp = new THREE.Matrix4(), calcVP = m => m.copy( camera.projectionMatrix ).multiply( camera.matrixWorldInverse ); const STEP = 1 / 120; let acc = 0;
	const advance = dt => { acc = Math.min( acc + dt, 0.1 ); while ( acc >= STEP ) { calcVP( vpOld ); simStep( STEP ); acc -= STEP; } };
	let target = null;
	const draw = () => {
		if ( state.paused ) { camStep( 0 ); calcVP( vpOld ); } calcVP( vp ); prevVP.value.copy( vpOld ); camWorld.value.copy( camera.matrixWorld ); projInv.value.copy( camera.projectionMatrixInverse ); dome.position.copy( camera.position );
		blurAmount.value = state.paused ? 0 : 0.85;
		const r = state.pos, h = TRACK_SIZE / 2; eraseBatch.add( [ r.x - h, r.z - h, r.x + h, r.z - h, r.x - h, r.z - h + 6, r.x + h, r.z - h + 6 ], [ [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ] ] );
		eraseBatch.flush(); stampBatch.flush(); renderer.autoClear = false; renderer.setRenderTarget( trackRT ); renderer.render( trackScene, trackCam ); renderer.setRenderTarget( null ); renderer.autoClear = true;
		renderRiderShadow( renderer, scene, state.pos.clone().addScaledVector( state.up, 0.62 ).add( V3( state.up.x, 0, 0 ) ) );
		renderer.setRenderTarget( target ); pipeline.render(); renderer.setRenderTarget( null ); ui( 'fade' ).style.opacity = 1 - state.fade; ui( 'speed' ).textContent = Math.round( state.v * 3.6 );
	};

	// ---------- Bedienung ----------
	const el = renderer.domElement, pts = new Map(); let pinch = 0, tap = 0;
	el.addEventListener( 'pointerdown', e => { pts.set( e.pointerId, [ e.clientX, e.clientY ] ); try { el.setPointerCapture( e.pointerId ); } catch {} const n = performance.now(); if ( pts.size === 1 ) { if ( n - tap < 300 ) resetView(); tap = n; } pinch = 0; } );
	el.addEventListener( 'pointermove', e => { const p = pts.get( e.pointerId ); if ( ! p ) return; const dx = e.clientX - p[ 0 ], dy = e.clientY - p[ 1 ]; p[ 0 ] = e.clientX; p[ 1 ] = e.clientY; if ( pts.size === 1 ) { view.yaw -= dx * 0.006; view.pitch = clampN( view.pitch + dy * 0.004, - 0.5, 1.1 ); } else if ( pts.size === 2 ) { const [ a, b ] = [ ...pts.values() ], d = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ); if ( pinch ) view.zoom = clampN( view.zoom * pinch / d, 0.35, 3 ); pinch = d; } } );
	for ( const t of [ 'pointerup', 'pointercancel' ] ) el.addEventListener( t, e => { pts.delete( e.pointerId ); pinch = 0; } );
	el.addEventListener( 'wheel', e => { e.preventDefault(); view.zoom = clampN( view.zoom * Math.exp( e.deltaY * 0.001 ), 0.35, 3 ); }, { passive: false } );
	const resetView = () => { view.yaw = view.pitch = 0; view.zoom = 1; }; ui( 'reset' ).onclick = resetView;
	const pause = () => { state.paused = ! state.paused; ui( 'pause' ).textContent = state.paused ? 'Weiter' : 'Pause'; }; ui( 'pause' ).onclick = pause;
	let fit = 0; ui( 'outfit' ).onclick = () => { fit = ( fit + 1 ) % OUTFITS.length; setOutfit( fit ); ui( 'outfit' ).textContent = 'Outfit: ' + OUTFITS[ fit ].name; };
	addEventListener( 'keydown', e => { if ( e.code === 'Space' && e.target === document.body ) { e.preventDefault(); pause(); } } );

	simStep( STEP ); await tell( 'Licht wird gesetzt' ); if ( ! window.skiManual ) draw();
	window.skiDebug = { state, view, rider, scene, sun, seek( s ) { for ( let i = 0; i < 9000 && Math.abs( state.s - s ) > 0.4; i ++ ) { calcVP( vpOld ); simStep( STEP ); if ( state.s > s - 24 && i % 2 ) { eraseBatch.add( [ state.pos.x - 15, state.pos.z - 15, state.pos.x + 15, state.pos.z - 15, state.pos.x - 15, state.pos.z - 9, state.pos.x + 15, state.pos.z - 9 ], Array( 4 ).fill( [ 0, 0, 0, 0 ] ) ); eraseBatch.flush(); stampBatch.flush(); renderer.autoClear = false; renderer.setRenderTarget( trackRT ); renderer.render( trackScene, trackCam ); renderer.setRenderTarget( null ); renderer.autoClear = true; } else if ( state.s <= s - 24 ) stampBatch.flush(); } }, draw, setOutfit, async capture() { const w = innerWidth, h = innerHeight; target ??= new THREE.RenderTarget( w, h ); draw(); const d = await renderer.readRenderTargetPixelsAsync( target, 0, 0, w, h ), [ c, g ] = canvas( w, h ), im = g.createImageData( w, h ), row = d.length / h, gl = backend !== 'WebGPU'; for ( let y = 0; y < h; y ++ ) im.data.set( d.subarray( y * row, y * row + w * 4 ), ( gl ? h - 1 - y : y ) * w * 4 ); g.putImageData( im, 0, 0 ); return c.toDataURL(); }, backend, info: () => renderer.info.render };
	document.body.classList.add( 'ready' );
	if ( location.hash === '#test' || window.skiManual ) return;
	let last = performance.now(), frames = 0, mark = last, low = 0, high = 0, warm = 4;
	renderer.setAnimationLoop( () => {
		const now = performance.now(), dt = Math.min( 0.1, ( now - last ) / 1000 ); last = now; if ( ! state.paused ) advance( dt ); draw(); frames ++;
		if ( now - mark < 1000 ) return;
		const fps = frames * 1000 / ( now - mark ); frames = 0; mark = now; ui( 'fps' ).textContent = `${ Math.round( fps ) } Bilder/s · ${ backend } · Auflösung ${ scale.toFixed( 2 ) }`;
		if ( warm > 0 ) { warm --; return; } // Anlauf-Ruckler nicht werten
		low = fps < 52 ? low + 1 : 0; high = fps > 57 ? high + 1 : 0; ceiling += 0.002;
		if ( low >= 2 ) { ceiling = scale * 0.97; setScale( scale * 0.9 ); low = high = 0; } else if ( high >= 3 && scale * 1.07 < ceiling ) { setScale( scale * 1.07 ); high = 0; }
	} );
	document.addEventListener( 'visibilitychange', () => { last = mark = performance.now(); frames = low = high = 0; warm = 2; } );
}
start().catch( e => { console.error( e ); document.body.classList.add( 'failed' ); ui( 'loadText' ).textContent = 'Das hat nicht geklappt: ' + e.message; } );
