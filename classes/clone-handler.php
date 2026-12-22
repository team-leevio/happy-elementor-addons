<?php
namespace Happy_Addons\Elementor\Classes;

defined( 'ABSPATH' ) || die();

use Elementor\Core\Files\CSS\Post as Post_CSS;

class Clone_Handler {

    /**
     * Request and nonce action name
     */
    const ACTION = 'ha_duplicate_thing';

    /**
     * Check if current user can clone
     *
     * @return bool
     */
    public static function can_clone() {
        return current_user_can( 'edit_posts' );
    }

    /**
     * Check if current user and post author are same
     *
     * @param  int       $post_id
     * @return boolean
     */
    public static function is_the_same_author( $post_id ) {
        $author_id = get_post_field( 'post_author', $post_id );

        return ( get_current_user_id() == $author_id );
    }

    /**
     * Add clone link in row actions
     *
     * @param  array    $actions
     * @param  \WP_Post $post
     * @return array
     */
    public static function add_row_actions( $actions, $post ) {
        if ( current_user_can( 'edit_post', $post->ID ) && post_type_supports( $post->post_type, 'elementor' ) ) {
            $actions[self::ACTION] = sprintf(
                '<a href="%1$s" title="%2$s"><span class="screen-reader-text">%2$s</span>%3$s</a>',
                esc_url( self::get_url( $post->ID, 'list' ) ),
                sprintf( /* translators: %s: dynamic value */ esc_attr__( 'Clone - %s', 'happy-elementor-addons' ), esc_attr( $post->post_title ) ),
                esc_html__( 'Happy Clone', 'happy-elementor-addons' )
            );
        }

        return $actions;
    }

