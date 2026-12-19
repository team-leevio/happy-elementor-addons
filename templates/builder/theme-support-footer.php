<?php defined( 'ABSPATH' ) || die(); ?>
<?php do_action('happyaddons/template/before_footer'); ?>
<div class="ekit-template-content-markup ekit-template-content-footer ekit-template-content-theme-support">
<?php
	// $template = \Happy_Addons\Elementor\Classes\Theme_Builder::template_ids();
	// echo \Happy_Addons\Elementor\Classes\Theme_Builder::render_builder_data($template[1]);
	echo \Happy_Addons\Elementor\Classes\Theme_Builder::instance()->render_builder_data_location('footer'); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Elementor rendered template.
?>
</div>
<?php do_action('happyaddons/template/after_footer'); ?>
<?php wp_footer(); ?>
</body>
</html>
