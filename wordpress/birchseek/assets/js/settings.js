/**
 * Settings > BirchSeek: the checks that need a request to this site, and the llms.txt picker.
 */
( function ( apiFetch, i18n, settings ) {
	'use strict';

	const { __, sprintf } = i18n;

	/* The Connection tab. */

	const STATE_NAMES = {
		good: __( 'OK', 'birchseek' ),
		warn: __( 'Check', 'birchseek' ),
		bad: __( 'Fix', 'birchseek' ),
	};

	/** Asks for the REST index as a visitor, with no cookies. */
	async function restCheck() {
		let response;
		try {
			response = await fetch( settings.restUrl, { credentials: 'omit' } );
		} catch ( error ) {
			return {
				state: 'bad',
				text: __( 'The REST API gives no answer. Look in the settings of your security plugin or firewall.', 'birchseek' ),
			};
		}
		const index = await response.json().catch( () => null );
		if ( response.ok && index && Array.isArray( index.namespaces ) ) {
			return { state: 'good', text: __( 'The REST API answers.', 'birchseek' ) };
		}
		if ( index && index.code ) {
			return {
				state: 'warn',
				text: __( 'The REST API is closed to visitors. BirchSeek signs in, so the connection can still work. Send a test from BirchSeek to know.', 'birchseek' ),
			};
		}
		return {
			state: 'bad',
			text: sprintf(
				/* translators: %d: HTTP status code */
				__( 'The REST API does not answer with JSON (status %d). A security plugin, a firewall or the server configuration stops it.', 'birchseek' ),
				response.status
			),
		};
	}

	/**
	 * Some servers remove the Authorization header before PHP reads it. Core has a route that
	 * looks for exactly this header, so no password is sent.
	 */
	async function authorizationCheck() {
		let result;
		try {
			result = await apiFetch( {
				path: '/wp-site-health/v1/tests/authorization-header',
				headers: { Authorization: 'Basic ' + window.btoa( 'user:pwd' ) },
			} );
		} catch ( error ) {
			return {
				state: 'warn',
				text: __( 'WordPress could not check this. Look at Tools > Site Health.', 'birchseek' ),
			};
		}
		if ( result.status === 'good' ) {
			return { state: 'good', text: __( 'The server gives the sign-in header to WordPress.', 'birchseek' ) };
		}
		return {
			state: 'bad',
			text: __( 'The server removes the Authorization header, so each sign-in fails. Save Settings > Permalinks again. If this does not help, ask your host to pass the header to PHP.', 'birchseek' ),
		};
	}

	const LIVE_CHECKS = { rest: restCheck, authorization: authorizationCheck };

	document.querySelectorAll( '[data-live]' ).forEach( async ( row ) => {
		const { state, text } = await LIVE_CHECKS[ row.dataset.live ]();
		row.dataset.state = state;
		row.querySelector( '.birchseek-state' ).textContent = STATE_NAMES[ state ];
		row.querySelector( '.birchseek-text' ).textContent = text;
	} );

	/* A file at the root of the site: does its address give our text? */

	const withoutSpace = ( text ) => text.replace( /\s+/g, ' ' ).trim();

	document.querySelectorAll( '.birchseek-file' ).forEach( async ( line ) => {
		const expected = withoutSpace( line.dataset.expected );
		if ( ! expected ) {
			return;
		}
		let text = '';
		try {
			const response = await fetch( line.dataset.url, { cache: 'no-store', credentials: 'omit' } );
			text = response.ok ? withoutSpace( await response.text() ) : '';
		} catch ( error ) {
			// Another address than this screen: the browser does not let us read it.
			return;
		}
		line.querySelector( 'span' ).textContent = text.includes( expected )
			? __( 'The file is live.', 'birchseek' )
			: __( 'This address does not give the file of this page. A cache can have an old copy, or the server does not pass .txt addresses to WordPress.', 'birchseek' );
	} );

	/* The pages and posts for llms.txt. */

	const picker = document.getElementById( 'birchseek-picker' );
	if ( ! picker ) {
		return;
	}
	const selected = picker.querySelector( '.birchseek-selected' );
	const results = picker.querySelector( '.birchseek-results' );
	const empty = picker.querySelector( '.birchseek-empty' );
	const search = document.getElementById( 'birchseek-search' );
	let latest = 0;

	/** The search route gives titles with HTML entities. */
	function plainText( html ) {
		return new window.DOMParser().parseFromString( html, 'text/html' ).body.textContent;
	}

	function item( title, label, className ) {
		const li = document.createElement( 'li' );
		const span = document.createElement( 'span' );
		const button = document.createElement( 'button' );
		span.textContent = title;
		button.type = 'button';
		button.className = className;
		button.textContent = label;
		li.append( span, button );
		return li;
	}

	const isSelected = ( id ) => Boolean( selected.querySelector( 'input[value="' + Number( id ) + '"]' ) );

	function add( id, title ) {
		const li = item( title, __( 'Remove', 'birchseek' ), 'button-link button-link-delete' );
		const input = document.createElement( 'input' );
		input.type = 'hidden';
		input.name = picker.dataset.field;
		input.value = id;
		li.prepend( input );
		selected.append( li );
		empty.hidden = true;
	}

	async function find() {
		const request = ++latest;
		let found;
		try {
			found = await apiFetch( {
				path: '/wp/v2/search?type=post&subtype=any&per_page=10&search=' + encodeURIComponent( search.value.trim() ),
			} );
		} catch ( error ) {
			found = null;
		}
		if ( request !== latest ) {
			return;
		}
		results.textContent = '';
		const open = ( found || [] ).filter( ( { id } ) => ! isSelected( id ) );
		if ( ! open.length ) {
			const li = document.createElement( 'li' );
			li.textContent = noResultText( found );
			results.append( li );
			return;
		}
		open.forEach( ( { id, title } ) => {
			const name = plainText( title );
			const li = item( name, __( 'Add', 'birchseek' ), 'button button-small' );
			li.querySelector( 'button' ).addEventListener( 'click', () => {
				add( id, name );
				li.remove();
			} );
			results.append( li );
		} );
	}

	function noResultText( found ) {
		if ( ! found ) {
			return __( 'The search did not work. Reload the page and try again.', 'birchseek' );
		}
		return found.length
			? __( 'Each result is already in the file.', 'birchseek' )
			: __( 'Nothing found.', 'birchseek' );
	}

	selected.addEventListener( 'click', ( event ) => {
		if ( event.target.closest( 'button' ) ) {
			event.target.closest( 'li' ).remove();
			empty.hidden = Boolean( selected.children.length );
			find();
		}
	} );

	let timer;
	search.addEventListener( 'input', () => {
		window.clearTimeout( timer );
		timer = window.setTimeout( find, 250 );
	} );
	search.addEventListener( 'keydown', ( event ) => {
		if ( event.key === 'Enter' ) {
			// Enter searches. It must not send the form.
			event.preventDefault();
			find();
		}
	} );
	find();
} )( window.wp.apiFetch, window.wp.i18n, window.birchseekSettings );
