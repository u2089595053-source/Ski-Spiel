// ---------- Streckenverlauf. s = Meter bergab (Welt-z = -s), u = seitlicher Abstand zur Mittellinie ----------
const S0 = - 100, RUN0 = - 12, RUN1 = THEME.end ?? 1500, S1 = RUN1 + 140; // Start 50 m vor dem ersten Tor
const DL = RUN1 - 600; // um so viel rueckt die ferne Landschaft talwaerts
const slopeAt = s => THEME.slope ? THEME.slope( s ) : 0.47 + 0.30 * bump( s, 330, 55 ) - 0.26 * bump( s, 245, 26 ) - 0.12 * bump( s, 470, 40 ) + 0.10 * bump( s, 560, 50 ) + 0.14 * bump( s, 705, 30 ) - 0.16 * bump( s, 765, 24 ) + 0.24 * bump( s, 838, 34 ) + 0.08 * bump( s, 950, 60 ) - 0.16 * bump( s, 1040, 30 ) + 0.10 * bump( s, 1190, 70 ) - 0.14 * bump( s, 1395, 24 ) + 0.18 * bump( s, 1458, 26 ) - 0.47 * sstep( 1500, 1550, s ) * ( 1 - sstep( 1606, 1650, s ) );
const profile = ( () => {
	const n = 7200, off = 900, t = new Float32Array( n ); let y = 0;
	const sl = s => {
		if ( s < 900 + DL ) return slopeAt( s );
		// Talboden, dann Gegenhang
		return lerp( 0.43, 0.02, sstep( 1000, 1500, s - DL ) ) - 0.28 * sstep( 1900, 2500, s - DL ) * ( 1 - sstep( 3900, 4500, s - DL ) );
	};
	for ( let i = 0; i < n; i ++ ) { t[ i ] = y; y -= sl( i - off ); }
	const ref = t[ off ]; for ( let i = 0; i < n; i ++ ) t[ i ] -= ref;
	return s => { const f = clampN( s + off, 0, n - 2 ), i = Math.floor( f ); return t[ i ] + ( t[ i + 1 ] - t[ i ] ) * ( f - i ); };
} )();
const centerX = s => THEME.center ? THEME.center( s ) : trackX( s ), trackX = s => { const c = clampN( s, - 200, 1100 + DL ); return 17 * Math.sin( c * TAU / 520 ) + 2.5 * Math.sin( c * TAU / 230 + 1 ); };
// Klamm: enge Felsschlucht
const GORGE = [ 850, 890, 980, 1020 ], gorge = s => THEME.walls ? 0 : sstep( GORGE[ 0 ], GORGE[ 1 ], s ) * ( 1 - sstep( GORGE[ 2 ], GORGE[ 3 ], s ) );
const halfWidth = s => THEME.half ? THEME.half( s ) : 15 + 3 * Math.sin( s * 0.021 ) * ( 1 - gorge( s ) ) - 5.5 * gorge( s );

