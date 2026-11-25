<?php
namespace Happy_Addons\Elementor\Extensions;

defined( 'ABSPATH' ) || die();

use \Elementor\Controls_Manager;


class Custom_Js {

	private static $instance = null;

	const META_KEY    = '_elementor_page_settings';
	const SETTING_KEY = 'ha_page_custom_js';
	const AUTHOR_KEY  = '_ha_custom_js_author';

	public static function instance() {
		if ( is_null( self::$instance ) ) {
			self::$instance = new self();
		}
		 return self::$instance;
	}


	public function init() {
		add_action( 'elementor/documents/register_controls', [$this, 'scroll_to_top_controls'], 10 );
		add_filter( 'elementor/document/save/data', [$this, 'before_save_data'], 10, 1 );
		add_filter( 'update_post_metadata', [$this, 'guard_page_settings_write'], 10, 5 );
		add_filter( 'add_post_metadata', [$this, 'guard_page_settings_add'], 10, 5 );
		add_action( 'wp_footer', [$this, 'render_scroll_to_top_html'] );
	}

	public function scroll_to_top_controls( $element ) {

		$element->start_controls_section(
            'ha_page_custom_js_section',
            [
                'label' => __( 'Custom JS', 'happy-elementor-addons' ) . ha_get_section_icon(),
                'tab'   => Controls_Manager::TAB_SETTINGS,
            ]
        );

		if ( current_user_can( 'unfiltered_html' ) ) {
			$element->add_control(
				self::SETTING_KEY,
				[
					'label' => __('Add your own custom JS here', 'happy-elementor-addons'),
					'show_label' => true,
					'type' => Controls_Manager::CODE,
					'language' => 'javascript',
				]
			);
		} else {
			$element->add_control(
				self::SETTING_KEY . '_admin_notice',
				[
					'type' => Controls_Manager::NOTICE,
					'notice_type' => 'warning',
					'dismissible' => false,
					'content' => __( 'You do not have permission to add or edit JavaScript code here', 'happy-elementor-addons' ),
				]
			);
		}

        $element->end_controls_section();
	}

	/**
	 * Elementor editor save path. Restore the previous (trusted) value or
	 * strip the key for users who may not author unfiltered JavaScript.
	 */
	public function before_save_data( $data ) {
		if ( ! current_user_can( 'unfiltered_html' ) && isset( $data['settings'][ self::SETTING_KEY ] ) ) {
			$page_setting = get_post_meta( get_the_ID(), self::META_KEY, true );
			if ( is_array( $page_setting ) && isset( $page_setting[ self::SETTING_KEY ] ) ) {
				$data['settings'][ self::SETTING_KEY ] = trim( $page_setting[ self::SETTING_KEY ] );
			} else {
				unset( $data['settings'][ self::SETTING_KEY ] );
			}
		}
		return $data;
	}

	/**
	 * Guard every write to the page-settings meta — including the WP REST
	 * post-meta route, XML-RPC and direct update_post_meta() calls — which
	 * the elementor/document/save/data filter never sees. Unprivileged
	 * users can never introduce or alter the stored custom JS.
	 */
	public function guard_page_settings_write( $check, $post_id, $meta_key, $value, $prev_value = '' ) {
		if ( null !== $check || self::META_KEY !== $meta_key ) {
			return $check;
		}

		if ( ! is_array( $value ) || ! array_key_exists( self::SETTING_KEY, $value ) ) {
			return $check;
		}

		if ( current_user_can( 'unfiltered_html' ) ) {
			$this->remember_author( $post_id, $value[ self::SETTING_KEY ] );
			return $check;
		}

		$stored = get_post_meta( $post_id, self::META_KEY, true );
		if ( is_array( $stored ) && array_key_exists( self::SETTING_KEY, $stored ) ) {
			$value[ self::SETTING_KEY ] = $stored[ self::SETTING_KEY ];
		} else {
			unset( $value[ self::SETTING_KEY ] );
		}

		remove_filter( 'update_post_metadata', [$this, 'guard_page_settings_write'], 10 );
		update_metadata( 'post', $post_id, $meta_key, wp_slash( $value ) );
		add_filter( 'update_post_metadata', [$this, 'guard_page_settings_write'], 10, 5 );

		return true;
	}

	/**
	 * Same guard for writes that insert the meta row directly.
	 */
	public function guard_page_settings_add( $check, $post_id, $meta_key, $value, $unique = false ) {
		if ( null !== $check || self::META_KEY !== $meta_key ) {
			return $check;
		}

		if ( ! is_array( $value ) || ! array_key_exists( self::SETTING_KEY, $value ) ) {
			return $check;
		}

		if ( current_user_can( 'unfiltered_html' ) ) {
			$this->remember_author( $post_id, $value[ self::SETTING_KEY ] );
			return $check;
		}

		unset( $value[ self::SETTING_KEY ] );

		remove_filter( 'add_post_metadata', [$this, 'guard_page_settings_add'], 10 );
		$meta_id = add_metadata( 'post', $post_id, $meta_key, wp_slash( $value ), $unique );
		add_filter( 'add_post_metadata', [$this, 'guard_page_settings_add'], 10, 5 );

		return $meta_id;
	}

	/**
	 * Record who authored the stored JS, and a hash of what they saved.
	 */
	protected function remember_author( $post_id, $custom_js ) {
		// update_metadata() keeps revisions/autosaves separate from their parent.
		update_metadata( 'post', $post_id, self::AUTHOR_KEY, [
			'user' => get_current_user_id(),
			'hash' => md5( trim( (string) $custom_js ) ),
		] );
	}

	/**
	 * Whether the stored JS comes from a user who may write unfiltered JavaScript.
	 *
	 * @param int    $post_id
	 * @param string $custom_js
	 * @return bool
	 */
	public static function is_trusted( $post_id, $custom_js ) {
		$record = get_post_meta( $post_id, self::AUTHOR_KEY, true );

		if ( is_array( $record ) && ! empty( $record['user'] ) && isset( $record['hash'] ) ) {
			return hash_equals( (string) $record['hash'], md5( trim( (string) $custom_js ) ) )
				&& user_can( (int) $record['user'], 'unfiltered_html' );
		}

		// Content saved before the author record existed.
		$author_id = (int) get_post_meta( $post_id, '_edit_last', true );
		if ( ! $author_id ) {
			$author_id = (int) get_post_field( 'post_author', $post_id );
		}

		return $author_id && user_can( $author_id, 'unfiltered_html' );
	}

	/**
	 * Render gate: never output the stored JS unless it was saved by a user
	 * who may write unfiltered JavaScript.
	 */
	public function render_scroll_to_top_html() {
		$post_id = get_the_ID();
		if ( ! $post_id ) {
			return;
		}

		$page_setting = get_post_meta( $post_id, self::META_KEY, true );
		$custom_js    = ( is_array( $page_setting ) && isset( $page_setting[ self::SETTING_KEY ] ) ) ? trim( $page_setting[ self::SETTING_KEY ] ) : '';
		if ( ! $custom_js ) {
			return;
		}

		if ( ! self::is_trusted( $post_id, $custom_js ) ) {
			return;
		}

		wp_add_inline_script( 'happy-elementor-addons', $custom_js );
	}
}
