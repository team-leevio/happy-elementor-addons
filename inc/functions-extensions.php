<?php

/**
 * Filters function defination
 *
 * @package Happy_Addons
 * @since 2.13.0
 * @author Leevio
 *
 */
defined('ABSPATH') || die();

if (! function_exists('ha_is_adminbar_menu_enabled')) {
	/**
	 * Check if Adminbar is enabled
	 *
	 * @return bool
	 */
	function ha_is_adminbar_menu_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/adminbar_menu', true);
	}
}

if (! function_exists('ha_is_background_overlay_enabled')) {
	/**
	 * Check if Background Overlay is enabled
	 *
	 * @return bool
	 */
	function ha_is_background_overlay_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/background_overlay', true);
	}
}

if (! function_exists('ha_is_css_transform_enabled')) {
	/**
	 * Check if CSS Transform is enabled
	 *
	 * @return bool
	 */
	function ha_is_css_transform_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/css_transform', true);
	}
}

if (! function_exists('ha_is_floating_effects_enabled')) {
	/**
	 * Check if Floating Effects is enabled
	 *
	 * @return bool
	 */
	function ha_is_floating_effects_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/floating_effects', true);
	}
}

if (! function_exists('ha_is_grid_layer_enabled')) {
	/**
	 * Check if Grid Layer is enabled
	 *
	 * @return bool
	 */
	function ha_is_grid_layer_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/grid_layer', true);
	}
}

if (! function_exists('ha_is_wrapper_link_enabled')) {
	/**
	 * Check if Wrapper Link is enabled
	 *
	 * @return bool
	 */
	function ha_is_wrapper_link_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/wrapper_link', true);
	}
}

if (! function_exists('ha_is_happy_clone_enabled')) {
	/**
	 * Check if Happy Clone is enabled
	 *
	 * @return bool
	 */
	function ha_is_happy_clone_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/happy_clone', true);
	}
}

if (! function_exists('ha_is_on_demand_cache_enabled')) {
	/**
	 * Check if On Demand Cache is enabled
	 *
	 * @return bool
	 */
	function ha_is_on_demand_cache_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/on_demand_cache', true);
	}
}

if (! function_exists('ha_is_equal_height_enabled')) {
	/**
	 * Check if equal height is enabled
	 *
	 * @return bool
	 */
	function ha_is_equal_height_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/equal_height', true);
	}
}


if (! function_exists('ha_is_shape_divider_enabled')) {
	/**
	 * Check if Happy Shape Divider is enabled
	 *
	 * @return bool
	 */
	function ha_is_shape_divider_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters('happyaddons/extensions/shape_divider', true);
	}
}

if (! function_exists('ha_is_liquid_glass_enabled')) {
	/**
	 * Check if Liquid Glass is enabled
	 *
	 * @return bool
	 */
	function ha_is_liquid_glass_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters( 'happyaddons/extensions/liquid_glass', true );
	}
}

if (! function_exists('ha_is_background_hover_effect_enabled')) {
	/**
	 * Check if Background Hover Effect is enabled
	 *
	 * @return bool
	 */
	function ha_is_background_hover_effect_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters( 'happyaddons/extensions/background_hover_effect', true );
	}
}

if (! function_exists('ha_is_foreground_overlay_enabled')) {
	/**
	 * Check if Foreground Overlay is enabled
	 *
	 * @return bool
	 */
	function ha_is_foreground_overlay_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters( 'happyaddons/extensions/foreground_overlay', true );
	}
}

if (! function_exists('ha_is_button_fixed_size_enabled')) {
	/**
	 * Check if Button Fixed Size is enabled
	 *
	 * @return bool
	 */
	function ha_is_button_fixed_size_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters( 'happyaddons/extensions/button_fixed_size', true );
	}
}

if (! function_exists('ha_is_widget_background_overlay_enabled')) {
	/**
	 * Check if Widget Background Overlay is enabled
	 *
	 * @return bool
	 */
	function ha_is_widget_background_overlay_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters( 'happyaddons/extensions/widget_background_overlay', true );
	}
}

if (! function_exists('ha_is_text_stroke_enabled')) {
	/**
	 * Check if Text Stroke is enabled
	 *
	 * @return bool
	 */
	function ha_is_text_stroke_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters( 'happyaddons/extensions/text_stroke', true );
	}
}

if (! function_exists('ha_is_scroll_flow_enabled')) {
	/**
	 * Check if Scroll Flow is enabled
	 *
	 * @return bool
	 */
	function ha_is_scroll_flow_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return apply_filters( 'happyaddons/extensions/scroll_flow', true );
	}
}

if ( ! function_exists( 'ha_is_atomic_integration_enabled' ) ) {
	/**
	 * Check if the Elementor V4 (Atomic) integration switch is on
	 *
	 * @return bool
	 */
	function ha_is_atomic_integration_enabled() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return \Happy_Addons\Elementor\Classes\Atomic_Manager::is_enabled();
	}
}

if ( ! function_exists( 'ha_is_atomic_environment_supported' ) ) {
	/**
	 * Check if Elementor 4+ with the Atomic experiment is available
	 *
	 * @return bool
	 */
	function ha_is_atomic_environment_supported() { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
		return \Happy_Addons\Elementor\Classes\Atomic_Manager::is_environment_supported();
	}
}
