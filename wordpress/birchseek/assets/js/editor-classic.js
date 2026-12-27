/**
 * The panel as a box in the classic editor.
 */
( function ( wp, panel, saved ) {
	'use strict';

	const { Panel, whenIdle } = panel;
	const { createElement: el, createRoot, Fragment, useEffect, useState } = wp.element;

	/** The visual tab has HTML. The code tab has text without <p>, which WordPress adds later. */
	function readContent() {
		const visual = window.tinymce && window.tinymce.get( 'content' );
		if ( visual && ! visual.isHidden() ) {
			return visual.getContent();
		}
		const code = document.getElementById( 'content' );
		if ( ! code ) {
			return '';
		}
		return wp.editor && wp.editor.autop ? wp.editor.autop( code.value ) : code.value;
	}

	const read = () => ( {
		title: ( document.getElementById( 'title' ) || {} ).value || '',
		html: readContent(),
	} );

	function Box() {
		const [ post, setPost ] = useState( read );
		// Only what changed goes in the form, so an old tab does not undo a delivery.
		const [ changes, setChanges ] = useState( {} );

		useEffect( () => {
			const refresh = whenIdle( () => setPost( read() ) );
			const form = document.getElementById( 'post' );
			form.addEventListener( 'input', refresh );
			form.addEventListener( 'click', refresh );
			if ( window.tinymce ) {
				const listen = ( editor ) => editor.on( 'input change undo redo SetContent', refresh );
				window.tinymce.editors.forEach( listen );
				window.tinymce.on( 'AddEditor', ( event ) => listen( event.editor ) );
			}
			refresh();
		}, [] );

		return el(
			Fragment,
			null,
			el( Panel, {
				post: { ...post, ...saved, meta: { ...saved.meta, ...changes } },
				setMeta: ( key, value ) => setChanges( ( now ) => ( { ...now, [ key ]: value } ) ),
			} ),
			Object.entries( changes ).map( ( [ key, value ] ) =>
				el( 'input', { key, type: 'hidden', name: `birchseek_meta[${ key }]`, value } )
			)
		);
	}

	createRoot( document.getElementById( 'birchseek-classic' ) ).render( el( Box ) );
} )( window.wp, window.birchseekPanel, window.birchseekClassicPost );
