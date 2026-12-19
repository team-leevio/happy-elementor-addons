<?php
namespace Happy_Addons\Elementor\Classes;

// phpcs:disable WordPress.Security.NonceVerification -- every request is authenticated by validate_reqeust() (nonce + capability) before any parameter is read.

defined( 'ABSPATH' ) || die();

use Exception;

class Select2_Handler {

	protected static function validate_reqeust() {
		$nonce = ! empty( $_REQUEST['nonce'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['nonce'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- this is the nonce itself, verified on the next line.

		if ( ! wp_verify_nonce( $nonce, 'ha_editor_nonce' ) ) {
			throw new Exception( 'Invalid request' );
		}

		if ( ! current_user_can( 'edit_posts' ) ) {
			throw new Exception( 'Unauthorized request' );
		}
	}

	public static function process_request() {
		try {
			self::validate_reqeust();

			$object_type = ! empty( $_REQUEST['object_type'] ) ? trim( sanitize_text_field( wp_unslash( $_REQUEST['object_type'] ) ) ) : '';

			if ( ! in_array( $object_type, [ 'post', 'term', 'user', 'mailchimp_list' ], true ) ) {
				throw new Exception( 'Invalid object type' );
			}

			$response = [];

			if ( $object_type === 'post' ) {
				$response = self::process_post();
			}

			if ( $object_type === 'term' ) {
				$response = self::process_term();
			}

			if ( $object_type === 'mailchimp_list' ) {
				$response = self::process_mailchimp_list();
			}

			wp_send_json_success( $response );
		} catch( Exception $e ) {
			wp_send_json_error( $e->getMessage() );
		}
	}

	public static function process_post() {
		$post_type    = ! empty( $_REQUEST['post_type'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['post_type'] ) ) : 'any';
		$query_term   = ! empty( $_REQUEST['query_term'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['query_term'] ) ) : '';
		$saved_values = ! empty( $_REQUEST['saved_values'] ) ? ha_sanitize_array_recursively( wp_unslash( $_REQUEST['saved_values'] ) ) : 0; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitized by ha_sanitize_array_recursively().

		if ( 'any' === $post_type ) {
			$post_type = array_values( array_filter( get_post_types( [ 'exclude_from_search' => false ] ), 'ha_is_queryable_post_type' ) );
		} elseif ( ! ha_is_queryable_post_type( $post_type ) ) {
			throw new Exception( 'Invalid post type' );
		}

		$args = [
			'post_type'        => $post_type,
			'suppress_filters' => false,
			'posts_per_page'   => 20,
			'orderby'          => 'title',
			'order'            => 'ASC',
			'post_status'      => 'publish',
		];

		if ( $query_term ) {
			$args['s'] = $query_term;
		}

		if ( $saved_values ) {
			$args['post__in'] = $saved_values;
			$args['posts_per_page'] = count( $saved_values );
			$args['orderby'] = 'post__in';
		}

		$posts = get_posts( $args );

		if ( empty( $posts ) ) {
			return [];
		}

		$out = [];

		foreach ( $posts as $post ) {
			// extra space is needed to maintain order in elementor control
			$out[" {$post->ID}"] = esc_html( $post->post_title );
		}

		return $out;
	}

	public static function process_term() {
		$term_taxonomy = ! empty( $_REQUEST['term_taxonomy'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['term_taxonomy'] ) ) : '';
		$query_term    = ! empty( $_REQUEST['query_term'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['query_term'] ) ) : '';
		$saved_values  = ! empty( $_REQUEST['saved_values'] ) ? ha_sanitize_array_recursively( wp_unslash( $_REQUEST['saved_values'] ) ) : 0; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitized by ha_sanitize_array_recursively().

		$term_taxonomy = sanitize_key( wp_unslash( $term_taxonomy ) );

		if ( empty( $term_taxonomy ) || ! ha_is_queryable_taxonomy( $term_taxonomy ) ) {
			throw new Exception( 'Invalid taxonomy' );
		}

		$args = [
			'taxonomy'   => $term_taxonomy,
			'hide_empty' => false,
			'orderby'    => 'name',
			'order'      => 'ASC',
			'number'     => 20,
		];

		if ( $query_term ) {
			$args['search'] = $query_term;
			$args['count'] = true;
		}

		if ( $saved_values ) {
			$args['include'] = $saved_values;
			$args['number']  = count( $saved_values );
			$args['orderby'] = 'include';
		}

		$terms = get_terms( $args );

		if ( empty( $terms ) || is_wp_error( $terms ) ) {
			return [];
		}

		$out = [];

		foreach ( $terms as $term ) {
			$title = ! empty( $query_term ) ? "{$term->name} ({$term->count})" : $term->name;
			// extra space is needed to maintain order in elementor control
			$out[" {$term->term_id}"] = esc_html( $title );
		}

		return $out;
	}

	public static function process_mailchimp_list() {
		$choose_api = ! empty( $_REQUEST['mailchimp_api_choose'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['mailchimp_api_choose'] ) ) : '';
		$custom_api = ! empty( $_REQUEST['mailchimp_api'] ) ? sanitize_key($_REQUEST['mailchimp_api']) : '';

		$saved_values  = ! empty( $_REQUEST['saved_values'] ) ? ha_sanitize_array_recursively( wp_unslash( $_REQUEST['saved_values'] ) ) : 0; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitized by ha_sanitize_array_recursively().

		$current_api = null;

		if ( $choose_api == 'custom' ) {
			if ( empty( $custom_api ) ) {
				throw new Exception( 'Invalid API key' );
			}
			$current_api = $custom_api;
		} else {
			// Global API is chosen: ignore any client provided key,
			// the credential is fetched server side by get_mailchimp_lists()
			$global_api = ha_get_credentials('mailchimp');
			if ( ! is_array( $global_api ) || empty( $global_api['api'] ) ) {
				throw new Exception( 'Invalid API key' );
			}

			// Browsing the site's audiences is limited; others only get the label of an already saved one.
			if ( ! $saved_values && ! current_user_can( apply_filters( 'happyaddons_mailchimp_list_capability', 'manage_options' ) ) ) {
				throw new Exception( 'Unauthorized request' );
			}
		}

		if(!class_exists('Happy_Addons\Elementor\Widget\Mailchimp\Mailchimp_Api')) {
			include_once HAPPY_ADDONS_DIR_PATH . 'widgets/mailchimp/mailchimp-api.php';
		}

		$options = \Happy_Addons\Elementor\Widget\Mailchimp\Mailchimp_Api::get_mailchimp_lists($current_api);

		if ( ! is_array( $options ) ) {
			$options = [];
		}

		if ( $saved_values  ){
			$saved_values[0] = ' '.$saved_values[0];
			return (array_key_exists($saved_values[0], $options)? [ $saved_values[0] => $options[ $saved_values[0] ] ]: [] );
		}else{
			return $options;
		}

	}
}
