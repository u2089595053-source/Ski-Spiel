import * as THREE from 'three/webgpu';
import {
	Fn, If, float, vec2, vec3, vec4, uniform, attribute, varying, texture, uv, mix, step, clamp,
	dot, normalize, length, max, min, abs, acos, pow, exp, sin, cos, fract, floor, sqrt, sign, select,
	positionWorld, positionGeometry, positionLocal, normalWorld, normalWorldGeometry, normalGeometry, cameraPosition, cameraViewMatrix,
	cameraProjectionMatrix, pass, screenUV, renderOutput, frontFacing, getViewPosition,
	getScreenPositionFromClip, lightShadowMatrix, screenCoordinate, fwidth, log2, atan, asin, fog, mrt, output, rtt
} from 'three/tsl';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

// WGSL verbietet smoothstep mit vertauschten Grenzen, daher eigene Fassung
const smoothstep = ( a, b, x ) => { const A = float( a ), t = float( x ).sub( A ).div( float( b ).sub( A ) ).clamp( 0, 1 ); return t.mul( t ).mul( t.mul( - 2 ).add( 3 ) ); };

// ---------- Grundwerte ----------
const SUN = new THREE.Vector3( 0.88, 0.21, - 0.40 ).normalize(); // Richtung zur Sonne
const SUN_FAR = new THREE.Vector3( 0.80, 0.30, 0.50 ).normalize(); // Alpengluehen: Berge werden etwas frontaler beleuchtet
const MOBILE = matchMedia( '(pointer: coarse)' ).matches;
const TAU = Math.PI * 2;
const clampN = ( x, a, b ) => Math.min( b, Math.max( a, x ) );
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const sstep = ( a, b, x ) => { const t = clampN( ( x - a ) / ( b - a ), 0, 1 ); return t * t * ( 3 - 2 * t ); };
const bump = ( x, c, w ) => Math.exp( - ( ( ( x - c ) / w ) ** 2 ) );

