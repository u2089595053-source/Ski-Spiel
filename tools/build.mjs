// Fuegt src/*.js und den Himmel zu einer einzigen Datei dist/index.html zusammen: node tools/build.mjs
import { readFileSync as r, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL( '..', import.meta.url ).pathname, b64 = f => r( root + 'assets/' + f ).toString( 'base64' );
const code = readdirSync( root + 'src' ).filter( f => f.endsWith( '.js' ) ).sort().map( f => `// ===== ${ f } =====\n` + r( root + 'src/' + f, 'utf8' ) ).join( '\n' );
const parts = { ENV: b64( 'env.hdr' ), SKY: b64( 'sky.jpg' ), CODE: code };
mkdirSync( root + 'dist', { recursive: true } );
const html = r( root + 'src/index.html', 'utf8' ).replace( /%(ENV|SKY|CODE)%/g, ( _, k ) => parts[ k ] );
writeFileSync( root + 'dist/index.html', html ); console.log( 'dist/index.html', ( html.length / 1e6 ).toFixed( 2 ), 'MB' );
