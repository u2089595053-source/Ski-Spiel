// ---------- Eigene Musik: Lieder vom Geraet, gespeichert nur im Browser (IndexedDB), nichts wird hochgeladen ----------
function makePlayer( ctx, dest, changed ) {
	const out = ctx.createGain(), el = new Audio(); out.gain.value = 0; out.connect( dest ); el.preload = 'auto'; ctx.createMediaElementSource( el ).connect( out );
	let db = null, songs = [], at = - 1, on = false, url = '', fails = 0;
	const ask = ( mode, f ) => new Promise( ( ok, no ) => { if ( ! db ) return no( new Error( 'kein Speicher' ) ); const t = db.transaction( 'lieder', mode ), q = f( t.objectStore( 'lieder' ) ); t.oncomplete = () => ok( q.result ); t.onerror = t.onabort = () => no( t.error ); } );
	const ready = new Promise( done => { try { const q = indexedDB.open( 'ski-musik', 1 ); q.onupgradeneeded = () => q.result.createObjectStore( 'lieder', { keyPath: 'id' } ); q.onerror = () => done(); q.onsuccess = () => { db = q.result; ask( 'readonly', s => s.getAll() ).then( l => { songs = l; }, () => {} ).then( done ); }; } catch { done(); } } );
	const play = () => { if ( on && at >= 0 && ! document.hidden ) el.play().catch( () => {} ); }; // verweigert der Browser, startet die naechste Beruehrung
	const load = i => { if ( url ) URL.revokeObjectURL( url ); url = ''; at = songs.length ? ( i + songs.length ) % songs.length : - 1; if ( at < 0 ) { el.pause(); el.removeAttribute( 'src' ); } else { url = URL.createObjectURL( new Blob( [ songs[ at ].data ], { type: songs[ at ].type } ) ); el.src = url; play(); } changed(); };
	el.addEventListener( 'playing', () => { fails = 0; } ); el.addEventListener( 'ended', () => load( at + 1 ) ); el.addEventListener( 'error', () => { if ( at >= 0 && ++ fails < songs.length ) load( at + 1 ); } );
	document.addEventListener( 'visibilitychange', () => { if ( document.hidden ) el.pause(); else play(); } );
	return {
		ready, get songs() { return songs.map( s => s.name ); }, get at() { return at; }, get playing() { return ! el.paused && el.currentTime > 0; }, get time() { return el.currentTime; },
		volume( v ) { out.gain.setTargetAtTime( v * v, ctx.currentTime, 0.05 ); },
		on( v ) { on = v; if ( ! v ) el.pause(); else if ( at < 0 && songs.length ) load( 0 ); else if ( el.paused ) play(); },
		next: () => load( at + 1 ), pick: load,
		// liefert [aufgenommen, abgelehnt, dauerhaft gespeichert?]
		async add( files ) {
			let good = 0, kept = true; const bad = []; for ( const f of files ) {
				if ( ! ( f.type.startsWith( 'audio/' ) || /\.(mp3|m4a|aac|wav|flac|ogg|opus)$/i.test( f.name ) ) ) { bad.push( f.name ); continue; }
				const s = { id: Date.now() + Math.random(), name: f.name.replace( /\.[^.]+$/, '' ), type: f.type || 'audio/mpeg', data: await f.arrayBuffer() }; songs.push( s ); good ++; try { await ask( 'readwrite', q => q.put( s ) ); } catch { kept = false; }
			} if ( good && at < 0 ) load( 0 ); changed(); return [ good, bad, kept ];
		},
		async remove( i ) { const [ s ] = songs.splice( i, 1 ); if ( i === at ) load( i ); else { if ( i < at ) at --; changed(); } try { await ask( 'readwrite', q => q.delete( s.id ) ); } catch { /* war nie gespeichert */ } }
	};
}
