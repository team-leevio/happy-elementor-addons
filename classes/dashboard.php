<?php
/**
 * Dashboard manager
 *
 * Package: Happy_Addons
 * @since 2.0.0
 */
namespace Happy_Addons\Elementor\Classes;

defined( 'ABSPATH' ) || die();

class Dashboard {

    const PAGE_SLUG = 'happy-addons';

    const WIZARD_PAGE_SLUG = 'happy-addons-setup-wizard';

    const LICENSE_PAGE_SLUG = 'happy-addons-license';

    const WIDGETS_NONCE = 'ha_save_dashboard';

    const WIZARD_NONCE = 'wp_rest';

    static $menu_slug = '';

    public static $catwise_widget_map = [];
    public static $catwise_free_widget_map = [];

    static $wizard_slug = '';

    public static function is_page() {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only check of the current admin page slug.
        $page = isset( $_GET['page'] ) ? sanitize_text_field( wp_unslash( $_GET['page'] ) ) : '';

        return self::PAGE_SLUG === $page || self::LICENSE_PAGE_SLUG === $page;
    }

    public static function remove_all_notices() {
        if ( self::is_page() ) {
            remove_all_actions( 'admin_notices' );
            remove_all_actions( 'all_admin_notices' );
        }
    }

    public static function activation_redirect() {
        if ( get_option( HAPPY_ADDONS_REDIRECTION_FLAG, false ) ) {
			delete_option( HAPPY_ADDONS_REDIRECTION_FLAG );
			wp_safe_redirect( ha_get_dashboard_link() );
			exit;
		}

		if ( get_option( HAPPY_ADDONS_WIZARD_REDIRECTION_FLAG, false ) == 'initiate' ) {
			update_option( HAPPY_ADDONS_WIZARD_REDIRECTION_FLAG, 'running' );
			wp_safe_redirect( ha_get_setup_wizard_link() );
			exit;
		}
    }

    public static function add_action_links( $links ) {
        if ( ! current_user_can( 'manage_options' ) ) {
            return $links;
        }

        $links = array_merge( [
            sprintf( '<a href="%s">%s</a>',
                ha_get_dashboard_link(),
                esc_html__( 'Settings', 'happy-elementor-addons' )
            )
        ], $links );
        if ( ! ha_has_pro() ) {
            $links = array_merge( $links, [
                sprintf( '<a target="_blank" style="color:#e2498a; font-weight: bold;" href="%s">%s</a>',
                    'https://happyaddons.com/go/get-pro',
                    esc_html__( 'Get Pro', 'happy-elementor-addons' )
                )
            ] );
        }
        return $links;
    }