// Schanzen: Kante bei s, Rampe davor
const KICKERS = THEME.kickers ?? [ { s: 286, u: 0, w: 5, h: 1.30, len: 12 }, { s: 402, u: 2, w: 5, h: 1.05, len: 11 }, { s: 800, u: 0, w: 5.5, h: 1.15, len: 12 }, { s: 1425, u: 0, w: 6, h: 1.25, len: 13 } ];
function kickerHeight( u, s ) {
	let y = 0;
	for ( const k of KICKERS ) { const d = s - k.s; if ( d < - k.len || d > 1.5 ) continue; y += k.h * ( d <= 0 ? Math.pow( 1 + d / k.len, 1.7 ) : 1 - d / 1.5 ) * sstep( k.w + 1.2, k.w - 0.4, Math.abs( u - k.u ) ); }
	return y;
}
// Fangnetze: [von, bis, Seite, Abstand zum Pistenrand]
const NETS = THEME.nets ?? [ [ 20, 98, - 1, 1.6 ], [ 150, 232, 1, 1.6 ], [ 262, 318, - 1, 1.5 ], [ 352, 404, - 1, 1.6 ], [ 470, 560, 1, 1.6 ], [ 566, 660, - 1, 1.5 ], [ 676, 772, 1, 1.6 ], [ 770, 846, - 1, 1.6 ], [ 1030, 1120, - 1, 1.6 ], [ 1124, 1232, 1, 1.6 ], [ 1240, 1348, - 1, 1.6 ], [ 1370, 1496, 1, 1.6 ], [ 1404, 1496, - 1, 1.6 ], [ 1502, 1592, 1, 1.6 ], [ 1502, 1592, - 1, 1.6 ] ];
// Felswaende der Klamm halten wie ein Netz, sind aber hart
const WALLS = THEME.walls ?? [ [ 862, 1008, - 1, 1.9 ], [ 862, 1008, 1, 1.9 ] ];
// Hindernisse auf der Piste (nur auf dieser Strecke)
const HAZARDS = THEME.hazards ?? [ { s: 690, u: - 1.5, r: 2.3 }, { s: 727, u: - 6.5, h: 6.2 }, { s: 731, u: - 4.2, h: 4.6 }, { s: 736, u: 7.2, h: 5.6 }, { s: 1330, u: 3.2, r: 2.1 }, { s: 1366, u: - 5.5, r: 1.9 }, { s: 1372, u: 7, h: 5.8 } ];
// Hindernisse, nach s in 4-m-Faechern abgelegt
const obstacles = new Map(), addObstacle = ( x, s, r ) => { const k = Math.floor( s / 4 ); if ( ! obstacles.has( k ) ) obstacles.set( k, [] ); obstacles.get( k ).push( { x, s, r } ); };

// fine = false laesst kleine Buckel weg, die ein Skifahrer mit den Beinen schluckt
function terrainHeight( x, s, fine = true ) {
	const u = x - centerX( s ), w = halfWidth( s ), a = Math.abs( u ) - w, tw = THEME.town ? THEME.town( s ) : 0, b = a > 0 ? a - Math.min( a, 15 ) * tw : a; // im Dorf ist es neben der Piste eben
	let y = profile( s ) + kickerHeight( u, s );
	// Wellen auf der Piste, ausserhalb unruhiger
	const out = sstep( - 2, 14, a );
	y += ( vnoise( x * 0.055 + 40, s * 0.045 ) - 0.5 ) * ( 0.9 + 3.2 * out * ( 1 - 0.8 * tw ) );
	if ( fine ) y += ( vnoise( x * 0.21, s * 0.17 + 9 ) - 0.5 ) * ( 0.22 + 0.75 * out * ( 1 - tw ) );
	y += bump( a, 2.6, 2.1 ) * 0.75 * ( 1 - tw ); // Schneewall am Pistenrand
	if ( THEME.bank && a > 1.6 && a < 20 ) y += 2.1 * THEME.bank( s ) * sstep( 1.7, 4.6, a ) * ( 1 - sstep( 9, 19, a ) ); // Wall fuer die Fans
	const g = gorge( s ); if ( g > 0 && a > 0 ) y += g * ( 12 * sstep( 1.2, 8, a ) + 5 * sstep( 2, 7, a ) * vnoise( x * 0.16, s * 0.13 + 3 ) + 2.6 * sstep( 1.6, 4, a ) * ( vnoise( x * 0.05 + 7, s * 0.37 ) - 0.5 ) ) * ( 1 - sstep( 30, 75, a ) );
	if ( a > 0 ) {
		const near = 1 - sstep( 900, 1500, s - DL );
		if ( u < 0 ) {
			y += ( 0.30 * b * sstep( 0, 22, b ) + 0.40 * Math.max( 0, a - 70 ) ) * ( a < 1400 ? 1 : 1400 / a ) * lerp( 0.55, 1, near );
		} else {
			y -= 0.10 * Math.min( b, 260 ) + 0.16 * sstep( 260, 700, a ) * ( Math.min( a, 1500 ) - 260 ) * near;
			y += 620 * sstep( 1900, 3600, a );
		}
		if ( a > 60 ) {
			const m = sstep( 60, 700, a );
			y += m * ( ridged( x * 0.00125 + 3, s * 0.00125, 6 ) - 0.42 ) * 430;
		}
	}
	if ( s > 1700 + DL ) y += sstep( 1900, 3400, s - DL ) * ( ridged( x * 0.00085 + 8.3, ( s - DL ) * 0.00085 + 1.7, 6 ) - 0.36 ) * 900;
	return y;
}

