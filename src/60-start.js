const ui = id => document.getElementById( id );
const state = { run: null, race: null, flash: 0, shown: false, s: RUN0, v: 0, lean: 0, tuck: 0, comp: 0, air: 0, fall: 0, t: 0, paused: false, bot: false, pos: V3(), up: V3( 0, 1, 0 ), fwd: V3( 0, 0, - 1 ), vel: V3( 0, 0, - 5 ), last: null, fade: 1, shake: 0, airT: 0 };
const view = { yaw: 0, pitch: 0, zoom: 1, pos: V3(), look: V3(), dir: V3( 0, - 0.4, - 1 ).normalize(), roll: 0, drop: 0, ready: false };
const camera = new THREE.PerspectiveCamera( 60, 1, 0.12, 9000 );

// ---------- Eingabe ----------
let keys = cleanKeys( loadJson( 'ski.belegung' ) ), sound = null; const cue = ( name, v ) => { if ( sound && ! state.bot ) sound.cue( name, v ); };
const MENU_VIEW = { yaw: - 0.75, pitch: 0, zoom: 1.15 }, RIDER_VIEW = { yaw: 2.55, pitch: - 0.42, zoom: 0.74 };
const held = { left: new Set(), right: new Set(), tuck: new Set(), jump: new Set() }; let jumpEdge = false;
const press = ( a, src ) => { if ( a === 'jump' && ! held.jump.size ) jumpEdge = true; held[ a ]?.add( src );  }, release = src => { for ( const k in held ) held[ k ].delete( src ); };
function readInput() {
	if ( state.bot || window.skiAuto ) return botInput( state.run );
	const i = { steer: ( held.right.size ? 1 : 0 ) - ( held.left.size ? 1 : 0 ), tuck: held.tuck.size > 0, jump: jumpEdge }; jumpEdge = false; return i;
}
function restart( phase = state.bot || window.skiManual ? 'lauf' : 'start' ) { state.run = newRun(); state.race = newRace( phase ); if ( phase !== 'lauf' ) state.run.vs = state.run.vy = 0; state.flash = state.fade = 0; Object.assign( view, phase === 'bereit' ? MENU_VIEW : { yaw: 0, pitch: 0, zoom: 1 } ); state.shown = false; jumpEdge = false; state.last = null; view.ready = false; state.fall = state.air = state.shake = 0; state.tumble = 0; syncState( 1 / 60 ); }

