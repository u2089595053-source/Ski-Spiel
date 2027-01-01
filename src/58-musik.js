// ---------- Radio: zwei Sender, live aus Schwingungen erzeugt (keine Audiodateien) ----------
// House: eigene, gewuerfelte Stuecke. Huette: eigene Stuecke und gemeinfreie Klassiker (O du lieber Augustin; Donauwalzer, J. Strauss Sohn 1866)
const STATIONS = [ [ 'aus', 'Aus' ], [ 'house', 'House' ], [ 'huette', 'Hüttengaudi' ] ];
const SONGS = ( () => {
	// Melodie als Text: Takte mit |, Ton:Schlaege, - = Pause. Tonnamen wie c4, f#5, bb4
	const N = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, tone = q => 12 * ( + q.slice( - 1 ) + 1 ) + N[ q[ 0 ] ] + ( q[ 1 ] === '#' ? 1 : q.length > 2 && q[ 1 ] === 'b' ? - 1 : 0 );
	const tune = ( txt, beats ) => txt.trim().split( '|' ).map( bar => { let at = 0; const l = bar.trim().split( /\s+/ ).map( w => { const [ n, d = '1' ] = w.split( ':' ), e = { at, len: + d, m: n === '-' ? null : tone( n ) }; at += + d; return e; } ); if ( Math.abs( at - beats ) > 1e-6 ) throw new Error( 'Takt geht nicht auf: ' + bar ); return l; } );
	const song = ( name, beats, bpm, key, chords, txt ) => ( { name, beats, bpm, key, chords: chords.trim().split( /\s+/ ), bars: tune( txt, beats ) } );
	return [
		song( 'Gipfelpolka', 2, 118, 5, 'F F C7 C7 C7 C7 F F F F Bb Bb F C7 F F Bb Bb F F C7 C7 F F Bb Bb F F C7 C7 F F', `
			c5:.5 a4:.5 f4:.5 a4:.5 | c5:.5 c5:.5 a4 | bb4:.5 g4:.5 e4:.5 g4:.5 | bb4:.5 bb4:.5 g4 | e5:.5 d5:.5 bb4:.5 g4:.5 | e5:.5 d5:.5 bb4 | a4:.5 c5:.5 f5:.5 c5:.5 | a4 - | c5:.5 a4:.5 f4:.5 a4:.5 | c5:.5 c5:.5 f5 | d5:.5 bb4:.5 f4:.5 bb4:.5 | d5:.5 d5:.5 f5 | c5:.5 f5:.5 a5:.5 f5:.5 | g5:.5 e5:.5 d5:.5 e5:.5 | f5 c5 | f5 - |
			d5 f5 | bb5:1.5 a5:.5 | a5 c5 | f5 - | e5:.5 f5:.5 g5:.5 e5:.5 | bb5 g5 | a5:.5 g5:.5 f5:.5 e5:.5 | f5 c5 | d5 f5 | bb5:1.5 a5:.5 | a5 f5 | c5 - | e5:.5 g5:.5 bb5:.5 g5:.5 | e5:.5 d5:.5 c5:.5 e5:.5 | f5 a5 | f5 -` ),
		song( 'O du lieber Augustin', 3, 176, 5, 'F F C7 F F F C7 F C7 F C7 F F F C7 F', 'c5:1.5 d5:.5 c5:.5 bb4:.5 | a4 f4 f4 | g4 c4 c4 | a4 f4 f4 | c5:1.5 d5:.5 c5:.5 bb4:.5 | a4 f4 f4 | g4 c4 c4 | f4:2 - | g4 c4 c4 | a4 f4 f4 | g4 c4 c4 | a4 f4 f4 | c5:1.5 d5:.5 c5:.5 bb4:.5 | a4 f4 f4 | g4 c4 c4 | f4:2 -' ),
		song( 'Schunkelwalzer', 3, 168, 7, 'G G D7 D7 D7 D7 G G G G C C G D7 G G C C G G D7 D7 G G C C G G D7 D7 G G', `
			b4:2 d5 | g5:2 d5 | c5:2 a4 | f#4:3 | a4:2 c5 | e5:2 d5 | b4:3 | d5:2 - | b4:2 d5 | g5:2 f#5 | e5:2 c5 | g4:3 | b4:2 d5 | c5:2 a4 | g4:3 | g4:2 - |
			e5 g5 e5 | c5:2 e5 | d5 b4 g4 | d5:3 | a4 c5 f#5 | a5:2 f#5 | g5 d5 b4 | d5:2 - | e5 g5 e5 | c5:2 e5 | d5 g5 b5 | b5:2 g5 | a5:2 f#5 | d5:2 f#5 | g5:3 | g5:2 -` ),
		song( 'An der schönen blauen Donau', 3, 172, 2, 'D D D D D D A7 A7 A7 A7 A7 A7 A7 A7 D D D D D D D D G G Em Em D D D A7 A7 D', `
			d4 f#4 a4 | a4:2 a5 | a5 - f#5 | f#5 - d4 | d4 f#4 a4 | a4:2 a5 | a5 - g5 | g5 - c#4 | c#4 e4 b4 | b4:2 b5 | b5 - g5 | g5 - c#4 | c#4 e4 b4 | b4:2 b5 | b5 - f#5 | f#5 - d4 |
			d4 f#4 a4 | d5:2 d6 | d6 - a5 | a5 - d4 | d4 f#4 a4 | d5:2 d6 | d6 - b5 | b5 - e4 | e4 g4 b4 | b4:3 | - g#4 a4 | f#5:3 | f#5 d5 f#4 | f#4:2 e4 | b4:2 a4 | d4:2 -` )
	];
} )();
function makeRadio( ctx, dest ) {
	const rate = ctx.sampleRate, hz = m => 440 * 2 ** ( ( m - 69 ) / 12 ), gain = v => { const n = ctx.createGain(); n.gain.value = v; return n; }, filter = ( type, f, q = 0.7 ) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
	const out = gain( 0 ), station = gain( 1 ), duck = gain( 1 ), dry = gain( 1 ), wet = gain( 0.30 ), echo = ctx.createDelay( 1 ), fb = gain( 0.36 ), hall = ctx.createConvolver(); out.connect( dest ); station.connect( out ); dry.connect( station ); duck.connect( dry );
	{ const n = Math.floor( rate * 1.6 ), b = ctx.createBuffer( 2, n, rate ); for ( let c = 0; c < 2; c ++ ) { const d = b.getChannelData( c ); let lp = 0; for ( let i = 0; i < n; i ++ ) { lp += ( ( Math.random() * 2 - 1 ) - lp ) * 0.45; d[ i ] = lp * Math.exp( - i / rate * 3.6 ); } } hall.buffer = b; } hall.connect( wet ).connect( station ); echo.connect( fb ).connect( echo ); echo.connect( gain( 0.5 ) ).connect( station ); fb.connect( hall );
	const hiss = ctx.createBuffer( 1, rate, rate ); { const d = hiss.getChannelData( 0 ); for ( let i = 0; i < rate; i ++ ) d[ i ] = Math.random() * 2 - 1; }
	// Bausteine
	const env = ( t, a, len, rel, v ) => { const g = gain( 0 ); g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( v, t + a ); g.gain.setValueAtTime( v, Math.max( t + a, t + len ) ); g.gain.exponentialRampToValueAtTime( 0.0005, Math.max( t + a, t + len ) + rel ); return g; };
	const osc = ( type, f, t, end, to, cents = 0 ) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime( f, t ); o.detune.value = cents; o.connect( to ); o.start( t ); o.stop( end ); return o; };
	const noise = ( t, len, v, type, f, to, q ) => { const s = ctx.createBufferSource(), g = env( t, 0.001, 0, len, v ); s.buffer = hiss; s.connect( filter( type, f, q ) ).connect( g ).connect( to ); s.start( t, Math.random() * 0.5 ); s.stop( t + len + 0.02 ); };
	const I = {
		kick( t, v = 1 ) { const g = env( t, 0.002, 0.05, 0.25, 0.85 * v ), o = osc( 'sine', 165, t, t + 0.34, g ); o.frequency.exponentialRampToValueAtTime( 47, t + 0.09 ); g.connect( dry ); noise( t, 0.012, 0.25 * v, 'highpass', 3000, dry ); duck.gain.setValueAtTime( 0.32, t ); duck.gain.linearRampToValueAtTime( 1, t + 0.26 ); },
		hat( t, open, v = 1 ) { noise( t, open ? 0.16 : 0.035, ( open ? 0.15 : 0.10 ) * v, 'highpass', 8200, dry ); },
		clap( t ) { for ( const d of [ 0, 0.011, 0.023 ] ) noise( t + d, d ? 0.13 : 0.02, 0.20, 'bandpass', 1500, dry, 1.1 ); noise( t, 0.16, 0.10, 'bandpass', 1900, hall ); },
		bass( t, m, len ) { const f = filter( 'lowpass', 220, 5 ), g = env( t, 0.005, len * 0.7, 0.07, 0.34 ); f.frequency.setValueAtTime( 900, t ); f.frequency.exponentialRampToValueAtTime( 180, t + len ); osc( 'sawtooth', hz( m ), t, t + len + 0.1, f ); osc( 'sine', hz( m ), t, t + len + 0.1, f ); f.connect( g ).connect( duck ); },
		stab( t, notes, len, open, v = 1 ) { const f = filter( 'lowpass', open, 2.5 ), g = env( t, 0.006, len * 0.5, 0.16, 0.075 * v ); f.frequency.setValueAtTime( open * 1.9, t ); f.frequency.exponentialRampToValueAtTime( open * 0.6, t + len + 0.1 ); for ( const m of notes ) for ( const c of [ - 9, 8 ] ) osc( 'sawtooth', hz( m ), t, t + len + 0.2, f, c ); f.connect( g ); g.connect( duck ); g.connect( hall ); g.connect( echo ); },
		pad( t, notes, len, v = 1 ) { const f = filter( 'lowpass', 750, 0.8 ), g = env( t, len * 0.3, len * 0.85, 0.5, 0.045 * v ); f.frequency.setValueAtTime( 500, t ); f.frequency.linearRampToValueAtTime( 1700, t + len ); for ( const m of notes ) for ( const c of [ - 11, 10 ] ) osc( 'sawtooth', hz( m ), t, t + len + 0.55, f, c ); f.connect( g ); g.connect( duck ); g.connect( hall ); },
		pluck( t, m, v = 1 ) { const g = env( t, 0.003, 0.02, 0.26, 0.13 * v ), f = filter( 'lowpass', 3200 ); osc( 'triangle', hz( m ), t, t + 0.34, f ); osc( 'square', hz( m ), t, t + 0.34, f, 6 ).detune.value = 6; f.connect( g ); g.connect( duck ); g.connect( echo ); },
		rise( t, len ) { const s = ctx.createBufferSource(), f = filter( 'bandpass', 500, 1.2 ), g = gain( 0 ); s.buffer = hiss; s.loop = true; f.frequency.setValueAtTime( 400, t ); f.frequency.exponentialRampToValueAtTime( 7000, t + len ); g.gain.setValueAtTime( 0.0001, t ); g.gain.exponentialRampToValueAtTime( 0.13, t + len ); g.gain.linearRampToValueAtTime( 0, t + len + 0.03 ); s.connect( f ).connect( g ).connect( dry ); s.start( t ); s.stop( t + len + 0.05 ); },
		// Akkordeon: zwei leicht verstimmte Zungen, dazu Balg-Zittern
		reed( t, m, len, v = 1, bright = 2600 ) { const f = filter( 'lowpass', bright, 0.9 ), g = env( t, 0.022, Math.max( 0.05, len - 0.05 ), 0.06, 0.085 * v ); for ( const [ ty, c, k ] of [ [ 'sawtooth', - 8, 0 ], [ 'sawtooth', 8, 0 ], [ 'square', 0, - 12 ] ] ) osc( ty, hz( m + k ), t, t + len + 0.1, f, c ); f.connect( g ); g.connect( dry ); g.connect( hall ); },
		tuba( t, m, len ) { const f = filter( 'lowpass', 420, 1 ), g = env( t, 0.018, len * 0.45, 0.14, 0.42 ); osc( 'triangle', hz( m ), t, t + len + 0.2, f ); osc( 'sawtooth', hz( m ), t, t + len + 0.2, f ); f.connect( g ).connect( dry ); },
		chord( t, notes, len ) { for ( const m of notes ) I.reed( t, m, len, 0.42, 1700 ); }, snare( t, v ) { noise( t, 0.07, 0.10 * v, 'highpass', 2200, dry ); },
		bell( t, m ) { for ( const [ k, v ] of [ [ 1, 0.05 ], [ 4, 0.018 ] ] ) { const g = env( t, 0.002, 0, 0.9, v ); osc( 'sine', hz( m ) * k, t, t + 1, g ); g.connect( dry ); g.connect( hall ); } }
	};
	// ----- House: 48 Takte, Aufbau wie im Club, Tonart und Akkordfolge gewuerfelt -----
	const PROG = [ [ [ 0, 3, 7, 10 ], [ - 4, 0, 3, 7 ], [ 3, 7, 10, 14 ], [ - 2, 2, 5, 10 ] ], [ [ 0, 3, 7, 10 ], [ 5, 8, 12, 15 ], [ - 4, 0, 3, 7 ], [ - 2, 2, 5, 8 ] ], [ [ 0, 3, 7, 14 ], [ 0, 3, 7, 10 ], [ - 4, 0, 3, 10 ], [ - 5, - 2, 2, 5 ] ] ];
	const house = R => {
		const bpm = 122 + Math.floor( R() * 5 ), beat = 60 / bpm, key = 45 + Math.floor( R() * 7 ), prog = PROG[ Math.floor( R() * 3 ) ], ev = [], at = ( bar, pos, f ) => ev.push( [ ( bar * 4 + pos ) * beat, f ] );
		const groove = R() < 0.5 ? [ 0.5, 1.5, 2.5, 3.25, 3.5 ] : [ 0.5, 1.25, 1.75, 2.5, 3.5 ], stabs = R() < 0.5 ? [ 0, 0.75, 1.5, 2.5, 3.25 ] : [ 0.5, 1.5, 2.25, 3.5 ], scale = [ 0, 3, 5, 7, 10, 12, 15 ], riff = Array.from( { length: 16 }, ( _, i ) => i % 4 === 0 || R() < 0.42 ? scale[ Math.floor( R() * 7 ) ] : null );
		for ( let b = 0; b < 48; b ++ ) {
			const sec = Math.floor( b / 8 ), ch = prog[ b % 4 ], notes = ch.map( n => key + 12 + n ), brk = sec === 3, full = sec === 2 || sec === 4, drop = brk && b % 8 > 5, open = 700 + ( sec === 1 ? ( b % 8 ) * 140 : full ? 1300 : brk ? 500 + ( b % 8 ) * 260 : 600 );
			for ( let i = 0; i < 4; i ++ ) { if ( ! brk ) at( b, i, t => I.kick( t ) ); if ( ! brk || drop ) at( b, i + 0.5, t => I.hat( t, true ) ); if ( ! brk && i % 2 && sec ) at( b, i, t => I.clap( t ) ); if ( full || sec === 1 ) for ( const o of [ 0.25, 0.75 ] ) at( b, i + o, t => I.hat( t, false ) ); }
			if ( sec > 0 && ! brk ) for ( const g of groove ) at( b, g, t => I.bass( t, key - 12 + ( ch[ 0 ] < - 5 ? ch[ 0 ] + 12 : ch[ 0 ] ) + ( g === 3.5 && b % 2 ? 12 : 0 ), beat * 0.42 ) );
			if ( sec !== 3 && ( sec || b > 3 ) ) for ( const g of stabs ) at( b, g, t => I.stab( t, notes, beat * 0.3, open, sec ? 1 : 0.6 ) ); if ( brk || sec === 5 || full ) at( b, 0, t => I.pad( t, notes, beat * 4, brk ? 1.5 : 0.7 ) );
			if ( full || brk ) for ( let i = 0; i < 16; i ++ ) if ( riff[ i ] !== null && ! ( brk && i % 2 ) ) at( b, i / 4, t => I.pluck( t, key + 24 + riff[ ( i + ( b % 4 === 3 ? 5 : 0 ) ) % 16 ] ?? key + 24, brk ? 0.7 : 1 ) );
			if ( b === 28 ) at( b, 0, t => I.rise( t, beat * 16 ) );
		}
		return { name: 'House', ev: ev.sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), len: 192 * beat, echo: beat * 0.75 };
	};
	// ----- Huette: Melodie, zweite Stimme in Terzen, Basstuba, Nachschlag; zweiter Durchgang einen Ganzton hoeher -----
	const ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, chordOf = c => { const r = ROOT[ c[ 0 ] ] + ( c[ 1 ] === 'b' ? - 1 : 0 ), q = c.replace( /^[A-G]b?/, '' ); return [ r, q === '7' ? [ 0, 4, 10 ] : q === 'm' ? [ 0, 3, 7 ] : [ 0, 4, 7 ] ]; }, MAJOR = [ 0, 2, 4, 5, 7, 9, 11 ];
	const under = ( m, key ) => { let n = 0, k = m; while ( n < 2 ) { k --; if ( MAJOR.includes( ( ( k - key ) % 12 + 12 ) % 12 ) ) n ++; } return k; };
	const folk = s => {
		const beat = 60 / s.bpm, ev = [], n = s.bars.length, at = ( b, pos, f ) => ev.push( [ ( b * s.beats + pos ) * beat, f ] );
		for ( let r = 0; r < 2; r ++ ) s.bars.forEach( ( bar, i ) => {
			const b = r * n + i, up = r * 2, [ root, q ] = chordOf( s.chords[ i ] ), low = 36 + ( ( root + up + 5 ) % 12 ) - 5, alt = i % 2 && s.beats === 3 || false, tri = q.map( x => 55 + ( ( root + up + x - 55 ) % 12 + 12 ) % 12 );
			for ( const e of bar ) if ( e.m !== null ) at( b, e.at, t => { I.reed( t, e.m + up, e.len * beat, 1 ); I.reed( t, under( e.m, s.key ) + up, e.len * beat, 0.55, 2000 ); if ( r && e.at === 0 ) I.bell( t, e.m + up + 12 ); } );
			if ( s.beats === 3 ) { at( b, 0, t => I.tuba( t, low + ( alt ? 7 - ( low > 38 ? 12 : 0 ) : 0 ), beat ) ); for ( const k of [ 1, 2 ] ) at( b, k, t => { I.chord( t, tri, beat * 0.45 ); I.snare( t, 0.6 ); } ); }
			else for ( const k of [ 0, 1 ] ) { at( b, k, t => I.tuba( t, low + ( k ? 7 - ( low > 38 ? 12 : 0 ) : 0 ), beat * 0.8 ) ); at( b, k + 0.5, t => { I.chord( t, tri, beat * 0.28 ); I.snare( t, 0.8 ); } ); }
		} );
		return { name: s.name, ev: ev.sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), len: ( 2 * n * s.beats + 2 ) * beat, echo: 0.3 };
	};
	let on = 'aus', song = null, t0 = 0, idx = 0, turn = Math.floor( Math.random() * 4 );
	const pick = () => { song = on === 'house' ? house( Math.random ) : folk( SONGS[ turn % SONGS.length ] ); turn ++; idx = 0; echo.delayTime.setValueAtTime( song.echo, ctx.currentTime ); };
	return {
		get station() { return on; }, get title() { return song?.name ?? ''; }, songs: SONGS, play: i => { turn = i; },
		volume( v ) { out.gain.setTargetAtTime( v * v * 0.9, ctx.currentTime, 0.05 ); },
		tune( name ) { if ( name === on ) return; on = name; song = null; const t = ctx.currentTime; station.gain.cancelScheduledValues( t ); station.gain.setTargetAtTime( 0, t, 0.04 ); t0 = t + 0.45; station.gain.setTargetAtTime( name === 'aus' ? 0 : 1, t0 - 0.06, 0.02 ); },
		// oft aufrufen: plant alles ein, was in den naechsten Augenblicken klingt
		tick( ahead = 0.35 ) {
			if ( on === 'aus' ) return; const now = ctx.currentTime; if ( ! song ) { if ( t0 > now + ahead ) return; pick(); } if ( now > t0 + ( song.ev[ idx ]?.[ 0 ] ?? song.len ) + 0.6 ) t0 = now + 0.05 - ( song.ev[ idx ]?.[ 0 ] ?? song.len ); // nach einer Unterbrechung weiter statt aufholen
			while ( t0 + ( song.ev[ idx ]?.[ 0 ] ?? song.len ) < now + ahead ) { if ( idx >= song.ev.length ) { t0 += song.len; pick(); continue; } const e = song.ev[ idx ++ ]; e[ 1 ]( t0 + e[ 0 ] ); }
		}
	};
}
