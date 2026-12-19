<?php

namespace Happy_Addons\Elementor\Classes;


defined('ABSPATH') || die();

class Api_Handler {
    public static $catwise_free_widget_map = [];
    public static $disabled_widgets = [];

    public static $featureMap = [];
    public static $disabled_features = [];
    public static $active_widgets = [];

    const FEATURES_DB_KEY = 'happyaddons_inactive_features';
    const WIDGETS_DB_KEY = 'happyaddons_inactive_widgets';
    const CONSENT_DB_KEY = 'happy-elementor-addons_allow_tracking';
    const CACHE_DB_KEY = 'happy-elementor-addons_wizard_cache_key';
    const WIZARD_CACHE_FIX  = "happy-elementor-x98237938759348573";
    const MAX_WIZARD_CACHE_LENGTH = 1048576;

    public static function ha_wizard_routes()
    {
        /* Get Ends */
        register_rest_route('happy/v1', '/wizard/dummy', array(
            'methods' => 'GET',
            'callback' => [__CLASS__,'ha_wizard_get_dummy_data'],
            'permission_callback' => function () {
                return current_user_can( 'manage_options' );
            }
        ));

        register_rest_route('happy/v1', '/wizard/cache', array(
            'methods' => 'GET',
            'callback' => [__CLASS__,'ha_wizard_get_cache_data'],
            'permission_callback' => function () {
                return current_user_can( 'manage_options' );
            }
        ));

        register_rest_route('happy/v1', '/wizard/preset/normal', array(
            'methods' => 'GET',
            'callback' => [__CLASS__,'ha_wizard_get_preset'],
            'permission_callback' => function () {
                return current_user_can( 'manage_options' );
            }
        ));

        register_rest_route('happy/v1', '/wizard/preset/pro', array(
            'methods' => 'GET',
            'callback' => [__CLASS__,'ha_wizard_get_preset_pro'],
            'permission_callback' => function () {
                return current_user_can( 'manage_options' );
            }
        ));


        /* Get Ends */
        register_rest_route('happy/v1', '/wizard/save', array(
            'methods' => 'POST',
            'callback' => [__CLASS__,'ha_wizard_save_data'],
            'permission_callback' => function () {
                return current_user_can( 'manage_options' );
            }
        ));

        register_rest_route('happy/v1', '/wizard/save-cache', array(
            'methods' => 'POST',
            'callback' => [__CLASS__,'ha_wizard_save_cache_data'],
            'permission_callback' => function () {
                return current_user_can( 'manage_options' );
            }
        ));

        register_rest_route('happy/v1', '/wizard/skip', array(
            'methods' => 'POST',
            'callback' => [__CLASS__,'ha_wizard_skip'],
            'permission_callback' => function () {
                return current_user_can( 'manage_options' );
            }
        ));
    }

    public static function ha_wizard_get_dummy_data(){

        $widgets = Extensions_Manager::get_local_features_map();
        $widgets = array_keys($widgets);

        $skip = [
        'background-overlay',
        'floating-effects',
        'css-transform',
        'column-extended',
        'equal-height',
        'shape-divider',
        'wrapper-link'
        ];

        $response = array_diff($widgets,$skip);

        return false;
    }

    public static function ha_wizard_get_preset(){
        self::$disabled_widgets = ["image-compare","justified-gallery","carousel","skills","gradient-heading","wpform","ninjaform","calderaform","weform","dual-button","number","flip-box","calendly","pricing-table","step-flow","gravityforms","news-ticker","bar-chart","twitter-feed","post-tab","taxonomy-list","threesixty-rotation","fluent-form","data-table","social-share","image-hover-effect","event-calendar","link-hover","mailchimp","content-switcher","image-stack-group"];
        self::haGetWidgetList();

        self::$disabled_features = ["grid-layer","advanced-tooltip","text-stroke"];
        self::haGetFeatureList();

        $response = [
            'info'    => 'Preset data for regular users',
            'widgets' => [
                'all' => self::$catwise_free_widget_map,
                'disabled' => self::$disabled_widgets
            ],
            'features'=>[
                'all' => self::$featureMap,
                'disabled' => self::$disabled_features
            ]
        ];

        return $response;
    }

    public static function ha_wizard_get_preset_pro(){
        self::$disabled_widgets = ["image-compare","carousel","skills","gradient-heading","wpform","ninjaform","calderaform","weform","number","flip-box","calendly","pricing-table","gravityforms","news-ticker","bar-chart","twitter-feed","post-tab","taxonomy-list","threesixty-rotation","fluent-form","data-table","social-share","event-calendar","link-hover","image-stack-group"];
        self::haGetWidgetList();

        self::$disabled_features = ["grid-layer","advanced-tooltip","text-stroke"];
        self::haGetFeatureList();

        $response = [
            'info'    => 'Preset data for advanced users',
            'widgets' => [
                'all' => self::$catwise_free_widget_map,
                'disabled' => self::$disabled_widgets
            ],
            'features'=>[
                'all' => self::$featureMap,
                'disabled' => self::$disabled_features
            ]
        ];

        return $response;
    }


