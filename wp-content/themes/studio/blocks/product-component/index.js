( function ( wp ) {
	const el = wp.element.createElement;
	const name = 'studio/product-component';
	const label = ( key ) => key.replace( /-/g, ' ' ).replace( /^./, ( c ) => c.toUpperCase() );

	wp.blocks.registerBlockType( name, {
		edit( { attributes, setAttributes } ) {
			const components = wp.blocks.getBlockType( name ).attributes.component.enum;
			return el( 'div', wp.blockEditor.useBlockProps(),
				el( wp.blockEditor.InspectorControls, {},
					el( wp.components.PanelBody, { title: 'WordPress Studio component' },
						el( wp.components.SelectControl, {
							label: 'Component', value: attributes.component,
							options: components.map( ( value ) => ( { value, label: label( value ) } ) ),
							onChange: ( component ) => setAttributes( { component, metadata: { name: label( component ) } } ),
						} )
					)
				),
				el( wp.serverSideRender, { block: name, attributes } )
			);
		},
		save: () => null,
	} );
} )( window.wp );
