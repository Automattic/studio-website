/**
 * Theme toggle: flips the root element's `data-theme` and stores the choice under `studio-theme`, the
 * key the script in the head reads before the first paint. Other open tabs follow.
 */
( () => {
	'use strict';

	const KEY = 'studio-theme';
	const root = document.documentElement;
	const buttons = document.querySelectorAll( '[data-docs-theme-toggle]' );
	if ( ! buttons.length ) {
		return;
	}

	const sync = () => {
		const dark = 'dark' === root.dataset.theme;
		buttons.forEach( ( button ) => button.setAttribute( 'aria-label', dark ? button.dataset.labelLight : button.dataset.labelDark ) );
	};

	buttons.forEach( ( button ) =>
		button.addEventListener( 'click', () => {
			const next = 'dark' === root.dataset.theme ? 'light' : 'dark';
			root.dataset.theme = next;
			try {
				localStorage.setItem( KEY, next );
			} catch {}
			sync();
		} )
	);

	addEventListener( 'storage', ( event ) => {
		if ( KEY === event.key && ( 'light' === event.newValue || 'dark' === event.newValue ) ) {
			root.dataset.theme = event.newValue;
			sync();
		}
	} );

	sync();
} )();
