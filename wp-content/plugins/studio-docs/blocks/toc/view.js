/**
 * Table of contents: marks the heading in view with aria-current="location".
 */
( () => {
	for ( const list of document.querySelectorAll( '.wp-block-studio-docs-toc .studio-docs-toc__list' ) ) {
		const items = [];
		for ( const link of list.querySelectorAll( 'a[href^="#"]' ) ) {
			const id = decodeURIComponent( link.hash.slice( 1 ) );
			const heading = id ? document.getElementById( id ) : null;
			if ( heading ) {
				items.push( { heading, link } );
			}
		}
		if ( ! items.length ) {
			continue;
		}
		// Use the same clearance as a native heading jump, including the sticky header and admin bar.
		const headingOffset = () => parseFloat( getComputedStyle( document.documentElement ).scrollPaddingTop ) + 1;
		let offset = headingOffset();
		let current = null;
		let queued = false;
		const update = () => {
			const visible = items.filter( ( { heading } ) => heading.getClientRects().length > 0 );
			const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
			let active = null;
			if ( atEnd ) {
				active = visible.at( -1 ) ?? null;
			} else {
				active = visible[ 0 ] ?? null;
				for ( const item of visible ) {
					if ( item.heading.getBoundingClientRect().top <= offset ) {
						active = item;
					}
				}
			}
			const link = active?.link ?? null;
			if ( link !== current ) {
				current?.removeAttribute( 'aria-current' );
				link?.setAttribute( 'aria-current', 'location' );
				current = link;
				// Follow the article inside the rail without scrolling the page or its mobile disclosure.
				if ( link && list.scrollHeight > list.clientHeight && ! list.matches( ':focus-within' ) ) {
					const bounds = list.getBoundingClientRect();
					const activeBox = link.getBoundingClientRect();
					if ( activeBox.top < bounds.top || activeBox.bottom > bounds.bottom - 16 ) {
						list.scrollTop += activeBox.top - bounds.top - ( bounds.height - activeBox.height ) / 2;
					}
				}
			}
		};
		window.addEventListener( 'resize', () => {
			offset = headingOffset();
			update();
		} );
		const observer = new IntersectionObserver( update );
		for ( const { heading } of items ) {
			observer.observe( heading );
		}
		window.addEventListener( 'scroll', () => {
			if ( queued ) {
				return;
			}
			queued = true;
			requestAnimationFrame( () => {
				queued = false;
				update();
			} );
		} );
		update();
	}
} )();