function makeRandom( seed ) {
	return () => { seed = ( seed + 0x6D2B79F5 ) | 0; let t = Math.imul( seed ^ seed >>> 15, 1 | seed ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; };
}

const hash2 = ( x, y ) => { let h = Math.imul( x, 374761393 ) + Math.imul( y, 668265263 ) | 0; h = Math.imul( h ^ h >>> 13, 1274126177 ); return ( ( h ^ h >>> 16 ) >>> 0 ) / 4294967296; };
// Wertrauschen 0..1; period > 0 macht es kachelbar
function vnoise( x, y, period = 0 ) {
	const xi = Math.floor( x ), yi = Math.floor( y );
	let u = x - xi, v = y - yi;
	u = u * u * u * ( u * ( u * 6 - 15 ) + 10 ); v = v * v * v * ( v * ( v * 6 - 15 ) + 10 );
	let x0 = xi, x1 = xi + 1, y0 = yi, y1 = yi + 1;
	if ( period ) { const m = a => ( ( a % period ) + period ) % period; x0 = m( x0 ); x1 = m( x1 ); y0 = m( y0 ); y1 = m( y1 ); }
	const a = hash2( x0, y0 ), b = hash2( x1, y0 ), c = hash2( x0, y1 ), d = hash2( x1, y1 );
	return a + ( b - a ) * u + ( c - a ) * v + ( a - b - c + d ) * u * v;
}
function fbm( x, y, oct, period = 0 ) {
	let s = 0, a = 0.5, n = 0;
	for ( let i = 0; i < oct; i ++ ) { s += a * vnoise( x + i * 17, y + i * 31, period ); n += a; a *= 0.5; x = ( x + 0 ) * 2; y = y * 2; period *= 2; }
	return s / n;
}
function ridged( x, y, oct ) {
	let s = 0, a = 0.5, n = 0, w = 1;
	for ( let i = 0; i < oct; i ++ ) {
		let v = 1 - Math.abs( vnoise( x + i * 13.7, y - i * 7.3 ) * 2 - 1 ); v *= v; s += a * v * w; n += a; w = clampN( v * 1.6, 0, 1 ); a *= 0.5; x *= 2.03; y *= 2.03;
	}
	return s / n;
}

// ---------- Kachelbare Rauschtextur: RG = Ableitungen, B = Hoehe, A = zweites Rauschen ----------
function makeNoiseTexture( N = 512 ) {
	const h = new Float32Array( N * N ), g = new Float32Array( N * N );
	for ( let y = 0; y < N; y ++ ) for ( let x = 0; x < N; x ++ ) {
		h[ y * N + x ] = fbm( x / N * 6, y / N * 6, 6, 6 );
		g[ y * N + x ] = fbm( x / N * 12 + 5, y / N * 12 + 9, 4, 12 );
	}
	const d = new Uint8Array( N * N * 4 );
	for ( let y = 0; y < N; y ++ ) for ( let x = 0; x < N; x ++ ) {
		const i = y * N + x, r = y * N + ( x + 1 ) % N, l = y * N + ( x + N - 1 ) % N, t = ( ( y + 1 ) % N ) * N + x, b = ( ( y + N - 1 ) % N ) * N + x;
		d[ i * 4 ] = clampN( 127.5 + ( h[ r ] - h[ l ] ) * 1500, 0, 255 );
		d[ i * 4 + 1 ] = clampN( 127.5 + ( h[ t ] - h[ b ] ) * 1500, 0, 255 );
		d[ i * 4 + 2 ] = clampN( ( h[ i ] - 0.5 ) * 400 + 127.5, 0, 255 );
		d[ i * 4 + 3 ] = clampN( ( g[ i ] - 0.5 ) * 400 + 127.5, 0, 255 );
	}
	return finishTexture( new THREE.DataTexture( d, N, N ) );
}
function finishTexture( t, srgb = false ) {
	t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
	t.generateMipmaps = true; t.anisotropy = MOBILE ? 3 : 8; if ( srgb ) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function canvas( w, h ) { const c = document.createElement( 'canvas' ); c.width = w; c.height = h; return [ c, c.getContext( '2d', { willReadFrequently: true } ) ]; }

const noiseTex = makeNoiseTexture();
const U = {
	rider: uniform( new THREE.Vector3() ),
	time: uniform( 0 ),
	speed: uniform( 0 ),
	sun: uniform( SUN ),
	wind: uniform( new THREE.Vector3() ),
	deep: uniform( 0 ), dens: uniform( 0 ) // Wolkenmeer: 0 darueber, 1 darunter; Dichte des Dunsts
};

// ---------- Dunst: blau im Schatten, warm Richtung Sonne ----------
const hazeColor = Fn( ( [ dir ] ) => {
	const s = max( dot( dir, U.sun ), 0 );
	const c = mix( vec3( ...THEME.haze[ 0 ] ), vec3( ...THEME.haze[ 1 ] ), smoothstep( - 0.25, 0.75, dot( dir, U.sun ) ) )
		.add( vec3( ...THEME.haze[ 2 ] ).mul( pow( s, 9 ) ) );
	return THEME.below ? mix( c, vec3( ...THEME.below.haze ), U.deep ) : c;
} );
const hazeNode = () => { const v = positionWorld.sub( cameraPosition ), d = length( v ); return fog( hazeColor( v.div( d ) ), exp( d.mul( THEME.below ? U.dens.negate() : - THEME.haze[ 3 ] ) ).oneMinus().mul( THEME.below ? mix( float( THEME.haze[ 4 ] ), 0.97, U.deep ) : THEME.haze[ 4 ] ) ); };

// Farben werden vor dem Zusammenfassen der 4 Messpunkte gestaucht. Sonst ueberstrahlt heller Schnee die Kantenglaettung.
const squeeze = c => c.div( max( c.r, max( c.g, c.b ) ).add( 1 ) );
const unsqueeze = c => c.div( max( c.r, max( c.g, c.b ) ).min( 0.985 ).oneMinus() );
