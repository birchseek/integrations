/**
 * The panel, the same one in the block editor and the classic editor. editor-block.js and
 * editor-classic.js give it the post and save what it changes.
 */
( function ( wp, checks, settings ) {
	'use strict';

	const { createElement: el, Fragment, useEffect, useMemo, useState } = wp.element;
	const { Button, PanelBody, TextControl, TextareaControl } = wp.components;
	const { __, _n, sprintf } = wp.i18n;
	const { keys, siteUrl, siteName, separator, printsTags, seoPlugin, locale } = settings;

	const MAX_EXAMPLES = 5;

	/** The text engine of the browser, for one font. */
	const context = document.createElement( 'canvas' ).getContext( '2d' );
	const measureFor = ( font ) => ( text ) => {
		context.font = font;
		return context.measureText( text ).width;
	};

	/** One result: a state, a sentence, and examples from the post. */
	function Result( { ok, children, examples = [] } ) {
		const more = examples.length - MAX_EXAMPLES;
		return el(
			'div',
			{ className: `birchseek-result ${ ok ? 'is-ok' : 'is-open' }` },
			el(
				'p',
				null,
				el( 'strong', null, ok ? __( 'OK', 'birchseek' ) : __( 'Check', 'birchseek' ) ),
				' ',
				children
			),
			examples.length > 0 &&
				el(
					'ul',
					null,
					examples.slice( 0, MAX_EXAMPLES ).map( ( example, index ) => el( 'li', { key: index }, example ) ),
					more > 0 &&
						el(
							'li',
							{ key: 'more' },
							/* translators: %d: number of examples that are not shown */
							sprintf( _n( 'and %d more', 'and %d more', more, 'birchseek' ), more )
						)
				)
		);
	}

	/** Width of a title or description, in the words of the checker on birchseek.com. */
	function WidthResult( { name, text, missing, check } ) {
		if ( ! text ) {
			return el( Result, { ok: false }, `${ name }: ${ missing }` );
		}
		const { width, limit, lostOnDesktop, lostOnPhone } = check( text, measureFor );
		const lost = lostOnDesktop || lostOnPhone;
		let verdict = __( 'Fits.', 'birchseek' );
		if ( lostOnDesktop && lostOnPhone ) {
			verdict = __( 'Cut on a computer and a phone.', 'birchseek' );
		} else if ( lostOnDesktop ) {
			verdict = __( 'Cut on a computer.', 'birchseek' );
		} else if ( lostOnPhone ) {
			verdict = __( 'Cut on a phone.', 'birchseek' );
		}
		return el(
			Result,
			{
				ok: ! lost,
				/* translators: %s: the part of a title or description that is cut */
				examples: lost ? [ sprintf( __( 'Readers do not see: %s', 'birchseek' ), lost ) ] : [],
			},
			/* translators: 1: Title or Description, 2: width in pixels, 3: limit in pixels */
			sprintf( __( '%1$s: %2$d of %3$d px.', 'birchseek' ), name, width, limit ),
			' ',
			verdict
		);
	}

	function TitleAndDescription( { title, description } ) {
		return el(
			Fragment,
			null,
			el( WidthResult, {
				name: __( 'Title', 'birchseek' ),
				text: title,
				missing: __( 'none. Google writes one from the headings.', 'birchseek' ),
				check: checks.checkTitle,
			} ),
			el( WidthResult, {
				name: __( 'Description', 'birchseek' ),
				text: description,
				missing: __( 'none. Google picks sentences from the page.', 'birchseek' ),
				check: checks.checkDescription,
			} )
		);
	}

	/** Where the focus keyword is not. */
	function KeywordResult( { keyword, title, description, html } ) {
		const has = ( text ) => text.toLocaleLowerCase().includes( keyword.toLocaleLowerCase() );
		const start = html.text.replace( /\s+/g, ' ' ).trim().split( ' ' ).slice( 0, 100 ).join( ' ' );
		const missing = [
			! has( title ) && __( 'the title', 'birchseek' ),
			! has( description ) && __( 'the description', 'birchseek' ),
			! has( start ) && __( 'the first 100 words', 'birchseek' ),
		].filter( Boolean );
		return el(
			Result,
			{ ok: ! missing.length, examples: missing },
			missing.length
				? __( 'The focus keyword is not in:', 'birchseek' )
				: __( 'The focus keyword is in the title, the description and the first 100 words.', 'birchseek' )
		);
	}

	/** The fields that this plugin prints, and their widths while you type. */
	function OwnSearchResult( { post, setMeta, html } ) {
		const { meta } = post;
		const fallback = [ post.title, siteName ].filter( Boolean ).join( ` ${ separator } ` );
		const title = ( meta[ keys.title ] || '' ).trim() || fallback;
		const description = ( meta[ keys.description ] || '' ).trim();
		const keyword = ( meta[ keys.keyword ] || '' ).trim();
		const field = ( Control, key, props ) =>
			el( Control, {
				value: meta[ keys[ key ] ] || '',
				onChange: ( value ) => setMeta( keys[ key ], value ),
				__nextHasNoMarginBottom: true,
				...( Control === TextControl ? { __next40pxDefaultSize: true } : {} ),
				...props,
			} );
		return el(
			PanelBody,
			{ title: __( 'Search result', 'birchseek' ), className: 'birchseek-section' },
			field( TextControl, 'title', { label: __( 'SEO title', 'birchseek' ), placeholder: fallback } ),
			field( TextareaControl, 'description', { label: __( 'Meta description', 'birchseek' ), rows: 3 } ),
			field( TextControl, 'keyword', { label: __( 'Focus keyword', 'birchseek' ) } ),
			el( TitleAndDescription, { title, description } ),
			keyword && el( KeywordResult, { keyword, title, description, html } ),
			field( TextControl, 'socialImage', {
				label: __( 'Social image address', 'birchseek' ),
				type: 'url',
				help: __( 'For links to this post in social networks. When it is empty, they get the featured image.', 'birchseek' ),
			} )
		);
	}

	/**
	 * With an SEO plugin, the title comes from its own templates. The saved page has the result,
	 * and it is what Google reads.
	 */
	function useSavedHead( url, savedAt ) {
		const [ head, setHead ] = useState( null );
		useEffect( () => {
			let current = true;
			setHead( null );
			if ( url ) {
				window
					.fetch( url, { credentials: 'same-origin', cache: 'no-store' } )
					.then( ( response ) => ( response.ok ? response.text() : Promise.reject() ) )
					.then( ( text ) => {
						const page = new window.DOMParser().parseFromString( text, 'text/html' );
						const description = page.querySelector( 'meta[name="description" i]' );
						return {
							title: page.title.trim(),
							description: description ? description.content.trim() : '',
						};
					} )
					.catch( () => ( { failed: true } ) )
					.then( ( result ) => current && setHead( result ) );
			}
			return () => {
				current = false;
			};
		}, [ url, savedAt ] );
		return head;
	}

	function SavedSearchResult( { post } ) {
		const head = useSavedHead( post.savedUrl, post.savedAt );
		let content = el( 'p', null, __( 'Reading the saved page...', 'birchseek' ) );
		if ( ! post.savedUrl ) {
			content = el( 'p', null, __( 'Save the post to check its title and description.', 'birchseek' ) );
		} else if ( head && head.failed ) {
			content = el( 'p', null, __( 'The saved page did not open, so its title and description are not checked.', 'birchseek' ) );
		} else if ( head ) {
			content = el( TitleAndDescription, head );
		}
		return el(
			PanelBody,
			{ title: __( 'Search result', 'birchseek' ), className: 'birchseek-section' },
			content,
			el(
				'p',
				{ className: 'description' },
				seoPlugin
					? /* translators: %s: name of an SEO plugin */
					  sprintf( __( 'From the saved page. Change them in %s.', 'birchseek' ), seoPlugin )
					: __( 'From the saved page.', 'birchseek' )
			)
		);
	}

	function headingSentence( { kind, level, expected, text } ) {
		if ( kind === 'h1' ) {
			/* translators: %s: text of a heading */
			return sprintf( __( 'H1 "%s": the title of the post is the H1. Use H2.', 'birchseek' ), text );
		}
		/* translators: 1: heading level, 2: text of the heading, 3: heading level that fits */
		return sprintf( __( 'H%1$d "%2$s": use H%3$d here, or add the level between.', 'birchseek' ), level, text, expected );
	}

	function TextResults( { html, source } ) {
		const headings = checks.checkHeadings( html.headings );
		const numbers = checks.numbersWithoutSource( html.blocks, locale );
		const internal = html.links.filter( ( link ) => link.internal ).length;
		const external = html.links.length - internal;
		const words = wp.wordcount.count( source, 'words' );
		const noAlt = html.imagesWithoutAlt;
		return el(
			PanelBody,
			{ title: __( 'Text', 'birchseek' ), className: 'birchseek-section' },
			el(
				'p',
				null,
				/* translators: %d: number of words */
				sprintf( _n( '%d word.', '%d words.', words, 'birchseek' ), words )
			),
			el(
				Result,
				{ ok: ! headings.length, examples: headings.map( headingSentence ) },
				headings.length
					? __( 'Heading levels are out of order.', 'birchseek' )
					: /* translators: %d: number of headings */
					  sprintf( _n( '%d heading, in order.', '%d headings, in order.', html.headings.length, 'birchseek' ), html.headings.length )
			),
			el(
				Result,
				{ ok: ! noAlt.length, examples: noAlt },
				noAlt.length
					? /* translators: %d: number of images */
					  sprintf( _n( '%d image has no alt text.', '%d images have no alt text.', noAlt.length, 'birchseek' ), noAlt.length )
					: /* translators: %d: number of images */
					  sprintf( _n( '%d image, none without alt text.', '%d images, none without alt text.', html.images, 'birchseek' ), html.images )
			),
			el(
				Result,
				{ ok: internal > 0 },
				/* translators: %d: number of links */
				sprintf( _n( '%d link to a page of this site.', '%d links to pages of this site.', internal, 'birchseek' ), internal )
			),
			el(
				Result,
				{ ok: external > 0 },
				/* translators: %d: number of links */
				sprintf( _n( '%d link to another site.', '%d links to other sites.', external, 'birchseek' ), external )
			),
			el(
				Result,
				{ ok: ! numbers.length, examples: numbers },
				numbers.length
					? /* translators: %d: number of sentences */
					  sprintf( _n( '%d sentence has a number and no link to a source.', '%d sentences have a number and no link to a source.', numbers.length, 'birchseek' ), numbers.length )
					: __( 'No sentence has a number without a link.', 'birchseek' )
			)
		);
	}

	/** The types in the JSON-LD, such as "BlogPosting, FAQPage". */
	function schemaTypes( json ) {
		try {
			const data = JSON.parse( json );
			const nodes = [ data ].flat().flatMap( ( node ) => node[ '@graph' ] || node );
			return [ ...new Set( nodes.flatMap( ( node ) => node[ '@type' ] || [] ) ) ].join( ', ' );
		} catch ( error ) {
			return '';
		}
	}

	function StructuredData( { json, remove } ) {
		return el(
			PanelBody,
			{ title: __( 'Structured data', 'birchseek' ), className: 'birchseek-section', initialOpen: false },
			/* translators: %s: names of schema.org types */
			el( 'p', null, sprintf( __( 'BirchSeek delivered structured data with this article: %s.', 'birchseek' ), schemaTypes( json ) || 'JSON-LD' ) ),
			el( Button, { variant: 'secondary', isDestructive: true, onClick: remove }, __( 'Remove', 'birchseek' ) )
		);
	}

	/**
	 * @param {Object}   props
	 * @param {Object}   props.post    title, html, meta, savedUrl and savedAt.
	 * @param {Function} props.setMeta Takes a meta key and its new value.
	 */
	function Panel( { post, setMeta } ) {
		const html = useMemo( () => checks.readHtml( post.html, siteUrl ), [ post.html ] );
		const schema = post.meta[ keys.schema ];
		return el(
			'div',
			{ className: 'birchseek-panel' },
			printsTags ? el( OwnSearchResult, { post, setMeta, html } ) : el( SavedSearchResult, { post } ),
			el( TextResults, { html, source: post.html } ),
			schema && el( StructuredData, { json: schema, remove: () => setMeta( keys.schema, '' ) } )
		);
	}

	/** Runs a function when the calls stop for a moment, so that typing stays fast. */
	function whenIdle( callback ) {
		let timer;
		return () => {
			window.clearTimeout( timer );
			timer = window.setTimeout( callback, 400 );
		};
	}

	window.birchseekPanel = { Panel, whenIdle };
} )( window.wp, window.birchseekChecks, window.birchseekEditor );