    public static function ha_wizard_save_data(\WP_REST_Request $request){
        $data = json_decode( $request->get_body() );

        if($data){
            if(isset($data->widget) && (is_array($data->widget) || is_object($data->widget))){
                $widgets_map = Widgets_Manager::get_widgets_map();
                unset( $widgets_map[ Widgets_Manager::get_base_widget_key() ] );
                $known_widgets = array_map( 'strval', array_keys( $widgets_map ) );
                $inactive_widgets = array_values( array_intersect( array_map( 'strval', (array) $data->widget ), $known_widgets ) );
                Widgets_Manager::save_inactive_widgets( $inactive_widgets );
            }
            if(isset($data->features) && (is_array($data->features) || is_object($data->features))){
                $features_map = Extensions_Manager::get_features_map();
                if ( ha_has_pro() ) {
                    $features_map = array_merge( $features_map, Extensions_Manager::get_pro_features_map() );
                }
                $known_features = array_map( 'strval', array_keys( $features_map ) );
                $features = array_values( array_intersect( array_map( 'strval', (array) $data->features ), $known_features ) );
                $always_on_features = Extensions_Manager::get_always_on_features();
                if ( ! empty( $always_on_features ) ) {
                    $features = array_values( array_diff( $features, $always_on_features ) );
                }
                Extensions_Manager::save_inactive_features( $features );
            }

            if ( isset( $data->consent ) ) {
                self::apply_tracking_consent( 'yes' === $data->consent );
            }

            update_option(HAPPY_ADDONS_WIZARD_REDIRECTION_FLAG,1);
            delete_option(self::CACHE_DB_KEY);
        }

        $response = [
            'status'  => 200,
            'info'    => 'Save wizard settings',
            'dump'    => $data
        ];

        return $response;
    }

    /**
     * Apply the tracking choice made in the setup wizard through Appsero Insights,
     * so the weekly event is scheduled on opt-in and cancelled on opt-out.
     *
     * @param bool $allowed Whether the administrator gave consent.
     */
    protected static function apply_tracking_consent( $allowed ) {
        $appsero = \Happy_Addons\Elementor\Base::instance()->appsero;

        if ( ! $appsero ) {
            return;
        }

        $insights = $appsero->insights();

        if ( $allowed && ! $insights->tracking_allowed() ) {
            $insights->optin();
        } elseif ( ! $allowed && $insights->tracking_allowed() ) {
            $insights->optout();
        }
    }

    public static function ha_wizard_skip(\WP_REST_Request $request){

        $stat = update_option(HAPPY_ADDONS_WIZARD_REDIRECTION_FLAG,1);

        $response = [
            'status'  => 200,
            'info'    => 'Skipped the setup',
            'update'  => $stat
        ];

        return $response;
    }

    public static function ha_wizard_save_cache_data(\WP_REST_Request $request){
        $data = $request->get_body();

        if($data && strlen($data) <= self::MAX_WIZARD_CACHE_LENGTH){
            $decoded = json_decode( $data );
            if ( is_array( $decoded ) || is_object( $decoded ) ) {
                update_option( self::CACHE_DB_KEY, wp_json_encode( $decoded ) );
            }
        }

        $response = [
            'status'  => 200,
            'info'    => 'Preset data for advanced users',
            'dump'    => json_decode( $data )
        ];

        return $response;
    }

    public static function ha_wizard_get_cache_data(){
        $data = get_option(self::CACHE_DB_KEY,'');
        $data = json_decode($data);
        $response = [
            'status'  => 200,
            'info'    => 'Cache data',
            'data'    => $data
        ];
        return $response;
    }

    public static function ha_wizard_get_widgets(){
        self::$disabled_widgets = Widgets_Manager::get_inactive_widgets();
        self::haGetWidgetList();

        $response = [
            'all' => self::$catwise_free_widget_map,
            'disabled' => self::$disabled_widgets
        ];

        return $response;
    }

    protected static function haGetWidgetList(){
		$default_active = Widgets_Manager::get_default_active_widget();
		self::$active_widgets = array_intersect($default_active,self::$disabled_widgets);
        $widgets = Widgets_Manager::get_widgets_map();
        unset( $widgets[ Widgets_Manager::get_base_widget_key() ] );

        array_walk($widgets, function($item, $key){
		    $item["cat"] = isset($item["cat"]) ? $item["cat"] : 'general';
		    self::$catwise_free_widget_map[$item["cat"]][$key] = [
		        'slug' => $key,
		        'demo' => isset($item["demo"])? $item["demo"]: '',
		        'title' => $item["title"],
		        'icon' => $item["icon"],
		        'is_pro' => isset($item["is_pro"])? $item["is_pro"]: false,
                // 'is_active' => (!in_array($key, self::$disabled_widgets))?true:false
                'is_active' => (!in_array($key, self::$active_widgets))?true:false
		    ];

            sort(self::$catwise_free_widget_map[$item["cat"]]);
		});
    }

    protected static function haGetFeatureList(){
        $faetures = Extensions_Manager::get_local_features_map();

        array_walk($faetures, function($item, $key){
		    self::$featureMap[$key] = [
		        'slug' => $key,
		        'demo' => isset($item["demo"])? $item["demo"]: '',
		        'title' => $item["title"],
		        'icon' => $item["icon"],
		        'is_pro' => isset($item["is_pro"])? $item["is_pro"]: false,
                'is_active' => (!in_array($key, self::$disabled_features))?true:false
		    ];
		});
    }
}