// Gitter mit Hoehen, Normalen und Sonnen-Sichtbarkeit
function buildGrid( xs, ss, useU ) {
	const nx = xs.length, ns = ss.length, pos = new Float32Array( nx * ns * 3 ), uvs = new Float32Array( nx * ns * 2 );
	for ( let j = 0; j < ns; j ++ ) for ( let i = 0; i < nx; i ++ ) {
		const k = j * nx + i, s = ss[ j ], x = useU ? centerX( s ) + xs[ i ] : xs[ i ];
		pos[ k * 3 ] = x; pos[ k * 3 + 1 ] = terrainHeight( x, s ); pos[ k * 3 + 2 ] = - s;
		uvs[ k * 2 ] = x - centerX( s ); uvs[ k * 2 + 1 ] = s;
	}
	const nor = new Float32Array( nx * ns * 3 ), a = new THREE.Vector3(), b = new THREE.Vector3();
	for ( let j = 0; j < ns; j ++ ) for ( let i = 0; i < nx; i ++ ) {
		const l = j * nx + Math.max( 0, i - 1 ), r = j * nx + Math.min( nx - 1, i + 1 ), t = Math.max( 0, j - 1 ) * nx + i, d = Math.min( ns - 1, j + 1 ) * nx + i;
		a.set( pos[ r * 3 ] - pos[ l * 3 ], pos[ r * 3 + 1 ] - pos[ l * 3 + 1 ], pos[ r * 3 + 2 ] - pos[ l * 3 + 2 ] );
		b.set( pos[ t * 3 ] - pos[ d * 3 ], pos[ t * 3 + 1 ] - pos[ d * 3 + 1 ], pos[ t * 3 + 2 ] - pos[ d * 3 + 2 ] );
		b.cross( a ).normalize(); const k = ( j * nx + i ) * 3; nor[ k ] = b.x; nor[ k + 1 ] = b.y; nor[ k + 2 ] = b.z;
	}
	return { nx, ns, pos, nor, uvs };
}
function gridGeometry( g, j0 = 0, j1 = g.ns - 1, skip = null ) {
	const idx = [];
	for ( let j = j0; j < j1; j ++ ) for ( let i = 0; i < g.nx - 1; i ++ ) {
		if ( skip && skip( i, j ) ) continue;
		const a = j * g.nx + i, b = a + 1, c = a + g.nx, d = c + 1; idx.push( a, b, c, b, d, c );
	}
	const v0 = j0 * g.nx, v1 = ( j1 + 1 ) * g.nx, geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.BufferAttribute( g.pos.slice( v0 * 3, v1 * 3 ), 3 ) );
	geo.setAttribute( 'normal', new THREE.BufferAttribute( g.nor.slice( v0 * 3, v1 * 3 ), 3 ) );
	geo.setAttribute( 'uv', new THREE.BufferAttribute( g.uvs.slice( v0 * 2, v1 * 2 ), 2 ) );
	geo.setAttribute( 'aSun', new THREE.BufferAttribute( g.sun.slice( v0, v1 ), 1 ) );
	if ( g.forest ) geo.setAttribute( 'aForest', new THREE.BufferAttribute( g.forest.slice( v0, v1 ), 1 ) );
	geo.setIndex( idx.map( i => i - v0 ) ); return geo;
}

// Achsen: in der Mitte fein, aussen grob
function axis( fine, step0, grow, limit, sgn = 0 ) {
	const r = [ 0 ]; let x = 0, d = step0;
	while ( x < limit ) { if ( x > fine ) d *= grow; x += d; r.push( x ); }
	return r.slice( 1 ).reverse().map( v => - v ).concat( r );
}
const nearU = axis( 20, 0.8, 1.13, 120 );
const nearS = []; for ( let s = S0; s <= S1; s += 1 ) nearS.push( s );
const nearGrid = buildGrid( nearU, nearS, true );

