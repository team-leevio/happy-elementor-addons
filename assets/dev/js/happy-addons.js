; function haObserveTarget ( target, callback, options = {} ) {
	const observer = new IntersectionObserver( ( entries, observer ) => {
		entries.forEach( entry => {
			if ( entry.isIntersecting ) {
				callback( entry );
			}
		} );
	}, options );

	observer.observe( target );
}
( function ( $ ) {
	'use strict';

	var $window = $( window );

	// Element ids are not sanitized by Elementor; strip them before use in selectors and globals.
	function haSafeId ( id ) {
		return String( id === undefined || id === null ? '' : id ).replace( /[^a-zA-Z0-9_-]/g, '' );
	}

	$.fn.getHappySettings = function () {
		return this.data( 'happy-settings' );
	};

	/**
	 * Chart widgets are built against the Chart.js 4 API. Bail out when another
	 * plugin has registered the "chart-js" handle with an older library instead
	 * of letting every chart fail with a cryptic error.
	 */
	function haIsChartJsCompatible () {
		if ( typeof Chart === 'undefined' ) {
			console.error( 'Happy Addons: Chart.js is not loaded. Make sure the chart-js script is enqueued.' );
			return false;
		}

		var major = parseInt( Chart.version, 10 );

		if ( major !== 4 ) {
			console.error( 'Happy Addons: Chart.js v4 is required, but v' + Chart.version + ' is loaded. Update Happy Addons and Happy Addons Pro to matching versions.' );
			return false;
		}

		return true;
	}

	function debounce ( func, wait, immediate ) {
		var timeout;
		return function () {
			var context = this, args = arguments;
			var later = function () {
				timeout = null;
				if ( !immediate ) func.apply( context, args );
			};
			var callNow = immediate && !timeout;
			clearTimeout( timeout );
			timeout = setTimeout( later, wait );
			if ( callNow ) func.apply( context, args );
		};
	}

	function initFilterNav ( $scope, filterFn ) {
		var $filterNav = $scope.find( '.hajs-filter' ),
			defaultFilter = $filterNav.data( 'default-filter' );

		if ( $filterNav.length ) {
			$filterNav.on( 'click.onFilterNav', 'button', function ( event ) {
				event.stopPropagation();

				var $current = $( this );
				$current
					.addClass( 'ha-filter__item--active' )
					.siblings()
					.removeClass( 'ha-filter__item--active' );
				filterFn( $current.data( 'filter' ) );
			} );

			$filterNav.find( '[data-filter="' + defaultFilter + '"]' ).click();
		}
	}

	/**
	 * Initialize magnific lighbox gallery
	 *
	 * @param {$element, selector, isEnabled, key} settings
	 */
	function initPopupGallery ( settings ) {
		settings.$element.on( 'click', settings.selector, function ( event ) {
			event.preventDefault();
		} );

		if ( !$.fn.magnificPopup ) {
			return;
		}

		if ( !settings.isEnabled ) {
			$.magnificPopup.close();
			return;
		}

		var windowWidth = $( window ).width(),
			mobileWidth = elementorFrontendConfig.breakpoints.md,
			tabletWidth = elementorFrontendConfig.breakpoints.lg;

		settings.$element.find( settings.selector ).magnificPopup( {
			key: settings.key,
			type: 'image',
			image: {
				titleSrc: function ( item ) {
					var title = item.el.attr( 'title' ) ? item.el.attr( 'title' ) : item.el.find( 'img' ).attr( 'alt' );

					// Magnific Popup inserts the title as HTML, the media title and alt are plain text.
					return $( '<div>' ).text( title || '' ).html();
				}
			},
			gallery: {
				enabled: true,
				preload: [ 1, 2 ]
			},
			zoom: {
				enabled: true,
				duration: 300,
				easing: 'ease-in-out',
				opener: function ( openerElement ) {
					return openerElement.is( 'img' ) ? openerElement : openerElement.find( 'img' );
				}
			},
			disableOn: function () {
				if ( settings.disableOnMobile && windowWidth < mobileWidth ) {
					return false;
				}

				if ( settings.disableOnTablet && windowWidth >= mobileWidth && windowWidth < tabletWidth ) {
					return false;
				}

				return true;
			}
		} );
	}

	var HandleImageCompare = function ( $scope ) {
		var $item = $scope.find( '.hajs-image-comparison' ),
			settings = $item.getHappySettings(),
			fieldMap = {
				on_hover: 'move_slider_on_hover',
				on_swipe: 'move_with_handle_only',
				on_click: 'click_to_move'
			};

		settings[ fieldMap[ settings.move_handle || 'on_swipe' ] ] = true;
		delete settings.move_handle;

		$item.imagesLoaded().done( function () {
			$item.twentytwenty( settings );

			var t = setTimeout( function () {
				$window.trigger( 'resize.twentytwenty' );
				clearTimeout( t );
			}, 400 );
		} );
	};

	// Trigger change for nested widgets
	function triggerChange(el) {
		$window.trigger('ha:nested:change', [ el ]);
	}
	$(document).on(
		'click',
		'.e-n-tab-title, .e-n-accordion-item-title',
		function () {
			triggerChange(this);
		}
	);

	function observeNested() {
		var observer = new MutationObserver(function (mutations) {
			mutations.forEach(function (mutation) {
				if (
					mutation.type === 'attributes' &&
					(mutation.attributeName === 'class' ||
						mutation.attributeName === 'aria-expanded')
				) {
					triggerChange(mutation.target);
				}
			});
		});

		document.querySelectorAll(
			'.e-n-tabs, .e-n-accordion'
		).forEach(function (el) {
			observer.observe(el, {
				attributes: true,
				subtree: true
			});
		});
	};

	$window.on( 'elementor/frontend/init', function () {
		// Call the handlers for the justified widget
		observeNested();

		var ModuleHandler = elementorModules.frontend.handlers.Base;

		var SliderBase = ModuleHandler.extend( {
			bindEvents: function () {
				this.removeArrows();
				this.run();
			},

			removeArrows: function () {
				var _this = this;

				this.elements.$container.on( 'init', function () {
					_this.elements.$container.siblings().hide();
				} );
			},

			getDefaultSettings: function () {
				return {
					autoplay: true,
					arrows: false,
					checkVisible: false,
					container: '.hajs-slick',
					dots: false,
					infinite: true,
					rows: 0,
					slidesToShow: 1,
					prevArrow: $( '<div />' ).append( this.findElement( '.slick-prev' ).clone().show() ).html(),
					nextArrow: $( '<div />' ).append( this.findElement( '.slick-next' ).clone().show() ).html()
				};
			},

			getDefaultElements: function () {
				return {
					$container: this.findElement( this.getSettings( 'container' ) )
				};
			},

			onElementChange: debounce( function () {
				this.elements.$container.slick( 'unslick' );
				this.run();
			}, 200 ),

			getSlickSettings: function () {
				var $rtl = ( $( 'html[dir="rtl"]' ).length == 1 || $( 'body' ).hasClass( 'rtl' ) );
				if ( 'yes' == this.getElementSettings( 'vertical' ) ) {
					$rtl = false; // for vertical direction rtl is off
				}

				// Determine if the widget has the 'ha-slider' class
				var isHaSlider = this.$element.hasClass( 'ha-slider' );

				// Generate the settings object
				var settings = {
					fade: isHaSlider
						? this.getElementSettings( 'slides_transition' ) === 'fade'
						: this.getElementSettings( 'slides_transition' ) === 'fade' &&
						parseInt( this.getElementSettings( 'slides_to_show' ) ) === 1,
					infinite: !!this.getElementSettings( 'loop' ),
					autoplay: !!this.getElementSettings( 'autoplay' ),
					autoplaySpeed: this.getElementSettings( 'autoplay_speed' ),
					speed: this.getElementSettings( 'animation_speed' ),
					centerMode: !!this.getElementSettings( 'center' ),
					vertical: !!this.getElementSettings( 'vertical' ),
					// slidesToScroll: 1,
					rtl: $rtl,
				};

				switch ( this.getElementSettings( 'navigation' ) ) {
					case 'arrow':
						settings.arrows = true;
						break;
					case 'dots':
						settings.dots = true;
						break;
					case 'both':
						settings.arrows = true;
						settings.dots = true;
						break;
				}

				var slides_to_scroll = !!this.getElementSettings( 'slides_to_scroll' );
				settings.slidesToShow = parseInt( this.getElementSettings( 'slides_to_show' ) ) || 1;
				settings.slidesToScroll = slides_to_scroll ? ( parseInt( this.getElementSettings( 'slides_to_show' ) ) || 1 ) : 1;
				settings.responsive = [
					{
						breakpoint: elementorFrontend.config.breakpoints.lg,
						settings: {
							slidesToShow: ( parseInt( this.getElementSettings( 'slides_to_show_tablet' ) ) || settings.slidesToShow ),
							slidesToScroll: slides_to_scroll ? ( parseInt( this.getElementSettings( 'slides_to_show_tablet' ) ) || settings.slidesToShow ) : 1,
						}
					},
					{
						breakpoint: elementorFrontend.config.breakpoints.md,
						settings: {
							slidesToShow: ( parseInt( this.getElementSettings( 'slides_to_show_mobile' ) ) || parseInt( this.getElementSettings( 'slides_to_show_tablet' ) ) ) || settings.slidesToShow,
							slidesToScroll: slides_to_scroll ? ( ( parseInt( this.getElementSettings( 'slides_to_show_mobile' ) ) || parseInt( this.getElementSettings( 'slides_to_show_tablet' ) ) ) || settings.slidesToShow ) : 1,
						}
					}
				];

				return $.extend( {}, this.getSettings(), settings );
			},

			run: function () {
				// Security: ignore any user-supplied data-slick attribute; options come only from widget settings.
				this.elements.$container.removeAttr( 'data-slick' ).removeData( 'slick' );
				this.elements.$container.slick( this.getSlickSettings() );
			}
		} );

		var NumberHandler = function ( $scope ) {
			haObserveTarget( $scope[ 0 ], function () {
				var $number = $scope.find( '.ha-number-text' );
				$number.numerator( $number.data( 'animation' ) );
			} );
		};

		var SkillHandler = function ( $scope ) {
			haObserveTarget( $scope[ 0 ], function () {
				$scope.find( '.ha-skill-level' ).each( function () {
					var $current = $( this ),
						$lt = $current.find( '.ha-skill-level-text' ),
						lv = $current.data( 'level' );

					$current.animate( {
						width: lv + '%'
					}, 500 );
					$lt.numerator( {
						toValue: lv + '%',
						duration: 1300,
						onStep: function () {
							$lt.append( '%' );
						}
					} );
				} );
			} );
		};

		var ImageGrid = ModuleHandler.extend( {
			onInit: function () {
				ModuleHandler.prototype.onInit.apply( this, arguments );
				this.run();
				this.runFilter();

				$window.on( 'resize', debounce( this.run.bind( this ), 100 ) );
				// Trigger layout on nested change
				$window.on('ha:nested:change', debounce(this.run.bind(this), 100));
			},

			getLayoutMode: function () {
				var layout = this.getElementSettings( 'layout' );
				return ( layout === 'even' ? 'masonry' : layout );
			},

			getDefaultSettings: function () {
				return {
					itemSelector: '.ha-image-grid__item',
					percentPosition: true,
					layoutMode: this.getLayoutMode(),
				};
			},

			getDefaultElements: function () {
				return {
					$container: this.findElement( '.hajs-isotope' )
				};
			},

			getLightBoxSettings: function () {
				return {
					key: 'imagegrid',
					$element: this.$element,
					selector: '.ha-js-lightbox',
					isEnabled: !!this.getElementSettings( 'enable_popup' ),
					disableOnTablet: !!this.getElementSettings( 'disable_lightbox_on_tablet' ),
					disableOnMobile: !!this.getElementSettings( 'disable_lightbox_on_mobile' )
				};
			},

			runFilter: function () {
				var self = this,
					lbSettings = this.getLightBoxSettings();

				initFilterNav( this.$element, function ( filter ) {
					self.elements.$container.isotope( {
						filter: filter
					} );

					if ( filter !== '*' ) {
						lbSettings.selector = filter;
					}

					initPopupGallery( lbSettings );
				} );
			},

			onElementChange: function ( changedProp ) {
				if ( [ 'layout', 'image_height', 'columns', 'image_margin', 'enable_popup' ].indexOf( changedProp ) !== -1 ) {
					this.run();
				}
			},

			run: function () {
				var self = this;

				self.elements
					.$container
					.isotope( self.getDefaultSettings() )
					.imagesLoaded().progress( function () {
						self.elements.$container.isotope( 'layout' );
					} );

				initPopupGallery( self.getLightBoxSettings() );
			}
		} );

		// The Justified Gallery library builds captions by concatenating the image alt or
		// title into HTML. It keeps a caption that already exists, so add it as text first.
		function addSafeCaptions ( $container ) {
			$container.children( '.ha-justified-grid__item' ).each( function () {
				var $item = $( this ),
					text = $item.find( '> img' ).attr( 'alt' ) || $item.attr( 'title' );

				if ( !text || $item.children( '.caption' ).length ) {
					return;
				}

				// Mark it the same way the library marks the captions it creates.
				$( '<div class="caption"></div>' ).text( text ).appendTo( $item );
				$item.data( 'jg.createdCaption', true );
			} );
		}

		var JustifiedGrid = ModuleHandler.extend( {
			onInit: function () {
				ModuleHandler.prototype.onInit.apply( this, arguments );
				this.run();
				this.runFilter();

				$window.on( 'resize', debounce( this.run.bind( this ), 100 ) );
				// Trigger layout on nested change
				$window.on('ha:nested:change', debounce(this.run.bind(this), 100));
			},

			getDefaultSettings: function () {
				var $defaultSettings = {
					rowHeight: +this.getElementSettings( 'row_height.size' ) || 150,
					lastRow: this.getElementSettings( 'last_row' ),
					margins: +this.getElementSettings( 'margins.size' ),
					captions: !!this.getElementSettings( 'show_caption' )
				};

				var $maxRowHeight = {};
				if ( 'yes' == this.getElementSettings( 'max_row_height' ) ) {
					$maxRowHeight = {
						maxRowHeight: +this.getElementSettings( 'row_height.size' ) || 150,
					};
				}

				return $.extend( $defaultSettings, $maxRowHeight );
			},

			getDefaultElements: function () {
				return {
					$container: this.findElement( '.hajs-justified-grid' )
				};
			},

			getLightBoxSettings: function () {
				return {
					key: 'justifiedgallery',
					$element: this.$element,
					selector: '.ha-js-lightbox',
					isEnabled: !!this.getElementSettings( 'enable_popup' ),
					disableOnTablet: !!this.getElementSettings( 'disable_lightbox_on_tablet' ),
					disableOnMobile: !!this.getElementSettings( 'disable_lightbox_on_mobile' )
				};
			},

			runFilter: function () {
				var self = this,
					lbSettings = this.getLightBoxSettings(),
					settings = {
						lastRow: this.getElementSettings( 'last_row' )
					};

				initFilterNav( self.$element, function ( filter ) {
					if ( filter !== '*' ) {
						settings.lastRow = 'nojustify';
						lbSettings.selector = filter;
					}

					settings.filter = filter;
					self.elements.$container.justifiedGallery( settings );

					initPopupGallery( lbSettings );
				} );
			},

			onElementChange: function ( changedProp ) {
				if ( [ 'row_height', 'max_row_height', 'last_row', 'margins', 'show_caption', 'enable_popup' ].indexOf( changedProp ) !== -1 ) {
					this.run();
				}
			},

			run: function () {
				var settings = this.getDefaultSettings();

				if ( settings.captions ) {
					addSafeCaptions( this.elements.$container );
				}

				this.elements
					.$container
					.justifiedGallery( settings );

				initPopupGallery( this.getLightBoxSettings() );
			}
		} );

		// NewsTicker
		var NewsTicker = ModuleHandler.extend( {

			onInit: function () {
				ModuleHandler.prototype.onInit.apply( this, arguments );
				this.wrapper = this.$element.find( '.ha-news-ticker-wrapper' );
				this.run();
			},
			onElementChange: function ( changed_prop ) {
				if ( changed_prop === 'item_space' || changed_prop === 'title_typography_font_size' ) {
					this.run();
				}
			},
			run: function () {
				if ( 0 == this.wrapper.length ) {
					return;
				}
				var wrapper_height = this.wrapper.innerHeight(),
					wrapper_width = this.wrapper.innerWidth(),
					container = this.wrapper.find( '.ha-news-ticker-container' ),
					single_item = container.find( '.ha-news-ticker-item' ),
					scroll_direction = this.wrapper.data( 'scroll-direction' ),
					scroll = "scroll" + scroll_direction + parseInt( wrapper_height ) + parseInt( wrapper_width ),
					duration = this.wrapper.data( 'duration' ),
					direction = 'normal',
					all_title_width = 10;

				var start = { 'transform': 'translateX(0' + wrapper_width + 'px)' },
					end = { 'transform': 'translateX(-101%)' };
				if ( 'right' === scroll_direction ) {
					direction = 'reverse';
				}
				single_item.each( function () {
					all_title_width += $( this ).outerWidth( true );
				} );
				container.css( { 'width': all_title_width, 'display': 'flex' } );
				$.keyframe.define( [ {
					name: scroll,
					'0%': start,
					'100%': end,
				} ] );
				container.playKeyframe( {
					name: scroll,
					duration: duration.toString() + "ms",
					timingFunction: 'linear',
					delay: '0s',
					iterationCount: 'infinite',
					direction: direction,
					fillMode: 'none',
					complete: function () {
					}
				} );
			}
		} );

		// Fun factor
		var FunFactor = function ( $scope ) {
			haObserveTarget( $scope[ 0 ], function () {
				var $fun_factor = $scope.find( '.ha-fun-factor__content-number' );
				$fun_factor.numerator( $fun_factor.data( 'animation' ) );
			} );
		};

		var BarChart = function ( $scope ) {
			haObserveTarget( $scope[ 0 ], function () {
				var $container = $scope.find( '.ha-bar-chart-container' ),
					$chart_canvas = $scope.find( '#ha-bar-chart' ),
					settings = $container.data( 'settings' );

				if ( $container.length && $chart_canvas.length ) {
					if ( ! haIsChartJsCompatible() ) {
						return;
					}

					// Chart.js throws if the canvas still holds a chart.
					var chart = Chart.getChart && Chart.getChart( $chart_canvas[ 0 ] );
					if ( chart ) {
						chart.destroy();
					}

					new Chart( $chart_canvas[ 0 ], settings );
				}
			} );
		};

		//twitter Feed
		var TwitterFeed = function ( $scope ) {
			var button = $scope.find( '.ha-twitter-load-more' );
			var twitter_wrap = $scope.find( '.ha-tweet-items' );
			button.on( "click", function ( e ) {
				e.preventDefault();
				var $self = $( this ),
					widget_id = haSafeId( $scope.data( "id" ) ),
					total = $self.data( "total" ),
					items = $scope.find( '.ha-tweet-item' ).length;
				$.ajax( {
					url: HappyLocalize.ajax_url,
					type: 'POST',
					data: {
						action: "ha_twitter_feed_action",
						security: HappyLocalize.nonce,
						widget_id: widget_id,
						post_id: $self.data( "post-id" ),
						loaded_item: items,
					},
					success: function ( response ) {
						if ( total > items ) {
							$( response ).appendTo( twitter_wrap );
						} else {
							$self.text( 'All Loaded' ).addClass( 'loaded' );
							setTimeout( function () {
								$self.css( { "display": "none" } );
							}, 800 );
						}
					},
					error: function ( error ) { }
				} );
			} );
		};

		//PostTab
		var PostTab = ModuleHandler.extend( {

			onInit: function () {
				ModuleHandler.prototype.onInit.apply( this, arguments );
				this.wrapper = this.$element.find( '.ha-post-tab' );
				this.run();
			},
			run: function () {
				var filter_wrap = this.wrapper.find( '.ha-post-tab-filter' ),
					filter = filter_wrap.find( 'li' ),
					event = this.wrapper.data( 'event' ),
					widget_id = haSafeId( this.$element.data( 'id' ) ),
					post_id = this.wrapper.data( 'post-id' );

				filter.on( event, debounce( function ( e ) {
					e.preventDefault();

					var $self = $( this ),
						term_id = $self.data( "term" ),
						$wrapper = $self.closest( ".ha-post-tab" ),
						content = $wrapper.find( '.ha-post-tab-content' ),
						loading = content.find( '.ha-post-tab-loading' ),
						tab_item = content.find( '.ha-post-tab-item-wrapper' ),
						$content_exist = false;

					if ( 0 === loading.length ) {
						filter.removeClass( 'active' );
						tab_item.removeClass( 'active' );
						$self.addClass( 'active' );

						tab_item.each( function () {
							var $self = $( this ),
								$content_id = $self.data( "term" );
							if ( term_id === $content_id ) {
								$self.addClass( 'active' );
								$content_exist = true;
							}
						} );

						if ( false === $content_exist ) {
							$.ajax( {
								url: HappyLocalize.ajax_url,
								type: 'POST',
								data: {
									action: "ha_post_tab_action",
									security: HappyLocalize.nonce,
									widget_id: widget_id,
									post_id: post_id,
									term_id: term_id,
								},
								beforeSend: function () {
									content.append( '<span class="ha-post-tab-loading"><i class="eicon-spinner eicon-animation-spin"></i></span>' );
								},
								success: function ( response ) {
									content.find( '.ha-post-tab-loading' ).remove();
									content.append( response );
								},
								error: function ( error ) {
								}
							} );

						}
					}

				}, 200 ) );
			}
		} );


		var DataTable = function ( $scope ) {
			var columnTH = $scope.find( '.ha-table__head-column-cell' );
			var rowTR = $scope.find( '.ha-table__body-row' );

			// Step 1: Handle rowspan by inserting placeholder cells ("nullval")
			rowTR.each( function ( i, tr ) {
				var cells = $( tr ).find( '.ha-table__body-row-cell' );

				cells.each( function ( index, cell ) {
					var $cell = $( cell );
					var rowspan = parseInt( $cell.attr( "rowspan" ), 10 );

					if ( rowspan > 1 ) {
						for ( var j = i + 1; j < i + rowspan && j < rowTR.length; j++ ) {
							var targetRow = $( rowTR ).eq( j );
							var targetCell = targetRow.children().eq( index );

							$( '<td class="ha-table__body-row-cell test">nullval</td>' )
								.insertBefore( targetCell );
						}
					}
				} );
			} );

			// Step 2: Add header labels or remove placeholder cells
			rowTR.each( function ( i, tr ) {
				var cells = $( tr ).find( '.ha-table__body-row-cell' );

				cells.each( function ( index, cell ) {
					var $cell = $( cell );
					var cellContent = $cell.html();

					if ( cellContent.indexOf( "nullval" ) === -1 ) {
						// Clone the DOM nodes instead of re-parsing serialized HTML.
						var $headerCell = $( '<div class="ha-table__head-column-cell"></div>' );
						$headerCell.append( columnTH.eq( index ).contents().clone() );
						$cell.prepend( $headerCell );
					} else {
						$cell.remove();
					}
				} );
			} );
		};

		//Threesixty Rotation
		var Threesixty_Rotation = function ( $scope ) {
			var ha_circlr = $scope.find( '.ha-threesixty-rotation-inner' );
			var cls = ha_circlr.data( 'selector' );
			var autoplay = ha_circlr.data( 'autoplay' );
			var glass_on = $scope.find( '.ha-threesixty-rotation-magnify' );
			var t360 = $scope.find( '.ha-threesixty-rotation-360img' );
			var zoom = glass_on.data( 'zoom' );

			var playb = $scope.find( '.ha-threesixty-rotation-play' );

			var crl = circlr( cls, {
				play: true,
			} );

			if ( 'on' === autoplay ) {
				var autoplay_btn = $scope.find( '.ha-threesixty-rotation-autoplay' );
				autoplay_btn.on( 'click', function ( el ) {
					el.preventDefault();
					crl.play();
					t360.remove();
				} );
				setTimeout( function () {
					autoplay_btn.trigger( 'click' );
					autoplay_btn.remove();
				}, 1000 );
			} else {
				playb.on( 'click', function ( el ) {
					el.preventDefault();
					var $self = $( this );
					var $i = $self.find( 'i' );
					if ( $i.hasClass( 'hm-play-button' ) ) {
						$i.removeClass( 'hm-play-button' );
						$i.addClass( 'hm-stop' );
						crl.play();
					} else {
						$i.removeClass( 'hm-stop' );
						$i.addClass( 'hm-play-button' );
						crl.stop();
					}
					t360.remove();
				} );
			}

			glass_on.on( 'click', function ( el ) {
				var img_block = $scope.find( 'img' );
				img_block.each( function () {
					var style = $( this ).attr( 'style' );
					if ( -1 !== style.indexOf( "block" ) ) {
						HappySimplaMagnify( $( this )[ 0 ], zoom );
						glass_on.css( 'display', 'none' );
						t360.remove();
					}
				} );
			} );

			$( document ).on( 'click', function ( e ) {
				var t = $( e.target );
				var magnifier = $scope.find( '.ha-img-magnifier-glass' );
				var i = glass_on.find( 'i' );
				if ( magnifier.length && t[ 0 ] !== i[ 0 ] ) {
					magnifier.remove();
					glass_on.removeAttr( 'style' );
				}
				if ( t[ 0 ] === ha_circlr[ 0 ] ) {
					t360.remove();
				}
			} );

			ha_circlr.on( 'mouseup mousedown touchstart touchend', function ( e ) {
				t360.remove();
			} );

		};

		//Event Calendar
		var Event_Calendar = function ( $scope ) {
			var calendarEl = $scope.find( '.ha-ec' );
			var popup = $scope.find( '.ha-ec-popup-wrapper' );
			var popupClose = $scope.find( ".ha-ec-popup-close" );
			// var events = calendarEl.data('events');
			var initialview = calendarEl.data( 'initialview' );
			var firstday = calendarEl.data( 'firstday' );
			var locale = calendarEl.data( 'locale' );
			var showPopup = calendarEl.data( 'show-popup' );
			var allday_text = calendarEl.data( 'allday-text' );
			var time_format = calendarEl.data( 'time-format' );

			var ECjson = window[ 'HaECjson' + haSafeId( $scope.data( 'id' ) ) ];
			var events = ECjson;

			if ( 'undefined' == typeof events ) {
				return;
			}

			var option = {
				stickyHeaderDates: false,
				locale: locale,
				headerToolbar: {
					left: "prev,next today",
					center: "title",
					right: "dayGridMonth,timeGridWeek,timeGridDay,listMonth"
				},
				initialView: initialview,
				firstDay: firstday,
				eventTimeFormat: { // like '7pm'
					hour: 'numeric',
					minute: '2-digit',
					meridiem: 'short'
				},
				events: events,

				height: 'auto',

				eventClick: function ( info ) {

					if ( 'yes' == showPopup ) {

						info.jsEvent.preventDefault(); // don't let the browser navigate

						function getTheDate ( timeString ) {
							return new Date( timeString );
						}

						function timeFormat ( date, time_format = 'g:i a' ) {
							// Parse the input time
							var hours = date.getHours();
							var minutes = date.getMinutes();

							var date = new Date();
							date.setHours( hours );
							date.setMinutes( minutes );

							var options = {};
							if ( time_format.includes( 'H' ) ) {
								options.hour = '2-digit';
								options.hour12 = false;
							} else {
								options.hour = 'numeric';
								options.hour12 = true;
								if ( time_format.includes( 'a' ) || time_format.includes( 'A' ) ) {
									options.hour = 'numeric';
								}
							}
							options.minute = '2-digit';

							var formattedTime = new Intl.DateTimeFormat( 'en-US', options ).format( date );

							if ( time_format.includes( 'a' ) ) {
								formattedTime = formattedTime.toLowerCase();
							}

							return formattedTime;
						}

						var todayDateString = info.view.calendar.currentData.currentDate.toString(),
							allDay = info.event.allDay,
							title = info.event.title,
							startDate = info.event.startStr,
							endDate = info.event.endStr,
							guest = info.event.extendedProps.guest,
							location = info.event.extendedProps.location,
							description = info.event.extendedProps.description,
							detailsUrl = info.event.url,
							imageUrl = info.event.extendedProps.image;

						var titleWrap = popup.find( '.ha-ec-event-title' ),
							timeWrap = popup.find( '.ha-ec-event-time-wrap' ),
							guestWrap = popup.find( '.ha-ec-event-guest-wrap' ),
							locationWrap = popup.find( '.ha-ec-event-location-wrap' ),
							descWrap = popup.find( '.ha-ec-popup-desc' ),
							detailsWrap = popup.find( '.ha-ec-popup-readmore-link' ),
							imageWrap = popup.find( '.ha-ec-popup-image' );

						// display none
						imageWrap.css( 'display', 'none' );
						titleWrap.css( 'display', 'none' );
						timeWrap.css( 'display', 'none' );
						guestWrap.css( 'display', 'none' );
						locationWrap.css( 'display', 'none' );
						descWrap.css( 'display', 'none' );
						detailsWrap.css( 'display', 'none' );

						popup.addClass( "ha-ec-popup-ready" );

						// image markup
						if ( imageUrl ) {
							imageWrap.removeAttr( "style" );
							imageWrap.find( 'img' ).attr( "src", imageUrl );
							imageWrap.find( 'img' ).attr( "alt", title );
						}

						// title markup
						if ( title ) {
							titleWrap.removeAttr( "style" );
							titleWrap.text( title );
						}

						// guest markup
						if ( guest ) {
							guestWrap.removeAttr( "style" );
							guestWrap.find( 'span.ha-ec-event-guest' ).text( guest );
						}

						// location markup
						if ( location ) {
							locationWrap.removeAttr( "style" );
							locationWrap.find( 'span.ha-ec-event-location' ).text( location );
						}

						// description markup
						if ( description ) {
							descWrap.removeAttr( "style" );
							descWrap.html( description );
						}

						// time markup
						if ( allDay !== true ) {
							timeWrap.removeAttr( "style" );
							startDate = Date.parse( getTheDate( startDate ) );
							endDate = Date.parse( getTheDate( endDate ) );
							var startTimeText = timeFormat( getTheDate( startDate ), time_format );
							var endTimeText = 'Invalid Data';
							if ( startDate < endDate ) {
								endTimeText = timeFormat( getTheDate( endDate ), time_format );
							}
							timeWrap.find( 'span.ha-ec-event-time' ).text( startTimeText + ' - ' + endTimeText );
						} else {
							timeWrap.removeAttr( "style" );
							timeWrap.find( 'span.ha-ec-event-time' ).text( allday_text );
						}

						// read more markup
						if ( detailsUrl ) {
							detailsWrap.removeAttr( "style" );
							detailsWrap.attr( "href", detailsUrl );
							if ( "on" === info.event.extendedProps.external ) {
								detailsWrap.attr( "target", "_blank" );
							}
							if ( "on" === info.event.extendedProps.nofollow ) {
								detailsWrap.attr( "rel", "nofollow" );
							}
						}
					} else {

						if ( info.event.url && info.event.extendedProps.external ) {
							info.jsEvent.preventDefault();

							var id = haSafeId( $scope.data( 'id' ) ),
								anchor = document.createElement( 'a' ),
								anchorReal,
								timeout;

							anchor.id = 'happy-even-calender-link-' + id;
							anchor.href = info.event.url;
							anchor.target = info.event.extendedProps.external ? '_blank' : '_self';
							anchor.rel = info.event.extendedProps.nofollow ? 'nofollow noreferer' : '';
							anchor.style.display = 'none';

							document.body.appendChild( anchor );

							anchorReal = document.getElementById( anchor.id );
							anchorReal.click();

							timeout = setTimeout( function () {
								document.body.removeChild( anchorReal );
								clearTimeout( timeout );
							} );

							return false;
						}

					}
				},
				dateClick: function ( arg ) {
					itemDate = arg.date.toUTCString();
				}
			};

			var calendar = new FullCalendar.Calendar( calendarEl[ 0 ], option );
			calendar.render();

			$scope.find( ".ha-ec-popup-wrapper" ).on( "click", function ( e ) {
				e.stopPropagation();

				if ( e.target === e.currentTarget || e.target == popupClose[ 0 ] || e.target == popupClose.find( ".eicon-editor-close" )[ 0 ] ) {
					popup.addClass( "ha-ec-popup-removing" ).removeClass( "ha-ec-popup-ready" );
				}
			} );

		};

		var MailChimp = function ( $scope ) {

			var elForm = $scope.find( '.ha-mailchimp-form' ),
				elMessage = $scope.find( '.ha-mc-response-message' ),
				successMessage = elForm.data( 'success-message' );

			elForm.on( 'submit', function ( e ) {
				e.preventDefault();

				var data = {
					action: 'ha_mailchimp_ajax',
					security: HappyLocalize.nonce,
					subscriber_info: elForm.serialize(),
					list_id: elForm.data( 'list-id' ),
					post_id: elForm.parent().data( 'post-id' ),
					widget_id: elForm.parent().data( 'widget-id' ),
				};

				$.ajax( {
					type: 'post',
					url: HappyLocalize.ajax_url,
					data: data,
					success: function ( response ) {
						if ( response.status ) {
							elForm.trigger( 'reset' );
							elMessage.removeClass( 'error' );
							elMessage.addClass( 'success' );
							elMessage.text( response.msg || successMessage );
						} else {
							elMessage.addClass( 'error' );
							elMessage.removeClass( 'success' );
							elMessage.text( response.msg );
						}

						const hideMsg = setTimeout( function () {
							elMessage.removeClass( 'error' );
							elMessage.removeClass( 'success' );
							clearTimeout( hideMsg );
						}, 5000 );
					},
					error: function () {
						elMessage.addClass( 'error' ).removeClass( 'success' );
						elMessage.text( 'Something went wrong. Please refresh the page and try again.' );
					}
				} );

			} );
		};

		//Image Accordion
		var Image_Accordion = function ( $scope ) {
			$scope.on( 'click', '.ha-ia-item', function () {
				if ( ! $scope.hasClass( 'ha-image-accordion-click' ) ) {
					return;
				}

				var $this = $( this );

				if ( $this.hasClass( 'active' ) ) {
					return;
				}

				$scope.find( '.ha-ia-item' ).removeClass( 'active' );
				$this.addClass( 'active' );
			} );

			$scope.on( 'mouseenter', '.ha-ia-item', function () {
				if ( ! $scope.hasClass( 'ha-image-accordion-hover' ) ) {
					return;
				}

				var $this = $( this );

				if ( $this.hasClass( 'active' ) ) {
					return;
				}

				$scope.find( '.ha-ia-item' ).removeClass( 'active' );
				$this.addClass( 'active' );
			} );

		$scope.on( 'mouseleave', '.ha-ia-gallery-wrap', function () {
			if ( ! $scope.hasClass( 'ha-image-accordion-hover' ) ) {
				return;
			}

			var $activeOnLoad = $scope.find( '.ha-ia-item.ha-ia-active-on-load' );

			if ( $activeOnLoad.length ) {
				return;
			}

			$scope.find( '.ha-ia-item' ).removeClass( 'active' );
			$activeOnLoad.addClass( 'active' );
		} );
		};

		//Content Switcher
		var Content_Switcher = function ( $scope ) {
			var parent = $scope.find( '.ha-content-switcher-wrapper' ),
				designType = parent.data( 'design-type' );

			if ( designType == 'button' ) {
				var buttons = parent.find( '.ha-cs-button' ),
					contents = parent.find( '.ha-cs-content-section' );
				buttons.each( function ( inx, btn ) {
					$( this ).on( 'click', function ( e ) {
						e.preventDefault();
						if ( $( this ).hasClass( 'active' ) ) {
							return;
						} else {
							buttons.removeClass( 'active' );
							$( this ).addClass( 'active' );

							contents.removeClass( 'active' );
							var contentId = $( this ).data( 'content-id' );
							parent.find( '#' + CSS.escape( String( contentId ) ) ).addClass( 'active' );
						}
					} );
				} );

			} else {
				var toggleSwitch = parent.find( '.ha-cs-switch.ha-input-label' ),
					input = parent.find( 'input.ha-cs-toggle-switch' ),
					primarySwitcher = parent.find( '.ha-cs-switch.primary' ),
					secondarySwitcher = parent.find( '.ha-cs-switch.secondary' ),
					primaryContent = parent.find( '.ha-cs-content-section.primary' ),
					secondaryContent = parent.find( '.ha-cs-content-section.secondary' );

				toggleSwitch.on( 'click', function ( e ) {

					if ( input.is( ':checked' ) ) {
						primarySwitcher.removeClass( 'active' );
						primaryContent.removeClass( 'active' );
						secondarySwitcher.addClass( 'active' );
						secondaryContent.addClass( 'active' );
					} else {
						secondarySwitcher.removeClass( 'active' );
						secondaryContent.removeClass( 'active' );
						primarySwitcher.addClass( 'active' );
						primaryContent.addClass( 'active' );
					}
				} );

			}

		};

		//Team Member
		var Team_Member = function ( $scope ) {
			var btn = $scope.find( '.ha-btn' );
			var lightBox = $scope.find( '.ha-member-lightbox' );
			if ( lightBox.length > 0 ) {

				var close = lightBox.find( '.ha-member-lightbox-close' );

				btn.on( 'click', function () {
					lightBox.addClass( 'ha-member-lightbox-show' );
				} );

				lightBox.on( 'click', function ( e ) {
					if ( lightBox.hasClass( 'ha-member-lightbox-show' ) ) {
						if ( e.target == lightBox[ 0 ] ) {
							lightBox.removeClass( 'ha-member-lightbox-show' );
						}
						else if ( e.target == close[ 0 ] ) {
							lightBox.removeClass( 'ha-member-lightbox-show' );
						}
						else if ( e.target == close.find( 'i.eicon-editor-close' )[ 0 ] ) {
							lightBox.removeClass( 'ha-member-lightbox-show' );
						}
					}
				} );
			}
		};

		//Creative Button
		var Creative_Button = function ( $scope ) {
			var btn_wrap = $scope.find( '.ha-creative-btn-wrap' );
			var magnetic = btn_wrap.data( 'magnetic' );
			var btn = btn_wrap.find( 'a.ha-creative-btn' );
			if ( 'yes' == magnetic ) {
				btn_wrap.on( 'mousemove', function ( e ) {
					var x = e.pageX - ( btn_wrap.offset().left + ( btn_wrap.outerWidth() / 2 ) );
					var y = e.pageY - ( btn_wrap.offset().top + ( btn_wrap.outerHeight() / 2 ) );
					btn.css( "transform", "translate(" + x * 0.3 + "px, " + y * 0.5 + "px)" );
				} );
				btn_wrap.on( 'mouseout', function ( e ) {
					btn.css( "transform", "translate(0px, 0px)" );
				} );
			}
			//For expandable button style only
			var expandable = $scope.find( '.ha-eft--expandable' );
			var text = expandable.find( '.text' );
			if ( expandable.length > 0 && text.length > 0 ) {
				text[ 0 ].addEventListener( "transitionend", function () {
					if ( text[ 0 ].style.width ) {
						text[ 0 ].style.width = "auto";
					}
				} );
				expandable[ 0 ].addEventListener( "mouseenter", function ( e ) {
					e.currentTarget.classList.add( 'hover' );
					text[ 0 ].style.width = "auto";
					var predicted_answer = text[ 0 ].offsetWidth;
					text[ 0 ].style.width = "0";
					window.getComputedStyle( text[ 0 ] ).transform;
					text[ 0 ].style.width = "".concat( predicted_answer, "px" );

				} );
				expandable[ 0 ].addEventListener( "mouseleave", function ( e ) {
					e.currentTarget.classList.remove( 'hover' );
					text[ 0 ].style.width = "".concat( text[ 0 ].offsetWidth, "px" );
					window.getComputedStyle( text[ 0 ] ).transform;
					text[ 0 ].style.width = "";
				} );
			}
		};

		var PDF_View = function ( $scope ) {
			var $id = $scope.data( 'id' );
			var $settings = $scope.find( "." + CSS.escape( "viewer-" + $id ) ).data( 'pdf-settings' );
			if ( ! $settings || ! /^(https?:)?\/\//i.test( String( $settings.pdf_url ).trim() ) && String( $settings.pdf_url ).trim().charAt( 0 ) !== '/' ) {
				return;
			}
			var options = {
				width: $settings.width,
				height: $settings.height,
				page: $settings.page_number
			};
			PDFObject.embed( $settings.pdf_url, "#" + $settings.unique_id, options );
		};

		var Comparison_Table = function ( $scope ) {
			var $table = $scope.find( '.ha-comparison-table-wrapper' );
			var $table_head = $scope.find( '.ha-comparison-table__head' );
			var $sticky_header = $table_head.data( 'sticky-header' );
			var $section_height = $scope.height();
			var $table_height = $table.innerHeight();
			var $tableOffsetTop = $table.offset().top;

			if ( $sticky_header === 'yes' ) {
				$window.scroll( function () {

					var offset = $( this ).scrollTop();

					if ( offset >= $tableOffsetTop ) {
						$table_head.addClass( 'table-sticky' );

					} else if ( offset > $table_height ) {
						$table_head.removeClass( 'table-sticky' );
					}
				} );
			}
		};

		// Slider
		elementorFrontend.hooks.addAction(
			'frontend/element_ready/ha-slider.default',
			function ( $scope ) {
				elementorFrontend.elementsHandler.addHandler( SliderBase, {
					$element: $scope
				} );
			}
		);

		// Carousel
		elementorFrontend.hooks.addAction(
			'frontend/element_ready/ha-carousel.default',
			function ( $scope ) {
				elementorFrontend.elementsHandler.addHandler( SliderBase, {
					$element: $scope
				} );
			}
		);

		//Horizontal Timeline
		elementorFrontend.hooks.addAction(
			'frontend/element_ready/ha-horizontal-timeline.default',
			function ( $scope ) {
				elementorFrontend.elementsHandler.addHandler( SliderBase, {
					$element: $scope,
					autoplay: false,
					container: '.ha-horizontal-timeline-wrapper',
					navigation: 'arrow',
					arrows: true,
				} );
				var img_wrap = $scope.find( ".ha-horizontal-timeline-image" );
				var magnific_popup = img_wrap.data( "mfp-src" );

				if ( undefined !== magnific_popup ) {
					img_wrap.magnificPopup( {
						type: "image",
						gallery: {
							enabled: true
						}
					} );
				}
			}
		);

		// elementorFrontend.hooks.addAction(
		// 	'frontend/element_ready/ha-mailchimp.default',
		// 	function ($scope) {
		// 		elementorFrontend.elementsHandler.addHandler(MailChimp, {
		// 			$element: $scope,
		// 		});
		// 	}
		// );

		// Same protocols WordPress allows in links; keeps out javascript:, data: and the like.
		var haSafeProtocols = /^(https?|ftps?|mailto|news|ircs?|irc6|gopher|nntp|feed|telnet|mms|rtsp|sms|svn|tel|fax|xmpp|webcal|urn):$/i;

		$( 'body' ).on( 'click.onWrapperLink', '[data-ha-element-link]', function () {
			var $wrapper = $( this ),
				data = $wrapper.data( 'ha-element-link' ),
				id = haSafeId( $wrapper.data( 'id' ) ),
				anchor = document.createElement( 'a' ),
				anchorReal,
				timeout;

			if ( ! data || 'string' !== typeof data.url || ! data.url ) {
				return;
			}

			anchor.id = 'happy-addons-wrapper-link-' + id;
			anchor.href = data.url;

			// Any element can carry this attribute, so check the resolved protocol.
			if ( ! haSafeProtocols.test( anchor.protocol ) ) {
				return;
			}

			anchor.target = data.is_external ? '_blank' : '_self';
			anchor.rel = data.nofollow ? 'nofollow noreferer' : '';
			anchor.style.display = 'none';

			document.body.appendChild( anchor );

			anchorReal = document.getElementById( anchor.id );
			anchorReal.click();

			timeout = setTimeout( function () {
				document.body.removeChild( anchorReal );
				clearTimeout( timeout );
			} );
		} );

		// Background overlay extension
		var BackgroundOverlay = function ( $scope ) {
			$scope.hasClass( 'elementor-element-edit-mode' ) && $scope.addClass( 'ha-has-bg-overlay' );
		};

		var fnHanlders = {
			'ha-image-compare.default': HandleImageCompare,
			'ha-number.default': NumberHandler,
			'ha-skills.default': SkillHandler,
			'ha-fun-factor.default': FunFactor,
			'ha-bar-chart.default': BarChart,
			'ha-twitter-feed.default': TwitterFeed,
			'ha-threesixty-rotation.default': Threesixty_Rotation,
			'ha-data-table.default': DataTable,
			// 'widget'                        : BackgroundOverlay,
			'section': BackgroundOverlay,
			'column': BackgroundOverlay,
			'ha-event-calendar.default': Event_Calendar,
			'ha-mailchimp.default': MailChimp,
			'ha-image-accordion.default': Image_Accordion,
			'ha-content-switcher.default': Content_Switcher,
			'ha-member.default': Team_Member,
			'ha-creative-button.default': Creative_Button,
			'ha-pdf-view.default': PDF_View,
			'ha-comparison-table.default': Comparison_Table
		};

		$.each( fnHanlders, function ( widgetName, handlerFn ) {
			elementorFrontend.hooks.addAction( 'frontend/element_ready/' + widgetName, handlerFn );
		} );

		var classHandlers = {
			'ha-image-grid.default': ImageGrid,
			'ha-justified-gallery.default': JustifiedGrid,
			'ha-news-ticker.default': NewsTicker,
			'ha-post-tab.default': PostTab
		};

		$.each( classHandlers, function ( widgetName, handlerClass ) {
			elementorFrontend.hooks.addAction( 'frontend/element_ready/' + widgetName, function ( $scope ) {
				elementorFrontend.elementsHandler.addHandler( handlerClass, { $element: $scope } );
			} );
		} );

		//nav menu
		let NavigationMenu = function __init ( $scope ) {
			var navMenu = $scope.find( '.ha-nav-menu' );

			//for tablet only
			// if ( jQuery( window ).width() < 1025 && jQuery( window ).width() > 767 ) {
			// 	console.log(33)
			// 	let indicator = navMenu.find( '.ha-submenu-indicator-wrap' );
			// 	indicator.on( 'click', function ( e ) {
			// 		e.preventDefault();
			// 		console.log(11)
			// 		let $parentEl = $( this ).parent( 'li.menu-item-has-children' );
			// 		if ( $parentEl ) {
			// 			$parentEl.children( 'ul.sub-menu' ).slideToggle();
			// 			console.log(22)
			// 		}
			// 	} );
			// }

			var humBurgerBtn = navMenu.find( '.ha-menu-toggler' );

			humBurgerBtn.on( 'click', function ( e ) {

				var humberger = $( this ).data( 'humberger' );
				var $pel = navMenu.find( 'ul.menu' );

			if ( 'open' == humberger ) {

				navMenu.find( '.ha-menu-open-icon' ).addClass( 'hide-icon' );
				navMenu.find( '.ha-menu-close-icon' ).removeClass( 'hide-icon' );
				navMenu.find( '.ha-menu-close-icon' ).addClass( 'show-icon' );
				$pel.slideDown();

			} else {

				navMenu.find( '.ha-menu-close-icon' ).addClass( 'hide-icon' );
				navMenu.find( '.ha-menu-open-icon' ).removeClass( 'hide-icon' );
				navMenu.find( '.ha-menu-open-icon' ).addClass( 'show-icon' );
				$pel.slideUp();
			}

			} );

		function burgerClsAdd () {

			if ( window.matchMedia( '(max-width: 1024px)' ).matches ) {

				navMenu.removeClass( 'ha-navigation-menu-wrapper' );
				navMenu.addClass( 'ha-navigation-burger-menu' );

				var humBurgerSubMenuBtn = navMenu.find( '.ha-submenu-indicator-wrap' );

				humBurgerSubMenuBtn.off( 'click.haSubMenuToggle' ).on( 'click.haSubMenuToggle', function ( e ) {
					e.preventDefault();
					let $parentEl = $( this ).parent( 'li.menu-item-has-children' );
					if ( $parentEl ) {
						$parentEl.children( 'ul.sub-menu' ).slideToggle();
					}
				} );

				} else {
					navMenu.addClass( 'ha-navigation-menu-wrapper' );
					navMenu.removeClass( 'ha-navigation-burger-menu' );
					navMenu.find( 'ul.menu' ).removeAttr( 'style' );
					navMenu.find( 'ul.sub-menu' ).removeAttr( 'style' );
				}

			}

			burgerClsAdd();

			$window.on( 'resize orientationchange', debounce( burgerClsAdd, 100 ) );

		};

		elementorFrontend.hooks.addAction( "frontend/element_ready/ha-navigation-menu.default", NavigationMenu );


		var AgeGate = function ( $scope, $ ) {

			if ( elementorFrontend.isEditMode() ) {
				localStorage.removeItem( "ha-age-gate-expire-time" );
				if ( $scope.find( '.ha-age-gate-wrapper' ).length ) {
					var editor_mood = $scope.find( '.ha-age-gate-wrapper' ).data( 'editor_mood' );
					if ( 'no' == editor_mood ) {
						$scope.find( '.ha-age-gate-wrapper' ).hide();
					}
				}
			} else if ( !elementorFrontend.isEditMode() ) {
				var container = $scope.find( '.ha-age-gate-wrapper' ),
					cookies_time = container.data( 'age_gate_cookies_time' ),
					exd = localStorage.getItem( "ha-age-gate-expire-time" );
				//container.closest("body").find("header").css("display","none");
				container.closest( "body" ).css( "overflow", "hidden" );
				var cdate = new Date();
				var endDate = new Date();
				endDate.setDate( cdate.getDate() + cookies_time );

				$( "body,html,document" ).scrollTop( $scope.offset().top );
				var t = setTimeout( () => {
					$( "body,html,document" ).scrollTop( $( "body" ).offset().top );
					clearTimeout( t );
				}, 1000 );

				if ( exd != '' && exd != undefined && ( new Date( cdate ) <= new Date( exd ) ) ) {
					$( '.ha-age-gate-wrapper' ).hide();
					container.closest( "body" ).css( "overflow", "" );
				} else if ( exd != '' && exd != undefined && ( new Date( cdate ) > new Date( exd ) ) ) {
					localStorage.removeItem( "ha-age-gate-expire-time" );
					$( '.ha-age-gate-wrapper' ).show();
				} else {
					$( '.ha-age-gate-wrapper' ).show();
				}

				/*confirm-age*/
				if ( $scope.find( '.ha-age-gate-wrapper.ha-age-gate-confirm-age' ).length ) {

					$( ".ha-age-gate-confirm-age-btn" ).on( "click", function () {
						localStorage.setItem( "ha-age-gate-expire-time", endDate );
						$( this ).closest( ".ha-age-gate-wrapper" ).hide();
						//$(this).closest("body").find("header").css("display","block");
						$( this ).closest( "body" ).css( "overflow", "" );
					} );
				}

				/*confirm-dob*/
				if ( $scope.find( '.ha-age-gate-wrapper.ha-age-gate-confirm-dob' ).length ) {

					$( ".ha-age-gate-confirm-dob-btn" ).on( "click", function () {
						var birthYear = new Date( Date.parse( $( this ).closest( '.ha-age-gate-form-body' ).find( '.ha-age-gate-date-input' ).val() ) ),
							agebirth = birthYear.getFullYear(),
							currentYear = cdate.getFullYear(),
							userage = currentYear - agebirth,
							agelimit = $( this ).closest( '.ha-age-gate-wrapper' ).data( "userbirth" );
						if ( userage < agelimit ) {
							$( this ).closest( '.ha-age-gate-boxes' ).find( '.ha-age-gate-warning-msg' ).show();
						} else {
							localStorage.setItem( "ha-age-gate-expire-time", endDate );
							$( this ).closest( '.ha-age-gate-wrapper' ).hide();
							//$(this).closest("body").find("header").css("display","block");
							$( this ).closest( "body" ).css( "overflow", "" );
						}
					} );
				}

				/*confirm-by-boolean*/
				if ( $scope.find( '.ha-age-gate-wrapper.ha-age-gate-confirm-by-boolean' ).length ) {
					$( ".ha-age-gate-wrapper .ha-age-gate-confirm-yes-btn" ).on( "click", function () {
						localStorage.setItem( "ha-age-gate-expire-time", endDate );
						$( this ).closest( '.ha-age-gate-wrapper' ).hide();
						//$(this).closest("body").find("header").css("display","block");
						$( this ).closest( "body" ).css( "overflow", "" );
					} );
					$( ".ha-age-gate-wrapper .ha-age-gate-confirm-no-btn" ).on( "click", function () {
						$( this ).closest( '.ha-age-gate-boxes' ).find( '.ha-age-gate-warning-msg' ).show();
					} );
				}
			}
		};

		elementorFrontend.hooks.addAction( "frontend/element_ready/ha-age-gate.default", AgeGate );


		var LiquidHoverImage = ModuleHandler.extend( {
			onInit: function () {
				ModuleHandler.prototype.onInit.apply( this, arguments );
				this.run();

				// $window.on('resize', debounce(this.run.bind(this), 100));
			},

			onElementChange: debounce( function ( changedProp ) {
				let $keys = [
					'width',
					'title_typography_typography',
					'title_typography_font_size',
					'title_typography_line_height',
					'title_typography_font_weight',
					'sub_title_typography_typography',
					'sub_title_typography_font_size',
					'sub_title_typography_line_height',
					'sub_title_typography_font_weight'

				];
				if ( $keys.indexOf( changedProp ) !== -1 ) {
					this.run();
				}
			}, 300 ),

			run: function () {
				var self = this,
					settings = JSON.parse( self.$element.find( '.ha-lhi-image-area' ).attr( "data-settings" ) ),
					liquidImage = self.$element.find( '.ha-lhi-image' ),
					title = self.$element.find( '.ha-lhi-title h2' ),
					sub_title = self.$element.find( '.ha-lhi-title p' ),
					canvas = self.$element.find( 'canvas' ),
					style = settings.hover_style,
					hover_effect = settings.plugin_url + 'liquid-hover-image/' + settings.hover_effect;

				if ( 'custom' == settings.hover_effect ) {
					hover_effect = settings.custom_effect ? settings.custom_effect : '';
				}

				if ( canvas ) { canvas.remove(); }
				var myAnimation = new hoverEffect( {
					parent: liquidImage[ 0 ],
					intensity: settings.intensity,
					image1: settings.first_image,
					image2: settings.second_image,
					displacementImage: hover_effect,
					imagesRatio: liquidImage.height() / liquidImage.width(),
					angle1: ( settings.angle - 45 ) * ( Math.PI / 180 ) * ( -1 ),
					angle2: ( settings.angle - 45 ) * ( Math.PI / 180 ) * ( -1 ),
					speedIn: settings.speed,
					speedOut: settings.speed,
				} );

				/* if title or subtitle enable */
				if ( 'style-1' == style && ( title.length || sub_title.length ) ) {
					var style_direction = settings.style_1_direction;

					if ( title.length ) {
						// Build nodes with textContent: the decoded text must never be re-parsed as HTML.
						var titleText = title[ 0 ].textContent;
						title[ 0 ].textContent = '';
						Array.from( titleText ).forEach( function ( ch ) {
							if ( /\S/.test( ch ) ) {
								var letter = document.createElement( 'span' );
								letter.className = 'letter';
								letter.textContent = ch;
								title[ 0 ].appendChild( letter );
							} else {
								title[ 0 ].appendChild( document.createTextNode( ch ) );
							}
						} );
					}

					if ( sub_title.length ) {
						sub_title.addClass( "letter" );
					}

					var HoverTranslateX = [ 0, 0 ],
						HoverOutTranslateX = [ 0, 0 ],
						HoverTranslateY = [ 0, 0 ],
						HoverOutTranslateY = [ 0, 0 ];
					function HoverOutDelay ( el, i, a ) {
						return 'right' == style_direction ? ( ( a - i ) * 40 ) : ( 40 * i );
					};

					if ( 'left' == style_direction ) {
						HoverTranslateX = [ 80, 0 ],
							HoverOutTranslateX = [ 0, -80 ];
					} else if ( 'right' == style_direction ) {
						HoverTranslateX = [ 0, 80 ],
							HoverOutTranslateX = [ 80, 200 ];
					} else if ( 'up' == style_direction ) {
						HoverTranslateY = [ 80, 0 ],
							HoverOutTranslateY = [ 0, -80 ];
					} else if ( 'down' == style_direction ) {
						HoverTranslateY = [ -80, 0 ],
							HoverOutTranslateY = [ 0, 80 ];
					}

					self.$element.hover(
						function () {
							anime.timeline( { loop: false } )
								.add( {
									targets: '.elementor-element-' + self.getID() + ' .ha-lhi-title .letter',
									translateX: HoverTranslateX,
									translateY: HoverTranslateY,
									translateZ: 0,
									opacity: [ 0, 1 ],
									easing: "easeOutExpo",
									duration: 800,
									delay: ( el, i ) => 40 * i
								} );
						},

						function () {
							anime.timeline( { loop: false } )
								.add( {
									targets: '.elementor-element-' + self.getID() + ' .ha-lhi-title .letter',
									translateX: HoverOutTranslateX,
									translateY: HoverOutTranslateY,
									opacity: [ 1, 0 ],
									// easing: "easeInExpo",
									duration: 850,
									delay: function ( el, i, a ) {
										return HoverOutDelay( el, i, a );
									}
								} );
						}
					);
				}

				if ( 'style-2' == style && ( title.length || sub_title.length ) ) {

					if ( title.length ) {
						var height = title.find( '.normal' ).outerHeight();
						title.height( height );
					}

					if ( sub_title.length ) {
						var height = sub_title.find( '.normal' ).outerHeight();
						sub_title.height( height );
					}

					self.$element.hover(
						function () {
							title.addClass( 'play' );
							sub_title.addClass( 'play' );
						},
						function () {
							title.removeClass( 'play' );
							sub_title.removeClass( 'play' );
						}
					);
				}

				if ( 'style-5' == style && ( title.length || sub_title.length ) ) {

					if ( title.length ) {
						var height = title.find( '.normal' ).outerHeight();
						title.attr( 'style', '--ha-lhi-style-5-height:' + height + 'px' );
					}
				}

			}
		} );

		elementorFrontend.hooks.addAction( 'frontend/element_ready/ha-liquid-hover-image.default', function ( $scope ) {
			elementorFrontend.elementsHandler.addHandler( LiquidHoverImage, { $element: $scope } );
		} );

		var TextScroll = ModuleHandler.extend( {
			onInit: function () {
				ModuleHandler.prototype.onInit.apply( this, arguments );
				this.run();
			},

			onElementChange: debounce( function ( changedProp ) {
				let $keys = [ 'text_scroll_type' ];
				if ( $keys.indexOf( changedProp ) !== -1 ) {
					this.run();
				}
			}, 300 ),

			getReadySettings: function () {
				let settings = {};
				let scroll_type = this.getElementSettings( 'text_scroll_type' );
				if ( scroll_type ) settings.scroll_type = scroll_type;
				return $.extend( {}, this.getSettings(), settings );
			},

			run: function () {
				let settings = this.getReadySettings();
				let $element = this.$element;
				let elementsToSplit = $element.find( '.ha-split-lines' )[ 0 ];
				let instancesOfSplit = [];
				let textScrollType = settings.scroll_type;
				let lastScrollTop = 0;
				let typeSplit;

				if ( typeof HAMotion === 'undefined' || typeof SplitType === 'undefined' ) return;

				// Clean up a previous run (editor changes).
				( this._haTriggers || [] ).forEach( function ( t ) { t.kill(); } );
				this._haTriggers = [];
				let triggers = this._haTriggers;

				function runSplit () {
					if ( elementsToSplit.length <= 0 ) return;

					if ( textScrollType === 'horizontal_line_mask' || textScrollType === 'vertical_line_mask' ) {
						$( elementsToSplit ).each( function ( index ) {
							let currentElement = $( this );
							instancesOfSplit[ index ] = new SplitType( currentElement, {
								types: "lines, words"
							} );
						} );

						$( elementsToSplit ).find( ".line" ).each( function ( index ) {
							$( this ).append( "<div class='ha-line-mask'></div>" );
						} );

					} else if ( textScrollType === 'horizontal_line_highlight' ) {
						$( elementsToSplit ).each( function ( index ) {
							let currentElement = $( this );
							instancesOfSplit[ index ] = new SplitType( currentElement, {
								types: "words, chars"
							} );
						} );
					} else {
						typeSplit = new SplitType( elementsToSplit, {
							types: 'lines, words',
						} );
					}

					createAnimation();
				}

				runSplit();

				function createAnimation () {
					if ( textScrollType === 'horizontal_line_mask' || textScrollType === 'vertical_line_mask' ) {

						$element.find( '.line' ).each( function ( index, targetElement ) {
							let mask = $( targetElement ).find( '.ha-line-mask' );
							if ( mask.length <= 0 ) return;

							$( targetElement ).addClass( 'mask-active' );

							let prop = textScrollType === 'horizontal_line_mask' ? 'width' : 'height';

							triggers.push( HAMotion.trigger( {
								trigger: targetElement,
								start: textScrollType === 'horizontal_line_mask' ? 'bottom 50%' : 'bottom center',
								end: 'bottom center',
								scrub: 3,
								onUpdate: function ( p ) {
									let eased = HAMotion.easeFn( 'power1.out' )( p );
									mask.each( function () { this.style[ prop ] = ( 100 - 100 * eased ) + '%'; } );
								}
							} ) );

						} );

					} else if ( textScrollType === 'horizontal_line_highlight' ) {

						let charsTargetElement = $element.find( '.word .char' );
						let triggerElement = $element.find( '.ha-split-lines' );

						if ( charsTargetElement.length > 0 && triggerElement.length > 0 ) {
							// One timeline: each character fades in over 2 units, starting 1 unit after the previous one.
							let chars = charsTargetElement.toArray(),
								total = 2 + ( chars.length - 1 ),
								ease = HAMotion.easeFn( 'power1.out' );

							triggers.push( HAMotion.trigger( {
								trigger: triggerElement[ 0 ],
								start: 'top 40%',
								end: 'bottom center',
								scrub: 1,
								onUpdate: function ( p ) {
									chars.forEach( function ( ch, i ) {
										let local = Math.max( 0, Math.min( 1, ( p * total - i ) / 2 ) );
										ch.style.opacity = ease( local );
									} );
								}
							} ) );
						}

					} else {

						$element.find( '.line' ).each( function () {
							let $line = $( this );

							triggers.push( HAMotion.trigger( {
								trigger: this,
								start: 'top 50%',
								end: 'bottom 50%',
								onEnter: () => {
									$line.addClass( 'highlight' );
								},
								onLeaveBack: () => {
									$line.removeClass( 'highlight' );
								},
							} ) );

						} );
					}
				}
			}
		} );

		// Hook into Elementor's frontend ready event
		elementorFrontend.hooks.addAction( 'frontend/element_ready/ha-text-scroll.default', function ( $scope ) {
			elementorFrontend.elementsHandler.addHandler( TextScroll, { $element: $scope } );
		} );

		// SVG Draw Handler
		let haSvgDrawHandler = ModuleHandler.extend( {

			onInit: function () {
				ModuleHandler.prototype.onInit.apply( this, arguments );
				this.run();
			},

			onDestroy: function () {
				if ( this._drawCleanup ) {
					this._drawCleanup();
					this._drawCleanup = null;
				}
			},

			onElementChange: debounce( function () {
				this.run();
			}, 300 ),

			run: function () {
				if ( typeof HAMotion === 'undefined' ) return;

				if ( this._drawCleanup ) {
					this._drawCleanup();
					this._drawCleanup = null;
				}

				let $scope = this.$element;

				$scope.find( "title" ).remove();

				if ( !$scope.hasClass( "ha-svg-animated-yes" ) )
					return;

				let settings = this.getElementSettings(),
					scrollAction = settings.scroll_action,
					scrollTrigger = null,
					repeatDelay = parseFloat( settings.repeat_delay ) || 0.5,
					repeat = 0,
					yoyo = false,
					cleanups = [];

				if ( 'automatic' === scrollAction ) {
					scrollTrigger = 'custom' !== settings.animate_trigger ? settings.animate_trigger : settings.animate_offset.size + "%";
					repeat = settings.loop ? -1 : 0;
					yoyo = !!settings.yoyo;
					repeatDelay = settings.loop ? repeatDelay : 0;
				} else {
					let isHoverLoop = ( 'hover' === scrollAction && settings.loop );
					repeat = isHoverLoop ? -1 : 0;
					yoyo = ( 'hover' === scrollAction && !!settings.yoyo );
					repeatDelay = isHoverLoop ? repeatDelay : 0;

					if ( 'viewport' === scrollAction ) {
						scrollTrigger = settings.animate_offset.size / 100;
					}
				}

				let fromOrTo = !$scope.hasClass( "ha-svg-animation-rev-yes" ) ? 'from' : 'to',
					$paths = $scope.find( "path, circle, rect, square, ellipse, polyline, polygon, line" ),
					lastPathIndex = 0,
					startOrEndPoint = ( 'from' === fromOrTo ? settings.animate_start_point.size : settings.animate_end_point.size ) || 0,
					edge = Math.max( 0, Math.min( 100, parseFloat( startOrEndPoint ) ) ) / 100,
					ease = HAMotion.easeFn( 'power1.out' ),
					items = [];

				$paths.each( function ( pathIndex, path ) {
					let $path = $( path );

					$path.attr( "fill", "transparent" );

					if ( $scope.hasClass( "ha-svg-sync-together-yes" ) )
						pathIndex = 0;

					lastPathIndex = pathIndex;

					let length = 0;
					try { length = path.getTotalLength(); } catch ( e ) { length = 0; }

					items.push( { el: path, at: pathIndex, length: length } );
				} );

				let fill = 'yes' === settings.svg_fill, fillAt = lastPathIndex;
				if ( fill ) {
					if ( fillAt == 0 ) fillAt = 1;
					items.forEach( function ( it ) {
						it.stroke0 = window.getComputedStyle( it.el ).stroke;
					} );
				}

				let total = Math.max( 1, ( fill ? fillAt : lastPathIndex ) + 1 );

				// Visible part of the stroke, as a fraction of its length: from the start to "hi".
				function draw ( el, length, hi ) {
					if ( !length ) return;
					let visible = length * hi;
					el.style.strokeDashoffset = visible > 0 ? '0' : '0.001';
					el.style.strokeDasharray = hi >= 0.9995 ? 'none' : ( visible > 0 ? visible + 'px,' + ( length - visible + 0.1 ) + 'px' : '0px,999999px' );
				}

				// Draws the whole timeline at time t (0..total, in "path units").
				function render ( t ) {
					items.forEach( function ( it ) {
						let p = ease( Math.max( 0, Math.min( 1, t - it.at ) ) ),
							hi = 'from' === fromOrTo ? edge + ( 1 - edge ) * p : 1 + ( edge - 1 ) * p;
						draw( it.el, it.length, hi );

						if ( fill ) {
							let q = ease( Math.max( 0, Math.min( 1, t - fillAt ) ) ) * 100;
							it.el.style.fill = 'color-mix(in srgb, ' + settings.svg_color + ' ' + q + '%, transparent)';
							if ( settings.svg_stroke ) {
								it.el.style.stroke = 'color-mix(in srgb, ' + settings.svg_stroke + ' ' + q + '%, ' + it.stroke0 + ')';
							}
						}
					} );
				}

				// Minimal timeline: play / pause / reverse, repeat, yoyo and repeat delay.
				let tl = {
					t: 0, dir: 1, playing: false, wait: 0, raf: 0, last: 0,
					scale: settings.frames ? total / parseFloat( settings.frames ) : 1,
					tick: function ( now ) {
						let dt = Math.min( ( now - tl.last ) / 1000, 0.1 );
						tl.last = now;

						if ( tl.wait > 0 ) {
							tl.wait -= dt;
						} else {
							tl.t += dt * tl.dir * tl.scale;

							if ( tl.dir > 0 && tl.t >= total ) {
								tl.t = total;
								if ( 0 !== repeat ) {
									if ( yoyo ) { tl.dir = -1; } else { tl.t = 0; }
									tl.wait = repeatDelay;
								} else {
									tl.playing = false;
								}
							} else if ( tl.dir < 0 && tl.t <= 0 ) {
								tl.t = 0;
								if ( 0 !== repeat && yoyo ) {
									tl.dir = 1;
									tl.wait = repeatDelay;
								} else {
									tl.playing = false;
								}
							}
							render( tl.t );
						}

						tl.raf = tl.playing ? requestAnimationFrame( tl.tick ) : 0;
					},
					start: function () {
						if ( tl.playing ) return;
						tl.playing = true;
						tl.last = performance.now();
						tl.raf = requestAnimationFrame( tl.tick );
					},
					play: function () { tl.dir = 1; if ( tl.t >= total && 0 === repeat ) tl.t = 0; tl.start(); },
					reverse: function () { tl.dir = -1; tl.start(); },
					pause: function () { tl.playing = false; if ( tl.raf ) cancelAnimationFrame( tl.raf ); tl.raf = 0; },
					progress: function ( p ) { tl.t = Math.max( 0, Math.min( 1, p ) ) * total; render( tl.t ); }
				};

				render( 0 );
				cleanups.push( function () { tl.pause(); } );

				if ( 'automatic' === scrollAction ) {
					let animRev = !!settings.anim_rev;

					let trig = HAMotion.trigger( {
						trigger: $scope[ 0 ],
						start: "top " + scrollTrigger,
						end: 'bottom top',
						onEnter: function () { tl.play(); },
						onLeave: function () { if ( animRev ) tl.pause(); },
						onEnterBack: function () { if ( animRev ) tl.play(); },
						onLeaveBack: function () { if ( animRev ) tl.reverse(); }
					} );
					cleanups.push( function () { trig.kill(); } );

				} else if ( 'viewport' === scrollAction ) {
					let hook = scrollTrigger,
						duration = settings.draw_speed ? settings.draw_speed.size * 1000 : null;

					let trig = HAMotion.trigger( {
						trigger: $scope[ 0 ],
						start: function ( el ) {
							return el.getBoundingClientRect().top + ( window.pageYOffset || 0 ) - hook * window.innerHeight;
						},
						end: function ( el ) {
							let top = el.getBoundingClientRect().top + ( window.pageYOffset || 0 ) - hook * window.innerHeight;
							return top + ( duration || 1.5 * window.innerHeight );
						},
						scrub: true,
						onUpdate: function ( p ) { tl.progress( p ); }
					} );
					cleanups.push( function () { trig.kill(); } );

				} else if ( 'hover' === scrollAction ) {
					let $svg = $scope.find( "svg" ),
						over = function () { tl.play(); },
						leave = function () { tl.pause(); };

					$svg.on( 'mouseenter.haSvgDraw', over ).on( 'mouseleave.haSvgDraw', leave );
					cleanups.push( function () { $svg.off( '.haSvgDraw' ); } );

				} else {
					tl.play();
				}

				this._drawCleanup = function () {
					cleanups.forEach( function ( fn ) { fn(); } );
				};
			}

		} );

		// Hook into Elementor's frontend ready event with svg draw
		elementorFrontend.hooks.addAction( 'frontend/element_ready/ha-svg-draw.default', function ( $scope ) {
			elementorFrontend.elementsHandler.addHandler( haSvgDrawHandler, { $element: $scope } );
		} );
		
		// Image Cycle Handler
		let haImageCycleHandler = ModuleHandler.extend( {

		onInit: function () {
			ModuleHandler.prototype.onInit.apply( this, arguments );
			this.run();
		},

		onElementChange: debounce( function ( changedProp ) {
			this._icReplayEntrance = [
				'ha_ic_animation_mode',
				'ha_ic_direction',
				'ha_ic_stagger',
				'ha_ic_stagger_v3',
				'ha_ic_entrance_duration',
				'ha_ic_heading_duration',
				'ha_ic_initial_scale',
				'ha_ic_initial_opacity',
				'ha_ic_play_on_appear',
				'ha_ic_title',
				'ha_ic_title_second',
				'ha_ic_subtitle',
				'ha_ic_title_tag',
				'ha_ic_subtitle_tag'
			].indexOf( changedProp ) !== -1;
			this.run();
		}, 300 ),

			onDestroy: function () {
				if ( this._icMm ) {
					try { this._icMm.revert(); } catch ( e ) {}
					this._icMm = null;
				}
				clearTimeout( this._icResumeTimer );
				this.$element.find( '.ha-ic-wrapper, .ha-ic-card' ).off( '.icRotationPause' );
				this._icRotationTweens = [];
				this._icClearPlayOnAppear();
				ModuleHandler.prototype.onDestroy.apply( this, arguments );
			},

			_icSetRotationPaused: function ( paused ) {
				let tweens = this._icRotationTweens || [];
				for ( let i = 0; i < tweens.length; i++ ) {
					try {
						if ( paused ) {
							tweens[ i ].pause();
						} else {
							tweens[ i ].play();
						}
					} catch ( e ) {}
				}
			},

			// "Animation Play On Appearing": hold the entrance timeline until the
			// widget reaches the center of the viewport while scrolling, then play.
			_icObservePlayOnAppear: function ( el ) {
				let self = this;
				if ( self._icPlayOnAppearIO ) {
					try { self._icPlayOnAppearIO.disconnect(); } catch ( e ) {}
					self._icPlayOnAppearIO = null;
				}
				if ( ! ( 'IntersectionObserver' in window ) || ! el ) {
					self._icResumePlayOnAppear();
					return;
				}
				self._icPlayOnAppearIO = new IntersectionObserver( function ( entries ) {
					entries.forEach( function ( entry ) {
						if ( entry.isIntersecting ) {
							self._icResumePlayOnAppear();
						}
					} );
				}, {
					root: null,
					rootMargin: '-50% 0px -50% 0px',
					threshold: 0
				} );
				self._icPlayOnAppearIO.observe( el );
			},

			_icResumePlayOnAppear: function () {
				let self = this;
				if ( self._icPlayOnAppearIO ) {
					try { self._icPlayOnAppearIO.disconnect(); } catch ( e ) {}
					self._icPlayOnAppearIO = null;
				}
				if ( ! self._icPlayOnAppearPending ) {
					return;
				}
				self._icPlayOnAppearPending = false;
				self._icHasEntered = true;
				if ( self._icTimeline ) {
					try { self._icTimeline.play(); } catch ( e ) {}
					self._icTimeline = null;
				}
			},

			_icClearPlayOnAppear: function () {
				let self = this;
				if ( self._icPlayOnAppearIO ) {
					try { self._icPlayOnAppearIO.disconnect(); } catch ( e ) {}
					self._icPlayOnAppearIO = null;
				}
				self._icPlayOnAppearPending = false;
				self._icTimeline = null;
			},

			run: function () {
				let $scope = this.$element;
				let self = this;

				if ( typeof HAMotion === 'undefined' ) {
return;
}

let $wrapper = $scope.find( '.ha-ic-wrapper' );
				let $group = $scope.find( '.ha-ic-group' );
				let $container = $scope.find( '.ha-ic-container' );
				let $headings = $scope.find( '.ha-ic-headings' );
				let $cards = $scope.find( '.ha-ic-card' );

				if ( !$cards.length || !$wrapper.length ) {
					return;
				}

				// Kill previous tweens / timelines to avoid duplicates in editor
				if ( self._icMm ) {
					try { self._icMm.revert(); } catch ( e ) {}
					self._icMm = null;
				}
			self._icClearPlayOnAppear();
if ( self._icSeq ) {
self._icSeq.kill();
self._icSeq = null;
}


			// A timeline killed mid-entrance leaves its inline styles behind
			// (oversized scale, offset, opacity) which the loading class cannot
			// override — reset them synchronously so that state is never painted
			$wrapper.addClass( 'ha-ic--loading' );
			HAMotion.clearProps( $cards.get() );
HAMotion.clearProps( $group.get() );
if ( $container.length ) {
HAMotion.clearProps( $container.get() );
}
HAMotion.clearProps( $headings.get() );

// Invalidate any pending async init from an earlier run() call,
			// otherwise overlapping runs build two live timelines at once
			self._icRunToken = ( self._icRunToken || 0 ) + 1;
			let runToken = self._icRunToken;

			let didInit = false;
			let doInit = function () {
				if ( didInit ) {
					return;
				}
				// A newer run() started meanwhile — discard this stale init
				if ( runToken !== self._icRunToken ) {
					return;
				}
				didInit = true;
				$wrapper.removeClass( 'ha-ic--loading' );
				self._runCycle( $scope );
			};

				// Safety fallback: never leave headings hidden if image loading stalls
				setTimeout( doInit, 5000 );

				// Preload background images before animating
				if ( typeof imagesLoaded !== 'undefined' ) {
					try {
						imagesLoaded( $scope.find( '.ha-ic-card__img' ).get(), { background: true }, doInit );
					} catch ( e ) {
						doInit();
					}
				} else {
					doInit();
				}
			},

		_runCycle: function ( $scope ) {
			let self = this;

			// Defensive: never build a new timeline while a stale one is alive
			if ( self._icMm ) {
				try { self._icMm.revert(); } catch ( e ) {}
				self._icMm = null;
			}

			let $wrapper = $scope.find( '.ha-ic-wrapper' );
				let $group = $scope.find( '.ha-ic-group' );
				let $container = $scope.find( '.ha-ic-container' );
				let $headings = $scope.find( '.ha-ic-headings' );
				let $cardElements = $scope.find( '.ha-ic-card' );
				let cardEls = $cardElements.get();
				let count = cardEls.length;
				if ( !count ) {
					return;
				}

			let settings = self.getElementSettings() || {};
			let mode = settings.ha_ic_animation_mode || $wrapper.data( 'animation-mode' ) || 'variation-1';
			let direction = settings.ha_ic_direction || 'bottom';
			let rotationDir = 'counter-clockwise' === settings.ha_ic_rotation_direction ? -1 : 1;
			let pauseOnHover = 'yes' === settings.ha_ic_pause_rotation_on_hover;
			let playOnAppear = 'yes' === settings.ha_ic_play_on_appear;
			// Counter-clockwise entrance: orbit the fan rotations a full turn in the
			// opposite direction. Targets end at the same angle (mod 360), so the
			// final ring layout stays identical to the clockwise one.
			let spinOffset = 1 === rotationDir ? 0 : -360;

				// Physics defaults from demo
				let getRadius = function ( settingKey ) {
					let value = settings[settingKey];
					if ( typeof value === 'object' && value !== null ) {
						value = value.size;
					}
					if ( value !== undefined && value !== '' && value !== null ) {
						let parsed = parseFloat( value );
						if ( !isNaN( parsed ) ) {
							return parsed;
						}
					}
					return null;
				};
				let radius = null;
				if ( elementorFrontend && elementorFrontend.utils && elementorFrontend.utils.controls ) {
					let responsiveValue = elementorFrontend.utils.controls.getResponsiveControlValue( settings, 'ha_ic_radius', 'size' );
					if ( responsiveValue !== undefined && responsiveValue !== '' && responsiveValue !== null ) {
						let parsed = parseFloat( responsiveValue );
						if ( !isNaN( parsed ) ) {
							radius = parsed;
						}
					}
				}
				if ( radius === null ) {
					let radiusDesktop = getRadius( 'ha_ic_radius_desktop' );
					let radiusMobile = getRadius( 'ha_ic_radius_mobile' );
					radius = radiusDesktop !== null ? radiusDesktop : ( radiusMobile !== null ? radiusMobile : 250 );
				}
				let radius1Base = null;
				if ( elementorFrontend && elementorFrontend.utils && elementorFrontend.utils.controls ) {
					let responsiveValue = elementorFrontend.utils.controls.getResponsiveControlValue( settings, 'ha_ic_radius1', 'size' );
					if ( responsiveValue !== undefined && responsiveValue !== '' && responsiveValue !== null ) {
						let parsed = parseFloat( responsiveValue );
						if ( !isNaN( parsed ) ) {
							radius1Base = parsed;
						}
					}
				}
				if ( radius1Base === null ) {
					radius1Base = getRadius( 'ha_ic_radius1' );
				}
				if ( radius1Base === null ) {
					let radius1Tablet = getRadius( 'ha_ic_radius1_tablet' );
					let radius1Mobile = getRadius( 'ha_ic_radius1_mobile' );
					radius1Base = radius1Tablet !== null ? radius1Tablet : ( radius1Mobile !== null ? radius1Mobile : 50 );
				}
				let staggerRaw = settings.ha_ic_stagger;
				let stagger = staggerRaw !== undefined && staggerRaw !== '' ? parseFloat( staggerRaw ) : ( mode === 'variation-3' ? 0.15 : 0.1 );
				if ( mode === 'variation-3' && settings.ha_ic_stagger_v3 !== undefined && settings.ha_ic_stagger_v3 !== '' ) {
					let sv3 = parseFloat( settings.ha_ic_stagger_v3 );
					if ( !isNaN( sv3 ) ) {
						stagger = sv3;
					}
				}
				let entranceDuration = settings.ha_ic_entrance_duration !== undefined && settings.ha_ic_entrance_duration !== '' ? parseFloat( settings.ha_ic_entrance_duration ) : 0.5;
				let headingDuration = settings.ha_ic_heading_duration !== undefined && settings.ha_ic_heading_duration !== '' ? parseFloat( settings.ha_ic_heading_duration ) : 1;
				let groupDuration = settings.ha_ic_group_duration !== undefined && settings.ha_ic_group_duration !== '' ? parseFloat( settings.ha_ic_group_duration ) : 20;
				let flipInterval = settings.ha_ic_flip_interval !== undefined && settings.ha_ic_flip_interval !== '' ? parseFloat( settings.ha_ic_flip_interval ) : 2;
				let initialScale = settings.ha_ic_initial_scale !== undefined && settings.ha_ic_initial_scale !== '' ? parseFloat( settings.ha_ic_initial_scale ) : 3;
				let initialOpacity = 0.8;
				if ( settings.ha_ic_initial_opacity !== undefined ) {
					if ( typeof settings.ha_ic_initial_opacity === 'object' && settings.ha_ic_initial_opacity.size !== undefined ) {
						let v = parseFloat( settings.ha_ic_initial_opacity.size );
						if ( !isNaN( v ) ) { initialOpacity = v; }
					} else if ( settings.ha_ic_initial_opacity !== '' ) {
						let v = parseFloat( settings.ha_ic_initial_opacity );
						if ( !isNaN( v ) ) { initialOpacity = v; }
					}
				}

				// Variation-3 group rotates container, others rotate group
				let breakPoint = '53em';
				self._icRotationTweens = [];

// Rebuild when the viewport crosses the breakpoint (replaces the old matchMedia context).
let mql = window.matchMedia( '(min-width: ' + breakPoint + ')' ),
	lastMatch = mql.matches,
	onMediaChange = function () {
		if ( mql.matches === lastMatch ) { return; }
		lastMatch = mql.matches;
		self.run();
	},
	cycleCleanup = null;

if ( mql.addEventListener ) { mql.addEventListener( 'change', onMediaChange ); } else { mql.addListener( onMediaChange ); }

self._icMm = {
	revert: function () {
		if ( mql.removeEventListener ) { mql.removeEventListener( 'change', onMediaChange ); } else { mql.removeListener( onMediaChange ); }
		if ( cycleCleanup ) { cycleCleanup(); cycleCleanup = null; }
	}
};

cycleCleanup = ( function () {
let image = $scope.find( '.ha-ic-card__img' ).get( 0 );
let sliceAngle = ( 2 * Math.PI ) / count;

HAMotion.clearProps( cardEls );
HAMotion.clearProps( $group.get(0) );
if ( $container.length ) {
HAMotion.clearProps( $container.get(0) );
}
HAMotion.clearProps( $headings.get() );


					let entranceEnd = 0;
					let tl;

// A random card flips (a free-standing tween that stops with the sequence).
let flipRandomCard = function () {
	let handle = HAMotion.tweenTo( cardEls[ Math.floor( Math.random() * count ) ], { rotateY: '+=180' } );
	if ( tl ) { tl._children.push( handle ); }
};

					if ( mode === 'variation-1' ) {
						let radius1 = radius1Base + ( image ? image.clientHeight / 2 : 60 );
						let radius2 = radius - radius1;

						// Base offsets on the wrapper itself (not the window) so the
						// scaled cards always start fully outside the widget bounds —
						// clipped by overflow — in both the editor preview and frontend
						let wrapWidth = $wrapper.outerWidth() || window.innerWidth;
						let wrapHeight = $wrapper.outerHeight() || window.innerHeight;
						let offsetY = wrapHeight / 2 + ( image ? image.clientHeight * 1.5 : 120 );
						let offsetX = wrapWidth / 2 + ( image ? image.clientWidth * 1.5 : 120 );
						let entranceFrom = {
							stagger: stagger,
							duration: 0.5,
							opacity: initialOpacity,
							scale: initialScale,
						};

						if ( 'top' === direction ) {
							entranceFrom.y = -offsetY;
							entranceFrom.rotateX = 180 * rotationDir;
						} else if ( 'left' === direction ) {
							entranceFrom.x = -offsetX;
							entranceFrom.rotateY = -180 * rotationDir;
						} else if ( 'right' === direction ) {
							entranceFrom.x = offsetX;
							entranceFrom.rotateY = 180 * rotationDir;
						} else {
							entranceFrom.y = offsetY;
							entranceFrom.rotateX = -180 * rotationDir;
						}

						tl = HAMotion.seq();
self._icSeq = tl;
tl.from( cardEls, entranceFrom )
								.set( cardEls, {
									transformOrigin: 'center ' + ( radius1 + ( image ? image.clientHeight / 2 : 60 ) ) + 'px',
								} )
								.set( $group.get( 0 ), {
									transformStyle: 'preserve-3d',
								} )
								.to( cardEls, {
									y: -radius1,
									duration: entranceDuration,
									ease: 'power1.out',
								} )
								.to(
									cardEls,
									{
										rotation: function ( index ) {
											return ( index * 360 ) / count + spinOffset;
										},
										rotateY: 15,
										duration: 1,
										ease: 'power1.out',
									},
									'<'
								)
							.to( cardEls, {
								x: function ( index ) {
									return Math.round( radius2 * Math.cos( sliceAngle * index - Math.PI / 4 ) );
								},
								y: function ( index ) {
									return Math.round( radius2 * Math.sin( sliceAngle * index - Math.PI / 4 ) ) - radius1;
								},
								rotation: function ( index ) {
									return ( index + 1 ) * ( 360 / count ) + spinOffset;
								},
							} )
								.to(
									cardEls,
									{
										rotateY: 180,
										opacity: initialOpacity,
										duration: 1,
									},
									'<'
								)
							.from(
								$headings.get(),
								{
									opacity: 0,
									filter: 'blur(60px)',
									duration: headingDuration,
								},
								'<'
							);

							entranceEnd = tl.duration();

						tl.to( cardEls, {
							repeat: -1,
							duration: flipInterval,
							onRepeat: function () {
								flipRandomCard();
							},
						} );

						let rotationTween = HAMotion.tweenTo( $group.get( 0 ), {
							rotation: 360 * rotationDir,
							duration: groupDuration,
							repeat: -1,
							ease: 'none',
						} );
						tl.add( rotationTween, '<-=' + flipInterval );
						self._icRotationTweens.push( rotationTween );
					} else if ( mode === 'variation-2' ) {
							tl = HAMotion.seq();
self._icSeq = tl;
tl.from( cardEls, {
x: function ( index ) {
let w = image ? image.clientWidth : 80;
									return index % 2 ? -window.innerWidth / 2 - w * 4 : window.innerWidth / 2 + w * 4;
								},
							rotation: function ( index ) {
								return index % 2 ? -90 * rotationDir : 90 * rotationDir;
							},
								delay: function ( index ) {
									return Math.floor( index / 2 ) * stagger;
								},
								duration: 1,
								opacity: initialOpacity,
								scale: initialScale,
								ease: 'power4.out',
							} )
								.set( cardEls, {
									scale: function ( index ) {
										return index > count / 2 - 1 ? -1 : 1;
									},
								} )
								.to( cardEls, {
									y: function ( index ) {
										return ( index >= Math.floor( count / 2 ) ? 1 : -1 ) * radius;
									},
									duration: entranceDuration,
									ease: 'power2.out',
								} )
								.set( cardEls, {
									transformOrigin: 'center ' + ( radius + ( image ? image.clientHeight / 2 : 60 ) ) + 'px',
									y: function ( index ) {
										if ( index >= Math.floor( count / 2 ) ) {
											return -radius;
										}
									},
								} )
							.to( cardEls, {
								rotation: function ( index ) {
									return index > count / 2 - 1 ? ( ( count - index - 1 ) * 360 ) / count + spinOffset : ( index * 360 ) / count + spinOffset;
								},
								opacity: initialOpacity,
								duration: 1,
								ease: 'power2.out',
							} )
							.from(
								$headings.get(),
								{
									opacity: 0,
									filter: 'blur(60px)',
									duration: 1.5,
								},
								'<-=1'
							);

							entranceEnd = tl.duration();

						tl.to( cardEls, {
							repeat: -1,
							duration: flipInterval,
							onRepeat: function () {
								flipRandomCard();
							},
						} );

						let rotationTween = HAMotion.tweenTo( $group.get( 0 ), {
							rotation: 360 * rotationDir,
							duration: groupDuration,
							repeat: -1,
							ease: 'none',
						} );
						tl.add( rotationTween, '<-=1.5' );
						self._icRotationTweens.push( rotationTween );
						} else {
							// variation-3
						tl = HAMotion.seq();
self._icSeq = tl;
tl.set( cardEls, {
x: function ( index ) {
return Math.round( radius * Math.cos( sliceAngle * index - Math.PI / 4 ) );
},
y: function ( index ) {
return Math.round( radius * Math.sin( sliceAngle * index - Math.PI / 4 ) );
},
rotation: function ( index ) {
return ( index + 1 ) * ( 360 / count );
},
}, 0 );
tl.set( cardEls, {
								opacity: 0,
								scale: 0,
								x: 0,
								y: 0,
								duration: 2,
							} )
								.to( cardEls, {
									stagger: stagger,
									opacity: 1,
									scale: 1,
									duration: 1,
									x: function ( index ) {
										return Math.round( radius * Math.cos( sliceAngle * index - Math.PI / 4 ) );
									},
									y: function ( index ) {
										return Math.round( radius * Math.sin( sliceAngle * index - Math.PI / 4 ) );
									},
									rotation: function ( index ) {
										return ( index + 1 ) * ( 360 / count ) + 360 * rotationDir;
									},
								} )
							.to(
								$group.get( 0 ),
								{
									rotation: rotationDir * 360 - 90,
									duration: 3,
									ease: 'power4.out',
								},
								0
							)
							.from(
								$headings.get(),
								{
									opacity: 0,
									filter: 'blur(60px)',
									duration: headingDuration,
								},
								1
							);

							entranceEnd = tl.duration();

							tl.to( cardEls, {
								repeat: -1,
								duration: flipInterval,
								onRepeat: function () {
									flipRandomCard();
								}
							} );

					let containerTarget = $container.length ? $container.get( 0 ) : $group.get( 0 );
					let rotationTween = HAMotion.tweenTo( containerTarget, {
						rotation: 1 === rotationDir ? '+=360' : '-=360',
						duration: groupDuration,
						ease: 'none',
						repeat: -1,
					} );
					tl.add( rotationTween, 0 );
					self._icRotationTweens.push( rotationTween );
					}

					if ( playOnAppear && ! self._icHasEntered && entranceEnd > 0 ) {
						// Hold the entrance until the widget reaches the center of the
						// viewport while scrolling, then play from the beginning.
						tl.pause( 0 );
						self._icPlayOnAppearPending = true;
						self._icTimeline = tl;
						self._icObservePlayOnAppear( $wrapper[ 0 ] );
					} else {
						if ( self._icHasEntered && ! self._icReplayEntrance && entranceEnd > 0 ) {
							tl.seek( entranceEnd + 0.001 );
						}
						self._icHasEntered = true;
					}
					self._icReplayEntrance = false;

					return function () {
if ( tl ) {
tl.kill();
}
};
}() );


				// Pause the rotation while the mouse is over an image, resume on mouse out
				$wrapper.off( '.icRotationPause' );
				$cardElements.off( '.icRotationPause' );
				clearTimeout( self._icResumeTimer );
				if ( pauseOnHover ) {
					$cardElements.on( 'mouseenter.icRotationPause', function () {
						clearTimeout( self._icResumeTimer );
						self._icSetRotationPaused( true );
					} );
					$cardElements.on( 'mouseleave.icRotationPause', function () {
						// Cards orbit around the ring, so a card may slide out from
						// under the cursor while another is still hovered. Only resume
						// once no card is hovered, with a short delay to avoid flicker.
						var stillHovered = cardEls.some( function ( el ) {
							return el.matches( ':hover' );
						} );
						if ( stillHovered ) {
							return;
						}
						clearTimeout( self._icResumeTimer );
						self._icResumeTimer = setTimeout( function () {
							self._icSetRotationPaused( false );
						}, 60 );
					} );
					// Rebuilt while the mouse is already over an image (editor toggle):
					// start paused instead of waiting for the next mouseenter
					var hoveredOnInit = cardEls.some( function ( el ) {
						return el.matches( ':hover' );
					} );
					if ( hoveredOnInit ) {
						self._icSetRotationPaused( true );
					}
				}
			}

		} );

		// Hook into Elementor's frontend ready event with svg draw
		elementorFrontend.hooks.addAction( 'frontend/element_ready/ha-image-cycle.default', function ( $scope ) {
			elementorFrontend.elementsHandler.addHandler( haImageCycleHandler, { $element: $scope } );
		} );

	} );

}( jQuery ) );
