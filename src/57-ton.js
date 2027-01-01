// ---------- Ton: alles aus Rauschen und Schwingungen berechnet, keine Audiodateien ----------
// makeSound funktioniert auch mit einem OfflineAudioContext, so laesst sich der Klang messen
function makeSound( ctx ) {
	const rate = ctx.sampleRate, out = ctx.createGain(), lim = ctx.createDynamicsCompressor(); out.gain.value = 0; lim.threshold.value = - 14; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.2; const clip = ctx.createWaveShaper(); clip.curve = Float32Array.from( { length: 2049 }, ( _, i ) => Math.tanh( ( i / 1024 - 1 ) * 1.3 ) * 0.97 ); out.connect( lim ).connect( clip ).connect( ctx.destination ); // weiche Obergrenze
	const buffer = ( sec, fill ) => { const b = ctx.createBuffer( 1, sec * rate, rate ); fill( b.getChannelData( 0 ) ); return b; };
	const hiss = buffer( 4, d => { for ( let i = 0; i < d.length; i ++ ) d[ i ] = Math.random() * 2 - 1; } );
	// Knirschen: viele kurze Koerner, die schnell ausklingen
	const grains = buffer( 3, d => { for ( let n = 0; n < 420; n ++ ) { const at = Math.floor( Math.random() * d.length ), len = rate * ( 0.003 + Math.random() * 0.012 ), a = 0.25 + Math.random() ** 2; for ( let i = 0; i < len * 4; i ++ ) d[ ( at + i ) % d.length ] += ( Math.random() * 2 - 1 ) * a * Math.exp( - i / len ); } } );
	const filter = ( type, f, q = 0.7 ) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, gain = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
	// Dauerklang: Quelle -> Filter -> Lautstaerke
	const layer = ( buf, offset, to, ...chain ) => { const s = ctx.createBufferSource(), g = gain( 0 ); s.buffer = buf; s.loop = true; [ s, ...chain, g, to ].reduce( ( a, b ) => a.connect( b ) ); s.start( 0, offset ); return { s, f: chain[ 0 ], g: g.gain }; };
	const edgePan = ctx.createStereoPanner ? ctx.createStereoPanner() : gain( 1 ); edgePan.connect( out );
	const wind = layer( hiss, 0, out, filter( 'bandpass', 200, 0.6 ) ), howl = layer( hiss, 1.3, out, filter( 'bandpass', 900, 3.5 ) ), glide = layer( hiss, 2.1, out, filter( 'highpass', 2400 ), filter( 'lowpass', 6500 ) );
	const crunch = layer( grains, 0, edgePan, filter( 'bandpass', 1300, 0.6 ) ), carve = layer( hiss, 0.7, edgePan, filter( 'bandpass', 1000, 0.8 ) ), slice = layer( hiss, 2.7, edgePan, filter( 'bandpass', 3200, 1.1 ), filter( 'highpass', 1500 ) ), ice = layer( hiss, 3.1, edgePan, filter( 'bandpass', 5200, 3 ) ), powder = layer( hiss, 1.9, out, filter( 'lowpass', 420 ) );
	const go = ( p, v, t = 0.06 ) => p.setTargetAtTime( v, ctx.currentTime, t );
	// Kurze Klaenge
	const tone = ( f, at, len, vol, type = 'sine', to = f ) => { const o = ctx.createOscillator(), g = gain( 0 ), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime( f, t ); if ( to !== f ) o.frequency.exponentialRampToValueAtTime( to, t + len ); g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( vol, t + 0.006 ); g.gain.exponentialRampToValueAtTime( 0.0001, t + len ); o.connect( g ).connect( out ); o.start( t ); o.stop( t + len + 0.02 ); };
	const burst = ( f, len, vol, type = 'lowpass' ) => { const s = ctx.createBufferSource(), q = filter( type, f ), g = gain( 0 ), t = ctx.currentTime; s.buffer = hiss; g.gain.setValueAtTime( vol, t ); g.gain.exponentialRampToValueAtTime( 0.0001, t + len ); s.connect( q ).connect( g ).connect( out ); s.start( t, Math.random() * 2, len + 0.02 ); };
	let armed = true; const cut = ( vol, edge ) => { const s = ctx.createBufferSource(), f = filter( 'bandpass', 1400, 1.6 ), g = gain( 0 ), t = ctx.currentTime; s.buffer = hiss; f.frequency.setValueAtTime( 1400, t ); f.frequency.exponentialRampToValueAtTime( 5600, t + 0.16 ); g.gain.setValueAtTime( 0.0001, t ); g.gain.exponentialRampToValueAtTime( vol, t + 0.05 ); g.gain.exponentialRampToValueAtTime( 0.0001, t + 0.34 ); s.connect( f ).connect( g ).connect( edgePan ); s.start( t, Math.random() * 3, 0.36 ); };
	const CUES = {
		stange: () => { tone( 310, 0, 0.07, 0.20, 'triangle', 190 ); burst( 2400, 0.05, 0.28, 'bandpass' ); },
		tick: () => tone( 620, 0, 0.16, 0.30 ), los: () => tone( 930, 0, 0.5, 0.34 ),
		tor: () => { tone( 1175, 0, 0.16, 0.11 ); tone( 1568, 0.06, 0.24, 0.11 ); }, verpasst: () => { tone( 233, 0, 0.2, 0.26, 'triangle' ); tone( 175, 0.15, 0.34, 0.26, 'triangle' ); },
		ziel: () => [ 523, 659, 784, 1047 ].forEach( ( f, i ) => tone( f, i * 0.11, i === 3 ? 1.3 : 0.5, 0.2 ) ),
		land: v => { tone( 95, 0, 0.22, 0.25 + 0.45 * v, 'sine', 42 ); burst( 1300, 0.28, 0.25 + 0.4 * v ); }, crash: () => { tone( 80, 0, 0.35, 0.6, 'sine', 35 ); burst( 900, 0.9, 0.7 ); burst( 3000, 0.35, 0.25, 'bandpass' ); }
	};
	return {
		ctx, lim, volume( v ) { go( out.gain, v * v * 1.5, 0.03 ); }, cue( name, v = 1 ) { CUES[ name ]?.( v ); },
		// v m/s, edge -1..1, slip rad, ice/deep/fall 0..1, air, on = Fahrgeraeusche an
		frame( { v = 0, edge = 0, slip = 0, ice: onIce = 0, deep = 0, fall = 0, air = false, on = true } ) {
			const q = Math.min( v / 42, 1.15 ), a = Math.abs( edge ), touch = on && ! air ? 1 : 0, press = Math.min( 1, a + Math.abs( slip ) * 1.6 ), move = Math.min( 1, v / 14 );
			go( wind.f.frequency, 190 + 900 * q, 0.15 ); go( wind.g, on ? 0.03 + 0.75 * q ** 1.7 : 0, 0.15 ); go( howl.f.frequency, 620 + 950 * q, 0.2 ); go( howl.g, on ? 0.30 * q ** 3 : 0, 0.2 );
			go( glide.g, touch * 0.06 * move * ( 1 - press * 0.5 ) ); go( crunch.s.playbackRate, 0.75 + 0.9 * q, 0.1 ); go( crunch.f.frequency, 900 + 1300 * q + 500 * a, 0.1 );
			go( crunch.g, touch * move * ( 0.12 + 0.62 * press ** 1.4 ) * ( 1 - 0.92 * onIce ), 0.04 ); go( slice.f.frequency, 2100 + 2100 * q + 900 * press, 0.07 ); go( slice.g, touch * move * 1.05 * press ** 1.6 * ( 1 - 0.8 * onIce ), 0.045 );
			// Kante greift: kurzer, heller Schnitt
			if ( touch && v > 6 && press > 0.45 && armed ) { armed = false; cut( 0.20 + 0.34 * move, edge ); } else if ( press < 0.2 ) armed = true;
			go( carve.f.frequency, 700 + 1100 * q, 0.1 ); go( carve.g, touch * move * 0.60 * press ** 1.8 * ( 1 - 0.85 * onIce ), 0.05 );
			go( ice.g, touch * move * onIce * ( 0.10 + 1.7 * press ), 0.05 ); go( powder.g, touch * move * 1.1 * Math.max( deep, fall ), 0.06 ); if ( edgePan.pan ) go( edgePan.pan, edge * 0.3, 0.08 );
		}
	};
}
