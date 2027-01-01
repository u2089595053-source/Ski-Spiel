// Fuegt src/*.js und den Himmel zu einer einzigen Datei dist/index.html zusammen: node tools/build.mjs
import { readFileSync as r, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL( '..', import.meta.url ).pathname, b64 = f => r( root + 'assets/' + f ).toString( 'base64' );
const draft = process.argv[ 2 ], files = readdirSync( root + 'src' ).filter( f => f.endsWith( '.js' ) ).map( f => [ f, root + 'src/' + f ] ); if ( draft ) files.push( [ '02-entwurf.js', root + 'entwuerfe/02-entwurf.js' ] ); // mit Zielpfad: Entwurfsfassung, nicht das Spiel
const code = files.sort( ( a, b ) => a[ 0 ] < b[ 0 ] ? - 1 : 1 ).map( ( [ f, p ] ) => `// ===== ${ f } =====\n` + r( p, 'utf8' ) ).join( '\n' );
const parts = { ENV: b64( 'env.hdr' ), SKY: b64( 'sky.jpg' ), CODE: code };
mkdirSync( root + 'dist', { recursive: true } );
const html = r( root + 'src/index.html', 'utf8' ).replace( /%(ENV|SKY|CODE)%/g, ( _, k ) => parts[ k ] );
const to = draft ?? root + 'dist/index.html'; writeFileSync( to, html ); console.log( to, ( html.length / 1e6 ).toFixed( 2 ), 'MB' );
