// ---------- Raum: wer ist dabei, wann geht es los, wer gewinnt (ohne Grafik, ohne Netz) ----------
// Der Gastgeber fuehrt die Liste und schickt sie allen. Nachrichten anderer Geraete gelten als unsicher und werden geprueft.
const LIVE = { max: 4, v: 1, lead: 4200, lost: 8000, gone: 45000, out: 15000, patience: 90000 };
const cleanName = s => [ ...String( s ?? '' ).replace( /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069]/g, '' ).replace( /\s+/g, ' ' ).trim() ].slice( 0, 14 ).join( '' );
const cleanSuit = s => { const o = {}; for ( const k of [ 'a', 'b', 'c', 'bib', 'num', 'hat', 'pom', 'gear' ] ) { const v = s?.[ k ]; o[ k ] = Number.isInteger( v ) && v >= 0 && v <= 0xffffff ? v : 0x8b93a3; } return o; };
const cleanTime = t => typeof t === 'number' && t > 5 && t < 3600 ? t : null;

function makeHost( { me, track, old = [], now, change, begin } ) {
	const R = { phase: 'lobby', round: 0, at: 0, track, racers: [], results: {} }, fresh = ( id, q ) => ( { id, key: q.key, name: cleanName( q.name ) || 'Gast', suit: cleanSuit( q.suit ), ready: false, here: false, since: now(), seen: now(), link: null } );
	const own = { ...fresh( 0, me ), here: true }, list = [ own ], banned = new Set(); let last = now(), sent = 0, firstIn = 0;
	for ( const q of old.slice( 0, LIVE.max - 1 ) ) list.push( { ...fresh( list.length, q ), ready: true } ); // nach einem Streckenwechsel werden alle zurueckerwartet
	const view = () => ( { a: 'raum', ...R, players: list.map( ( { id, name, suit, ready, here } ) => ( { id, name, suit, ready, here } ) ) } );
	const tell = () => { const v = view(); for ( const q of list ) q.link?.send( { ...v, you: q.id } ); sent = now(); change(); };
	const everyone = () => list.length > 1 && list.every( q => q.here && ( q.ready || q === own && R.phase === 'lobby' ) );
	const start = () => { R.phase = 'rennen'; R.round ++; R.at = now() + LIVE.lead; R.racers = list.map( q => q.id ); R.results = {}; firstIn = 0; for ( const q of list ) q.ready = false; tell(); begin( R ); };
	const check = () => { if ( R.phase === 'rennen' && R.racers.every( id => R.results[ id ] ) ) R.phase = 'ende'; if ( R.phase === 'ende' && everyone() ) { start(); return; } tell(); };
	const result = ( id, t, m ) => { if ( R.phase === 'lobby' || ! R.racers.includes( id ) || R.results[ id ]?.t ) return; const c = cleanTime( t ); R.results[ id ] = { t: c, m: Number.isInteger( m ) && m >= 0 && m < 500 ? m : 0 }; if ( c && ! firstIn ) firstIn = now(); check(); };
	const remove = q => { const i = list.indexOf( q ); if ( i < 1 ) return; list.splice( i, 1 ); const l = q.link; q.link = null; l?.close(); if ( R.phase === 'rennen' && R.racers.includes( q.id ) && ! R.results[ q.id ] ) R.results[ q.id ] = { t: null, m: 0, name: q.name }; else if ( R.results[ q.id ] ) R.results[ q.id ].name = q.name; check(); };
	const absent = q => { q.link = null; q.here = false; q.since = now(); tell(); };
	return {
		host: true, get id() { return 0; }, get state() { return view(); }, now, get canStart() { return R.phase !== 'rennen' && everyone(); }, get known() { return list.slice( 1 ).map( ( { key, name, suit } ) => ( { key, name, suit } ) ); },
		receive( link, d ) { // gibt bei Bewegungen [id, daten] zurueck
			if ( ! d || typeof d !== 'object' ) return null; let q = list.find( e => e.link === link );
			if ( d.a === 'hallo' ) {
				const no = grund => { link.send( { a: 'nein', grund } ); setTimeout( () => link.close(), 500 ); }, key = typeof d.key === 'string' && d.key.length >= 8 && d.key.length < 40 ? d.key : null; if ( d.v !== LIVE.v || ! key ) { no( 'version' ); return null; } if ( banned.has( key ) ) { no( 'raus' ); return null; }
				q = list.find( e => e.key === key ); if ( q === own ) { no( 'version' ); return null; }
				if ( ! q ) { if ( list.length >= LIVE.max ) { no( 'voll' ); return null; } const used = id => list.some( e => e.id === id ) || R.phase !== 'lobby' && R.racers.includes( id ); let id = 1; while ( used( id ) ) id ++; q = fresh( id, { ...d, key } ); list.push( q ); }
				const o = q.link; q.link = link; if ( o && o !== link ) o.close(); q.seen = now(); q.name = cleanName( d.name ) || 'Gast'; q.suit = cleanSuit( d.suit ); q.here = d.track === R.track; q.since = now(); tell(); return null; // laedt er noch die falsche Strecke, wechselt er jetzt
			}
			if ( ! q ) return null; q.seen = now(); if ( Array.isArray( d ) ) { for ( const e of list ) if ( e !== q ) e.link?.send( [ q.id, ...d ] ); return [ q.id, d ]; }
			if ( d.a === 'ping' ) link.send( { a: 'pong', t: d.t, h: now() } ); else if ( d.a === 'ich' ) { q.name = cleanName( d.name ) || 'Gast'; q.suit = cleanSuit( d.suit ); tell(); } else if ( d.a === 'bereit' ) { q.ready = d.an === true; check(); } else if ( d.a === 'ziel' && d.round === R.round ) result( q.id, d.t, d.m ); else if ( d.a === 'kurz' ) absent( q ); else if ( d.a === 'tschuess' ) remove( q );
			return null;
		},
		closed( link ) { const q = list.find( e => e.link === link ); if ( q ) absent( q ); },
		tick() {
			const t = now(); if ( t - last > 3000 ) for ( const q of list ) { q.seen = t; if ( ! q.here ) q.since = t; } last = t; // das eigene Geraet hat geschlafen
			for ( const q of [ ...list ] ) { if ( q === own ) continue; if ( q.link && t - q.seen > LIVE.lost ) { const l = q.link; absent( q ); l.close(); } if ( ! q.here && t - q.since > LIVE.gone ) remove( q ); else if ( ! q.here && R.phase === 'rennen' && t - q.since > LIVE.out ) result( q.id, null, 0 ); }
			if ( R.phase === 'rennen' && firstIn && t - firstIn > LIVE.patience ) { for ( const id of R.racers ) R.results[ id ] ??= { t: null, m: 0 }; check(); } else if ( t - sent > 1000 ) tell();
		},
		start() { if ( this.canStart ) start(); }, ready( on ) { own.ready = on; check(); }, me( q ) { own.name = cleanName( q.name ) || 'Gastgeber'; own.suit = cleanSuit( q.suit ); tell(); }, kick( id ) { const q = list.find( e => e.id === id ); if ( ! q || q === own ) return; banned.add( q.key ); q.link?.send( { a: 'nein', grund: 'raus' } ); const l = q.link; q.link = null; if ( l ) setTimeout( () => l.close(), 500 ); remove( q ); },
		track( k ) { if ( R.phase === 'rennen' || k === R.track ) return false; R.track = k; R.phase = 'lobby'; R.racers = []; R.results = {}; for ( const q of list ) if ( q !== own ) { q.here = false; q.since = now(); } tell(); return true; },
		finish( t, m ) { result( 0, t, m ); }, pose( d ) { for ( const q of list ) q.link?.send( [ 0, ...d ] ); }, leave() { for ( const q of list ) q.link?.send( { a: 'nein', grund: 'ende' } ); }, brief() {}
	};
}