    /**
     * Duplicate requested post
     *
     * @return void
     */
    public static function duplicate_thing() {
        if ( !self::can_clone() ) {
            return;
        }

        $_uri = isset( $_SERVER['REQUEST_URI'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '';

        // Resolve finder clone request issue
        if ( stripos( $_uri, '&amp;' ) !== false ) {
            $_uri       = html_entity_decode( $_uri );
            $_uri       = wp_parse_url( $_uri, PHP_URL_QUERY );
            $valid_args = ['_wpnonce', 'post_id', 'ref'];
            parse_str( $_uri, $args );

            if ( !empty( $args ) && is_array( $args ) ) {
                foreach ( $args as $key => $val ) {
                    if ( in_array( $key, $valid_args, true ) ) {
                        $_GET[$key] = $val;
                    }
                }
            }
        }

        // phpcs:disable WordPress.Security.NonceVerification.Recommended -- the nonce is read here and verified right below.
        $nonce   = isset( $_GET['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_GET['_wpnonce'] ) ) : '';
        $post_id = isset( $_GET['post_id'] ) ? absint( $_GET['post_id'] ) : 0;
        $ref     = isset( $_GET['ref'] ) ? sanitize_text_field( wp_unslash( $_GET['ref'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Recommended

        if ( ! wp_verify_nonce( $nonce, self::ACTION ) ) {
            wp_die( esc_html__( 'Sorry, your nonce did not verify.', 'happy-elementor-addons' ), 403 );
        }

        if ( !$post_id || !get_post( $post_id ) ) {
            wp_die( esc_html__( 'Invalid post.', 'happy-elementor-addons' ) );
        }

        if ( !current_user_can( 'edit_post', $post_id ) ) {
            wp_die( esc_html__( 'Sorry, you are not allowed to clone this item.', 'happy-elementor-addons' ) );
        }

        $post_status = get_post_status( $post_id );
        $same_author = self::is_the_same_author( $post_id );

        if ( ( 'private' == $post_status || 'draft' == $post_status ) && !$same_author ) {
            wp_die( esc_html__( 'Sorry, you are not allowed to clone this item.', 'happy-elementor-addons' ) );
        }

        if ( post_password_required( $post_id ) && !$same_author ) {
            wp_die( esc_html__( 'Sorry, you are not allowed to clone this item.', 'happy-elementor-addons' ) );
        }

        if ( null === ( ( $post = get_post( $post_id ) ) ) ) {
            return;
        }

        $post_type_object = get_post_type_object( $post->post_type );

        if ( ! $post_type_object || ! current_user_can( $post_type_object->cap->create_posts ) ) {
            wp_die( esc_html__( 'Sorry, you are not allowed to clone this item.', 'happy-elementor-addons' ) );
        }

        $post               = sanitize_post( $post, 'db' );
        $duplicated_post_id = self::duplicate_post( $post );
        $redirect           = add_query_arg( ['post_type' => $post->post_type], admin_url( 'edit.php' ) );

        if ( !is_wp_error( $duplicated_post_id ) ) {
            self::duplicate_taxonomies( $post, $duplicated_post_id );
            self::duplicate_meta_entries( $post, $duplicated_post_id );

            $css = Post_CSS::create( $duplicated_post_id );
            $css->update();

            if ( $ref === 'editor' ) {
                $document = ha_elementor()->documents->get( $duplicated_post_id );
                $redirect = $document->get_edit_url();
            }
        }

        wp_safe_redirect( $redirect );
        die();
    }

    /**
     * Get clone url with required query params
     *
     * @param  $post_id
     * @param  string     $ref
     * @return string
     */
    public static function get_url( $post_id, $ref = '' ) {
        return wp_nonce_url(
            add_query_arg(
                [
                    'action'  => self::ACTION,
                    'post_id' => $post_id,
                    'ref'     => $ref
                ],
                admin_url( 'admin.php' )
            ),
            self::ACTION
        );
    }

    /**
     * Clone post
     *
     * @param  $old_post
     * @return int         $dulicated post id
     */
    protected static function duplicate_post( $post ) {
        $current_user = wp_get_current_user();

        $duplicated_post_args = [
            'post_status'    => 'draft',
            'to_ping'        => $post->to_ping,
            'post_type'      => $post->post_type,
            'menu_order'     => $post->menu_order,
            'post_author'    => $current_user->ID,
            'post_parent'    => $post->post_parent,
            'ping_status'    => $post->ping_status,
            'post_excerpt'   => $post->post_excerpt,
            'post_content'   => $post->post_content,
            'post_password'  => $post->post_password,
            'comment_status' => $post->comment_status,
            'post_title'     => sprintf( /* translators: %1$s: dynamic value, %2$d: dynamic value */ __( '%1$s - [Cloned #%2$d]', 'happy-elementor-addons' ), $post->post_title,
                $post->ID )
        ];

        return wp_insert_post( $duplicated_post_args );
    }

    /**
     * Copy post taxonomies to cloned post
     *
     * @param $post
     * @param $duplicated_post_id
     */
    protected static function duplicate_taxonomies( $post, $duplicated_post_id ) {
        $taxonomies = get_object_taxonomies( $post->post_type );
        if ( !empty( $taxonomies ) && is_array( $taxonomies ) ) {
            foreach ( $taxonomies as $taxonomy ) {
                $terms = wp_get_object_terms( $post->ID, $taxonomy, ['fields' => 'slugs'] );
                wp_set_object_terms( $duplicated_post_id, $terms, $taxonomy, false );
            }
        }
    }

    /**
     * Copy post meta entries to cloned post
     *
     * @param $post
     * @param $duplicated_post_id
     */
    protected static function duplicate_meta_entries( $post, $duplicated_post_id ) {
        global $wpdb;

        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- copies every meta row of a post, which has no WordPress API; the result must not be cached.
        $entries = $wpdb->get_results(
            $wpdb->prepare( "SELECT meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id = %d", $post->ID )
        );

        if ( is_array( $entries ) ) {
            // Editing state, display conditions and trust records belong to the original only.
            $skip_keys = ['_edit_lock', '_edit_last', '_wp_old_slug', '_ha_display_cond', '_ha_template_active', '_ha_custom_js_author'];

            foreach ( $entries as $entry ) {
                if ( in_array( $entry->meta_key, $skip_keys, true ) ) {
                    continue;
                }

                $value = maybe_unserialize( $entry->meta_value );

                if ( '_elementor_page_settings' === $entry->meta_key ) {
                    $value = self::filter_page_settings( $post->ID, $value );
                }

                add_metadata( 'post', $duplicated_post_id, wp_slash( $entry->meta_key ), wp_slash( $value ) );
            }

            update_post_meta( $duplicated_post_id, '_edit_last', get_current_user_id() );

            // Fix Template Type Wrong issue
            $source_type = get_post_meta( $post->ID, '_elementor_template_type', true );
            delete_post_meta( $duplicated_post_id, '_elementor_template_type' );
            update_post_meta( $duplicated_post_id, '_elementor_template_type', $source_type );
        }
    }

    /**
     * Cloning must not turn untrusted custom JS into trusted custom JS.
     *
     * @param  int   $source_id
     * @param  mixed $settings
     * @return mixed
     */
    protected static function filter_page_settings( $source_id, $settings ) {
        $key = 'ha_page_custom_js';

        if ( ! is_array( $settings ) || ! isset( $settings[ $key ] ) ) {
            return $settings;
        }

        if ( ! current_user_can( 'unfiltered_html' ) || ! \Happy_Addons\Elementor\Extensions\Custom_Js::is_trusted( $source_id, $settings[ $key ] ) ) {
            unset( $settings[ $key ] );
        }

        return $settings;
    }
}
