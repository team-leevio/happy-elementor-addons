/**
 * HAMotion: a tiny, dependency-free animation helper for Happy Addons (GPL-2.0-or-later).
 *
 * It covers the small part of a tween / timeline / scroll-trigger API that the Heading Text Animation,
 * Appearing Image Animation, Text Scroll, SVG Draw and Image Cycle features need, using the Web Animations API,
 * so the plugin does not ship any GPL-incompatible animation library.
 *
 *   HAMotion.set( targets, vars )
 *   HAMotion.timeline( { delay } ) -> .from() .to() .fromTo() .set() .play() .restart() .progress( p ) .kill() .duration()
 *   HAMotion.trigger( { trigger, start, end, scrub, pin, onEnter, onLeaveBack, onUpdate } ) -> { kill, refresh }
 *   HAMotion.delayedCall( seconds, fn ) -> { kill }
 *   HAMotion.ease( 'power2.out' ) -> CSS easing string
 */
( function ( w ) {
	'use strict';

	var doc = w.document;

	/* ---------------------------------------------------------------- easing */

	function clamp01( v ) { return v < 0 ? 0 : ( v > 1 ? 1 : v ); }

	function out( f ) { return function ( t ) { return 1 - f( 1 - t ); }; }
	function inOut( f ) { return function ( t ) { return t < 0.5 ? f( t * 2 ) / 2 : 1 - f( ( 1 - t ) * 2 ) / 2; }; }

	function bounceOut( t ) {
		var n = 7.5625, d = 2.75;
		if ( t < 1 / d ) { return n * t * t; }
		if ( t < 2 / d ) { return n * ( t -= 1.5 / d ) * t + 0.75; }
		if ( t < 2.5 / d ) { return n * ( t -= 2.25 / d ) * t + 0.9375; }
		return n * ( t -= 2.625 / d ) * t + 0.984375;
	}

	function backIn( s ) { return function ( t ) { return t * t * ( ( s + 1 ) * t - s ); }; }

	function elasticOut( a, p ) {
		a = Math.max( 1, a || 1 ); p = p || 0.3;
		var s = p / ( Math.PI * 2 ) * Math.asin( 1 / a );
		return function ( t ) {
			return 0 === t ? 0 : ( 1 === t ? 1 : a * Math.pow( 2, -10 * t ) * Math.sin( ( t - s ) * ( Math.PI * 2 ) / p ) + 1 );
		};
	}

	var base = {
		power1: function ( t ) { return t * t; },
		power2: function ( t ) { return t * t * t; },
		power3: function ( t ) { return t * t * t * t; },
		power4: function ( t ) { return t * t * t * t * t; },
		sine: function ( t ) { return 1 - Math.cos( t * Math.PI / 2 ); },
		expo: function ( t ) { return 0 === t ? 0 : Math.pow( 2, 10 * ( t - 1 ) ); },
		circ: function ( t ) { return 1 - Math.sqrt( 1 - t * t ); }
	};

	/** Returns a function ( t ) => eased t for a GSAP-style name such as "power2.out" or "back.out(1.7)". */
	function easeFn( name ) {
		name = String( name || 'power1.out' ).replace( /\s+/g, '' );
		var m = name.match( /^([a-z0-9]+)(?:\.(in|out|inOut))?(?:\(([^)]*)\))?$/i );
		if ( ! m ) { return out( base.power1 ); }
		var type = m[ 1 ].toLowerCase(), dir = m[ 2 ] || 'out', args = m[ 3 ] ? m[ 3 ].split( ',' ).map( parseFloat ) : [];

		if ( 'none' === type || 'linear' === type ) { return function ( t ) { return t; }; }

		var f;
		if ( base[ type ] ) {
			f = base[ type ];
			return 'in' === dir ? f : ( 'out' === dir ? out( f ) : inOut( f ) );
		}
		if ( 'back' === type ) {
			var s = isNaN( args[ 0 ] ) ? 1.70158 : args[ 0 ];
			f = backIn( s );
			return 'in' === dir ? f : ( 'out' === dir ? out( f ) : inOut( backIn( s * 1.525 ) ) );
		}
		if ( 'elastic' === type ) {
			var eo = elasticOut( args[ 0 ], args[ 1 ] );
			return 'out' === dir ? eo : ( 'in' === dir ? function ( t ) { return 1 - eo( 1 - t ); } : inOut( function ( t ) { return 1 - eo( 1 - t ); } ) );
		}
		if ( 'bounce' === type ) {
			return 'out' === dir ? bounceOut : ( 'in' === dir ? function ( t ) { return 1 - bounceOut( 1 - t ); } : inOut( function ( t ) { return 1 - bounceOut( 1 - t ); } ) );
		}
		return out( base.power1 );
	}

	var supportsLinear = ( function () {
		try { return !! ( w.CSS && w.CSS.supports && w.CSS.supports( 'animation-timing-function', 'linear(0, 1)' ) ); } catch ( e ) { return false; }
	}() ), easeCache = {};

	function ease( name ) {
		name = name || 'power1.out';
		if ( easeCache[ name ] ) { return easeCache[ name ]; }
		var res;
		if ( /^(none|linear)/.test( name ) ) { res = 'linear'; }
		else if ( ! supportsLinear ) { res = 'ease-out'; }
		else {
			var f = easeFn( name ), pts = [], i, n = 48;
			for ( i = 0; i <= n; i++ ) { pts.push( + f( i / n ).toFixed( 4 ) ); }
			res = 'linear(' + pts.join( ',' ) + ')';
		}
		easeCache[ name ] = res;
		return res;
	}

	/* -------------------------------------------------------------- targets */

	function toArray( t ) {
		if ( ! t ) { return []; }
		if ( 'string' === typeof t ) { return Array.prototype.slice.call( doc.querySelectorAll( t ) ); }
		if ( t.jquery || ( t.length !== undefined && ! t.nodeType && 'function' !== typeof t.item ) || t instanceof w.NodeList || t instanceof w.HTMLCollection ) {
			return Array.prototype.slice.call( t );
		}
		return [ t ];
	}

	/* ---------------------------------------------------------------- state */

	var TRANSFORM_KEYS = { x: 0, y: 0, xPercent: 0, yPercent: 0, rotation: 0, rotationX: 0, rotationY: 0, scale: 1, scaleX: 1, scaleY: 1 };
	// CSS properties whose natural "no effect" value cannot be read back reliably.
	var CSS_DEFAULTS = { clipPath: 'inset(0px 0px 0px 0px)', filter: 'blur(0px)' };
	var SPECIAL = { transformOrigin: 1, perspective: 1, ease: 1, duration: 1, delay: 1, stagger: 1, repeat: 1, onRepeat: 1, yoyo: 1, onComplete: 1, force3D: 1, autoAlpha: 1, overwrite: 1, immediateRender: 1, clearProps: 1 };

	var states = new w.WeakMap();

	function getState( el ) {
		var s = states.get( el );
		if ( ! s ) { s = { t: {}, css: {} }; states.set( el, s ); }
		return s;
	}

	function kebab( p ) { return p.replace( /[A-Z]/g, function ( c ) { return '-' + c.toLowerCase(); } ); }

	function transformString( t ) {
		var g = function ( k ) { return undefined !== t[ k ] ? t[ k ] : TRANSFORM_KEYS[ k ]; },
			sx = undefined !== t.scaleX ? t.scaleX : g( 'scale' ), sy = undefined !== t.scaleY ? t.scaleY : g( 'scale' );
		return 'translate3d(' + g( 'x' ) + 'px,' + g( 'y' ) + 'px,0) translate(' + g( 'xPercent' ) + '%,' + g( 'yPercent' ) + '%) rotate(' + g( 'rotation' ) + 'deg) rotateY(' + g( 'rotationY' ) + 'deg) rotateX(' + g( 'rotationX' ) + 'deg) scale(' + sx + ',' + sy + ')';
	}

	function hasTransform( vars ) {
		for ( var k in vars ) { if ( k in TRANSFORM_KEYS ) { return true; } }
		return false;
	}

	/** Expands autoAlpha into opacity and visibility, and splits the vars into transform and css parts. */
	function normalize( vars ) {
		var o = {}, k;
		for ( k in vars ) {
			if ( 'autoAlpha' === k ) { o.opacity = vars[ k ]; o.visibility = vars[ k ] > 0 ? 'inherit' : 'hidden'; }
			else if ( 'rotateX' === k ) { o.rotationX = vars[ k ]; }
			else if ( 'rotateY' === k ) { o.rotationY = vars[ k ]; }
			else if ( 'rotateZ' === k ) { o.rotation = vars[ k ]; }
			else { o[ k ] = vars[ k ]; }
		}
		return o;
	}

	function currentCss( el, prop ) {
		var st = getState( el );
		if ( undefined !== st.css[ prop ] ) { return st.css[ prop ]; }
		if ( undefined !== CSS_DEFAULTS[ prop ] ) { return CSS_DEFAULTS[ prop ]; }
		var cs = w.getComputedStyle( el );
		return cs[ prop ];
	}

	function applyInline( el, vars ) {
		var v = normalize( vars ), st = getState( el ), k;
		if ( hasTransform( v ) ) {
			for ( k in v ) { if ( k in TRANSFORM_KEYS ) { st.t[ k ] = v[ k ]; } }
			el.style.transform = transformString( st.t );
		}
		for ( k in v ) {
			if ( k in TRANSFORM_KEYS ) { continue; }
			if ( 'transformOrigin' === k ) { el.style.transformOrigin = v[ k ]; continue; }
			if ( 'perspective' === k ) { el.style.perspective = v[ k ] + 'px'; continue; }
			if ( SPECIAL[ k ] ) { continue; }
			var val = v[ k ];
			el.style[ k ] = 'number' === typeof val && /^(width|height|top|left|right|bottom)$/.test( k ) ? val + 'px' : val;
			st.css[ k ] = el.style[ k ];
		}
	}

	function set( targets, vars ) {
		toArray( targets ).forEach( function ( el ) { applyInline( el, vars ); } );
	}

	/* ------------------------------------------------------------ stagger */

	function staggerDelays( n, stagger ) {
		var each = 0, from = 'start', i, out = [], mid = ( n - 1 ) / 2;
		if ( 'number' === typeof stagger ) { each = stagger; }
		else if ( stagger && 'object' === typeof stagger ) { each = stagger.each || 0; from = undefined !== stagger.from ? stagger.from : 'start'; }
		if ( ! each ) { return new Array( n ).fill( 0 ); }

		var order = [];
		for ( i = 0; i < n; i++ ) { order.push( i ); }
		if ( 'random' === from ) {
			for ( i = n - 1; i > 0; i-- ) { var j = Math.floor( Math.random() * ( i + 1 ) ), tmp = order[ i ]; order[ i ] = order[ j ]; order[ j ] = tmp; }
			order.forEach( function ( pos, idx ) { out[ pos ] = idx * each; } );
			return out;
		}
		for ( i = 0; i < n; i++ ) {
			var d;
			if ( 'end' === from ) { d = n - 1 - i; }
			else if ( 'center' === from ) { d = Math.abs( i - mid ); }
			else if ( 'edges' === from ) { d = mid - Math.abs( i - mid ); }
			else if ( 'number' === typeof from ) { d = Math.abs( i - from ); }
			else { d = i; }
			out.push( d * each );
		}
		return out;
	}

	/* ------------------------------------------------------------ timeline */

	function Timeline( opts ) {
		opts = opts || {};
		this._tweens = [];
		this._anims = [];
		this._end = 0;
		this._delay = opts.delay || 0;
		this._built = false;
		this._killed = false;
	}

	/** Builds one tween record: per element start and end state. */
	Timeline.prototype._add = function ( mode, targets, a, b, pos ) {
		var self = this, els = toArray( targets ), vars = 'fromTo' === mode ? b : a, fromVars = 'fromTo' === mode ? normalize( a ) : null;
		var dur = undefined !== vars.duration ? vars.duration : 0.5, d = undefined !== vars.delay ? vars.delay : 0;
		var start = undefined === pos ? this._end : pos;
		var delays = staggerDelays( els.length, vars.stagger ), v = normalize( vars ), items = [];

		els.forEach( function ( el, i ) {
			var st = getState( el ), from = {}, to = {}, k, origin = v.transformOrigin || ( fromVars && fromVars.transformOrigin );
			if ( origin ) { el.style.transformOrigin = origin; }

			if ( 'from' === mode ) {
				for ( k in v ) {
					if ( SPECIAL[ k ] ) { continue; }
					from[ k ] = v[ k ];
					to[ k ] = k in TRANSFORM_KEYS ? ( undefined !== st.t[ k ] ? st.t[ k ] : TRANSFORM_KEYS[ k ] ) : currentCss( el, k );
				}
			} else {
				for ( k in v ) {
					if ( SPECIAL[ k ] ) { continue; }
					to[ k ] = v[ k ];
					from[ k ] = k in TRANSFORM_KEYS ? ( undefined !== st.t[ k ] ? st.t[ k ] : TRANSFORM_KEYS[ k ] ) : currentCss( el, k );
				}
				if ( fromVars ) { for ( k in fromVars ) { if ( ! SPECIAL[ k ] ) { from[ k ] = fromVars[ k ]; } } }
			}

			// Track the end state, so that following tweens start from it.
			if ( 'from' !== mode ) {
				for ( k in to ) {
					if ( k in TRANSFORM_KEYS ) { st.t[ k ] = to[ k ]; } else { st.css[ k ] = to[ k ]; }
				}
			}

			items.push( { el: el, from: from, to: to, delay: start + d + delays[ i ] } );
			self._end = Math.max( self._end, start + d + delays[ i ] + dur );
		} );

		// Immediately show the first frame ("from" tweens render at once), like the original API.
		this._tweens.push( { items: items, dur: dur, ease: vars.ease, vars: v, onComplete: vars.onComplete } );
		return this;
	};

	Timeline.prototype.from = function ( t, vars, pos ) { return this._add( 'from', t, vars, null, pos ); };
	Timeline.prototype.to = function ( t, vars, pos ) { return this._add( 'to', t, vars, null, pos ); };
	Timeline.prototype.fromTo = function ( t, a, b, pos ) { return this._add( 'fromTo', t, a, b, pos ); };
	Timeline.prototype.set = function ( t, vars ) { set( t, vars ); return this; };
	Timeline.prototype.duration = function () { return this._end + this._delay; };

	Timeline.prototype._build = function () {
		if ( this._built || this._killed ) { return; }
		this._built = true;
		var self = this;

		this._tweens.forEach( function ( tw ) {
			tw.items.forEach( function ( it ) {
				var kfFrom = {}, kfTo = {}, tFrom = {}, tTo = {}, k, hasT = false;
				for ( k in it.to ) {
					if ( k in TRANSFORM_KEYS ) { tFrom[ k ] = it.from[ k ]; tTo[ k ] = it.to[ k ]; hasT = true; }
					else { kfFrom[ kebab( k ) ] = it.from[ k ]; kfTo[ kebab( k ) ] = it.to[ k ]; }
				}
				if ( hasT ) {
					var st = getState( it.el ),
						fullFrom = w.Object.assign( {}, st.t, tFrom ), fullTo = w.Object.assign( {}, st.t, tTo );
					kfFrom.transform = transformString( fullFrom );
					kfTo.transform = transformString( fullTo );
				}
				// Numbers for length properties need a unit.
				[ kfFrom, kfTo ].forEach( function ( kf ) {
					[ 'width', 'height', 'top', 'left', 'right', 'bottom' ].forEach( function ( p ) {
						if ( 'number' === typeof kf[ p ] ) { kf[ p ] = kf[ p ] + 'px'; }
					} );
				} );

				var anim;
				try {
					anim = it.el.animate( [ kfFrom, kfTo ], {
						duration: Math.max( tw.dur * 1000, 1 ),
						delay: ( it.delay + self._delay ) * 1000,
						easing: ease( tw.ease || 'power1.out' ),
						fill: 'both'
					} );
				} catch ( e ) { return; }
				anim.pause();
				anim._haTween = tw;
				self._anims.push( anim );
			} );
		} );

		// onComplete of a tween: when its last animation finishes.
		this._tweens.forEach( function ( tw ) {
			if ( 'function' !== typeof tw.onComplete ) { return; }
			var last = null, lastEnd = -1;
			self._anims.forEach( function ( a ) {
				if ( a._haTween === tw ) {
					var e = a.effect.getComputedTiming().endTime;
					if ( e > lastEnd ) { lastEnd = e; last = a; }
				}
			} );
			if ( last ) { last.onfinish = function () { tw.onComplete(); }; }
		} );
	};

	Timeline.prototype.play = function () {
		this._build();
		this._anims.forEach( function ( a ) { a.play(); } );
		return this;
	};

	Timeline.prototype.restart = function () {
		this._build();
		this._anims.forEach( function ( a ) { a.currentTime = 0; a.play(); } );
		return this;
	};

	Timeline.prototype.pause = function () {
		this._anims.forEach( function ( a ) { a.pause(); } );
		return this;
	};

	/** Seek: p is 0..1 of the whole timeline. */
	Timeline.prototype.progress = function ( p ) {
		this._build();
		var t = clamp01( p ) * this.duration() * 1000;
		this._anims.forEach( function ( a ) { a.pause(); a.currentTime = t; } );
		return this;
	};

	Timeline.prototype.kill = function () {
		this._killed = true;
		this._anims.forEach( function ( a ) { try { a.cancel(); } catch ( e ) {} } );
		this._anims = [];
		return this;
	};

	function timeline( opts ) { return new Timeline( opts ); }

	/** Tweens targets in a one-off timeline. */
	function to( targets, vars ) { var tl = timeline(); tl.to( targets, vars, 0 ); tl.play(); return tl; }
	function fromTo( targets, a, b ) { var tl = timeline(); tl.fromTo( targets, a, b, 0 ); tl.play(); return tl; }

	function delayedCall( seconds, fn ) {
		var id = w.setTimeout( fn, seconds * 1000 );
		return { kill: function () { w.clearTimeout( id ); } };
	}

	/* ------------------------------------------------------ scroll triggers */

	var triggers = [], listening = false, ticking = false;

	function vpPos( token, vh ) {
		var m = String( token ).match( /^(top|center|bottom|-?[\d.]+%|-?[\d.]+(?:px)?)?(?:([+-])=([\d.]+)(px|%)?)?$/ );
		if ( ! m ) { return 0; }
		var base = m[ 1 ], v = 0;
		if ( 'top' === base ) { v = 0; }
		else if ( 'center' === base ) { v = vh / 2; }
		else if ( 'bottom' === base ) { v = vh; }
		else if ( base && /%$/.test( base ) ) { v = parseFloat( base ) / 100 * vh; }
		else if ( base ) { v = parseFloat( base ); }
		if ( m[ 2 ] ) {
			var off = parseFloat( m[ 3 ] );
			if ( '%' === m[ 4 ] ) { off = off / 100 * vh; }
			v += '+' === m[ 2 ] ? off : -off;
		}
		return v;
	}

	function elPos( token, h ) {
		if ( 'top' === token ) { return 0; }
		if ( 'center' === token ) { return h / 2; }
		if ( 'bottom' === token ) { return h; }
		if ( /%$/.test( token ) ) { return parseFloat( token ) / 100 * h; }
		return parseFloat( token ) || 0;
	}

	/** "top 85%" -> scroll position (px) at which the trigger's top meets 85% of the viewport. */
	function scrollAt( str, trigger, pinOffset ) {
		var parts = String( str || 'top bottom' ).trim().split( /\s+/ ), rect = trigger.getBoundingClientRect(),
			top = rect.top + ( w.pageYOffset || doc.documentElement.scrollTop ) - ( pinOffset || 0 ),
			vh = w.innerHeight || doc.documentElement.clientHeight;
		return top + elPos( parts[ 0 ] || 'top', rect.height ) - vpPos( parts[ 1 ] || 'bottom', vh );
	}

	function Trigger( o ) {
		this.o = o;
		this.el = o.trigger;
		this.cur = 0;       // smoothed progress
		this.target = 0;    // raw progress
		this.zone = undefined;
		this.pinY = 0;
		this.dead = false;
		this.measure();
		triggers.push( this );
		listen();
		this.update( true );
	}

	Trigger.prototype.measure = function () {
		var o = this.o;
		var at = function ( v, el, pin ) { return 'function' === typeof v ? v( el ) : scrollAt( v, el, pin ); };
		this.start = at( o.start || 'top bottom', this.el, this.pinY );
		this.end = o.end ? at( o.end, this.el, this.pinY ) : this.start;
		if ( this.end < this.start ) { this.end = this.start; }
	};

	Trigger.prototype.update = function ( initial ) {
		if ( this.dead ) { return false; }
		var o = this.o, y = w.pageYOffset || doc.documentElement.scrollTop, range = this.end - this.start, busy = false;

		this.target = range > 0 ? clamp01( ( y - this.start ) / range ) : ( y >= this.start ? 1 : 0 );

		if ( o.onEnter || o.onLeave || o.onEnterBack || o.onLeaveBack ) {
			// Zones: 0 = before start, 1 = between start and end, 2 = after end (only when there is an end).
			var zone = y < this.start ? 0 : ( range > 0 && y >= this.end ? 2 : 1 ), prev = this.zone;
			if ( undefined === prev ) { prev = 0; }
			if ( zone !== prev ) {
				if ( prev < zone ) {
					if ( 0 === prev && o.onEnter ) { o.onEnter( this ); }
					if ( zone > 1 && o.onLeave ) { o.onLeave( this ); }
				} else {
					if ( 2 === prev && o.onEnterBack ) { o.onEnterBack( this ); }
					if ( 0 === zone && o.onLeaveBack ) { o.onLeaveBack( this ); }
				}
			}
			this.zone = zone;
		}

		if ( o.scrub || o.onUpdate ) {
			var smooth = 'number' === typeof o.scrub ? o.scrub : 0;
			if ( smooth > 0 && ! initial ) {
				var now = w.performance.now(), dt = this.last ? Math.min( now - this.last, 100 ) / 1000 : 0.016;
				this.last = now;
				this.cur += ( this.target - this.cur ) * ( 1 - Math.exp( -dt / ( smooth * 0.35 ) ) );
				if ( Math.abs( this.target - this.cur ) < 0.0005 ) { this.cur = this.target; this.last = 0; } else { busy = true; }
			} else {
				this.cur = this.target;
			}
			if ( o.onUpdate ) { o.onUpdate( this.cur, this ); }
		}

		if ( o.pin ) {
			this.pinY = Math.max( 0, Math.min( y - this.start, range ) );
			o.pin.style.transform = this.pinY ? 'translate3d(0,' + this.pinY + 'px,0)' : '';
		}

		return busy;
	};

	Trigger.prototype.refresh = function () { this.measure(); this.update( true ); };

	Trigger.prototype.kill = function () {
		this.dead = true;
		var i = triggers.indexOf( this );
		if ( i > -1 ) { triggers.splice( i, 1 ); }
		if ( this.o.pin ) { this.o.pin.style.transform = ''; }
	};

	function frame() {
		ticking = false;
		var busy = false;
		triggers.slice().forEach( function ( t ) { if ( t.update() ) { busy = true; } } );
		if ( busy ) { request(); }
	}

	function request() {
		if ( ! ticking ) { ticking = true; w.requestAnimationFrame( frame ); }
	}

	var resizeTimer;
	function listen() {
		if ( listening ) { return; }
		listening = true;
		w.addEventListener( 'scroll', request, { passive: true } );
		w.addEventListener( 'resize', function () {
			w.clearTimeout( resizeTimer );
			resizeTimer = w.setTimeout( refresh, 120 );
		} );
		w.addEventListener( 'load', function () { refresh(); } );
	}

	function refresh() {
		triggers.slice().forEach( function ( t ) { t.measure(); } );
		request();
	}

	function trigger( o ) {
		if ( ! o || ! o.trigger ) { return { kill: function () {}, refresh: function () {} }; }
		if ( o.trigger.jquery ) { o.trigger = o.trigger[ 0 ]; }
		if ( o.pin && o.pin.jquery ) { o.pin = o.pin[ 0 ]; }
		return new Trigger( o );
	}


	/* ------------------------------------------------------------------------
	 * Sequence: a small requestAnimationFrame timeline (own clock). Unlike the Web Animations based
	 * Timeline above, tweens compose freely on the same element (x, y, rotation, ...), values can be
	 * functions of the element index, "+=" relative values, repeating tweens and timed "set" calls
	 * are supported. Used by the Image Cycle widget.
	 * --------------------------------------------------------------------- */

	var ticking2 = [], raf2 = 0, last2 = 0;

	function tick2( now ) {
		var dt = Math.min( ( now - last2 ) / 1000, 0.1 );
		last2 = now;
		ticking2.slice().forEach( function ( sq ) { sq._advance( dt ); } );
		raf2 = ticking2.length ? w.requestAnimationFrame( tick2 ) : 0;
	}

	function startTicker( sq ) {
		if ( ticking2.indexOf( sq ) < 0 ) { ticking2.push( sq ); }
		if ( ! raf2 ) { last2 = w.performance.now(); raf2 = w.requestAnimationFrame( tick2 ); }
	}

	function stopTicker( sq ) {
		var i = ticking2.indexOf( sq );
		if ( i > -1 ) { ticking2.splice( i, 1 ); }
	}

	function num( v ) { return parseFloat( v ); }

	/** Interpolates the numbers of two strings with the same template, e.g. blur(60px) -> blur(0px). */
	function lerpString( a, b, t ) {
		var na = String( a ).match( /-?[\d.]+/g ), i = 0;
		if ( ! na ) { return t >= 1 ? b : a; }
		return String( b ).replace( /-?[\d.]+/g, function ( m ) {
			var from = undefined !== na[ i ] ? parseFloat( na[ i ] ) : parseFloat( m );
			i++;
			return + ( from + ( parseFloat( m ) - from ) * t ).toFixed( 4 );
		} );
	}

	var DISCRETE = { transformOrigin: 1, transformStyle: 1, visibility: 1, willChange: 1 };

	function readValue( el, key ) {
		var st = getState( el );
		if ( key in TRANSFORM_KEYS ) { return undefined !== st.t[ key ] ? st.t[ key ] : TRANSFORM_KEYS[ key ]; }
		if ( undefined !== st.css[ key ] ) { return st.css[ key ]; }
		if ( undefined !== CSS_DEFAULTS[ key ] ) { return CSS_DEFAULTS[ key ]; }
		return w.getComputedStyle( el )[ key ];
	}

	function writeValue( el, key, value ) {
		var st = getState( el );
		if ( key in TRANSFORM_KEYS ) { st.t[ key ] = value; st.dirtyT = true; }
		else { st.css[ key ] = value; st.dirtyC = true; }
	}

	function flush( el ) {
		var st = getState( el ), k;
		if ( st.dirtyT ) { el.style.transform = transformString( st.t ); st.dirtyT = false; }
		if ( st.dirtyC ) {
			for ( k in st.css ) { el.style[ k ] = st.css[ k ]; }
			st.dirtyC = false;
		}
	}

	function parsePos( pos, seq ) {
		if ( undefined === pos || null === pos ) { return seq._end; }
		if ( 'number' === typeof pos ) { return pos; }
		var m = String( pos ).match( /^<(?:([+-])=([\d.]+))?$/ );
		if ( m ) { return Math.max( 0, seq._lastStart + ( m[ 1 ] ? ( '-' === m[ 1 ] ? -1 : 1 ) * parseFloat( m[ 2 ] ) : 0 ) ); }
		return seq._end;
	}

	/** Creates a tween record. mode: 'from' | 'to' | 'set'. */
	function makeTween( targets, vars, mode ) {
		var els = toArray( targets ), v = normalize( vars ), fn = function ( val, i, el ) { return 'function' === typeof val ? val( i, el, els ) : val; },
			tw = {
				mode: mode, dur: 'set' === mode ? 0 : ( undefined !== vars.duration ? vars.duration : 0.5 ),
				ease: easeFn( vars.ease || 'power1.out' ), repeat: vars.repeat || 0, onRepeat: vars.onRepeat,
				items: [], start: 0, paused: false, pausedAt: 0, pausedAcc: 0, cycle: 0
			}, each = 'number' === typeof vars.stagger ? vars.stagger : ( vars.stagger && vars.stagger.each ) || 0,
			sdelays = staggerDelays( els.length, vars.stagger );

		els.forEach( function ( el, i ) {
			var item = { el: el, props: [], delay: num( fn( vars.delay, i, el ) ) || 0, started: false, done: false }, k;
			item.delay += each ? sdelays[ i ] : 0;
			// With from / to the origin applies at once; a timed set() changes it at its position.
			if ( el && vars.transformOrigin && 'set' !== mode ) { el.style.transformOrigin = fn( vars.transformOrigin, i, el ); }
			for ( k in v ) {
				if ( SPECIAL[ k ] && ! ( 'transformOrigin' === k && 'set' === mode ) ) { continue; }
				var val = fn( v[ k ], i, el );
				if ( undefined === val ) { continue; }
				item.props.push( { key: k, val: val } );
			}
			tw.items.push( item );
		} );

		if ( 'from' === mode ) {
			// Immediately render the "from" state; the tween then runs towards the current state.
			tw.items.forEach( function ( it ) {
				it.props.forEach( function ( p ) {
					p.from = p.val;
					p.to = readValue( it.el, p.key );
					writeValue( it.el, p.key, p.from );
				} );
				it.started = true;
				flush( it.el );
			} );
		}
		return tw;
	}

	function Seq() {
		this.tweens = [];
		this.time = 0;
		this._end = 0;
		this._lastStart = 0;
		this.playing = true;
		this.killed = false;
		this._children = [];
		startTicker( this );
	}

	Seq.prototype._place = function ( tw, pos ) {
		tw.start = parsePos( pos, this );
		this._lastStart = tw.start;
		if ( 'set' === tw.mode ) { tw.dur = 0; }
		if ( ! tw.repeat ) {
			var maxDelay = 0;
			tw.items.forEach( function ( it ) { maxDelay = Math.max( maxDelay, it.delay ); } );
			this._end = Math.max( this._end, tw.start + maxDelay + tw.dur );
		}
		this.tweens.push( tw );
		// Anything positioned at time 0 renders at once ("set" and the first frame).
		if ( 0 === tw.start ) { this._renderTween( tw, 0 ); }
		return this;
	};

	Seq.prototype.from = function ( t, vars, pos ) { return this._place( makeTween( t, vars, 'from' ), pos ); };
	Seq.prototype.to = function ( t, vars, pos ) { return this._place( makeTween( t, vars, 'to' ), pos ); };
	Seq.prototype.set = function ( t, vars, pos ) { return this._place( makeTween( t, vars, 'set' ), pos ); };
	Seq.prototype.add = function ( handle, pos ) {
		if ( handle && handle._tw ) {
			var tw = handle._tw;
			handle._seq && handle._seq.kill( true );
			handle._seq = this;
			this._place( tw, pos );
		}
		return this;
	};
	Seq.prototype.duration = function () { return this._end; };

	Seq.prototype._renderTween = function ( tw, t ) {
		var local = t - tw.start - tw.pausedAcc;
		if ( tw.paused ) { return; }
		tw.items.forEach( function ( it ) {
			if ( it.done ) { return; }
			var lt = local - it.delay;
			if ( lt < 0 ) { return; }

			if ( ! it.started ) {
				it.started = true;
				it.props.forEach( function ( p ) {
					var cur = readValue( it.el, p.key );
					p.from = cur;
					if ( 'string' === typeof p.val && /^[+-]=/.test( p.val ) ) { p.to = num( cur ) + ( '-' === p.val.charAt( 0 ) ? -1 : 1 ) * num( p.val.slice( 2 ) ); }
					else { p.to = p.val; }
				} );
			}

			var prog;
			if ( tw.dur <= 0 ) { prog = 1; }
			else if ( tw.repeat ) {
				var cyc = Math.floor( lt / tw.dur );
				prog = ( lt / tw.dur ) - cyc;
				if ( cyc > tw.cycle ) {
					tw.cycle = cyc;
					if ( 'function' === typeof tw.onRepeat ) { tw.onRepeat(); }
				}
			} else { prog = Math.min( lt / tw.dur, 1 ); }

			var e = tw.ease( prog );
			it.props.forEach( function ( p ) {
				var val;
				if ( DISCRETE[ p.key ] ) { val = prog > 0 || tw.dur <= 0 ? p.to : p.from; }
				else if ( 'number' === typeof p.to || ! isNaN( num( p.to ) ) && ! /[a-z(]/i.test( String( p.to ) ) ) { val = num( p.from ) + ( num( p.to ) - num( p.from ) ) * e; }
				else { val = lerpString( p.from, p.to, e ); }
				writeValue( it.el, p.key, val );
			} );
			flush( it.el );
			if ( ! tw.repeat && prog >= 1 ) { it.done = true; }
		} );

		// A repeating tween without targets is a timer: it still needs to count cycles.
		if ( tw.repeat && ! tw.items.length ) { return; }
	};

	Seq.prototype._render = function ( t ) {
		var self = this;
		this.tweens.forEach( function ( tw ) { self._renderTween( tw, t ); } );
	};

	Seq.prototype._advance = function ( dt ) {
		if ( this.killed || ! this.playing ) { return; }
		this.time += dt;
		this._render( this.time );
	};

	Seq.prototype.play = function () { this.playing = true; startTicker( this ); return this; };

	/** pause( t ) also seeks to t. */
	Seq.prototype.pause = function ( t ) {
		this.playing = false;
		if ( undefined !== t ) { this.time = t; this._render( t ); }
		return this;
	};

	Seq.prototype.seek = function ( t ) { this.time = t; this._render( t ); return this; };

	Seq.prototype.kill = function ( keepChildren ) {
		this.killed = true;
		stopTicker( this );
		if ( ! keepChildren ) { this._children.forEach( function ( c ) { c.kill(); } ); }
		this._children = [];
		return this;
	};

	function seq() { return new Seq(); }

	/** A free-standing tween on its own clock: returns a handle with play / pause / kill (and can be moved into a Seq). */
	function tweenTo( targets, vars ) {
		var sq = new Seq(), tw = makeTween( targets, vars, 'to' ), handle;
		sq._place( tw, 0 );
		handle = {
			_tw: tw, _seq: sq,
			pause: function () {
				if ( tw.paused ) { return handle; }
				var sqq = handle._seq;
				tw.paused = true; tw.pausedAt = sqq.time; return handle;
			},
			play: function () {
				if ( ! tw.paused ) { return handle; }
				tw.pausedAcc += handle._seq.time - tw.pausedAt; tw.paused = false; return handle;
			},
			kill: function () { handle._seq.kill( true ); }
		};
		return handle;
	}

	/** Resets the inline styles that Sequence and set() write. */
	function clearProps( targets ) {
		toArray( targets ).forEach( function ( el ) {
			el.style.transform = '';
			el.style.opacity = '';
			el.style.filter = '';
			el.style.transformOrigin = '';
			el.style.transformStyle = '';
			states.delete( el );
		} );
	}

	/** Stops everything running on these elements (Sequences keep a list through their children). */
	function killTweensOf() {}

	w.HAMotion = {
		ease: ease,
		easeFn: easeFn,
		set: set,
		to: to,
		fromTo: fromTo,
		timeline: timeline,
		trigger: trigger,
		refresh: refresh,
		delayedCall: delayedCall,
		staggerDelays: staggerDelays,
		toArray: toArray,
		seq: seq,
		tweenTo: tweenTo,
		clearProps: clearProps
	};
}( window ) );