// Zustand der Fahrt -> Haltung einer Figur
function poseRider( st, p, dt, g, parts ) {
	const k = r => 1 - Math.exp( - dt * r ); st.s = p.s; st.v = speedOf( p ); st.pos.set( p.x, p.y, - p.s ); st.vel.set( p.vx, p.vy, - p.vs );
	st.lean += ( p.lean - st.lean ) * k( 26 ); st.tuck = p.tuck * ( p.crash > 0 ? 0 : 1 ); st.comp = p.comp + vnoise( st.t * 3.1, 1 ) * 0.9 - 0.45; st.air += ( ( p.air && p.airT > 0.05 ? 1 : 0 ) - st.air ) * k( 9 ); st.fall += ( ( p.crash > 0 ? 1 : 0 ) - st.fall ) * k( p.crash > 0 ? 14 : 6 );
	if ( p.air ) st.airT = p.airT; else st.airT += dt; // Bewegung laeuft beim Landen weich aus
	const e = 0.4, n = groundNormal( p.x + Math.sin( p.yaw ) * 0.4, p.s + Math.cos( p.yaw ) * 0.4, 1.1 );
	if ( p.air && p.crash <= 0 ) { const h = Math.hypot( p.vx, p.vs ) || 1, sl = clampN( p.vy / h + 0.12, - 1, 0.5 ), q = V3( - sl * p.vx / h, 1, sl * p.vs / h ).normalize(); st.up.lerp( q, k( 3 ) ).normalize(); } else st.up.lerp( n, k( 18 ) ).normalize();
	const yaw = p.yaw + st.lean * 0.05; st.fwd.set( Math.sin( yaw ), 0, - Math.cos( yaw ) ); st.fwd.addScaledVector( st.up, - st.fwd.dot( st.up ) ).normalize(); const right = st.fwd.clone().cross( st.up ).normalize();
	g.quaternion.setFromRotationMatrix( _mA.makeBasis( right, st.up, st.fwd.clone().negate() ) ); g.position.copy( st.pos ).addScaledVector( st.up, 0.016 );
	if ( st.fall > 0.01 ) { // Sturz: kippt auf die Seite, rollt und steht am Ende wieder auf
		const c = p.crash > 0 ? 2.1 - p.crash : 2.1, roll = p.crashSide * st.fall * ( 1.45 + ( p.crash > 0 ? sstep( 0, 1.2, c ) * TAU : 0 ) ), spin = p.crashSide * sstep( 0, 1.5, c ) * 2.6 * st.fall;
		g.quaternion.multiply( new THREE.Quaternion().setFromAxisAngle( V3( 0, 1, 0 ), spin ) ).multiply( new THREE.Quaternion().setFromAxisAngle( V3( 0, 0, 1 ), - roll ) );
		g.position.addScaledVector( st.up, 0.26 * st.fall ).sub( V3( 0, 0.62 * st.fall, 0 ).applyQuaternion( g.quaternion ) ).addScaledVector( st.up, 0.06 * st.fall );
	}
	const P = solvePose( { lean: st.lean * ( 1 - st.fall ), tuck: st.tuck, comp: st.comp, t: st.t, air: st.air, fall: st.fall, airT: st.airT } ); P.tuck = st.tuck; P.leanV = st.lean * ( 1 - st.fall ); applyPose( P, parts ); g.updateMatrixWorld( true );
	return { P, right };
}
// Spuren im Schnee und Schneestaub einer Figur
function trailRider( st, p, dt, { P, right }, g, { stamp = true, dust = 1 } = {} ) {
	const al = Math.abs( st.lean ), sl = Math.abs( p.slip ), foot = [ P.footL, P.footR ].map( f => f.clone().add( V3( 0, 0, 0.25 ) ).applyMatrix4( g.matrixWorld ) ), outer = st.lean > 0 ? 0 : 1, down = ! p.air;
	if ( stamp && down && st.last ) foot.forEach( ( f, i ) => {
		const l = st.last[ i ], d = f.clone().sub( l ); if ( d.length() > 5 ) return; d.y = 0; d.normalize(); const nx = - d.z * 0.25, nz = d.x * 0.25, w = lerp( 0.05, 0.030, al ) + Math.min( 0.12, sl * 0.2 ) + st.fall * 0.08, dep = ( i === outer ? 1 : 0.72 ) * lerp( 0.62, 1, al );
		const sg = - Math.sign( st.lean ) * al, a = [ 0.25, dep, sg, w ], b = [ - 0.25, dep, sg, w ]; stampBatch.add( [ l.x + nx, l.z + nz, l.x - nx, l.z - nz, f.x + nx, f.z + nz, f.x - nx, f.z - nz ], [ a, b, a, b ] );
	} );
	st.last = down ? foot : null;
	// Schneestaub: Carven, Driften, Landen, Sturz, Tiefschnee
	const o = foot[ outer ], sd = - Math.sign( st.lean || 1 ), R = Math.random, fast = sstep( 3, 14, st.v ), power = Math.max( sstep( 0.25, 0.9, al ), sstep( 0.10, 0.5, sl ) * 1.15, p.deep * 0.9, st.fall ) * fast, cnt = down ? ( 0.4 * fast + power * 4.2 ) * dt * 60 * dust : 0; if ( ! dust ) return;
	const puff = ( n, out0, up, size, al2 ) => { for ( let i = 0; i < n; i ++ ) { if ( R() > n - i ) break; const out = ( 1.5 + R() * 4.5 ) * out0, fw = 0.35 + R() * 0.3, j = ( R() - 0.3 ) * 1.1, tr = R() * dt; spray.emit( o.x - st.fwd.x * j - st.vel.x * tr, o.y + 0.05 - st.vel.y * tr, o.z - st.fwd.z * j - st.vel.z * tr, st.vel.x * fw + right.x * sd * out, st.vel.y * fw + 0.5 + R() * up, st.vel.z * fw + right.z * sd * out, size * ( 0.5 + R() ), 0.45 + R() * 0.75, al2, 0 ); } };
	puff( cnt, 0.25 + power, 2.2 * power, 0.22 + 0.24 * power, 0.16 + 0.55 * Math.min( 1, power ) );
	for ( let i = 0; i < cnt * 1.3; i ++ ) { if ( R() > cnt * 1.3 - i ) break; const out = ( 1 + R() * 7 ) * power, tr = R() * dt; spray.emit( o.x - st.fwd.x * R() * 0.7 - st.vel.x * tr, o.y + 0.03 - st.vel.y * tr, o.z - st.fwd.z * R() * 0.7 - st.vel.z * tr, st.vel.x * ( 0.5 + R() * 0.35 ) + right.x * sd * out, st.vel.y * 0.6 + 1 + R() * 4 * power, st.vel.z * ( 0.5 + R() * 0.35 ) + right.z * sd * out, 0.012 + R() * R() * 0.035, 0.3 + R() * 0.6, 0.9, 1 ); }
}
// Physik -> sichtbarer Zustand, einmal je Bild
function syncState( dt ) {
	const st = state, p = st.run; st.t += dt; U.time.value = st.t;
	const q = poseRider( st, p, dt, rider, riderParts ); trailRider( st, p, dt, q, rider ); const R = Math.random;
	for ( const ev of p.events ) if ( ev === 'land' ) { cue( 'land', Math.min( 1, p.impact / 9 ) ); st.shake = Math.min( 1, p.impact / 9 ); for ( let i = 0; i < 26; i ++ ) { const a = R() * TAU, q = 1 + R() * 3.5; spray.emit( st.pos.x + Math.cos( a ) * 0.3, st.pos.y + 0.05, st.pos.z + Math.sin( a ) * 0.3, st.vel.x * 0.55 + Math.cos( a ) * q, st.vel.y * 0.5 + 0.6 + R() * 2, st.vel.z * 0.55 + Math.sin( a ) * q, 0.3 + R() * 0.5, 0.5 + R() * 0.7, 0.55, 0 ); } } else if ( ev === 'crash' ) { st.shake = 1; cue( 'crash' ); }
	p.events.length = 0; st.shake *= Math.exp( - dt * 5 );
	spray.step( dt ); U.rider.value.copy( st.pos ); U.speed.value = st.v; U.wind.value.copy( st.vel ); updateTreeLod( st.s ); stepPoles( dt, p );
	st.fade = Math.min( 1, st.fade + dt * 4 ); st.flash = Math.max( 0, st.flash - dt ); camStep( dt );
}
let acc = 0;
let live = null; // laufender Mehrspieler, siehe 59-live.js
function advance( dt ) { acc = Math.min( acc + dt, live?.racing ? 0.5 : 0.1 ); let n = 0; while ( acc >= STEP ) { raceTick(); acc -= STEP; n ++; } if ( n ) { if ( state.bot && state.race.phase === 'ziel' ) restart(); else syncState( n * STEP ); } return n * STEP; }
// Ein Takt Rennen: bereit -> start (Countdown) -> lauf -> ziel
function raceTick() {
	const r = state.race, p = state.run;
	if ( r.phase === 'bereit' ) return;
	if ( r.phase === 'start' ) { jumpEdge = false; const n = Math.ceil( r.wait / COUNT ); if ( n !== r.said && n < 4 ) { r.said = n; cue( 'tick' ); } r.wait -= STEP; if ( r.wait > 0 ) return; r.phase = 'lauf'; if ( r.wait < - STEP ) r.time = - r.wait;/* zu spaet dran: die Uhr laeuft schon */ cue( 'los' ); Object.assign( p, { vs: 6, vy: - 6 * slopeAt( p.s ) } ); } // Abstoss aus dem Starttor
	const s0 = p.s, x0 = p.x; physicsStep( p, r.phase === 'ziel' ? finishInput( r, p ) : readInput() ); raceStep( r, p, s0, x0 );
	if ( r.phase === 'ziel' ) r.after = ( r.after ?? 0 ) + STEP;
	for ( const e of r.events ) { cue( e.type ); if ( e.type === 'ziel' && live?.racing ) live.finish( r ); if ( e.type === 'verpasst' ) state.flash = 1.6; } r.events.length = 0;
}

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
	view.slope = view.slope === null ? hang : view.slope + ( hang - view.slope ) * k( p.air ? 0.8 : 2 ); view.dir.set( fx, view.slope * ( THEME.cam?.tilt ?? 1 ), - fs ).normalize();
	const d = view.dir.clone().applyAxisAngle( V3( 0, 1, 0 ), view.yaw ), side = d.clone().cross( V3( 0, 1, 0 ) ).normalize(); d.applyAxisAngle( side, - view.pitch );
	view.drop += ( ( p.air ? 0 : clampN( p.comp, 0, 3 ) * 0.05 ) - view.drop ) * k( 12 );
	const focus = st.pos.clone().addScaledVector( st.up.clone().lerp( V3( 0, 1, 0 ), 0.75 ), 0.75 ), free = clampN( Math.abs( view.yaw ) + Math.abs( view.pitch ) * 2, 0, 1 ); focus.y -= view.drop;
	const q = focus.clone().addScaledVector( d, - D ).add( V3( 0, lerp( THEME.cam?.up ?? 1.05, 0.25, free ) * view.zoom, 0 ) ), gh = groundHeight( q.x, - q.z ) + 0.55; if ( q.y < gh ) q.y = gh;
	view.pos.copy( q ); view.look.copy( focus ).addScaledVector( d, lerp( port ? 5.5 : 5.0, 0, free ) ).add( V3( 0, lerp( THEME.cam?.look ?? ( port ? 1.9 : 2.2 ), 0.15, free ), 0 ) );
	view.roll += ( st.lean * CAM.roll * ( 1 - free ) - view.roll ) * k( 2.5 ); view.ready = true; applyCamera();
}
function applyCamera() {
	camera.position.copy( view.pos ); camera.up.set( 0, 1, 0 ); camera.lookAt( view.look ); camera.rotateZ( - view.roll + Math.sin( state.t * 47 ) * 0.006 * state.shake ); camera.rotateX( Math.sin( state.t * 39 ) * 0.006 * state.shake );
	const port = camera.aspect < 1, f = ( port ? 70 : 57 ) + sstep( 14, 42, state.v ) * 8 * FX.zoom; if ( Math.abs( f - camera.fov ) > 0.01 ) { camera.fov = camera.fov + ( f - camera.fov ) * 0.12; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
}

// ---------- Aufbau ----------
const bytes = id => { const b = atob( ui( id ).textContent.trim() ), a = new Uint8Array( b.length ); for ( let i = 0; i < b.length; i ++ ) a[ i ] = b.charCodeAt( i ); ui( id ).remove(); return a; };
async function start() {
	const tell = async t => { ui( 'loadText' ).textContent = t; await new Promise( r => setTimeout( r, 20 ) ); };
	const renderer = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance', forceWebGL: location.hash === '#webgl' || !! window.skiWebGL } );
	await renderer.init(); ui( 'stage' ).appendChild( renderer.domElement );
	// Das Geraet kann dem Spiel die Grafik entziehen (zu wenig Speicher, lange im Hintergrund). Ein offener Raum verbindet sich nach dem Neuladen wieder
	renderer.onDeviceLost = i => { console.warn( 'Grafik verloren', i?.message ); document.body.classList.remove( 'ready' ); loadFailed( 'Dein Gerät hat die Grafik angehalten. Lade das Spiel neu, dann geht es weiter.' ); };
	renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = THEME.exposure;
	const backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

	await tell( 'Himmel wird geladen' );
	const ENV = THEME.env, h = new HDRLoader().parse( bytes( 'envData' ).buffer ), env = new THREE.DataTexture( h.data, h.width, h.height, THREE.RGBAFormat, h.type );
	env.mapping = THREE.EquirectangularReflectionMapping; env.minFilter = env.magFilter = THREE.LinearFilter; env.flipY = true; env.needsUpdate = true; scene.environment = env; scene.environmentIntensity = ENV;
	const bmp = await createImageBitmap( new Blob( [ bytes( 'skyData' ) ], { type: 'image/jpeg' } ), { imageOrientation: 'flipY' } ), sky = new THREE.Texture( bmp ); sky.flipY = false; sky.wrapS = THREE.RepeatWrapping; sky.minFilter = sky.magFilter = THREE.LinearFilter; sky.generateMipmaps = false; sky.needsUpdate = true;
	const sm = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide, depthWrite: false, fog: false } );
	sm.colorNode = Fn( () => {
		const d = normalize( positionWorld.sub( cameraPosition ) ), el = asin( d.y.clamp( - 1, 1 ) ).div( Math.PI / 2 ), v = pow( texture( sky, vec2( atan( d.z, d.x ).div( TAU ).add( 0.5 ), el.clamp( 0.002, 0.998 ) ) ).rgb, vec3( 2.2 ) ).min( 0.94 );
		const c = v.mul( 1.5 ).div( v.oneMinus() ).mul( ENV ).mul( mix( vec3( 1.35, 1.5, 2.1 ), vec3( 2.5, 1.6, 1.5 ), smoothstep( 0.42, 0.02, el ) ) ), s = max( dot( d, U.sun ), 0 );
		return mix( c, hazeColor( d ), smoothstep( 0.13, 0.0, el ).mul( 0.6 ) ).add( vec3( 1, 0.74, 0.46 ).mul( smoothstep( 0.99965, 0.9999, s ).mul( 60 ).add( pow( s, 300 ).mul( 1.6 ) ) ) );
	} )();
	if ( THEME.sky ) { [ scene.environment, sm.colorNode ] = makeSky(); } // gerechneter Himmel statt Foto
	const dome = new THREE.Mesh( new THREE.SphereGeometry( 8000, 48, 24 ), sm ); dome.renderOrder = - 10; dome.frustumCulled = false; dome.layers.enable( 3 ); scene.add( dome );
	scene.fogNode = hazeNode();

	await tell( 'Berg wird geformt' );
	const snowM = makeSnowMaterial(), ROWS = nearS.length - 1, CH = 12;
	for ( let c = 0; c < CH; c ++ ) { const a = Math.round( ROWS * c / CH ), b = Math.round( ROWS * ( c + 1 ) / CH ), m = new THREE.Mesh( gridGeometry( nearGrid, a, b ), snowM ); m.receiveShadow = true; scene.add( m ); }
	// Ferne Berge: unter der feinen Piste ausgespart bzw. abgesenkt
	const inside = k => { const x = farGrid.pos[ k * 3 ], s = - farGrid.pos[ k * 3 + 2 ]; return Math.abs( x - centerX( s ) ) < 96 && s > S0 + 20 && s < S1 - 20; };
	for ( let k = 0; k < farGrid.nx * farGrid.ns; k ++ ) if ( inside( k ) ) farGrid.pos[ k * 3 + 1 ] -= 9;
	const fm = new THREE.Mesh( gridGeometry( farGrid, 0, farGrid.ns - 1, ( i, j ) => { const k = j * farGrid.nx + i; return inside( k ) && inside( k + 1 ) && inside( k + farGrid.nx ) && inside( k + farGrid.nx + 1 ); } ), makeMountainMaterial() ); fm.receiveShadow = true; fm.frustumCulled = false; scene.add( fm );
	await tell( 'Wald wächst' ); addTrees(); addRocks();
	await tell( 'Piste wird gesichert' ); addNets(); THEME.slalom ? addPoles( gates ) : addGates( THEME.noGates ? [] : gates ); addArches(); addHuts(); THEME.build?.();
	await tell( 'Fahrer macht sich bereit' ); buildRider();

	// Abendsonne mit einmal berechneter, grosser Schattenkarte
	// Die Schattenkarte deckt 720 m Piste ab und rueckt alle 300 m mit
	const sun = new THREE.DirectionalLight( new THREE.Color( ...THEME.sunColor ), THEME.sunPower ), box = new THREE.Box3(), sc = sun.shadow.camera; sun.layers.enable( 1 ); scene.add( sun, sun.target ); sc.up.copy( V3( 0, Math.cos( 0.41 ), - Math.sin( 0.41 ) ) ); let sunAt = - 1;
	const placeSun = s => {
		const w = clampN( Math.floor( ( s - 10 ) / 300 ), 0, Math.max( 0, Math.floor( ( S1 - 700 ) / 300 ) ) ); if ( w === sunAt ) return; sunAt = w; const a = w * 300, mid = V3( centerX( a + 330 ), profile( a + 330 ), - a - 330 ), o = new THREE.Object3D(), p = V3();
		sun.target.position.copy( mid ); sun.position.copy( mid ).addScaledVector( SUN, 400 ); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); o.quaternion.setFromRotationMatrix( new THREE.Matrix4().lookAt( sun.position, mid, sc.up ) ).invert(); box.makeEmpty();
		for ( let s = a - 20; s <= a + 700; s += 12 ) for ( let u = - 50; u <= 46; u += 12 ) for ( const t of [ 0, 17 ] ) { const x = centerX( s ) + u; p.set( x, groundHeight( x, s ) + t, - s ).sub( sun.position ).applyQuaternion( o.quaternion ); box.expandByPoint( p ); }
		Object.assign( sc, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: Math.max( 1, - box.max.z - 60 ), far: - box.min.z + 20 } ); sc.updateProjectionMatrix(); sun.shadow.needsUpdate = true; if ( fanShade ) fanShade.visible = true;
	}; placeSun( RUN0 );
	const mx = MOBILE ? 4096 : Math.min( 8192, 8192 ), ratio = ( box.max.y - box.min.y ) / ( box.max.x - box.min.x ); sun.castShadow = true; sun.shadow.mapSize.set( mx, clampN( Math.round( mx * ratio * 1.4 / 256 ) * 256, 1024, 4096 ) ); sun.shadow.bias = - 0.0006; sun.shadow.normalBias = 0.12; sun.shadow.radius = 1.6; sun.shadow.autoUpdate = false;

	const pipeline = makePipeline( renderer, camera, sun );
	// Was sich im Eis spiegeln darf: alles Feste nahe der Piste (Baeume regelt updateTreeLod)
	{ const no = new Set( [ dome, fm, farForest, ...treeGroups.flatMap( g => g.lods ) ] ), own = new Set(); rider.traverse( o => own.add( o ) ); scene.traverse( o => { if ( o.isMesh && ! no.has( o ) && ! own.has( o ) && o.material !== snowM && ! o.material.transparent ) o.layers.enable( 2 ); } ); }
	const mirrorP = V3(), flatN = V3(); let drawn = false;
	const mirror = () => { const p = state.run; mirrorP.set( p.x, groundHeight( p.x, p.s ), - p.s ); flatN.copy( groundNormal( p.x, p.s, 4 ) ); if ( ! view.old || mirrorN.y > 0.999 ) mirrorN.copy( flatN ); else mirrorN.lerp( flatN, 0.15 ).normalize(); renderMirror( renderer, camera, mirrorP, mirrorN ); };
	renderer.setRenderTarget( trackRT ); renderer.setClearColor( 0x000000, 1 ); renderer.clear(); renderer.setRenderTarget( null );

	// ---------- Groesse und automatische Aufloesung ----------
	// scale = gerechnete Pixel je CSS-Pixel; out = Pixel der Leinwand je CSS-Pixel
	let scale = SCALE_CAP[ GFX.level ] * 0.95, out = 1, warm = 4;
	const resize = () => { const w = innerWidth, h = innerHeight; if ( ! w || ! h ) return; camera.aspect = w / h; frameView(); camera.updateProjectionMatrix(); out = Math.min( devicePixelRatio, Math.max( 1, Math.sqrt( ( MOBILE ? 1.9e6 : 3.6e6 ) / ( w * h ) ) ) ); renderer.setPixelRatio( out ); renderer.setSize( w, h ); setScale( scale ); };
	const setScale = s => { scale = clampN( s, GFX.level ? 0.75 : 0.6, Math.min( out, SCALE_CAP[ GFX.level ] ) ); pipeline.setScale( scale / out ); };
	const tuner = makeTuner( () => scale, s => setScale( s ) );
	addEventListener( 'resize', resize );
	// Menues verdecken einen Teil des Bildes: der Fahrer rueckt in den freien Teil
	let panel = '';
	const frameView = () => {
		const w = innerWidth, h = innerHeight, menu = state.race?.phase === 'bereit', wide = w > h; view.cut = true;
		if ( panel ) camera.setViewOffset( w, h, wide ? - Math.min( w, 440 ) / 2 : 0, wide ? 0 : h * 0.27, w, h ); else if ( menu && wide ) camera.setViewOffset( w, h, - Math.min( w * 0.22, 190 ), 0, w, h ); else camera.clearViewOffset();
	};
	// ---------- Qualitaet ----------
	const saveGfx = () => store.set( 'ski.grafik', JSON.stringify( { ...GFX, off: GFX.off } ) );
	const applyGfx = () => { resolveFx(); sun.shadow.intensity = FX.shadow; if ( drawn ) pipeline.rebuild(); setScale( scale ); tuner.reset(); warm = 3; showGfx(); };
	const showGfx = () => {
		const name = ( GFX.mode === 'auto' ? `Automatisch (${ LEVELS[ GFX.level ] })` : LEVELS[ GFX.level ] ) + ( Object.keys( GFX.off ).length ? ', angepasst' : '' ); ui( 'gfx' ).textContent = 'Grafik: ' + name;
		ui( 'levels' ).innerHTML = [ 'Automatisch', ...LEVELS ].map( ( n, i ) => `<button data-level="${ i - 1 }" aria-pressed="${ i ? GFX.mode !== 'auto' && GFX.level === i - 1 : GFX.mode === 'auto' }">${ n }</button>` ).join( '' );
		ui( 'effects' ).innerHTML = EFFECTS.map( ( [ k, n ] ) => `<button data-fx="${ k }" aria-pressed="${ FX[ k ] > 0 }"><span>${ n }</span><b>${ FX[ k ] ? 'An' : 'Aus' }</b></button>` ).join( '' );
	};
	ui( 'levels' ).onclick = e => { const b = e.target.closest( '[data-level]' ); if ( ! b ) return; const l = + b.dataset.level; GFX.off = {}; if ( l < 0 ) { GFX.mode = 'auto'; GFX.top = 2; } else { GFX.mode = 'fest'; GFX.level = l; } saveGfx(); applyGfx(); };
	ui( 'effects' ).onclick = e => { const b = e.target.closest( '[data-fx]' ); if ( ! b ) return; const k = b.dataset.fx, want = ! FX[ k ]; delete GFX.off[ k ]; resolveFx(); if ( ( FX[ k ] > 0 ) !== want ) GFX.off[ k ] = ! want; saveGfx(); applyGfx(); ui( 'effects' ).querySelector( `[data-fx=${ k }]` ).focus(); };
	try { const g = JSON.parse( store.get( 'ski.grafik' ) ?? '{}' ); if ( [ 0, 1, 2 ].includes( g.level ) ) { GFX.level = g.level; GFX.top = [ 0, 1, 2 ].includes( g.top ) ? g.top : 2; GFX.mode = g.mode === 'fest' ? 'fest' : 'auto'; for ( const [ k ] of EFFECTS ) if ( typeof g.off?.[ k ] === 'boolean' ) GFX.off[ k ] = g.off[ k ]; } } catch { /* unlesbar: Standard */ }
	// Automatik: erst die Aufloesung, dann die Stufe. Gewechselt wird zwischen zwei Laeufen, damit nichts ruckelt
	let wish = 0, bad = 0, good = 0;
	const judge = fps => {
		if ( GFX.mode !== 'auto' ) return; const floorHit = scale <= ( GFX.level ? 0.95 : 0.6 ), atCap = scale >= Math.min( out, SCALE_CAP[ GFX.level ] ) - 0.02;
		bad = fps < 52 && floorHit ? bad + 1 : 0; good = fps > 57 && atCap ? good + 1 : Math.max( 0, good - 1 ); if ( bad >= 3 && GFX.level > 0 ) wish = - 1; else if ( good >= 8 && GFX.level < GFX.top && ! wish ) wish = 1;
		if ( wish && state.race.phase === 'bereit' || wish < 0 && bad >= 3 && fps < 40 ) switchLevel();
	};
	const switchLevel = () => { if ( ! wish || GFX.mode !== 'auto' ) return; GFX.level += wish; if ( wish < 0 ) GFX.top = GFX.level; wish = bad = good = 0; saveGfx(); applyGfx(); };
	applyGfx(); const sharp = loadJson( 'ski.schaerfe' ); if ( sharp?.level === GFX.level && sharp.scale > 0 && sharp.scale < 4 ) scale = sharp.scale; resize(); // Schaerfe vom letzten Mal statt jedes Mal hochtasten
	let keptScale = scale; const keepScale = fps => { if ( fps > 57 && Math.abs( scale - keptScale ) > 0.04 ) { keptScale = scale; store.set( 'ski.schaerfe', JSON.stringify( { level: GFX.level, scale: Math.round( scale * 100 ) / 100 } ) ); } };

	// ---------- Bild ----------
	const vpOld = new THREE.Matrix4(), vp = new THREE.Matrix4(), calcVP = m => m.copy( camera.projectionMatrix ).multiply( camera.matrixWorldInverse ); let moved = 0;
	const tracks = () => {
		const r = state.pos, h = TRACK_SIZE / 2; eraseBatch.add( [ r.x - h, r.z - h, r.x + h, r.z - h, r.x - h, r.z - h + 6, r.x + h, r.z - h + 6 ], [ [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ] ] );
		eraseBatch.flush(); stampBatch.flush(); renderer.autoClear = false; renderer.setRenderTarget( trackRT ); renderer.render( trackScene, trackCam ); renderer.setRenderTarget( null ); renderer.autoClear = true;
	};
	// Wolkenmeer: oben Sonne, darunter Nebel, Schneefall und weiches Licht
	const weather = () => { const B = THEME.below; if ( ! B ) return; const d = sstep( B.from, B.to, state.s ), L = ( a, b ) => lerp( a, b, d ); U.deep.value = d; U.dens.value = L( THEME.haze[ 3 ], B.density ) + B.peak * bump( state.s, B.to, 45 ); sun.intensity = L( THEME.sunPower, B.sunPower ); scene.environmentIntensity = L( THEME.env, B.env ); sun.shadow.intensity = FX.shadow * L( 1, 0.45 ); for ( const e of cloudDeck ) e.visible = d < 1; };
	let target = null;
	const draw = () => {
		syncPhase(); // Bildausschnitt gehoert schon zum ersten Bild der neuen Phase
		if ( state.paused ) camStep( 0 ); calcVP( vp ); if ( ! moved || ! view.old ) vpOld.copy( vp ); prevVP.value.copy( vpOld ); camWorld.value.copy( camera.matrixWorld ); projInv.value.copy( camera.projectionMatrixInverse ); dome.position.copy( camera.position );
		weather(); placeSun( state.s ); stepFans( state.s ); blurAmount.value = moved ? 0.85 * STEP / moved : 0;
		tracks();
		renderRiderShadow( renderer, scene, state.pos.clone().addScaledVector( state.up, 0.62 ).add( V3( state.up.x, 0, 0 ) ) );
		if ( ghosts.size ) drawGhosts( renderer, camera, innerWidth, innerHeight ); pipeline.frame(); if ( FX.mirror && drawn ) mirror();
		renderer.setRenderTarget( target ); pipeline.render(); if ( ! drawn ) { drawn = true; if ( FX.rays ) pipeline.rebuild(); } renderer.setRenderTarget( null ); ui( 'fade' ).style.opacity = 1 - state.fade; hud();
	};

	// ---------- Anzeige ----------
	const KEY = THEME.scoreKey ?? 'ski.zeiten.test', put = ( id, t ) => { const e = ui( id ); if ( e.textContent !== t ) e.textContent = t; };
	let scores = cleanScores( loadJson( KEY ) );
	const best = () => scores[ 0 ]?.t ?? null, day = d => d ? new Date( d ).toLocaleDateString( 'de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' } ) : '', board = ( n, me = 0 ) => scores.length ? `<table class="board"><tr><th>Platz</th><th>Zeit</th><th>Tore verpasst</th><th>Datum</th></tr>${ scores.slice( 0, n ).map( ( e, i ) => `<tr${ i + 1 === me ? ' class="me"' : '' }><td>${ i + 1 }</td><td>${ clock( e.t ) }</td><td>${ e.m }</td><td>${ day( e.d ) }</td></tr>` ).join( '' ) }</table>` : '<p>Noch keine Zeit. Fahr dein erstes Rennen.</p>';
	let phase = '';
	const syncPhase = () => { const r = state.race; if ( r.phase !== phase ) { phase = r.phase; document.body.dataset.phase = phase; frameView(); if ( phase === 'bereit' ) put( 'bestStart', best() ? `Bestzeit ${ clock( best() ) }` : '' ); } };
	const hud = () => {
		const r = state.race; put( 'speed', String( Math.round( state.v * 3.6 ) ) ); put( 'time', clock( r.time ) ); put( 'missed', state.flash > 0 ? `Tor verpasst  +${ PENALTY } s` : r.missed ? `${ r.missed } ${ r.missed === 1 ? 'Tor' : 'Tore' } verpasst` : '' ); ui( 'missed' ).classList.toggle( 'hot', state.flash > 0 );
		put( 'count', r.phase === 'start' ? r.wait > 3 * COUNT ? '' : String( Math.ceil( r.wait / COUNT ) ) : r.phase === 'lauf' && r.time < 0.8 && ! state.bot ? 'Los!' : '' );
		syncPhase();
		if ( r.phase !== 'ziel' || state.shown || r.after < 1.8 || state.bot ) { document.body.classList.toggle( 'done', state.shown ); return; }
		state.shown = true; const t = totalTime( r ), old = best(), top = ! old || t < old; let place; [ scores, place ] = addScore( scores, { t: Math.round( t * 1000 ) / 1000, m: r.missed, d: Date.now() } ); store.set( KEY, JSON.stringify( scores ) ); ui( 'topFive' ).innerHTML = board( 5, place );
		put( 'total', clock( t ) ); put( 'rDrive', clock( r.time ) ); put( 'rGates', `${ r.passed } von ${ gates.length }` ); put( 'rPen', `+${ r.missed * PENALTY } s` ); put( 'rBest', clock( top ? t : old ) ); put( 'newBest', top ? ( old ? `Neue Bestzeit, ${ ( old - t ).toFixed( 2 ).replace( '.', ',' ) } s schneller` : 'Deine erste Bestzeit' ) : `${ place ? `Platz ${ place }, ` : '' }${ ( t - old ).toFixed( 2 ).replace( '.', ',' ) } s hinter deiner Bestzeit` ); document.body.classList.add( 'done' );
	};
	const after = () => { if ( fanShade ) fanShade.visible = false; vpOld.copy( vp ); view.old = ! view.cut; view.cut = false; };

	// ---------- Bedienung ----------
	const el = renderer.domElement, pts = new Map(); let pinch = 0, tap = 0;
	el.addEventListener( 'pointerdown', e => { pts.set( e.pointerId, [ e.clientX, e.clientY ] ); try { el.setPointerCapture( e.pointerId ); } catch {} const n = performance.now(); if ( pts.size === 1 ) { if ( n - tap < 300 ) resetView(); tap = n; } pinch = 0; } );
	el.addEventListener( 'pointermove', e => { if ( ! state.paused && panel !== 'fahrer' ) return; const p = pts.get( e.pointerId ); if ( ! p ) return; const dx = e.clientX - p[ 0 ], dy = e.clientY - p[ 1 ]; p[ 0 ] = e.clientX; p[ 1 ] = e.clientY; if ( pts.size === 1 ) { view.yaw -= dx * 0.006; view.pitch = clampN( view.pitch + dy * 0.004, - 0.5, 1.1 ); } else if ( pts.size === 2 ) { const [ a, b ] = [ ...pts.values() ], d = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ); if ( pinch ) view.zoom = clampN( view.zoom * pinch / d, 0.35, 3 ); pinch = d; } } );
	for ( const t of [ 'pointerup', 'pointercancel' ] ) el.addEventListener( t, e => { pts.delete( e.pointerId ); pinch = 0; } );
	el.addEventListener( 'wheel', e => { e.preventDefault(); view.zoom = clampN( view.zoom * Math.exp( e.deltaY * 0.001 ), 0.35, 3 ); }, { passive: false } );
	const pause = on => { if ( ( on ?? ! state.paused ) && ! bench && ! [ 'start', 'lauf' ].includes( state.race.phase ) && ! window.skiManual ) return; if ( live?.on && on && document.hidden ) return; state.paused = on ?? ! state.paused; document.body.classList.toggle( 'paused', state.paused ); openPanel( '' ); for ( const k in held ) held[ k ].clear(); if ( ! state.paused ) resetView(); };
	const resetView = () => Object.assign( view, panel === 'fahrer' ? RIDER_VIEW : state.race.phase === 'bereit' ? MENU_VIEW : { yaw: 0, pitch: 0, zoom: 1 } );
	ui( 'pause' ).onclick = () => pause(); ui( 'resume' ).onclick = () => pause( false ); ui( 'restart' ).onclick = () => { restart(); pause( false ); }; ui( 'quit' ).onclick = () => { pause( false ); live.end(); restart( 'bereit' ); }; ui( 'toMenu' ).onclick = () => restart( 'bereit' ); ui( 'go' ).onclick = ui( 'again' ).onclick = () => { switchLevel(); restart(); };
	// ---------- Streckenwahl: merkt sich die Strecke und laedt die Seite damit neu ----------
	document.title = `${ THEME.name ?? 'Entwurf' } | Alps Carve`; put( 'trackName', THEME.name ?? '' ); put( 'hint', THEME.hint ?? '' ); put( 'boardNote', `${ THEME.name }, mit Strafzeit. Gespeichert nur auf diesem Gerät.` );
	ui( 'tracks' ).innerHTML = Object.entries( THEMES ).filter( ( [ , t ] ) => t.kind ).map( ( [ k, t ] ) => `<button data-track="${ k }" aria-pressed="${ k === TRACK }"${ t.soon ? ' disabled' : '' }>${ t.name }<small>${ t.soon ? 'folgt noch' : t.kind }</small></button>` ).join( '' );
	ui( 'tracks' ).onclick = e => { const k = e.target.closest( '[data-track]' )?.dataset.track; if ( k && k !== TRACK ) toTrack( k ); }; const toTrack = k => { store.set( 'ski.strecke', k ); if ( store.get( 'ski.strecke' ) !== k || THEMES[ location.hash.slice( 1 ) ] ) location.hash = k; ui( 'loadText' ).textContent = `${ THEMES[ k ].name } wird geladen`; document.body.classList.remove( 'ready' ); setTimeout( () => location.reload(), 60 ); };
	// ---------- Menueseiten ----------
	const PARENT = { gfx: 'einst', tasten: 'einst' }; let waiting = null;
	const openPanel = name => {
		const was = panel; if ( was === name ) return; panel = name; waiting = null; if ( name ) document.body.dataset.panel = name; else delete document.body.dataset.panel; PAGES[ name ]?.(); const el = name && document.querySelector( `[data-view=${ name }]` ); if ( el ) el.scrollTop = 0;
		if ( name === 'fahrer' || was === 'fahrer' ) resetView(); frameView();
	}, back = () => { if ( panel === 'live' && live.on ) return; openPanel( PARENT[ panel ] ?? ( live.on && state.race.phase === 'bereit' ? 'live' : '' ) ); };
	document.querySelectorAll( '[data-open]' ).forEach( b => b.addEventListener( 'click', () => openPanel( b.dataset.open ) ) ); document.querySelectorAll( '.back' ).forEach( b => b.addEventListener( 'click', back ) );
	const buttons = ( id, sel, f ) => ui( id ).addEventListener( 'click', e => { const b = e.target.closest( `[data-${ sel }]` ); if ( b ) { const v = b.dataset[ sel ]; f( v, b ); ui( id ).querySelector( `[data-${ sel }="${ v }"]` )?.focus(); } } );
	// Fahrer-Editor: Farben als Zahlen 0xRRGGBB
	const PALETTE = [ 0xf2f5f8, 0x8b93a3, 0x3a3f4a, 0x111216, 0xd4121c, 0x8c1230, 0xff7a1a, 0xffc61a, 0x9fd62a, 0x14824a, 0x19b8a6, 0x2fb4f2, 0x0b52e0, 0x0b1a3a, 0x7a35d6, 0xf0569c ], hex = c => '#' + c.toString( 16 ).padStart( 6, '0' );
	const suit = Object.fromEntries( SUIT_PARTS.map( ( [ k ] ) => [ k, OUTFITS[ 0 ][ k ] ] ) ), saved = loadJson( 'ski.fahrer' ); for ( const k in suit ) if ( Number.isInteger( saved?.[ k ] ) && saved[ k ] >= 0 && saved[ k ] <= 0xffffff ) suit[ k ] = saved[ k ]; setColors( suit );
	let part = 'a'; const wear = () => { setColors( suit ); store.set( 'ski.fahrer', JSON.stringify( suit ) ); showSuit(); live?.dress(); };
	const showSuit = () => {
		ui( 'presets' ).innerHTML = OUTFITS.map( ( o, i ) => `<button data-preset="${ i }" aria-pressed="${ SUIT_PARTS.every( ( [ k ] ) => o[ k ] === suit[ k ] ) }">${ o.name }</button>` ).join( '' );
		ui( 'parts' ).innerHTML = SUIT_PARTS.map( ( [ k, n ] ) => `<button data-part="${ k }" aria-pressed="${ k === part }"><i style="background:${ hex( suit[ k ] ) }"></i>${ n }</button>` ).join( '' );
		ui( 'palette' ).innerHTML = PALETTE.map( c => `<button data-color="${ c }" aria-label="Farbe ${ hex( c ) }" aria-pressed="${ suit[ part ] === c }" style="background:${ hex( c ) }"></button>` ).join( '' ); ui( 'colorPick' ).value = hex( suit[ part ] );
	};
	buttons( 'presets', 'preset', i => { for ( const k in suit ) suit[ k ] = OUTFITS[ i ][ k ]; wear(); } ); buttons( 'parts', 'part', k => { part = k; showSuit(); } ); buttons( 'palette', 'color', c => { suit[ part ] = + c; wear(); } ); ui( 'colorPick' ).addEventListener( 'input', e => { suit[ part ] = parseInt( e.target.value.slice( 1 ), 16 ); wear(); } );
	// Bestzeiten: Loeschen erst beim zweiten Antippen
	let sure = false; const showScores = () => { ui( 'scores' ).innerHTML = board( SCORE_MAX ); ui( 'wipe' ).hidden = ! scores.length; ui( 'wipe' ).textContent = sure ? 'Wirklich alle Zeiten löschen?' : 'Liste löschen'; };
	ui( 'wipe' ).onclick = () => { if ( sure ) { scores = []; store.set( KEY, '[]' ); put( 'bestStart', '' ); } sure = ! sure; showScores(); };
	// Touch-Tasten: drei Stile
	let padStyle = + ( store.get( 'ski.tasten' ) ?? 1 ); if ( ! PADS[ padStyle ] ) padStyle = 1;
	let acts = cleanPad( loadJson( 'ski.touch' ) ), padSize = + ( store.get( 'ski.touchgroesse' ) ?? 1 ), from = null; if ( ! PAD_SIZES[ padSize ] ) padSize = 1;
	const drawPad = () => { ui( 'pad' ).className = 's' + padStyle; ui( 'pad' ).style.setProperty( '--k', PAD_SIZES[ padSize ][ 1 ] ); ui( 'pad' ).innerHTML = padHTML( padStyle, acts ); }; drawPad();
	const showPads = () => { ui( 'padStyles' ).innerHTML = PADS.map( ( n, i ) => `<button data-pad="${ i }" aria-pressed="${ i === padStyle }">${ padHTML( i ).split( '</svg>' )[ 0 ] }</svg>${ n }</button>` ).join( '' ); };
	// Belegung tauschen: eine Taste antippen, dann die zweite
	const showMap = note => { ui( 'padMap' ).className = 's' + padStyle; ui( 'padMap' ).innerHTML = padHTML( padStyle, acts ); ui( 'padMap' ).querySelectorAll( '[data-act]' ).forEach( g => { g.setAttribute( 'tabindex', 0 ); g.classList.toggle( 'on', g.dataset.act === from ); } ); put( 'mapNote', note ?? ( from ? `${ PAD_NAMES[ from ] } gewählt. Tippe jetzt auf die Taste, mit der du tauschen willst.` : 'Tippe zwei Tasten nacheinander an, um sie zu tauschen.' ) ); ui( 'padSizes' ).innerHTML = PAD_SIZES.map( ( [ n ], i ) => `<button data-size="${ i }" aria-pressed="${ i === padSize }">${ n }</button>` ).join( '' ); };
	const tapMap = e => { const a = e.target.closest( '[data-act]' )?.dataset.act; if ( ! a ) return; if ( ! from ) { from = a; showMap(); } else if ( from === a ) { from = null; showMap(); } else { const i = acts.indexOf( from ), j = acts.indexOf( a ), n = `${ PAD_NAMES[ from ] } und ${ PAD_NAMES[ a ] } getauscht.`; [ acts[ i ], acts[ j ] ] = [ acts[ j ], acts[ i ] ]; from = null; store.set( 'ski.touch', JSON.stringify( acts ) ); drawPad(); showMap( n ); } };
	ui( 'padMap' ).addEventListener( 'click', tapMap ); ui( 'padMap' ).addEventListener( 'keydown', e => { if ( e.code === 'Enter' || e.code === 'Space' ) { e.preventDefault(); tapMap( e ); } } ); buttons( 'padSizes', 'size', i => { padSize = + i; store.set( 'ski.touchgroesse', padSize ); drawPad(); showMap(); } );
	ui( 'mapReset' ).onclick = () => { acts = [ ...PAD_STD ]; padSize = 1; from = null; store.set( 'ski.touch', JSON.stringify( acts ) ); store.set( 'ski.touchgroesse', 1 ); drawPad(); showMap( 'Standard wiederhergestellt.' ); };
	buttons( 'padStyles', 'pad', i => { padStyle = + i; store.set( 'ski.tasten', padStyle ); drawPad(); showPads(); showMap(); } );
	// Tastatur: Feld antippen, dann Taste druecken
	const showBinds = () => { ui( 'binds' ).innerHTML = ACTIONS.map( ( [ a, n ] ) => `<span>${ n }</span>` + [ 0, 1 ].map( i => `<button data-bind="${ a }.${ i }"${ waiting === a + '.' + i ? ' class="wait"' : '' } aria-label="${ n }, Taste ${ i + 1 }">${ waiting === a + '.' + i ? 'Drücke …' : keys[ a ][ i ]?.[ 1 ] ?? '–' }</button>` ).join( '' ) ).join( '' ); };
	buttons( 'binds', 'bind', v => { waiting = waiting === v ? null : v; put( 'bindNote', waiting ? 'Drücke jetzt die neue Taste auf deiner Tastatur. Esc bricht ab.' : '' ); showBinds(); } );
	const saveKeys = ( k, note ) => { keys = k; waiting = null; store.set( 'ski.belegung', JSON.stringify( k ) ); put( 'bindNote', note ); showBinds(); }; ui( 'bindReset' ).onclick = () => saveKeys( defaultKeys(), 'Standard wiederhergestellt.' );
	const capture = e => { e.preventDefault(); const [ a, i ] = waiting.split( '.' ), at = waiting; if ( e.code === 'Escape' && ! keys[ a ].some( q => q?.[ 0 ] === 'Escape' ) && a !== 'pause' ) { waiting = null; put( 'bindNote', '' ); showBinds(); } else saveKeys( ...bindKey( keys, a, + i, e.code || e.key, e.key ) ); ui( 'binds' ).querySelector( `[data-bind="${ at }"]` ).focus(); };
	// Ton: startet erst nach der ersten Beruehrung, so verlangen es die Browser
	let volume = + ( store.get( 'ski.ton' ) ?? 70 ); if ( ! ( volume >= 0 && volume <= 100 ) ) volume = 70;
	const showVolume = () => { ui( 'volume' ).value = volume; put( 'volText', volume ? volume + ' %' : 'Aus' ); sound?.volume( volume / 100 ); }; ui( 'volume' ).addEventListener( 'input', e => { volume = + e.target.value; store.set( 'ski.ton', volume ); showVolume(); } ); ui( 'volume' ).addEventListener( 'change', () => cue( 'tor' ) );
	let player = null, musicNote = ''; const music = { on: false, vol: 60 }; { const m = loadJson( 'ski.musik' ); music.on = m?.on === true; if ( m?.vol >= 0 && m.vol <= 100 ) music.vol = + m.vol; }
	const showMusic = () => {
		const l = player?.songs ?? []; ui( 'stations' ).innerHTML = [ [ 0, 'Aus' ], [ 1, 'Eigene Lieder' ] ].map( ( [ k, n ] ) => `<button data-station="${ k }" aria-pressed="${ !! k === music.on }">${ n }</button>` ).join( '' ); ui( 'musVol' ).value = music.vol; put( 'musText', music.vol ? music.vol + ' %' : 'Aus' ); put( 'musNote', musicNote || ( music.on && ! l.length ? 'Noch keine Lieder. Füge welche von deinem Gerät hinzu.' : '' ) ); ui( 'skipSong' ).hidden = ! music.on || l.length < 2;
		ui( 'songs' ).replaceChildren( ...l.flatMap( ( n, i ) => { const a = document.createElement( 'button' ), b = document.createElement( 'button' ); a.textContent = n; a.dataset.song = i; a.setAttribute( 'aria-pressed', music.on && i === player.at ); b.textContent = 'Entfernen'; b.dataset.drop = i; b.setAttribute( 'aria-label', n + ' entfernen' ); return [ a, b ]; } ) ); player?.volume( music.vol / 100 );
	};
	const saveMusic = () => { store.set( 'ski.musik', JSON.stringify( music ) ); player?.on( music.on ); showMusic(); }; buttons( 'stations', 'station', k => { music.on = k === '1'; musicNote = ''; saveMusic(); } ); ui( 'musVol' ).addEventListener( 'input', e => { music.vol = + e.target.value; saveMusic(); } );
	ui( 'songFile' ).addEventListener( 'change', async e => { const files = [ ...e.target.files ]; e.target.value = ''; if ( ! files.length ) return; wake(); if ( ! player ) { musicNote = 'Dein Browser gibt hier keinen Ton frei.'; showMusic(); return; } await player.ready; const [ good, bad, kept ] = await player.add( files ); musicNote = [ good ? `${ good } ${ good === 1 ? 'Lied' : 'Lieder' } hinzugefügt.` : '', bad.length ? `Keine Tondatei: ${ bad.join( ', ' ) }.` : '', good && ! kept ? 'Der Speicher reicht nicht, sie bleiben nur bis zum Schließen.' : '' ].filter( Boolean ).join( ' ' ); if ( good ) music.on = true; saveMusic(); } );
	ui( 'songs' ).addEventListener( 'click', e => { const q = e.target.dataset; musicNote = ''; if ( q.song ) { player.pick( + q.song ); music.on = true; saveMusic(); } else if ( q.drop ) player.remove( + q.drop ); } ); ui( 'skipSong' ).onclick = () => player.next();
	const wake = () => { try { if ( ! sound ) { const C = window.AudioContext || window.webkitAudioContext; if ( ! C ) return; try { if ( navigator.audioSession ) navigator.audioSession.type = 'ambient'; } catch { /* nur Safari: andere Musik-Apps duerfen weiterlaufen */ } sound = makeSound( new C( { latencyHint: 'interactive' } ) ); showVolume(); player = makePlayer( sound.ctx, sound.ctx.destination, () => showMusic() ); player.ready.then( saveMusic ); } if ( sound.ctx.state !== 'running' ) sound.ctx.resume().catch( () => {} ); if ( music.on && ! player.playing ) player.on( true ); } catch ( e ) { console.warn( 'Ton nicht verfuegbar', e ); } };
	for ( const t of [ 'pointerup', 'click', 'keydown' ] ) addEventListener( t, wake, { capture: true } );
	const hear = () => { if ( ! sound || sound.ctx.state !== 'running' ) return; const p = state.run; sound.frame( { v: state.v, edge: p.edge, slip: p.slip, ice: pisteIce( p.x - centerX( p.s ), p.s ), deep: p.deep, fall: state.fall, air: p.air, on: ! state.paused && ! bench } ); };
	const PAGES = { fahrer: showSuit, zeiten: () => { sure = false; showScores(); }, live: () => live?.render(), einst: () => { showVolume(); showMusic(); }, tasten: () => { put( 'bindNote', '' ); from = null; showPads(); showMap(); showBinds(); } };
	addEventListener( 'keydown', e => {
		if ( waiting ) { capture( e ); return; } if ( e.target.matches?.( 'input:not([type=range])' ) && e.code !== 'Escape' ) return; if ( e.metaKey || e.ctrlKey && ! actionOf( keys, e.code ) ) return; const a = actionOf( keys, e.code );
		if ( panel ) { if ( e.code === 'Escape' || a === 'pause' ) { e.preventDefault(); back(); } return; }
		if ( e.code === 'Enter' && ! e.repeat && ! state.paused && e.target.tagName !== 'BUTTON' && ! live.on && ( state.race.phase === 'bereit' || state.shown ) ) { switchLevel(); restart(); return; }
		if ( ! a || state.paused && a !== 'pause' && a !== 'restart' ) return; if ( state.race.phase === 'bereit' ) return; e.preventDefault(); if ( e.repeat ) return; if ( a === 'pause' ) pause(); else if ( a === 'restart' ) { if ( live.on ) return; restart(); pause( false ); } else press( a, e.code );
	} );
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
		pause( false ); openPanel( '' ); state.bot = true; restart(); ui( 'result' ).textContent = ''; const keep = scale, trees = new Set( treeGroups.flatMap( g => g.lods ) ), plain = new THREE.MeshStandardNodeMaterial( { color: 0xdde4ee } );
		const simple = m => () => { const l = ofKind( o => o.material === m ); l.forEach( o => o.material = plain ); return () => l.forEach( o => o.material = m ); };
		bench = { i: - 1, t: 0, rows: [], keep, tests: [ [ 'Alles an', () => () => {} ], [ 'Ohne Bäume an der Piste', () => { for ( const t of trees ) t.layers.set( 5 ); return () => { for ( const t of trees ) { t.layers.set( 0 ); } for ( const g of treeGroups ) g.near = null; }; } ], [ 'Ohne fernen Wald', () => hide( o => o === farForest ) ], [ 'Ohne Fahrer', () => { rider.visible = false; return () => { rider.visible = true; }; } ], [ 'Schnee ohne Details', simple( snowM ) ], [ 'Berge ohne Details', simple( fm.material ) ], ...[ [ 'ao', 'Umgebungsschatten' ], [ 'rays', 'Lichtstrahlen' ], [ 'mirror', 'Spiegelung' ], [ 'blur', 'Bewegungsunschärfe' ] ].map( ( [ k, n ] ) => [ 'Ohne ' + n, () => { const was = FX[ k ]; FX[ k ] = 0; pipeline.rebuild(); return () => { FX[ k ] = was; pipeline.rebuild(); }; } ] ), [ 'Ohne Schneestaub', () => hide( o => o.renderOrder >= 5 ) ], [ 'Halbe Auflösung', () => { setScale( 0.75 ); return () => setScale( 1.5 ); } ] ] };
		setScale( 1.5 ); document.body.classList.add( 'bench' );
	};
	const benchStep = ( dt, cpu ) => {
		const b = bench; b.t += dt; if ( b.i >= 0 && b.t > 0.9 ) { b.n ++; b.sum += dt; b.cpu += cpu; }
		if ( b.i >= 0 && b.t < 2.9 ) return; if ( b.i >= 0 ) { b.undo(); if ( ! b.i ) b.full = b.sum / Math.max( 1, b.n ); b.rows.push( `${ b.tests[ b.i ][ 0 ] }: ${ ( b.sum / Math.max( 1, b.n ) * 1000 ).toFixed( 1 ) } ms (Rechnen ${ ( b.cpu / Math.max( 1, b.n ) ).toFixed( 1 ) })` ); }
		b.i ++; b.t = b.n = b.sum = b.cpu = 0; ui( 'result' ).textContent = b.rows.join( '\n' );
		if ( b.i < b.tests.length ) { b.undo = b.tests[ b.i ][ 1 ](); ui( 'benchNow' ).textContent = `Leistungstest ${ b.i + 1 }/${ b.tests.length }`; return; }
		bench = null; state.bot = false; setScale( b.full < 0.0175 ? Math.max( b.keep, 1.5 ) : b.keep ); tuner.reset(); warm = 3; document.body.classList.remove( 'bench' ); ui( 'result' ).textContent = `${ backend }, ${ innerWidth }×${ innerHeight }, Pixel ${ devicePixelRatio }, Grafik ${ LEVELS[ GFX.level ] }\n` + b.rows.join( '\n' ); restart( 'bereit' ); openPanel( 'einst' );
	};

	// ---------- Live-Rennen ----------
	live = makeLive( { open: openPanel, suit: () => ( { ...suit } ), toTrack, home() { if ( state.race.phase === 'bereit' ) openPanel( '' ); else if ( state.shown || state.paused ) { pause( false ); restart( 'bereit' ); } }, start( lane ) {
		pause( false ); openPanel( '' ); warm = 2; state.bot = false; restart( 'start' ); const p = state.run; p.x += lane; p.y = groundHeight( p.x, p.s ); view.ready = false; syncState( 1 / 60 );
	} } );
	// Ein Schritt in Echtzeit. Im Live-Rennen gilt die gemeinsame Uhr: wer haengt, verliert Zeit
	const step = raw => {
		const dt = Math.min( live.racing ? 0.5 : 0.1, raw ), r = state.race; if ( live.racing ) { if ( r.phase === 'start' ) r.wait = live.wait() + dt; else if ( r.phase === 'lauf' ) r.time += raw - dt; }
		const m = state.paused && ! live.racing ? 0 : advance( dt ); live.step( dt, camera ); return m;
	};

	// Alles einmal unsichtbar zeichnen, damit beim Fahren nichts mehr uebersetzt werden muss. Fertig ist erst, wenn auch die Grafikkarte fertig ist
	const gpuDone = () => Promise.race( [ new Promise( r => setTimeout( r, 20000 ) ), renderer.backend.isWebGPUBackend ? renderer.backend.device.queue.onSubmittedWorkDone() : new Promise( r => { const gl = renderer.getContext(), f = gl.fenceSync( gl.SYNC_GPU_COMMANDS_COMPLETE, 0 ); gl.flush(); const look = () => { const s = f ? gl.clientWaitSync( f, 0, 0 ) : gl.CONDITION_SATISFIED; if ( s === gl.TIMEOUT_EXPIRED ) setTimeout( look, 15 ); else { gl.deleteSync( f ); r(); } }; look(); } ) ] );
	const prepare = async () => {
		const first = state.race.phase;
		const culled = [], hidden = [], seen = new Set(), ranges = new Map(); for ( const g of treeGroups.slice( 0, 1 ) ) for ( const o of g.lods ) if ( ! o.visible ) { hidden.push( o ); o.visible = true; }
		// Je Material und Bauart genuegt ein Dreieck: das uebersetzt alles, ohne die ganze Strecke zu zeichnen
		scene.traverse( o => { if ( ! o.isMesh || ! o.frustumCulled ) return; const many = Array.isArray( o.material ), key = [ [ o.material ].flat().map( m => m.uuid ), o.type, ! o.isInstancedMesh, o.receiveShadow, o.castShadow, ! o.instanceColor, Object.keys( o.geometry.attributes ) ].join(); if ( seen.has( key ) ) return; seen.add( key ); culled.push( o ); o.frustumCulled = false; if ( ! many && ! ranges.has( o.geometry ) ) { ranges.set( o.geometry, { ...o.geometry.drawRange } ); o.geometry.setDrawRange( 0, 3 ); } } );
		if ( live.possible ) for ( let i = 1; i < LIVE.max; i ++ ) addGhost( i, '', suit ).replay.push( openPose( packPose( 0, { ...state.run, x: state.run.x + i, s: state.run.s + 3 }, 0 ) ), 0 );
		for ( let i = 0; i < 2; i ++ ) { if ( i ) restart( 'start' ); stepGhosts( 1 / 60, 0, state.run, camera ); draw(); await gpuDone(); await tell( i ? 'Gleich geht es los' : 'Licht wird gesetzt' ); }
		fanWarm = false; fanAt = 1e9; dropGhosts(); for ( const o of culled ) o.frustumCulled = true; for ( const o of hidden ) o.visible = false; for ( const [ g, r ] of ranges ) g.setDrawRange( r.start, r.count ); sun.shadow.needsUpdate = true; if ( fanShade ) fanShade.visible = true; restart( first ); draw(); after(); await gpuDone();
	};
	restart( window.skiManual ? 'lauf' : 'bereit' ); await tell( 'Licht wird gesetzt' ); if ( ! window.skiManual ) await prepare();
	window.skiDebug = { live, prepare, offscreen() { target ??= new THREE.RenderTarget( innerWidth, innerHeight ); }, ghosts, addGhost, stepGhosts, dropGhosts, step, hud, spray, halfWidth, camera, state, view, rider, scene, sun, seek( s, act ) { state.bot = true; if ( ! act && state.run.s > s ) restart(); view.old = false; for ( let i = 0; i < 3000 && ( act ? i < s * 60 : state.run.s < s ); i ++ ) { calcVP( vpOld ); if ( act ) state.bot = false; for ( let k = 0; k < 2; k ++ ) physicsStep( state.run, act ? act( state.run, i / 60 ) : readInput() ); moved = 2 * STEP; syncState( moved ); if ( act || state.run.s > s - 24 ) tracks(); else stampBatch.flush(); } view.old = true; }, skip( sec ) { for ( let t = 0; t < sec; t += 0.05 ) advance( 0.05 ); stampBatch.flush(); }, physics: { newRun, physicsStep, crashRun, centerX, groundHeight }, restart, draw, setOutfit, gfx( level, off = {} ) { GFX.mode = 'fest'; GFX.level = level; GFX.off = off; applyGfx(); }, auto: { judge, switchLevel, get wish() { return wish; } }, GFX, FX, scaleTo: setScale, get scale() { return scale; }, suit, get keys() { return keys; }, get sound() { return sound; }, get player() { return player; }, get acts() { return acts; }, course: { gates, end: RUN1, key: KEY }, openPanel, async capture() { const w = innerWidth, h = innerHeight; target ??= new THREE.RenderTarget( w, h ); draw(); const d = await renderer.readRenderTargetPixelsAsync( target, 0, 0, w, h ), [ c, g ] = canvas( w, h ), im = g.createImageData( w, h ), row = d.length / h, gl = backend !== 'WebGPU'; for ( let y = 0; y < h; y ++ ) im.data.set( d.subarray( y * row, y * row + w * 4 ), ( gl ? h - 1 - y : y ) * w * 4 ); g.putImageData( im, 0, 0 ); return c.toDataURL(); }, backend, info: () => renderer.info.render };
	document.body.classList.add( 'ready' ); live.init();
	if ( location.hash === '#test' || window.skiManual ) return;
	let last = performance.now(), frames = 0, mark = last, cpuSum = 0, dts = [];
	renderer.setAnimationLoop( () => {
		const now = performance.now(), raw = ( now - last ) / 1000; last = now; const c0 = performance.now(); moved = step( raw ); draw(); after(); hear(); frames ++; dts.push( raw ); cpuSum += performance.now() - c0;
		if ( bench ) { benchStep( raw, performance.now() - c0 ); mark = now; frames = cpuSum = 0; dts = []; return; }
		if ( now - mark < 1000 ) return;
		const fps = frames * 1000 / ( now - mark ), steady = steadyFps( dts ); dts = []; frames = 0; mark = now; ui( 'fps' ).innerHTML = `${ Math.round( fps ) } Bilder/s<span> · ${ backend } · ${ LEVELS[ GFX.level ] } · Auflösung ${ scale.toFixed( 2 ) } · ${ ( cpuSum / Math.max( 1, Math.round( fps ) ) ).toFixed( 1 ) } ms</span>`; cpuSum = 0;
		if ( warm > 0 ) { warm --; return; } // Anlauf-Ruckler nicht werten
		judge( steady ); tuner.step( steady ); keepScale( steady );
	} );
	document.addEventListener( 'visibilitychange', () => { last = mark = performance.now(); frames = cpuSum = 0; dts = []; warm = 2; if ( sound ) document.hidden ? sound.ctx.suspend() : sound.ctx.resume().catch( () => {} ); if ( document.hidden && ! bench ) pause( true ); } );
}
start().catch( e => { console.error( e ); loadFailed( 'Das hat nicht geklappt: ' + e.message ); } );
