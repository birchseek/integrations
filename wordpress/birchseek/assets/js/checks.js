/**
 * The checks of the editor panel. They read text and HTML and return facts. panel.js writes the
 * sentences. Nothing here talks to a server.
 */
( function ( root ) {
	'use strict';

	const FAMILY = 'Arial, "Liberation Sans", Arimo, Helvetica, sans-serif';

	/**
	 * Where Google cuts a title or a description. Google publishes no limits, so these are working
	 * figures: its result column is 600 px on a computer, a phone shows the title on two lines,
	 * and the fonts are Arial at 20 and 14 px. The title and description checker on birchseek.com
	 * has the same figures.
	 */
	const SURFACES = {
		desktopTitle: { font: `20px ${ FAMILY }`, width: 600, lines: 1 },
		phoneTitle: { font: `20px ${ FAMILY }`, width: 358, lines: 2 },
		// The description is cut by its total width, not by its lines.
		desktopDescription: { font: `14px ${ FAMILY }`, width: 990, lines: 1 },
		phoneDescription: { font: `14px ${ FAMILY }`, width: 680, lines: 1 },
	};

	const DOTS = ' ...';

	/** Greedy line breaks at spaces, as a browser sets the text. */
	function lineCount( words, measure, width ) {
		let lines = 1;
		let line = '';
		for ( const word of words ) {
			const next = line ? `${ line } ${ word }` : word;
			if ( measure( next ) <= width ) {
				line = next;
				continue;
			}
			if ( line ) {
				lines++;
			}
			line = word;
			lines += Math.max( 0, Math.ceil( measure( word ) / width ) - 1 );
		}
		return lines;
	}

	/** The part of a text that the reader does not see. Empty when all of it fits. */
	function lostPart( text, measure, { width, lines } ) {
		const words = text.trim().split( /\s+/ ).filter( Boolean );
		if ( lineCount( words, measure, width ) <= lines ) {
			return '';
		}
		for ( let kept = words.length - 1; kept > 0; kept-- ) {
			const shown = words.slice( 0, kept ).join( ' ' ) + DOTS;
			if ( lineCount( shown.split( ' ' ), measure, width ) <= lines ) {
				return words.slice( kept ).join( ' ' );
			}
		}
		// One word wider than the line.
		const chars = Array.from( words.join( ' ' ) );
		let end = chars.length;
		while ( end > 1 && measure( chars.slice( 0, end ).join( '' ) + DOTS ) > width * lines ) {
			end--;
		}
		return chars.slice( end ).join( '' );
	}

	/** Width in px, and what a computer and a phone cut. */
	function checkWidth( text, desktop, phone, measureFor ) {
		return {
			width: Math.round( measureFor( desktop.font )( text.trim() ) ),
			limit: desktop.width,
			lostOnDesktop: lostPart( text, measureFor( desktop.font ), desktop ),
			lostOnPhone: lostPart( text, measureFor( phone.font ), phone ),
		};
	}

	const checkTitle = ( text, measureFor ) =>
		checkWidth( text, SURFACES.desktopTitle, SURFACES.phoneTitle, measureFor );

	const checkDescription = ( text, measureFor ) =>
		checkWidth( text, SURFACES.desktopDescription, SURFACES.phoneDescription, measureFor );

	/**
	 * Headings out of order. The title of the post is the H1, so the text starts at H2 and goes
	 * down one level at a time.
	 *
	 * @param {Array<{level: number, text: string}>} headings
	 */
	function checkHeadings( headings ) {
		const problems = [];
		let previous = 1;
		for ( const { level, text } of headings ) {
			if ( level === 1 ) {
				problems.push( { kind: 'h1', level, text } );
			} else if ( level > previous + 1 ) {
				problems.push( { kind: 'jump', level, expected: previous + 1, text } );
			}
			previous = level;
		}
		return problems;
	}

	/**
	 * A web link, or null for an anchor, a mail address or a broken address.
	 *
	 * @return {null|{url: string, internal: boolean}}
	 */
	function webLink( href, siteUrl ) {
		if ( ! href || href.trim().startsWith( '#' ) ) {
			return null;
		}
		let url;
		try {
			url = new URL( href.trim(), siteUrl );
		} catch ( error ) {
			return null;
		}
		if ( ! /^https?:$/.test( url.protocol ) ) {
			return null;
		}
		const host = ( { hostname } ) => hostname.replace( /^www\./, '' );
		return { url: url.href, internal: host( url ) === host( new URL( siteUrl ) ) };
	}

	/** Start and end of each sentence. */
	function sentences( text, locale ) {
		if ( typeof Intl !== 'undefined' && Intl.Segmenter ) {
			return Array.from( new Intl.Segmenter( locale, { granularity: 'sentence' } ).segment( text ), ( part ) => ( {
				start: part.index,
				end: part.index + part.segment.length,
			} ) );
		}
		const found = [];
		let start = 0;
		for ( const match of text.matchAll( /[.!?。！？]+["'”’)\]]*(?=\s+[^\s\p{Ll}]|\s*$)/gu ) ) {
			found.push( { start, end: match.index + match[ 0 ].length } );
			start = match.index + match[ 0 ].length;
		}
		if ( start < text.length ) {
			found.push( { start, end: text.length } );
		}
		return found;
	}

	// A digit inside a name (H2, B2B) and the number of a step or figure are not facts.
	const NUMBER = /(?<![\p{L}\p{N}_-])[~<>+±−-]?[$€£¥₹]?\d/u;
	const LABEL = /\b(step|figure|fig\.|table|chapter|section|part|page|option|example)\s+\d+\b/giu;

	/**
	 * Sentences that have a number and no link.
	 *
	 * @param {Array<{text: string, links: Array<{start: number, end: number}>}>} blocks
	 */
	function numbersWithoutSource( blocks, locale ) {
		const found = [];
		for ( const { text, links } of blocks ) {
			for ( const { start, end } of sentences( text, locale ) ) {
				const sentence = text.slice( start, end ).trim();
				const hasLink = links.some( ( link ) => link.start < end && link.end > start );
				if ( ! hasLink && NUMBER.test( sentence.replace( LABEL, '' ) ) ) {
					found.push( sentence );
				}
			}
		}
		return found;
	}

	/** Reads the HTML of a post into the plain lists that the checks take. */
	function readHtml( html, siteUrl ) {
		const { body } = new root.DOMParser().parseFromString( html, 'text/html' );
		body.querySelectorAll( 'script, style, noscript, template' ).forEach( ( node ) => node.remove() );
		const text = ( node ) => node.textContent.replace( /\s+/g, ' ' ).trim();

		return {
			text: body.textContent,
			headings: Array.from( body.querySelectorAll( 'h1, h2, h3, h4, h5, h6' ), ( node ) => ( {
				level: Number( node.tagName[ 1 ] ),
				text: text( node ),
			} ) ),
			imagesWithoutAlt: Array.from( body.querySelectorAll( 'img' ) )
				.filter( ( img ) => ! ( img.getAttribute( 'alt' ) || '' ).trim() )
				.filter( ( img ) => ! [ 'presentation', 'none' ].includes( img.getAttribute( 'role' ) ) )
				.map( ( img ) => ( img.getAttribute( 'src' ) || '' ).split( /[?#]/ )[ 0 ].split( '/' ).pop() ),
			images: body.querySelectorAll( 'img' ).length,
			links: Array.from( body.querySelectorAll( 'a[href]' ), ( a ) => webLink( a.getAttribute( 'href' ), siteUrl ) ).filter( Boolean ),
			blocks: Array.from( body.querySelectorAll( 'p, li, blockquote, figcaption, dd' ) )
				// The inner block has the text of the outer one.
				.filter( ( node ) => ! node.querySelector( 'p, li, blockquote, figcaption, dd' ) )
				.map( ( node ) => readBlock( node, siteUrl ) ),
		};
	}

	/** The text of one block, and where its links are. */
	function readBlock( node, siteUrl ) {
		const links = [];
		let text = '';
		( function walk( parent ) {
			for ( const child of parent.childNodes ) {
				if ( child.nodeType === 3 ) {
					text += child.nodeValue.replace( /\s+/g, ' ' );
				} else if ( child.nodeName === 'BR' ) {
					text += ' ';
				} else if ( child.nodeType === 1 && child.nodeName !== 'CODE' ) {
					const start = text.length;
					walk( child );
					if ( child.nodeName === 'A' && webLink( child.getAttribute( 'href' ), siteUrl ) ) {
						links.push( { start, end: text.length } );
					}
				}
			}
		} )( node );
		return { text, links };
	}

	root.birchseekChecks = {
		SURFACES,
		checkDescription,
		checkHeadings,
		checkTitle,
		lostPart,
		numbersWithoutSource,
		readHtml,
		sentences,
		webLink,
	};
} )( typeof window === 'undefined' ? globalThis : window );