    public static function save_data() {
        if ( ! current_user_can( 'manage_options' ) ) {
            return;
        }

        if ( ! check_ajax_referer( self::WIDGETS_NONCE, 'nonce' ) ) {
            wp_send_json_error();
        }
        $posted_data = ! empty( $_POST['data'] ) ? wp_unslash( $_POST['data'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- parsed into an array that is sanitized recursively below.
        $data = [];
        parse_str( $posted_data, $data );
        $data = ha_sanitize_array_recursively( $data );

        ha_safe_do_action( 'happyaddons_save_dashboard_data', $data );

        wp_send_json_success();
    }

    public static function save_widgets_data( $data ) {
        $widgets = ! empty( $data['widgets'] ) ? $data['widgets'] : [];
        $inactive_widgets = array_values( array_diff( array_keys( self::get_real_widgets_map() ), $widgets ) );
        Widgets_Manager::save_inactive_widgets( $inactive_widgets );
    }

    public static function save_features_data( $data ) {
        $features = ! empty( $data['features'] ) ? $data['features'] : [];

        /* Check whether Pro is available and allow to disable pro features */
        $widgets_map = self::get_real_features_map();
        if ( ha_has_pro() ) {
            $widgets_map = array_merge( $widgets_map, Extensions_Manager::get_pro_features_map() );
        }

        $inactive_features = array_values( array_diff( array_keys( $widgets_map ), $features ) );

        /* Always on features can not be disabled */
        $always_on_features = Extensions_Manager::get_always_on_features();
        if ( ! empty( $always_on_features ) ) {
            $inactive_features = array_values( array_diff( $inactive_features, $always_on_features ) );
        }

        Extensions_Manager::save_inactive_features( $inactive_features );
    }

    public static function save_extensions_data( $data ) {
        $extensions = ! empty( $data['extensions'] ) ? $data['extensions'] : [];

        /* Check whether Pro is available and allow to disable pro extensions */
        $extensions_map = self::get_real_extensions_map();
        if ( ha_has_pro() ) {
            $extensions_map = array_merge( $extensions_map, Extensions_Manager::get_pro_extensions_map() );
        }

        $inactive_extensions = array_values( array_diff( array_keys( $extensions_map ), $extensions ) );

        Extensions_Manager::save_inactive_extensions( $inactive_extensions );
    }

    public static function save_credentials_data( $data ) {
        $credentials = ! empty( $data['credentials'] ) ? $data['credentials'] : [];
        Credentials_Manager::save_credentials( $credentials );
    }

    /**
     * Elementor V4 (Atomic) settings. Independent from the V3 lists and only
     * written when the form carries the Atomic marker, so a save that did not
     * render the V4 panel can never wipe them.
     */
    public static function save_atomic_data( $data ) {
        if ( empty( $data['atomic_scope'] ) ) {
            return;
        }

        update_option( Atomic_Manager::OPTION_ENABLED, ! empty( $data['atomic_integration'] ) ? 'on' : 'off' );

        Atomic_Manager::save_active( 'widgets', ! empty( $data['atomic_widgets'] ) ? (array) $data['atomic_widgets'] : [] );
        Atomic_Manager::save_active( 'features', ! empty( $data['atomic_features'] ) ? (array) $data['atomic_features'] : [] );
    }

    public static function disable_unused_widget( $data ) {
        $disable_unused_widgets = ( ( ! empty( $data['disable-unused-widgets'] ) ) && ( 'true' == $data['disable-unused-widgets'] ) ) ? true : false;

		if( $disable_unused_widgets ){
			$inactive_widgets = \Happy_Addons\Elementor\Widgets_Manager::get_inactive_widgets();
			$unuse_widget = self::get_un_usage();
			$disable = array_unique(array_merge( $inactive_widgets, $unuse_widget ));
            Widgets_Manager::save_inactive_widgets( $disable );
		}
    }

    public static function enqueue_scripts( $hook ) {
        // css for dashboard widget
		$screen = \get_current_screen();
		if($screen->id == 'dashboard') {
			wp_enqueue_style(
				'happy-elementor-addons-wp-dashboard',
				HAPPY_ADDONS_ASSETS . 'admin/css/wp-dashboard.min.css',
				null,
				HAPPY_ADDONS_VERSION
			);
		}

        if ( self::$wizard_slug == $hook && current_user_can( 'manage_options' ) ) {
            wp_enqueue_style(
                'happy-elementor-addons-wizard',
                HAPPY_ADDONS_ASSETS . 'admin/css/wizard.min.css',
                null,
                HAPPY_ADDONS_VERSION
            );

            wp_enqueue_script(
                'vue-js-3',
                HAPPY_ADDONS_ASSETS . 'vendor/vue3/vue.global.prod.js',
                null,
                '3.5.48',
                true
            );

            wp_register_script(
                'happy-elementor-addons-wizard',
                HAPPY_ADDONS_ASSETS . 'admin/js/wizard.min.js',
                [ 'jquery', 'vue-js-3' ],
                HAPPY_ADDONS_VERSION,
                true
            );

            $appsero = \Happy_Addons\Elementor\Base::instance()->appsero;

            wp_localize_script(
                'happy-elementor-addons-wizard',
                'HappyWizard',
                [
                    'nonce'   => wp_create_nonce( self::WIZARD_NONCE ),
                    'ajaxUrl' => admin_url( 'admin-ajax.php' ),
                    'apiBase' => get_rest_url( null, 'happy/v1' ),
                    'haAdmin' => admin_url( 'admin.php?page=happy-addons#pro' ),
                    'consent' => ( $appsero && $appsero->insights()->tracking_allowed() ) ? 'yes' : 'no',
                ]
            );

            wp_enqueue_script( 'happy-elementor-addons-wizard' );
        }

        if ( self::$menu_slug !== $hook || ! current_user_can( 'manage_options' ) ) {
            return;
        }

        wp_enqueue_style(
            'happy-icons',
            HAPPY_ADDONS_ASSETS . 'fonts/style.min.css',
            null,
            HAPPY_ADDONS_VERSION
        );

        wp_enqueue_style(
            'huge-icons',
            HAPPY_ADDONS_ASSETS . 'fonts/huge-icons/huge-icons.min.css',
            null,
            HAPPY_ADDONS_VERSION
        );

        wp_enqueue_style(
            'google-nunito-font',
            HAPPY_ADDONS_ASSETS . 'fonts/nunito/stylesheet.css',
            null,
            HAPPY_ADDONS_VERSION
        );

        wp_enqueue_style(
            'happy-elementor-addons-dashboard',
            HAPPY_ADDONS_ASSETS . 'admin/css/dashboard.min.css',
            null,
            HAPPY_ADDONS_VERSION
        );

        /**
         * Magnific popup
         */
        wp_enqueue_style(
            'magnific-popup',
            HAPPY_ADDONS_ASSETS . 'vendor/ha-lightbox/ha-lightbox.css',
            null,
            HAPPY_ADDONS_VERSION
        );

        wp_enqueue_script(
            'jquery-magnific-popup',
            HAPPY_ADDONS_ASSETS . 'vendor/ha-lightbox/ha-lightbox.js',
            ['jquery'],
            HAPPY_ADDONS_VERSION,
            true
        );

        wp_enqueue_script(
            'happy-elementor-addons-dashboard',
            HAPPY_ADDONS_ASSETS . 'admin/js/dashboard.min.js',
            [ 'jquery' ],
            HAPPY_ADDONS_VERSION,
            true
        );

        wp_localize_script(
            'happy-elementor-addons-dashboard',
            'HappyDashboard',
            [
                'nonce' => wp_create_nonce( self::WIDGETS_NONCE ),
                'ajaxUrl' => admin_url( 'admin-ajax.php' ),
                'action' => self::WIDGETS_NONCE,
                'saveChangesLabel' => esc_html__( 'Save Changes', 'happy-elementor-addons' ),
                'savedLabel' => esc_html__( 'Changes Saved', 'happy-elementor-addons' ),
                'noFreeInSection' => esc_html__( 'There is nothing free in this section. Everything here is Pro, you will find it under the Pro filter.', 'happy-elementor-addons' ),
                'noProInSection' => esc_html__( 'There is nothing Pro in this section. Everything here is free, you will find it under the Free filter.', 'happy-elementor-addons' ),
            ]
        );
    }

    private static function get_real_widgets_map() {
        $widgets_map = Widgets_Manager::get_widgets_map();
        unset( $widgets_map[ Widgets_Manager::get_base_widget_key() ] );
        return $widgets_map;
    }

    public static function get_widgets() {
        static $cache = null;

        if ( null !== $cache ) {
            return $cache;
        }

        $widgets_map = self::get_real_widgets_map();

        if ( ! ha_has_pro() ) {
            $widgets_map = array_merge( $widgets_map, Widgets_Manager::get_pro_widget_map() );
        }
        elseif( ha_has_pro() && version_compare( HAPPY_ADDONS_PRO_VERSION, '2.1.0', '<=' ) ) {
			$widgets_map = array_merge( $widgets_map, Widgets_Manager::get_pro_widget_map() );
		}

        uksort( $widgets_map, [ __CLASS__, 'sort_widgets' ] );
        $cache = $widgets_map;

        return $cache;
    }


	public static function get_widget_map_catwise() {
		$widgets = self::get_widgets();
		array_walk($widgets, function($item, $key){
			$item["cat"] = isset($item["cat"]) ? $item["cat"] : 'general'; // this code will be remove after next 2 release
			// Pro registers some categories by label ("Easy Digital Downloads"), use one slug per group.
			$item["cat"] = str_replace( ' ', '-', strtolower( $item["cat"] ) );
		    self::$catwise_widget_map[$item["cat"]][$key] = [
		        'demo' => isset($item["demo"])? $item["demo"]: '',
		        'title' => $item["title"],
		        'icon' => $item["icon"],
		        'is_pro' => isset($item["is_pro"])? $item["is_pro"]: false,
		    	];
			}
		);

		return self::$catwise_widget_map;
	}

    public static function get_free_widget_map_catwise() {
		$widgets = self::get_real_widgets_map();
		array_walk($widgets, function($item, $key){
		    self::$catwise_free_widget_map[isset($item["cat"]) ? $item["cat"] : 'general'][$key] = [
		        'demo' => isset($item["demo"])? $item["demo"]: '',
		        'title' => $item["title"],
		        'icon' => $item["icon"],
		        'is_pro' => isset($item["is_pro"])? $item["is_pro"]: false,
		    ];
		});
		return self::$catwise_free_widget_map;
	}

    private static function get_real_features_map() {
        $widgets_map = Extensions_Manager::get_features_map();
        return $widgets_map;
    }

    private static function get_real_extensions_map() {
        return Extensions_Manager::get_extensions_map();
    }

    public static function get_features() {
        static $cache = null;

        if ( null !== $cache ) {
            return $cache;
        }

        $widgets_map = self::get_real_features_map();

        $widgets_map = array_merge( $widgets_map, Extensions_Manager::get_pro_features_map() );

        uksort( $widgets_map, [ __CLASS__, 'sort_widgets' ] );
        $cache = $widgets_map;

        return $cache;
    }

    public static function get_gsap_features() {
        return array_filter( self::get_features(), function ( $feature_data ) {
            return ! empty( $feature_data['is_gsap'] );
        } );
    }

    public static function get_gsap_widgets() {
        return array_filter( self::get_widgets(), function ( $widget_data ) {
            return ! empty( $widget_data['is_gsap'] );
        } );
    }

    public static function get_extensions() {
        static $cache = null;

        if ( null !== $cache ) {
            return $cache;
        }

        $extensions_map = self::get_real_extensions_map();

        $extensions_map = array_merge( $extensions_map, Extensions_Manager::get_pro_extensions_map() );

        uksort( $extensions_map, [ __CLASS__, 'sort_widgets' ] );
        $cache = $extensions_map;

        return $cache;
    }

    public static function get_credentials() {

        $credentail_map = Credentials_Manager::get_credentials_map();

        $credentail_map = array_merge( $credentail_map, Credentials_Manager::get_pro_credentials_map() );

        return $credentail_map;
    }

    public static function sort_widgets( $k1, $k2 ) {
        return strcasecmp( $k1, $k2 );
    }

    public static function add_menu() {
        self::$menu_slug = add_menu_page(
            __( 'Happy Elementor Addons Dashboard', 'happy-elementor-addons' ),
            __( 'Happy Addons', 'happy-elementor-addons' ),
            'manage_options',
            self::PAGE_SLUG,
            [ __CLASS__, 'render_main' ],
            ha_get_b64_icon(),
            58.5
        );

		if ( 1 != get_option( HAPPY_ADDONS_WIZARD_REDIRECTION_FLAG, false ) ) {
			self::$wizard_slug =  add_menu_page(
				__( 'Setup Wizard', 'happy-elementor-addons' ),
				__( 'Setup Wizard', 'happy-elementor-addons' ),
				'manage_options',
				self::WIZARD_PAGE_SLUG,
				[ __CLASS__, 'wizard_page_wrapper'],
				'',
				null
			);
		}

        $tabs = self::get_tabs();
        if ( is_array( $tabs ) ) {
            foreach ( $tabs as $key => $data ) {
                if ( empty( $data['renderer'] ) || ! is_callable( $data['renderer'] ) ) {
                    continue;
                }

                add_submenu_page(
                    self::PAGE_SLUG,
                    sprintf( /* translators: %s: dynamic value */ __( '%s - Happy Elementor Addons', 'happy-elementor-addons' ), $data['title'] ),
                    $data['title'],
                    'manage_options',
                    self::PAGE_SLUG . '#' . $key,
                    [ __CLASS__, 'render_main' ]
                );
            }
        }
    }

    public static function update_menu_items() {
        if ( ! current_user_can( 'manage_options' ) ) {
            return;
        }

        global $submenu;
        $menu = $submenu[ self::PAGE_SLUG ];
        array_shift( $menu );
        $submenu[ self::PAGE_SLUG ] = $menu;
    }

	public static function get_raw_usage( $format = 'raw' ) {
		static $cache = [];

		if ( isset( $cache[ $format ] ) ) {
			return $cache[ $format ];
		}

		// Read Elementor's stored usage directly. Elementor's own formatter looks up
		// every element's widget type, which boots (and instantiates) all the
		// registered widgets: that is slow and can exhaust memory on this page.
		$usage = get_option( \Elementor\Modules\Usage\Module::OPTION_NAME, [] );
		$widgets_list = [];

		if ( ha_has_pro() ) {
			$all_widgets = self::get_widgets();
		} else {
			$all_widgets = Widgets_Manager::get_local_widgets_map();
		}

		if ( is_array( $usage ) ) {
			foreach ( $usage as $elements ) {
				if ( ! is_array( $elements ) ) {
					continue;
				}

				foreach ( $elements as $element => $data ) {
					if ( in_array( $element, [ 'section', 'column' ], true ) || ! is_array( $data ) ) {
						continue;
					}

					$widget_key = str_replace( 'ha-', '', $element );

					if ( false !== strpos( $element, 'ha-' ) && array_key_exists( $widget_key, $all_widgets ) ) {
						$widgets_list[ $widget_key ] = isset( $data['count'] ) ? $data['count'] : 0;
					}
				}
			}
		}

		$cache[ $format ] = $widgets_list;

		return $widgets_list;
	}

	public static function get_un_usage() {
		if( ha_has_pro() ){
			$all_widgets = self::get_widgets();
		}else{
			$all_widgets = Widgets_Manager::get_local_widgets_map();
		}
		$used_widgets = self::get_raw_usage();
		$get_diff = array_diff( array_keys( $all_widgets ), array_keys( $used_widgets ) );
		// return $get_diff;
		return array_values($get_diff);
	}

    public static function get_tabs() {
        static $cached_tabs = null;

        if ( null !== $cached_tabs ) {
            return $cached_tabs;
        }

        $tabs = [
            'home' => [
                'title' => esc_html__( 'Home', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_home' ],
            ],
            'widgets' => [
                'title' => esc_html__( 'Widgets', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_widgets' ],
            ],
            'features' => [
                'title' => esc_html__( 'Features', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_features' ],
            ],
            'extensions' => [
                'title' => esc_html__( 'Extension', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_extensions' ],
            ],
            'gsap' => [
                'title' => esc_html__( 'Animation', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_gsap' ],
            ],
            'credentials' => [
                'title' => esc_html__( 'Credentials', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_credentials' ],
            ],
            'analytics' => [
                'title' => esc_html__( 'Analytics', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_analytics' ],
            ],
            'pro' => [
                'title' => esc_html__( 'Get Pro', 'happy-elementor-addons' ),
                'renderer' => [ __CLASS__, 'render_pro' ],
            ],
        ];

        $cached_tabs = ha_safe_apply_filters( 'happyaddons_dashboard_get_tabs', $tabs );

        return $cached_tabs;
    }

    private static function load_template( $template ) {
        $file = HAPPY_ADDONS_DIR_PATH . 'templates/admin/dashboard-' . $template . '.php';
        if ( is_readable( $file ) ) {
            include( $file );
        }
    }

    private static function load_wizard_template( $template ) {
        $file = HAPPY_ADDONS_DIR_PATH . 'templates/wizard/wizard-' . $template . '.php';
        if ( is_readable( $file ) ) {
            include( $file );
        }
    }

    public static function render_main() {
        self::load_template( 'main' );
    }

    public static function render_home() {
        self::load_template( 'home' );
    }

    public static function render_widgets() {
        self::render_versioned( 'widgets' );
    }

    public static function render_features() {
        self::render_versioned( 'features' );
    }

    public static function render_extensions() {
        self::render_versioned( 'extensions' );
    }

    public static function render_gsap() {
        self::render_versioned( 'gsap' );
    }

    /**
     * Tab being rendered by the V4 (Atomic) panel template.
     *
     * @var string
     */
    public static $atomic_tab = '';

    /**
     * Render a tab as a V3 / V4 pair. Both panels live in the same form; the
     * V3 template is untouched and the V4 panel only has its own fields.
     */
    private static function render_versioned( $tab ) {
        self::$atomic_tab = $tab;
        ?>
        <div class="ha-version-switcher" role="tablist" data-tab="<?php echo esc_attr( $tab ); ?>">
            <button type="button" class="ha-version-switcher__btn is-active" data-version="v3"><?php esc_html_e( 'Elementor V3 (Classic)', 'happy-elementor-addons' ); ?></button>
            <button type="button" class="ha-version-switcher__btn" data-version="v4"><?php esc_html_e( 'Elementor V4 (Atomic)', 'happy-elementor-addons' ); ?></button>
        </div>
        <div class="ha-version-panel" data-version="v3">
            <?php self::load_template( $tab ); ?>
        </div>
        <div class="ha-version-panel" data-version="v4" hidden>
            <?php self::load_template( 'atomic-panel' ); ?>
        </div>
        <?php
    }

    public static function render_credentials() {
        self::load_template( 'credentials' );
    }

    public static function render_analytics() {
        self::load_template( 'analytics' );
    }

    public static function render_pro() {
        self::load_template( 'pro' );
    }

    /**
	 * Set up a div for the app to render into.
	 */
	public static function wizard_page_wrapper() {
		?>
		<div class="wrap" id="ha-setup-wizard">
            <div id="loader-wrap" v-if="!loaded">
                <div class="loader">
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                </div>
            </div>
			<div id="wizard-root" :class="{ visible: loaded }">
                <div class="ha-setup-wizard__header">
                    <div class="ha-stepper">
                        <div class="ha-stepper__steps">
                            <ha-step
                                v-for="(step, index) in steps"
                                :active="currentPage"
                                :complete="step.isComplete"
                                :step="step.key"
                                :title="step.name"
                                :index="index+1"
                                @set-tab="setTab">
                            </ha-step>
                        </div>
                    </div>
                </div>
                <div class="ha-setup-wizard__container">
                    <div class="ha-setup-wizard__container_content">
                        <div class="ha-step-content ha-step-welcome welcome-step-bg" v-if="currentPage == 'welcome'">
                            <?php self::load_wizard_template( 'welcome' ); ?>
                        </div>
                        <div class="ha-step-content ha-step-widgets" v-if="currentPage == 'widgets'">
                            <?php self::load_wizard_template( 'widgets' ); ?>
                        </div>
                        <div class="ha-step-content ha-step-features" v-if="currentPage == 'features'">
                            <?php self::load_wizard_template( 'features' ); ?>
                        </div>
                        <div class="ha-step-content ha-step-bepro" v-if="currentPage == 'bepro'">
                            <?php self::load_wizard_template( 'bepro' ); ?>
                        </div>
                        <div class="ha-step-content ha-step-contribute" v-if="currentPage == 'contribute'">
                            <?php self::load_wizard_template( 'contribute' ); ?>
                        </div>
                        <div class="ha-step-content ha-step-congrats congrats-step-bg" v-if="currentPage == 'congrats'">
                            <?php self::load_wizard_template( 'congrats' ); ?>
                        </div>
                    </div>
                </div>
            </div>
		</div>
		<?php
	}
}
