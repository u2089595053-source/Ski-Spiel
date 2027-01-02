// ---------- Verbindung fuer Live-Rennen, austauschbar: host / join / send / close. Zurzeit PeerJS (WebRTC, Geraet zu Geraet, ohne Umweg-Server) ----------
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', NET_ID = 'abendfahrt-rennen-', randomText = n => Array.from( crypto.getRandomValues( new Uint8Array( n ) ), b => CODE_ABC[ b % CODE_ABC.length ] ).join( '' );
const newCode = () => randomText( 5 ), cleanCode = s => String( s ).toUpperCase().replace( /[^A-Z0-9]/g, '' ).slice( 0, 5 );
const PEERJS = [ 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu' ];
let peerLib = null; // wird erst beim ersten Live-Rennen geladen
const loadPeer = () => peerLib ??= new Promise( ( ok, no ) => { const s = document.createElement( 'script' ); [ s.src, s.integrity ] = PEERJS; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { peerLib = null; s.remove(); no( new Error( 'netz' ) ); }; document.head.append( s ); } );
// on( art, leitung, daten ): 'bereit' (Gastgeber erreichbar) | 'belegt' (Code vergeben) | 'netz' (Vermittler nicht erreichbar) | 'weg' (Raum nicht da) | 'gesperrt' (kein direkter Weg) | 'alt' (Browser zu alt) | 'auf' | 'daten' | 'zu'
function makeNet( on, server = {} ) {
	let peer = null, over = false, timer = 0, wait = 1000, goal = null, link = null, blocked = 0;
	const later = ( f, t ) => { clearTimeout( timer ); timer = setTimeout( () => over || f(), t ); };
	const wire = c => { // eine Leitung: genau ein 'auf' und hoechstens ein 'zu'
		let open = false, gone = false; const L = { send: d => { if ( c.open ) try { c.send( d ); } catch { /* Leitung schliesst gerade */ } }, close: () => c.close() }, end = () => { if ( gone ) return; gone = true; clearTimeout( t ); c.close(); if ( over ) return; if ( open ) on( 'zu', L ); if ( goal && link === L ) { link = null; if ( ! open && failed && ++ blocked >= 2 ) on( 'gesperrt' ); else later( dial, 1500 ); } }; let failed = false;
		const t = setTimeout( () => { failed = true; end(); }, 15000 ); c.on( 'open', () => { clearTimeout( t ); open = true; blocked = 0; on( 'auf', L ); } ); c.on( 'data', d => { if ( ! gone && ! over ) on( 'daten', L, d ); } ); c.on( 'close', end ); c.on( 'error', end );
		c.on( 'iceStateChanged', z => { if ( z === 'failed' ) { failed = true; end(); } } ); return L;
	};
	const dial = () => { if ( over || ! goal || link ) return; if ( ! peer || peer.destroyed ) { create(); return; } if ( peer.disconnected ) { peer.reconnect(); later( dial, 3000 ); return; } const c = peer.connect( NET_ID + goal, { reliable: false, serialization: 'json' } ); if ( c ) { link = wire( c ); link.fresh = true; } else later( dial, 2000 ); };
	let create = () => {};
	const open = ( id, token ) => {
		create = () => {
			peer?.destroy(); const p = peer = new window.Peer( id, { debug: 0, token, config: { iceServers: [ { urls: [ 'stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478' ] } ] }, ...server } );
			p.on( 'open', () => { wait = 1000; if ( goal ) dial(); else on( 'bereit' ); } ); p.on( 'connection', c => { if ( goal ) c.close(); else wire( c ); } );
			p.on( 'disconnected', () => { if ( ! over && p === peer ) later( () => p.destroyed ? create() : p.disconnected && p.reconnect(), wait = Math.min( wait * 1.6, 8000 ) ); } );
			p.on( 'error', e => {
				if ( over || p !== peer ) return; if ( e.type === 'browser-incompatible' ) on( 'alt' ); else if ( e.type === 'peer-unavailable' ) { on( 'weg' ); const l = link; link = null; l?.close(); later( dial, 2500 ); } else if ( e.type === 'unavailable-id' ) { on( 'belegt' ); later( create, 2000 ); } else if ( e.type !== 'webrtc' ) { on( 'netz' ); later( () => p.destroyed ? create() : p.disconnected && p.reconnect(), wait = Math.min( wait * 1.6, 8000 ) ); }
			} );
		}; create();
	};
	const ready = f => { const go = () => { if ( over ) return; loadPeer().then( () => over || f(), () => { if ( over ) return; on( 'netz' ); later( go, 4000 ); } ); }; go(); };
	return {
		host( code, token ) { ready( () => open( NET_ID + code, token ) ); }, join( code, token ) { goal = code; ready( () => open( NET_ID + 'gast-' + randomText( 16 ), token ) ); },
		wake() { if ( ! over && peer && ! peer.destroyed && peer.disconnected ) peer.reconnect(); }, // nach dem Aufwachen des Geraets
		close() { over = true; clearTimeout( timer ); peer?.destroy(); }
	};
}
