/**
 * The panel as a sidebar of the block editor.
 */
( function ( wp, panel ) {
	'use strict';

	const { Panel, whenIdle } = panel;
	const { createElement: el, Fragment, useEffect, useState } = wp.element;
	const { select, subscribe, useDispatch, useSelect } = wp.data;
	const { __ } = wp.i18n;
	// The sidebar moved from wp.editPost to wp.editor in WordPress 6.6.
	const { PluginSidebar, PluginSidebarMoreMenuItem } = wp.editor.PluginSidebar ? wp.editor : wp.editPost;

	const NAME = 'birchseek';

	const icon = el(
		'svg',
		{ xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', width: 24, height: 24, 'aria-hidden': true },
		el( 'path', {
			d: 'M10.5 4a6.5 6.5 0 1 0 3.9 11.7l4 4 1.1-1.1-4-4A6.5 6.5 0 0 0 10.5 4Zm0 1.5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm-.7 7.3L7.4 10.4l1-1 1.4 1.4 2.9-2.9 1 1Z',
		} )
	);

	function Sidebar() {
		const { editPost } = useDispatch( 'core/editor' );
		const [ html, setHtml ] = useState( () => select( 'core/editor' ).getEditedPostContent() );

		// The content is made from the blocks at each call, so it is not read on each key.
		useEffect( () => subscribe( whenIdle( () => setHtml( select( 'core/editor' ).getEditedPostContent() ) ) ), [] );

		const post = useSelect( ( get ) => {
			const editor = get( 'core/editor' );
			const saved = editor.getCurrentPost();
			return {
				title: editor.getEditedPostAttribute( 'title' ) || '',
				meta: editor.getEditedPostAttribute( 'meta' ),
				link: saved.link,
				status: saved.status,
				savedAt: saved.modified,
			};
		}, [] );

		return el( Panel, {
			post: {
				title: post.title,
				html,
				meta: post.meta || {},
				savedUrl: savedUrl( post ),
				savedAt: post.savedAt,
			},
			setMeta: ( key, value ) => editPost( { meta: { [ key ]: value } } ),
		} );
	}

	/** The address of the saved post. A post that was never saved has none. */
	function savedUrl( { link, status } ) {
		if ( ! link || status === 'auto-draft' ) {
			return '';
		}
		return status === 'publish' ? link : wp.url.addQueryArgs( link, { preview: 'true' } );
	}

	wp.plugins.registerPlugin( NAME, {
		icon,
		render: () =>
			el(
				Fragment,
				null,
				el( PluginSidebarMoreMenuItem, { target: NAME, icon }, 'BirchSeek' ),
				el( PluginSidebar, { name: NAME, icon, title: __( 'BirchSeek checks', 'birchseek' ) }, el( Sidebar ) )
			),
	} );
} )( window.wp, window.birchseekPanel );