const farX = axis( 200, 26, 1.035, 4200 );
const farS = []; for ( let s = - 500, d = 26; s < 5000 + DL; s += d ) { farS.push( s ); if ( s > 1000 + DL ) d = Math.min( 42, d * 1.02 ); }
const farGrid = buildGrid( farX, farS, false );
function lookup( arr, v ) { let a = 0, b = arr.length - 1; while ( b - a > 1 ) { const m = a + b >> 1; if ( arr[ m ] <= v ) a = m; else b = m; } return a + clampN( ( v - arr[ a ] ) / ( arr[ b ] - arr[ a ] ), 0, 1 ); }
function farHeight( x, s ) {
	const fi = lookup( farX, x ), fj = lookup( farS, s ), i = Math.min( farX.length - 2, Math.floor( fi ) ), j = Math.min( farS.length - 2, Math.floor( fj ) ), a = fi - i, b = fj - j, n = farGrid.nx, p = farGrid.pos;
	const y = k => p[ k * 3 + 1 ];
	return lerp( lerp( y( j * n + i ), y( j * n + i + 1 ), a ), lerp( y( j * n + n + i ), y( j * n + n + i + 1 ), a ), b );
}
const drop = s => profile( clampN( s, 0, DL ) ); // Hoehenverlust der laengeren Piste
// Strahl zur Sonne: liegt ein Berg davor?
function sunVisible( x, y, s ) {
	let v = 1;
	for ( let t = 60; t < 3800; t *= 1.22 ) {
		const h = farHeight( x + SUN_FAR.x * t, s - SUN_FAR.z * t ), c = ( y + SUN_FAR.y * t + 6 - h ) / t; v = Math.min( v, clampN( 0.5 + c * 26, 0, 1 ) );
		if ( v <= 0 ) return 0;
	}
	return v * sstep( - 560, - 120, y - drop( s ) );
}
const forestAt = ( x, s ) => sstep( 0.36, 0.60, fbm( x * 0.006 + 20, s * 0.006, 3 ) ) * ( 1 - sstep( 90, 260, farHeight( x, s ) - drop( s ) + 120 - vnoise( x * 0.004, s * 0.004 ) * 160 ) );
for ( const g of [ farGrid, nearGrid ] ) {
	g.sun = new Float32Array( g.nx * g.ns );
	for ( let k = 0; k < g.sun.length; k ++ ) g.sun[ k ] = g === nearGrid ? 1 : sunVisible( g.pos[ k * 3 ], g.pos[ k * 3 + 1 ], - g.pos[ k * 3 + 2 ] );
}

farGrid.forest = new Float32Array( farGrid.nx * farGrid.ns ).map( ( _, k ) => { const x = farGrid.pos[ k * 3 ], s = - farGrid.pos[ k * 3 + 2 ]; return Math.abs( x - centerX( s ) ) < 60 && s < 1000 + DL ? 0 : forestAt( x, s ); } );

// Hoehe der sichtbaren Piste (bilinear aus dem feinen Gitter)
function groundHeight( x, s ) {
	const fj = clampN( s - S0, 0, nearS.length - 1.001 ), j = Math.floor( fj ), b = fj - j, u = x - centerX( s );
	if ( Math.abs( u ) > 115 ) return farHeight( x, s );
	const fi = lookup( nearU, u ), i = Math.min( nearU.length - 2, Math.floor( fi ) ), a = fi - i, n = nearGrid.nx, p = nearGrid.pos, y = k => p[ k * 3 + 1 ];
	return lerp( lerp( y( j * n + i ), y( j * n + i + 1 ), a ), lerp( y( j * n + n + i ), y( j * n + n + i + 1 ), a ), b );
}
function groundNormal( x, s, e = 0.9 ) {
	return new THREE.Vector3( groundHeight( x - e, s ) - groundHeight( x + e, s ), 2 * e, - ( groundHeight( x, s - e ) - groundHeight( x, s + e ) ) ).normalize();
}
for ( const h of HAZARDS ) addObstacle( centerX( h.s ) + h.u, h.s, h.r ? h.r * 0.95 : 0.5 );
