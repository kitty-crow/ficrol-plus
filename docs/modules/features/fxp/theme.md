# Shared themed UI

`theme.ts` defines the common modal and contextual launcher geometry and CSS variables. It samples the native card/panel, field and primary-button computed styles rather than hard-coding one FicRol palette, and observes theme attributes and stylesheets. This follows the site's original, dark and Messenger/MSN-style palettes without duplicating style sheets. It uses the Visual Viewport API when available, including keyboard resizing and scrolling, with the layout viewport as fallback. Actual authenticated site themes and physical mobile browsers require separate acceptance testing.

## Public API

`FXP_UI_STYLE` contains shared styles, `viewport` reports available geometry, `applyTheme` copies native theme values and `bindModal` attaches viewport and theme listeners with a cleanup callback.
