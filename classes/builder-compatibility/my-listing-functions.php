<?php

defined( 'ABSPATH' ) || die();

if(!function_exists( 'hfe_render_header' )){
    function hfe_render_header(){ // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
        global $ha__template_ids;
        if($ha__template_ids[0] == null){
            return;
        }

        do_action('happyaddons/template/before_header');
        echo '<div class="ekit-template-content-markup ekit-template-content-header">';
            echo \Happy_Addons\Elementor\Classes\Theme_Builder::render_builder_data($ha__template_ids[0]); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Elementor rendered template.
        echo '</div>';
        do_action('happyaddons/template/after_header');
    }
}

if(!function_exists( 'get_hfe_header_id' )){
    function get_hfe_header_id(){ // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
        global $ha__template_ids;
        return $ha__template_ids[0];
    }
}

if(!function_exists( 'hfe_render_footer' )){
    function hfe_render_footer(){ // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
        global $ha__template_ids;
        if($ha__template_ids[1] == null){
            return;
        }

        do_action('happyaddons/template/before_header');
        echo '<div class="ekit-template-content-markup ekit-template-content-header">';
            echo \Happy_Addons\Elementor\Classes\Theme_Builder::render_builder_data($ha__template_ids[1]); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Elementor rendered template.
        echo '</div>';
        do_action('happyaddons/template/after_header');
    }
}

if(!function_exists( 'get_hfe_footer_id' )){
    function get_hfe_footer_id(){ // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- public ha_ API, renaming would break callers.
        global $ha__template_ids;
        return $ha__template_ids[1];
    }
}
