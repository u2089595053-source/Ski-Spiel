// ---------- Gespeichertes: Bestenliste, Tastenbelegung, Fahrerfarben. Faellt ohne Speicher auf Standard zurueck ----------
const store = { get: k => { try { return localStorage.getItem( k ); } catch { return null; } }, set: ( k, v ) => { try { localStorage.setItem( k, v ); } catch { /* ohne Speicher gilt die Wahl bis zum Neuladen */ } } };
const loadJson = k => { try { return JSON.parse( store.get( k ) ); } catch { return null; } };

// Bestenliste: die zehn schnellsten Laeufe einer Strecke
const SCORE_MAX = 10, cleanScores = l => ( Array.isArray( l ) ? l : [] ).filter( e => e && e.t > 0 && Number.isFinite( e.t ) ).map( e => ( { t: + e.t, m: e.m | 0, d: + e.d || 0 } ) ).sort( ( a, b ) => a.t - b.t ).slice( 0, SCORE_MAX );
// liefert [neue Liste, Platz ab 1 oder 0]
function addScore( list, e ) { const i = list.findIndex( q => e.t < q.t ), at = i < 0 ? list.length : i, next = [ ...list.slice( 0, at ), e, ...list.slice( at ) ].slice( 0, SCORE_MAX ); return [ next, at < SCORE_MAX ? at + 1 : 0 ]; }

// Tastenbelegung: je Aktion zwei Plaetze [ [Code, Beschriftung] | null, ... ]
const ACTIONS = [ [ 'left', 'Links carven' ], [ 'right', 'Rechts carven' ], [ 'tuck', 'Hocke' ], [ 'jump', 'Sprung' ], [ 'restart', 'Neustart' ], [ 'pause', 'Pause' ] ];
const KEY_NAMES = { ArrowLeft: 'Pfeil links', ArrowRight: 'Pfeil rechts', ArrowDown: 'Pfeil runter', ArrowUp: 'Pfeil hoch', Space: 'Leertaste', Escape: 'Esc', ShiftLeft: 'Umschalt links', ShiftRight: 'Umschalt rechts', ControlLeft: 'Strg links', ControlRight: 'Strg rechts', AltLeft: 'Alt links', AltRight: 'Alt rechts', MetaLeft: 'Cmd links', MetaRight: 'Cmd rechts', Backspace: 'Rücktaste', CapsLock: 'Feststelltaste' };
const keyName = ( code, key = '' ) => KEY_NAMES[ code ] ?? ( code.startsWith( 'Numpad' ) ? 'Num ' + ( key || code.slice( 6 ) ) : key.length === 1 && key.trim() ? key.toUpperCase() : code.replace( /^(Key|Digit)/, '' ) );
const defaultKeys = () => Object.fromEntries( Object.entries( { left: [ 'ArrowLeft', 'KeyA' ], right: [ 'ArrowRight', 'KeyD' ], tuck: [ 'ArrowDown', 'KeyS' ], jump: [ 'Space', null ], restart: [ 'KeyR', null ], pause: [ 'Escape', null ] } ).map( ( [ a, l ] ) => [ a, l.map( c => c && [ c, keyName( c ) ] ) ] ) );
const cleanKeys = k => { const d = defaultKeys(); if ( ! k ) return d; const seen = new Set(), o = {}; for ( const [ a ] of ACTIONS ) { const l = [ 0, 1 ].map( i => { const e = k[ a ]?.[ i ]; if ( ! Array.isArray( e ) || typeof e[ 0 ] !== 'string' || typeof e[ 1 ] !== 'string' || seen.has( e[ 0 ] ) ) return null; seen.add( e[ 0 ] ); return [ e[ 0 ], e[ 1 ] ]; } ); if ( ! l[ 0 ] && ! l[ 1 ] ) return d; o[ a ] = l; } return o; };
const actionOf = ( keys, code ) => ACTIONS.find( ( [ a ] ) => keys[ a ].some( e => e?.[ 0 ] === code ) )?.[ 0 ];
// Legt eine Taste auf einen Platz. Gehoert sie schon woanders hin, tauschen die beiden. Liefert [Belegung, Hinweis]
function bindKey( keys, action, slot, code, key ) {
	if ( [ 'Enter', 'NumpadEnter', 'Tab' ].includes( code ) ) return [ keys, 'Diese Taste ist für das Menü reserviert.' ];
	const next = Object.fromEntries( ACTIONS.map( ( [ a ] ) => [ a, [ ...keys[ a ] ] ] ) ), old = next[ action ][ slot ], from = actionOf( keys, code ), name = a => ACTIONS.find( q => q[ 0 ] === a )[ 1 ]; let note = '';
	if ( from ) { const i = next[ from ].findIndex( e => e?.[ 0 ] === code ); next[ from ][ i ] = old; if ( from !== action ) { if ( ! next[ from ].some( Boolean ) ) return [ keys, `Das ist die einzige Taste für „${ name( from ) }“. Lege dort zuerst eine andere fest.` ]; note = old ? `Getauscht mit „${ name( from ) }“.` : `Bei „${ name( from ) }“ entfernt.`; } }
	next[ action ][ slot ] = [ code, keyName( code, key ) ]; return [ next, note ];
}