function makeGuest( { me, track, tracks, now, change, begin, move, refuse } ) {
	let link = null, S = null, id = - 1, off = null, pings = [], seen = now(), last = now(), asked = 0, round = 0, done = null; const say = d => link?.send( d ), hostNow = () => now() + ( off ?? 0 );
	const tryBegin = () => { if ( ! S || off === null || S.phase !== 'rennen' || S.round === round || ! S.racers.includes( id ) || S.results[ id ] ) return; round = S.round; done = null; if ( hostNow() - S.at > 1500 ) { done = { round, t: null, m: 0 }; say( { a: 'ziel', ...done } ); return; } begin( S ); };
	const ping = () => { asked = now(); say( { a: 'ping', t: asked } ); };
	return {
		host: false, get id() { return id; }, get state() { return S; }, now: hostNow, canStart: false, known: [], get linked() { return !! link; },
		opened( l ) { link = l; seen = now(); pings = []; say( { a: 'hallo', v: LIVE.v, key: me.key, name: me.name, suit: me.suit, track } ); ping(); },
		closed( l ) { if ( l === link ) { link = null; change(); } },
		receive( l, d ) {
			if ( l !== link || ! d || typeof d !== 'object' ) return null; seen = now(); if ( Array.isArray( d ) ) return [ d[ 0 ], d.slice( 1 ) ];
			if ( d.a === 'pong' ) { const r = now() - d.t; if ( ! ( r >= 0 && Number.isFinite( d.h ) ) ) return null; pings = [ ...pings, [ r, d.h + r / 2 - now() ] ].slice( - 12 ); off = pings.reduce( ( a, b ) => b[ 0 ] < a[ 0 ] ? b : a )[ 1 ]; if ( pings.length < 5 ) ping(); tryBegin(); }
			else if ( d.a === 'nein' ) { link = null; refuse( d.grund ); } else if ( d.a === 'raum' && Array.isArray( d.players ) && tracks.includes( d.track ) ) {
				S = { ...d, players: d.players.slice( 0, LIVE.max ).map( q => ( { id: q.id | 0, name: cleanName( q.name ), suit: cleanSuit( q.suit ), ready: q.ready === true, here: q.here === true } ) ), racers: Array.isArray( d.racers ) ? d.racers : [], results: d.results && typeof d.results === 'object' ? d.results : {} }; id = d.you | 0;
				if ( d.track !== track ) { move( d.track ); return null; } if ( done && done.round === S.round && ! S.results[ id ] ) say( { a: 'ziel', ...done } ); tryBegin(); change(); // ging das Ergebnis verloren, noch einmal
			} return null;
		},
		tick() { const t = now(); if ( t - last > 3000 ) seen = t; last = t; if ( ! link ) return; if ( t - seen > LIVE.lost ) { const l = link; link = null; change(); l.close(); return; } if ( t - asked > 1000 ) ping(); tryBegin(); },
		start() {}, ready( on ) { say( { a: 'bereit', an: on } ); }, me( q ) { Object.assign( me, q ); say( { a: 'ich', name: me.name, suit: me.suit } ); }, kick() {}, track() { return false; }, finish( t, m ) { done = { round, t, m }; say( { a: 'ziel', ...done } ); }, pose: say, leave() { say( { a: 'tschuess' } ); }, brief() { say( { a: 'kurz' } ); }
	};
}

