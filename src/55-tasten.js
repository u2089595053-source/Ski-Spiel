// ---------- Touch-Tasten: drei Stile, gezeichnet ab der Bildschirmecke ----------
const PAD_NAMES = { left: 'Links', right: 'Rechts', tuck: 'Hocke', jump: 'Sprung' }, PAD_STD = [ 'left', 'tuck', 'right', 'jump' ], PAD_SIZES = [ [ 'Klein', 0.85 ], [ 'Normal', 1 ], [ 'Groß', 1.18 ] ];
// Belegung: [links innen, links aussen, rechts innen, rechts aussen], jede Aktion genau einmal
const cleanPad = l => Array.isArray( l ) && l.length === 4 && PAD_STD.every( a => l.includes( a ) ) ? [ ...l ] : [ ...PAD_STD ];
const PADS = [ 'Glasbogen', 'Schwebend', 'Knopf + Bogen' ];
const padHTML = ( () => {
	const ICON = {
		left: '<path d="M15 4.5 7.5 12l7.5 7.5"/>', right: '<path d="M9 4.5 16.5 12 9 19.5"/>',
		// Hocke: Fahrer in Abfahrtshaltung. Sprung: Bogen ueber die Kante
		tuck: '<circle cx="18.4" cy="8.6" r="2"/><path d="M15.2 10.2C11.6 8.2 8 8.8 6.4 11.6l5.4 2.2-2.6 4.4M15.2 10.2l1.2 3.6M4 19.6l15.4.9"/>',
		jump: '<path d="M12 15V4.5M7.2 9.2 12 4.4l4.8 4.8M4 20.4c3.6 0 5.4-.4 8-2.2 2.6 1.8 4.4 2.2 8 2.2"/>'
	};
	const NAME = PAD_NAMES, B = 330;
	// Ringstueck mit runden Ecken: Mitte (cx, cy) ab Ecke, Radien r0..r1, Winkel a0..a1 in Grad, Eckenradius c
	function band( cx, cy, r0, r1, a0, a1, c ) {
		const q = Math.PI / 180, pt = ( r, a ) => `${ ( cx + r * Math.cos( a ) ).toFixed( 2 ) } ${ ( B - cy - r * Math.sin( a ) ).toFixed( 2 ) }`; a0 *= q; a1 *= q; const o = c / r1, i = r0 ? c / r0 : 0;
		let d = `M${ pt( r1 - c, a0 ) }Q${ pt( r1, a0 ) } ${ pt( r1, a0 + o ) }A${ r1 } ${ r1 } 0 0 0 ${ pt( r1, a1 - o ) }Q${ pt( r1, a1 ) } ${ pt( r1 - c, a1 ) }`;
		d += r0 ? `L${ pt( r0 + c, a1 ) }Q${ pt( r0, a1 ) } ${ pt( r0, a1 - i ) }A${ r0 } ${ r0 } 0 0 1 ${ pt( r0, a0 + i ) }Q${ pt( r0, a0 ) } ${ pt( r0 + c, a0 ) }Z` : `L${ pt( c, a1 ) }Q${ pt( 0, a0 ) } ${ pt( c, a0 ) }Z`;
		return d;
	}
	const disc = ( x, y, r ) => `M${ x - r } ${ B - y }a${ r } ${ r } 0 1 0 ${ 2 * r } 0a${ r } ${ r } 0 1 0 ${ - 2 * r } 0Z`, on = ( cx, cy, r, a ) => [ cx + r * Math.cos( a * Math.PI / 180 ), cy + r * Math.sin( a * Math.PI / 180 ) ];
	// Form: [Pfad, Symbolmitte, Symbolgroesse] fuer Lenken und Aktion
	const FORMS = [
		() => [ [ band( - 3, - 3, 0, 158, 0, 90, 1 ), [ 64, 64 ], 60 ], [ band( - 3, - 3, 167, 252, 0, 90, 1 ), on( - 3, - 3, 209, 45 ), 42 ] ],
		() => [ [ band( 20, 20, 0, 142, 0, 90, 20 ), [ 76, 76 ], 56 ], [ band( 20, 20, 153, 231, 0, 90, 20 ), on( 20, 20, 192, 45 ), 42 ] ],
		() => [ [ disc( 94, 94, 68 ), [ 94, 94 ], 58 ], [ band( 94, 94, 79, 150, - 4, 94, 24 ), on( 94, 94, 114.5, 45 ), 42 ] ],
	];
	const side = ( style, i, acts ) => {
		const F = FORMS[ style ](), m = i ? ` transform="translate(${ B } 0) scale(-1 1)"` : '';
		const key = ( [ d, [ x, y ], z ], act ) => `<g class="key" role="button" aria-label="${ NAME[ act ] }" data-act="${ act }"><g${ m }><path class="body" d="${ d }"/><path class="press" d="${ d }"/><path class="rim" d="${ d }"/></g><g class="ico" stroke-width="2" transform="translate(${ ( i ? B - x : x ) - z / 2 } ${ B - y - z / 2 }) scale(${ z / 24 })">${ ICON[ act ] }</g></g>`;
		return `<svg class="${ i ? 'r' : 'l' }" viewBox="0 0 ${ B } ${ B }"><defs><linearGradient id="glas" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#e6efff" stop-opacity=".50"/><stop offset=".42" stop-color="#7f95cc" stop-opacity=".34"/><stop offset="1" stop-color="#2b3f78" stop-opacity=".46"/></linearGradient></defs>${ key( F[ 0 ], acts[ i * 2 ] ) }${ key( F[ 1 ], acts[ i * 2 + 1 ] ) }</svg>`;
	};
	return ( style, acts = PAD_STD ) => side( style, 0, acts ) + side( style, 1, acts );
} )();
