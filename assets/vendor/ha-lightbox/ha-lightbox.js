/*!
 * Happy Addons lightbox - GPL-2.0-or-later
 * A small, dependency-free (jQuery only) lightbox that keeps the "$.fn.magnificPopup"
 * API subset used by Happy Addons and Happy Addons Pro (image, iframe, inline and ajax
 * types, galleries, mainClass, removalDelay, disableOn, callbacks) and the "mfp-*" class names.
 */
( function ( $ ) {
	'use strict';

	var current = null;

	function getSrc( $el ) {
		return $el.attr( 'data-mfp-src' ) || $el.attr( 'href' ) || '';
	}

	function iframeSrc( url ) {
		var m;
		if ( ( m = url.match( /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]+)/i ) ) ) {
			return 'https://www.youtube.com/embed/' + m[ 1 ] + '?autoplay=1';
		}
		if ( ( m = url.match( /vimeo\.com\/(?:video\/)?(\d+)/i ) ) ) {
			return 'https://player.vimeo.com/video/' + m[ 1 ] + '?autoplay=1';
		}
		return url;
	}

	function isSafeUrl( url ) {
		return /^(https?:|\/|\.|#|[^:]*$)/i.test( String( url ).trim() );
	}

	function Popup( opts, items, index ) {
		this.st = opts;
		this.items = items;
		this.index = index;
		this.currItem = null;
		this.content = null;
		this.isOpen = false;
	}

	Popup.prototype = {
		call: function ( name ) {
			var cb = this.st.callbacks && this.st.callbacks[ name ];
			if ( typeof cb === 'function' ) {
				cb.apply( this, Array.prototype.slice.call( arguments, 1 ) );
			}
		},

		open: function () {
			var self = this, st = this.st;
			this.call( 'beforeOpen' );

			this.$bg = $( '<div class="mfp-bg"></div>' );
			this.$wrap = $( '<div class="mfp-wrap mfp-close-btn-in mfp-auto-cursor" tabindex="-1" role="dialog" aria-modal="true"></div>' );
			this.$container = $( '<div class="mfp-container"></div>' ).appendTo( this.$wrap );
			this.$content = $( '<div class="mfp-content"></div>' );
			this.$container.append( $( '<div class="mfp-content-holder"></div>' ).append( this.$content ) );

			this.$close = $( '<button type="button" class="mfp-close" aria-label="Close">&times;</button>' );
			this.$content.parent().append( this.$close );

			if ( st.mainClass ) {
				this.$bg.addClass( st.mainClass );
				this.$wrap.addClass( st.mainClass );
			}

			if ( st.gallery && st.gallery.enabled && this.items.length > 1 ) {
				this.$prev = $( '<button type="button" class="mfp-arrow mfp-arrow-left" aria-label="Previous"></button>' );
				this.$next = $( '<button type="button" class="mfp-arrow mfp-arrow-right" aria-label="Next"></button>' );
				this.$container.append( this.$prev, this.$next );
				this.$prev.on( 'click', function ( e ) { e.stopPropagation(); self.go( -1 ); } );
				this.$next.on( 'click', function ( e ) { e.stopPropagation(); self.go( 1 ); } );
			}

			this.$container.on( 'click', function ( e ) {
				if ( $( e.target ).is( '.mfp-container, .mfp-content-holder, .mfp-close, .mfp-iframe-scaler' ) ) {
					self.close();
				}
			} );
			this.$close.on( 'click', function () { self.close(); } );

			this.keyHandler = function ( e ) {
				if ( 27 === e.which ) { self.close(); }
				else if ( 37 === e.which && self.$prev ) { self.go( -1 ); }
				else if ( 39 === e.which && self.$next ) { self.go( 1 ); }
			};
			$( document ).on( 'keydown.hamfp', this.keyHandler );

			this.$html = $( 'html' );
			if ( st.fixedContentPos !== false ) {
				this.$html.addClass( 'mfp-helper' );
			}

			$( 'body' ).append( this.$bg, this.$wrap );
			this.lastFocus = document.activeElement;
			this.isOpen = true;
			this.show( this.index );

			// Let the browser paint once, so that the CSS transition runs.
			window.requestAnimationFrame( function () {
				self.$bg.addClass( 'mfp-ready' );
				self.$wrap.addClass( 'mfp-ready' ).trigger( 'focus' );
			} );
			this.call( 'open' );
		},

		go: function ( dir ) {
			this.show( ( this.index + dir + this.items.length ) % this.items.length );
		},

		show: function ( index ) {
			var self = this, $el = this.items[ index ], type = this.st.type, src = getSrc( $el ), title;
			this.index = index;
			this.currItem = { el: $el, src: src, type: type, index: index };
			this.$content.empty().off();
			this.$container.removeClass( 'mfp-image-holder mfp-iframe-holder mfp-ajax-holder mfp-inline-holder' );
			this.content = null;
			this.call( 'beforeChange' );

			if ( 'image' === type ) {
				this.$container.addClass( 'mfp-image-holder' );
				var $img = $( '<img class="mfp-img" alt="">' ), $fig = $( '<figure></figure>' );
				$fig.append( $img );
				title = this.st.image && typeof this.st.image.titleSrc === 'function' ? this.st.image.titleSrc( this.currItem ) : '';
				var $bar = $( '<figcaption><div class="mfp-bottom-bar"><div class="mfp-title"></div><div class="mfp-counter"></div></div></figcaption>' );
				// titleSrc callers return escaped HTML (same contract as Magnific Popup).
				$bar.find( '.mfp-title' ).html( title || '' );
				if ( this.items.length > 1 && this.st.gallery && this.st.gallery.enabled ) {
					$bar.find( '.mfp-counter' ).text( ( index + 1 ) + ' / ' + this.items.length );
				}
				$fig.append( $bar );
				this.$content.append( $fig );
				if ( isSafeUrl( src ) ) {
					$img.attr( 'src', src );
				}
				this.preload( index );
			} else if ( 'iframe' === type ) {
				this.$container.addClass( 'mfp-iframe-holder' );
				var $scaler = $( '<div class="mfp-iframe-scaler"></div>' ), $frame = $( '<iframe class="mfp-iframe" frameborder="0" allowfullscreen allow="autoplay; fullscreen"></iframe>' );
				if ( isSafeUrl( src ) ) {
					$frame.attr( 'src', iframeSrc( src ) );
				}
				this.$content.append( $scaler.append( $frame ) );
			} else if ( 'ajax' === type ) {
				this.$container.addClass( 'mfp-ajax-holder' );
				this.$content.append( '<div class="mfp-preloader">Loading...</div>' );
				var ajax = this.st.ajax || {};
				$.ajax( $.extend( { url: src }, ajax.settings || {} ) ).done( function ( data ) {
					if ( ! self.isOpen || self.currItem.src !== src ) { return; }
					var $data = $( '<div class="mfp-ajax-content"></div>' ).append( $.parseHTML( data, document, true ) || [] );
					self.$content.empty().append( $data );
					self.content = $data.children().first().length ? $data.children().first() : $data;
					self.call( 'ajaxContentAdded' );
				} ).fail( function () {
					if ( self.isOpen ) {
						self.$content.empty().append( $( '<div class="mfp-preloader"></div>' ).text( ajax.tError || 'The content could not be loaded.' ) );
					}
				} );
			} else {
				this.$container.addClass( 'mfp-inline-holder' );
				var $src = src.charAt( 0 ) === '#' ? $( src ) : $();
				this.content = $src.clone( true ).show();
				this.$content.append( this.content );
			}

			if ( this.$prev ) {
				this.$prev.add( this.$next ).toggle( this.items.length > 1 );
			}
			this.call( 'change' );
		},

		preload: function ( index ) {
			var pre = this.st.gallery && this.st.gallery.preload ? this.st.gallery.preload : [ 0, 2 ],
				n = this.items.length, i, img;
			for ( i = -pre[ 0 ]; i <= pre[ 1 ]; i++ ) {
				if ( 0 === i ) { continue; }
				var src = getSrc( this.items[ ( ( index + i ) % n + n ) % n ] );
				if ( src && isSafeUrl( src ) ) {
					img = new Image();
					img.src = src;
				}
			}
		},

		close: function () {
			if ( ! this.isOpen ) { return; }
			var self = this, delay = parseInt( this.st.removalDelay, 10 ) || 0;
			this.isOpen = false;
			$( document ).off( 'keydown.hamfp', this.keyHandler );
			this.$bg.removeClass( 'mfp-ready' ).addClass( 'mfp-removing' );
			this.$wrap.removeClass( 'mfp-ready' ).addClass( 'mfp-removing' );
			setTimeout( function () {
				self.$bg.remove();
				self.$wrap.remove();
				self.$html.removeClass( 'mfp-helper' );
				if ( self.lastFocus && self.lastFocus.focus ) { self.lastFocus.focus(); }
				self.call( 'close' );
				if ( current === self ) { current = null; }
			}, delay );
		}
	};

	$.fn.magnificPopup = function ( options ) {
		if ( 'string' === typeof options ) {
			if ( 'close' === options && current ) { current.close(); }
			return this;
		}

		var opts = $.extend( true, { type: 'inline', gallery: { enabled: false } }, options ),
			$set = this;

		function launch( $trigger, e ) {
			var dis = opts.disableOn;
			if ( 'function' === typeof dis ? ! dis() : ( 'number' === typeof dis && $( window ).width() < dis ) ) {
				return;
			}
			if ( e ) { e.preventDefault(); }
			if ( current ) { current.close(); }

			var items = opts.gallery.enabled ? $set.toArray().map( function ( n ) { return $( n ); } ) : [ $trigger ],
				index = 0;
			items.forEach( function ( $i, k ) { if ( $i[ 0 ] === $trigger[ 0 ] ) { index = k; } } );
			current = new Popup( opts, items, index );
			current.open();
		}

		if ( opts.delegate ) {
			return this.on( 'click.hamfp', opts.delegate, function ( e ) { launch( $( this ), e ); } );
		}
		return this.each( function () {
			$( this ).off( 'click.hamfp' ).on( 'click.hamfp', function ( e ) { launch( $( this ), e ); } );
		} );
	};

	$.magnificPopup = {
		instance: null,
		close: function () { if ( current ) { current.close(); } }
	};
}( window.jQuery ) );