// ----- Reihenfolge: Ergebnis zuerst, sonst wer weiter ist. Jedes verpasste Tor zaehlt schon unterwegs als 3 s Rueckstand -----
const standings = ( list, pace ) => [ ...list ].sort( ( a, b ) => { const A = a.t ?? null, B = b.t ?? null; if ( a.out || b.out ) return ( a.out ? 1 : 0 ) - ( b.out ? 1 : 0 ); if ( A !== null || B !== null ) return A === null ? 1 : B === null ? - 1 : A - B; return b.s - b.m * PENALTY * pace - a.s + a.m * PENALTY * pace; } );

// ----- Bewegungen: 20-mal je Sekunde verschickt, mit kleiner Verzoegerung weich abgespielt -----
const POSE = [ [ 'x', 100 ], [ 'y', 100 ], [ 's', 100 ], [ 'vx', 100 ], [ 'vy', 100 ], [ 'vs', 100 ], [ 'yaw', 1000 ], [ 'lean', 1000 ], [ 'tuck', 100 ], [ 'comp', 100 ], [ 'airT', 100 ], [ 'slip', 100 ], [ 'crash', 100 ], [ 'deep', 100 ], [ 'crashSide', 1 ], [ 'air', 1 ], [ 'missed', 1 ] ];
const packPose = ( T, p, missed ) => [ Math.round( T ), ...POSE.map( ( [ k, f ] ) => Math.round( ( k === 'missed' ? missed : + p[ k ] ) * f ) || 0 ) ];
const openPose = d => { if ( ! Array.isArray( d ) || d.length !== POSE.length + 1 || ! d.every( v => Number.isFinite( v ) && Math.abs( v ) < 1e8 ) ) return null; const o = { T: d[ 0 ] }; POSE.forEach( ( [ k, f ], i ) => { o[ k ] = d[ i + 1 ] / f; } ); o.air = o.air > 0; o.crashSide = o.crashSide < 0 ? - 1 : 1; return o; };
function makeReplay() {
	const buf = []; let late = 60;
	return {
		buf, get delay() { return clampN( late + 55, 80, 450 ); },
		push( q, T ) { if ( ! q || q.T > T + 2000 ) return; late = Math.max( late * 0.99, Math.min( 400, T - q.T ) ); let i = buf.length; while ( i && buf[ i - 1 ].T > q.T ) i --; if ( buf[ i - 1 ]?.T === q.T ) return; buf.splice( i, 0, q ); if ( buf.length > 40 ) buf.shift(); },
		at( T ) {
			if ( ! buf.length ) return null; const t = T - this.delay; let i = buf.length - 1; while ( i > 0 && buf[ i ].T > t ) i --; const a = buf[ i ], b = buf[ i + 1 ], o = { ...a };
			if ( b && t >= a.T ) { const H = ( b.T - a.T ) / 1000, f = clampN( ( t - a.T ) / 1000 / H, 0, 1 ), f2 = f * f, f3 = f2 * f, far = Math.hypot( b.x - a.x, b.s - a.s ) > 12 + 60 * H; for ( const [ k ] of POSE ) if ( typeof a[ k ] === 'number' && k !== 'crashSide' && k !== 'missed' ) o[ k ] = far ? b[ k ] : lerp( a[ k ], b[ k ], f ); if ( ! far ) for ( const [ k, v ] of [ [ 'x', 'vx' ], [ 'y', 'vy' ], [ 's', 'vs' ] ] ) o[ k ] = ( 2 * f3 - 3 * f2 + 1 ) * a[ k ] + ( f3 - 2 * f2 + f ) * H * a[ v ] + ( 3 * f2 - 2 * f3 ) * b[ k ] + ( f3 - f2 ) * H * b[ v ]; } // Kurve durch Ort und Tempo
			else if ( t > a.T ) { const w = Math.min( 0.35, ( t - a.T ) / 1000 ); o.x += a.vx * w; o.s += a.vs * w; o.y += a.vy * w; } // kurze Luecke: geradeaus weiter
			return o;
		}
	};
}
