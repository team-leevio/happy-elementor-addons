<?php defined( 'ABSPATH' ) || die(); ?>
<div class="inner-content">
    <h2 class="title-big color-purple">Share diagnostic data (optional)</h2>
    <div class="details">Help us improve Happy Addons by sharing diagnostic data and usage information. This is off by default and sent only if you turn it on.</div>

    <div class="consent-terms">
        <div>
            <p><strong>If you turn this on, the following data is sent to Appsero (our analytics service) and to us:</strong></p>
            <ul>
                <li>Server environment details (PHP, MySQL, server and WordPress versions)</li>
                <li>Active theme details (name, version, author)</li>
                <li>Number of users and site language</li>
                <li>Number of active and inactive plugins, and the name and version of the active ones</li>
                <li>Site name and site URL</li>
                <li><strong>Your name and email address</strong> (the site administrator)</li>
                <li><strong>Your server's IP address</strong>, looked up through icanhazip.com (a Cloudflare service)</li>
            </ul>
            <p>This data is never sold. If you leave this off, nothing is sent and the plugin works exactly the same. You can opt out at any time.</p>
            <p>Read the <a href="https://appsero.com/privacy-policy/" target="_blank" rel="noopener">Appsero privacy policy</a> and the <a href="https://happyaddons.com/privacy-policy/" target="_blank" rel="noopener">Happy Addons privacy policy</a>.</p>
        </div>
    </div>
    <div class="consent-check">
        <div class="ha-dashboard-widgets__item-toggle ha-toggle">
            <input
            type="checkbox"
            class="ha-toggle__check ha-widget"
            v-model="hasConsent"
            >
            <b class="ha-toggle__switch"></b>
            <b class="ha-toggle__track"></b>
        </div>
        <span v-if="hasConsent">Share diagnostic data and usage information</span>
        <span v-else>Don't share</span>
    </div>
    <ha-nav
    prev="bepro"
    next="congrats"
    done=""
    @set-tab="setTab"
    ></ha-nav>
</div>
