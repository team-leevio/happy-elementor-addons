;
(function ($, HappyDashboard) {
	'use strict';

	function debounce ( func, wait, immediate ) {
		var timeout;
		return function () {
			var context = this, args = arguments;
			var later = function () {
				timeout = null;
				if ( !immediate ) func.apply( context, args );
			};
			var callNow = immediate && !timeout;
			clearTimeout( timeout );
			timeout = setTimeout( later, wait );
			if ( callNow ) func.apply( context, args );
		};
	}

	$(function () {

		var $tabsWrapper = $('.ha-dashboard-tabs'),
			$tabsNav = $tabsWrapper.find('.ha-dashboard-tabs__nav'),
			$tabsContent = $tabsWrapper.find('.ha-dashboard-tabs__content'),
			$sidebarMenuWrapper = $('#toplevel_page_happy-addons'),
			$sidebarSubmenu = $sidebarMenuWrapper.find('.wp-submenu');

		$tabsNav.on('click', '.ha-dashboard-tabs__nav-item', function (event) {
			var $currentTab = $(event.currentTarget),
				tabTargetHash = event.currentTarget.hash,
				tabIdSelector = '#tab-content-' + tabTargetHash.substring(1),
				$currentTabContent = $tabsContent.find(tabIdSelector);

			if ($currentTab.is('.nav-item-is--link')) {
				return true;
			}

			event.preventDefault();

			$currentTab
				.addClass('tab--is-active')
				.siblings()
				.removeClass('tab--is-active');

			$currentTabContent
				.addClass('tab--is-active')
				.siblings()
				.removeClass('tab--is-active');

			window.location.hash = tabTargetHash;
			$sidebarSubmenu.find('a').filter(function (i, a) {
				return tabTargetHash === a.hash;
			}).parent().addClass('current').siblings().removeClass('current');
		});

		if (!window.location.hash) {
			window.location.hash = '#home';
		}

		var currentHash = window.location.hash;
		$tabsNav.find('a').filter(function () {
			return this.getAttribute('href') === currentHash;
		}).click();
		$sidebarSubmenu.find('a').filter(function (i, a) {
			return window.location.hash === a.hash;
		}).parent().addClass('current').siblings().removeClass('current');

		$sidebarSubmenu.on('click', 'a', function (event) {
			if (!event.currentTarget.hash) {
				return true;
			}
			event.preventDefault();

			window.location.hash = event.currentTarget.hash;

			var $currentItem = $(event.currentTarget);
			$currentItem.parent().addClass('current').siblings().removeClass('current');

			var clickedHash = event.currentTarget.hash;
			$tabsNav.find('a').filter(function () {
				return this.getAttribute('href') === clickedHash;
			}).click();
		});

		var $dashboardForm = $('#ha-dashboard-form'),
			$widgetsList = $dashboardForm.find('.ha-dashboard-widgets'),
			$saveButton = $dashboardForm.find('.ha-dashboard-btn--save');

		$dashboardForm.on('submit', function (event) {
			event.preventDefault();

			$.post({
				url: HappyDashboard.ajaxUrl,
				data: {
					nonce: HappyDashboard.nonce,
					action: HappyDashboard.action,
					data: $dashboardForm.serialize()
				},
				beforeSend: function () {
					$saveButton
						.text('.....')
						.css('animation', 'animateTextIndent infinite 2.5s');
				},
				success: function (response) {
					if (response.success) {
						var t = setTimeout(function () {
							$saveButton
								.css('animation', '')
								.attr('disabled', true)
								.text(HappyDashboard.savedLabel);
								location.reload();
							clearTimeout(t);
						}, 500);
					}
				}
			});
		});

		// $dashboardForm.on('change', ':checkbox, :radio', function () {
		// 	$saveButton.attr('disabled', false).text(HappyDashboard.saveChangesLabel);
		// });

		$dashboardForm.on('change keyup paste', 'input', function () {
			$saveButton.attr('disabled', false).text(HappyDashboard.saveChangesLabel);
		});

		// GSAP items are listed on both the Features/Widgets tabs and the GSAP
		// tab. The whole form is serialized on save, so every duplicate control
		// (same name + value) must mirror the same state.
		$dashboardForm.on('change', ':checkbox', function () {
			var source = this,
				name = source.name,
				value = source.value;

			if (!name) {
				return;
			}

			$dashboardForm.find(':checkbox').not(':disabled').each(function () {
				if (this !== source && this.name === name && this.value === value) {
					this.checked = source.checked;
				}
			});
		});

		$('.ha-action--btn').on('click', function (event) {
			event.preventDefault();

			var $currentAction = $(this),
				filter = $currentAction.data('filter'),
				action = $currentAction.data('action'),
				// A bulk action only touches the panel (V3 or V4) it was clicked in
				$scope = $currentAction.closest('.ha-version-panel').length
					? $currentAction.closest('.ha-version-panel')
					: $currentAction.closest('.ha-dashboard-tabs__content-item'),
				$all = ( $scope.length ? $scope : $widgetsList ).find('.ha-dashboard-widgets__item').not('.ha-atomic-switch'),
				$free = $all.not('.item--is-pro'),
				$pro = $all.filter('.item--is-pro');


			if (filter) {
				switch (filter) {
					case 'free':
						$free.show();
						$pro.hide();
						break;
					case 'pro':
						$free.hide();
						$pro.show();
						break;
					case '*':
					default:
						$all.show();
						break;
				}

				// Every GSAP item is Pro: drop the GSAP titles that have nothing
				// left to list, and say why on the GSAP menu.
				var $root = $scope.length ? $scope : $widgetsList;

				$root.find('.ha-gsap-heading').each(function () {
					var $heading = $(this),
						$freeInGroup = $heading.nextUntil('h2').filter('.ha-dashboard-widgets__item').not('.item--is-pro');

					$heading.toggle('free' !== filter || $freeInGroup.length > 0);
				});

				$root.find('.ha-gsap-free-empty').toggle('free' === filter && 0 === $free.length);

				// Explain the other titles that the filter leaves with nothing under them.
				var $matches = 'free' === filter ? $free : ( 'pro' === filter ? $pro : $all ),
					$pageEmpty = $root.find('.ha-filter-empty').hide().filter('[data-filter="' + filter + '"]'),
					nothingLeft = 0 === $matches.length && $pageEmpty.length > 0;

				$pageEmpty.toggle(nothingLeft);
				$root.find('.ha-section-empty').remove();

				$root.find('.ha-dashboard-widgets > h2').not('.ha-gsap-heading').each(function () {
					var $heading = $(this),
						$group = $heading.nextUntil('h2').filter('.ha-dashboard-widgets__item'),
						isEmpty = $group.length > 0 && 0 === $group.filter($matches).length;

					$heading.toggle(!nothingLeft);

					if (isEmpty && !nothingLeft) {
						$('<p class="ha-section-empty" style="width:100%;margin:0 10px 20px;"></p>')
							.text('free' === filter ? HappyDashboard.noFreeInSection : HappyDashboard.noProInSection)
							.insertAfter($heading);
					}
				});
			}


			var $toggle_widget = $all.not('.item--is-placeholder').not('[style*="display:none"]').not('[style*="display: none"]').find(':checkbox.ha-widget'),
				$toggle_feature = $all.not('.item--is-placeholder').not('[style*="display:none"]').not('[style*="display: none"]').find(':checkbox.ha-feature'),
				$toggle_extension = $all.not('.item--is-placeholder').not('[style*="display:none"]').not('[style*="display: none"]').find(':checkbox.ha-extension'),
				$toggle_atomic_widget = $all.not('[style*="display:none"]').not('[style*="display: none"]').find(':checkbox.ha-atomic-widget'),
				$toggle_atomic_feature = $all.not('[style*="display:none"]').not('[style*="display: none"]').find(':checkbox.ha-atomic-feature');


			if (action) {
				if ('enable' === action) {
					$toggle_widget.prop('checked', true);
				} else if ('disable' === action) {
					$toggle_widget.prop('checked', false);
				} else if ('enable_feature' === action) {
					$toggle_feature.prop('checked', true);
				} else if ('disable_feature' === action) {
					$toggle_feature.prop('checked', false);
				} else if ('enable_extension' === action) {
					$toggle_extension.prop('checked', true);
				} else if ('disable_extension' === action) {
					$toggle_extension.prop('checked', false);
				} else if ('enable_atomic_widget' === action) {
					$toggle_atomic_widget.prop('checked', true);
				} else if ('disable_atomic_widget' === action) {
					$toggle_atomic_widget.prop('checked', false);
				} else if ('enable_atomic_feature' === action) {
					$toggle_atomic_feature.prop('checked', true);
				} else if ('disable_atomic_feature' === action) {
					$toggle_atomic_feature.prop('checked', false);
				} else if ('enable_atomic_gsap' === action) {
					$toggle_atomic_widget.prop('checked', true);
					$toggle_atomic_feature.prop('checked', true);
				} else if ('disable_atomic_gsap' === action) {
					$toggle_atomic_widget.prop('checked', false);
					$toggle_atomic_feature.prop('checked', false);
				} else if ('enable_gsap' === action) {
					$toggle_feature.prop('checked', true);
					$toggle_widget.prop('checked', true);
				} else if ('disable_gsap' === action) {
					$toggle_feature.prop('checked', false);
					$toggle_widget.prop('checked', false);
				}
				$toggle_widget.trigger('change');
				$toggle_feature.trigger('change');
				$toggle_extension.trigger('change');
				$toggle_atomic_widget.trigger('change');
				$toggle_atomic_feature.trigger('change');
			}
		});

		// V3 / V4 (Atomic) version switcher. The choice is a per-browser
		// convenience, so storage failures are ignored.
		var versionKey = 'haDashboardVersion';

		function switchDashboardVersion(version) {
			$dashboardForm.find('.ha-version-switcher__btn').each(function () {
				$(this).toggleClass('is-active', $(this).data('version') === version);
			});

			$dashboardForm.find('.ha-version-panel').each(function () {
				this.hidden = $(this).data('version') !== version;
			});

			try {
				window.localStorage.setItem(versionKey, version);
			} catch (e) {}
		}

		$dashboardForm.on('click', '.ha-version-switcher__btn', function (event) {
			event.preventDefault();
			switchDashboardVersion($(this).data('version'));
		});

		var storedVersion = 'v3';

		try {
			storedVersion = window.localStorage.getItem(versionKey) === 'v4' ? 'v4' : 'v3';
		} catch (e) {}

		if ('v4' === storedVersion) {
			switchDashboardVersion('v4');
		}

		$('.ha-search-action--btn input').on('input', debounce( function ( event ) {
			event.preventDefault();

			var searchValue = $.trim(event.target.value).toLowerCase(),
				// Search only the panel (tab, or V3 / V4 sub-panel) the field belongs to
				$scope = $(event.target).closest('.ha-version-panel').length
					? $(event.target).closest('.ha-version-panel')
					: $(event.target).closest('.ha-dashboard-panel'),
				$items = $scope.find('.ha-dashboard-widgets__item').not('.ha-atomic-switch'),
				$headings = $scope.find('.ha-dashboard-widgets > h2');

			$items.each( function () {
				var $item = $(this),
					// Classic Features / Extensions / GSAP items carry no data-title, so fall back to the visible title
					title = String($item.data('title') || $item.find('.ha-dashboard-widgets__item-title').text()).toLowerCase();

				$item.toggle( '' === searchValue || title.indexOf(searchValue) > -1 );
			});

			// The search lists matches of every filter.
			$scope.find('.ha-gsap-free-empty, .ha-filter-empty').hide();
			$scope.find('.ha-section-empty').remove();

			// Hide group titles while searching, as on the Widgets tab
			$headings.toggle( '' === searchValue );
		}, 500));

		$('.ha-search-action--btn input').on('keypress', function (event) {
			if ( event.key === 'Enter') event.preventDefault(); return;
		})


		$('.ha-feature-sub-title-a').magnificPopup({
			disableOn: 700,
			type: 'iframe',
			mainClass: 'mfp-fade',
			removalDelay: 160,
			preloader: false,

			fixedContentPos: false
		});


		// Analytics
		var $dashboardAnalytics = $('#ha-dashboard-analytics-disable');
		$dashboardAnalytics.on('click', function (event) {
			event.preventDefault();
			$(this).next().val('true');
			$.post({
				url: HappyDashboard.ajaxUrl,
				data: {
					nonce: HappyDashboard.nonce,
					action: HappyDashboard.action,
					data: $dashboardForm.serialize(),
				},
				beforeSend: function () {
					$dashboardAnalytics
						.text('.....')
						.css('animation', 'animateTextIndent infinite 2.5s');
				},
				success: function (response) {
					if (response.success) {
						location.reload();
					}
				}
			});
		});

	});
}(jQuery, window.HappyDashboard));
