// Netzwerk-Teil, austauschbar: eroeffnen / beitreten / senden. Zurzeit PeerJS (WebRTC, Geraet zu Geraet)
const ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', VORSATZ = 'abendfahrt-v1-';
export const neuerCode = () => Array.from( crypto.getRandomValues( new Uint8Array( 5 ) ), b => ZEICHEN[ b % ZEICHEN.length ] ).join( '' );
export const putzeCode = s => s.toUpperCase().replace( /[^A-Z0-9]/g, '' ).slice( 0, 5 );

const TEXT = {
	'peer-unavailable': 'Diesen Code gibt es gerade nicht. Prüfe die Zeichen und ob die Seite auf dem anderen Gerät noch offen ist.',
	'browser-incompatible': 'Dieser Browser kann keine Direktverbindung aufbauen.',
	'network': 'Der Vermittlungsserver ist nicht erreichbar. Prüfe das Internet oder versuche es in einer Minute noch einmal.',
	'server-error': 'Der Vermittlungsserver antwortet nicht. Versuche es in einer Minute noch einmal.',
	'zeit': 'Keine Verbindung nach 25 Sekunden. Wahrscheinlich blockiert eines der Netzwerke Direktverbindungen.',
	'ice': 'Die Geräte haben sich gefunden, kommen aber nicht direkt zueinander. Eines der Netzwerke blockiert das.'
};

// ereignis( art, daten ): 'warten' | 'verbinde' | 'offen' | 'nachricht' | 'zu' | 'fehler'
export function netz( ereignis, { umweg = false, server = null } = {} ) {
	let peer = null, leitung = null, uhr = 0, ende = false, offen = false;
	const fehler = art => { if ( ende ) return; schliessen(); ereignis( 'fehler', { art, text: TEXT[ art ] ?? 'Verbindung fehlgeschlagen (' + art + ').' } ); };
	const starten = id => new Promise( fertig => {
		const o = { debug: 0, ...server }; if ( umweg ) o.config = { ...window.peerjs.util.defaultConfig, iceTransportPolicy: 'relay' };
		peer = id ? new window.Peer( id, o ) : new window.Peer( o ); peer.on( 'open', () => fertig( true ) );
		peer.on( 'error', e => { if ( e.type === 'unavailable-id' ) { peer.destroy(); fertig( false ); } else if ( ! offen ) fehler( [ 'socket-error', 'socket-closed' ].includes( e.type ) ? 'network' : e.type ); } );
	} );
	const annehmen = c => {
		leitung = c; ereignis( 'verbinde' ); clearTimeout( uhr ); uhr = setTimeout( () => fehler( 'zeit' ), 25000 );
		c.on( 'open', () => { clearTimeout( uhr ); offen = true; ereignis( 'offen' ); } ); c.on( 'data', d => ereignis( 'nachricht', d ) );
		c.on( 'close', () => { if ( ! ende ) { schliessen(); ereignis( 'zu' ); } } ); c.on( 'error', () => fehler( 'ice' ) );
		c.on( 'iceStateChanged', z => { if ( z === 'failed' ) { if ( offen ) { schliessen(); ereignis( 'zu' ); } else fehler( 'ice' ); } } );
	};
	const schliessen = () => { ende = true; clearTimeout( uhr ); leitung?.close(); peer?.destroy(); };
	return {
		async eroeffnen() {
			uhr = setTimeout( () => fehler( 'network' ), 15000 );
			for ( let i = 0; i < 4; i ++ ) { const code = neuerCode(); if ( ! await starten( VORSATZ + code ) ) continue; if ( ende ) return; clearTimeout( uhr ); peer.on( 'connection', c => leitung ? c.close() : annehmen( c ) ); ereignis( 'warten', { code } ); return; }
			fehler( 'server-error' );
		},
		async beitreten( code ) { uhr = setTimeout( () => fehler( 'network' ), 15000 ); ereignis( 'verbinde' ); await starten( null ); if ( ! ende ) annehmen( peer.connect( VORSATZ + code, { reliable: false, serialization: 'json' } ) ); },
		senden( d ) { if ( offen && ! ende && leitung?.open ) leitung.send( d ); },
		// 'direkt' | 'umweg' | null: welchen Weg die Daten nehmen
		async weg() {
			const pc = leitung?.peerConnection; if ( ! pc ) return null; const r = await pc.getStats(); let paar = null; const alle = new Map(); r.forEach( x => alle.set( x.id, x ) );
			for ( const x of alle.values() ) if ( x.type === 'transport' && x.selectedCandidatePairId ) paar = alle.get( x.selectedCandidatePairId ); if ( ! paar ) for ( const x of alle.values() ) if ( x.type === 'candidate-pair' && x.state === 'succeeded' && x.nominated ) paar = x;
			if ( ! paar ) return null; return [ paar.localCandidateId, paar.remoteCandidateId ].some( i => alle.get( i )?.candidateType === 'relay' ) ? 'umweg' : 'direkt';
		},
		schliessen
	};
}
