export const INFO_STYLE = `
                .logo-wrapper:has(> .ficrol-plus-header-brand) {
                    display:flex !important; align-items:center; justify-content:center; gap:4px;
                    overflow:visible !important;
                }
                .logo-wrapper > .ficrol-plus-header-brand {
                    display:inline-flex !important; position:relative; align-items:center; flex:0 0 auto;
                    vertical-align:middle; z-index:1050;
                }
                .ficrol-plus-brand-trigger { display:block !important; padding:0 !important; }
                .ficrol-plus-brand-trigger > img {
                    display:block !important; width:var(--ficrol-brand-height, 48px) !important;
                    height:var(--ficrol-brand-height, 48px) !important;
                    max-width:none !important; max-height:none !important; object-fit:contain;
                }
                .ficrol-plus-brand-popover {
                    display:none; position:absolute; top:100%; left:0; min-width:160px;
                    padding:10px 14px; border:1px solid #8885; border-radius:8px;
                    background:var(--ficrol-info-bg,#fff); color:var(--ficrol-info-fg,#212529);
                    box-shadow:0 4px 16px #0004; text-align:left; white-space:nowrap;
                    font-size:13px; line-height:1.5;
                }
                .ficrol-plus-header-brand:hover > .ficrol-plus-brand-popover,
                .ficrol-plus-header-brand:focus-within > .ficrol-plus-brand-popover {
                    display:grid; gap:3px;
                }
                .ficrol-plus-brand-popover a { color:inherit; text-decoration:underline; }
                .navbar-wrapper:has(> ul.ficrol-footer-nav) { min-width:0; }
                .navbar-wrapper > ul.ficrol-footer-nav {
                    display:grid !important; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr);
                    align-items:center !important; width:100% !important; min-width:0 !important;
                    padding:0 !important; margin:0 !important; gap:0;
                    position:relative !important; top:8px !important;
                }
                .navbar-wrapper > ul.ficrol-footer-nav::before,
                .navbar-wrapper > ul.ficrol-footer-nav::after { display:none !important; }
                .navbar-wrapper > ul.ficrol-footer-nav > li {
                    float:none !important; width:auto !important; min-width:0 !important;
                    max-width:none !important; margin:0 !important; padding:0 !important;
                    height:44px !important; min-height:0 !important; align-self:center !important;
                    position:relative !important; top:auto !important; bottom:auto !important;
                }
                .navbar-wrapper > ul.ficrol-footer-nav > li > a,
                .navbar-wrapper > ul.ficrol-footer-nav > .ficrol-footer-nav-item > button {
                    display:flex !important; align-items:center !important; justify-content:center !important;
                    box-sizing:border-box !important; width:100% !important; min-width:0 !important;
                    height:44px !important; min-height:44px !important; max-height:44px !important;
                    padding:0 !important; margin:0 !important; line-height:normal !important;
                    position:relative !important; top:auto !important; bottom:auto !important;
                    transform:none !important;
                }
                .navbar-wrapper > ul.ficrol-footer-nav > li > a > .svg-container,
                .navbar-wrapper > ul.ficrol-footer-nav > li > a.user-menu > img {
                    position:static !important; transform:none !important; margin:0 !important;
                    align-self:center !important; vertical-align:middle !important;
                }
                .navbar-wrapper > ul.ficrol-footer-nav > li > a > .svg-container {
                    display:flex !important; align-items:center !important; justify-content:center !important;
                    flex:0 0 20px !important; height:20px !important; width:20px !important;
                }
                .navbar-wrapper > ul.ficrol-footer-nav > li > a > .svg-container > img {
                    display:block !important; position:static !important; transform:none !important;
                    margin:0 !important; width:20px !important; height:20px !important;
                }
                .navbar-wrapper > ul.ficrol-footer-nav > li > a.user-menu > img {
                    flex:0 1 auto; width:30px !important; height:30px !important; max-width:100%; object-fit:cover;
                }
                .navbar-wrapper > ul.ficrol-footer-nav > li > a.user-menu::after { flex-shrink:0; }
                .ficrol-footer-nav-item > button, #ficrol-footer-fallback {
                    display:flex; align-items:center; justify-content:center; width:44px; height:44px;
                    max-width:100%; padding:0; border:0; border-radius:12px;
                    background:transparent; color:inherit; cursor:pointer;
                }
                /* Independent of the site's SVG rules and fragment references. */
                .ficrol-footer-nav-item > button, #ficrol-footer-fallback {
                    visibility:visible !important; opacity:1 !important;
                }
                .ficrol-info-icon {
                    display:block !important; position:relative !important; box-sizing:border-box !important;
                    width:20px !important; height:20px !important; min-width:20px !important;
                    flex:0 0 20px !important; margin:0 !important; padding:0 !important;
                    visibility:visible !important; opacity:1 !important; border:0 !important;
                    background:transparent !important;
                }
                .ficrol-info-icon::before {
                    content:"" !important; position:absolute !important; inset:0 !important;
                    box-sizing:border-box !important; border-radius:50% !important;
                    border:1.7px solid #3b82f6 !important;
                    border-top-color:#8b5cf6 !important; border-right-color:#8b5cf6 !important;
                }
                @supports (-webkit-mask-image:radial-gradient(black,transparent)) {
                    .ficrol-info-icon::before {
                        border:0 !important;
                        background:linear-gradient(45deg,#3b82f6,#8b5cf6) !important;
                        -webkit-mask-image:radial-gradient(circle closest-side,transparent calc(100% - 1.7px),#000 calc(100% - 1.4px),#000 98%,transparent 100%) !important;
                    }
                }
                .ficrol-info-icon::after {
                    content:"" !important; position:absolute !important; inset:0 !important;
                    background:
                        radial-gradient(circle,#8b5cf6 0 1px,transparent 1.2px) center 5px / 3px 3px no-repeat,
                        linear-gradient(#7863f5,#3b82f6) center 9px / 1.8px 6px no-repeat !important;
                }
                #ficrol-footer-fallback { position:fixed; left:12px; bottom:12px; z-index:2147483000;
                    background:var(--ficrol-info-bg, #fff); box-shadow:0 4px 16px #0004; }
                #ficrol-footer-panel { position:fixed; z-index:2147483001; left:10px; right:10px;
                    margin:0 auto; max-width:440px; overflow:auto; overscroll-behavior:contain;
                    background:var(--ficrol-info-bg, #fff); color:var(--ficrol-info-fg, #212529);
                    border:1px solid var(--ficrol-info-border, #8885); border-radius:16px;
                    box-shadow:0 8px 28px #0005; padding:12px; text-align:center; }
                body.night-mode { --ficrol-info-bg:#111520; --ficrol-info-fg:#a4aec3; }
                #ficrol-footer-panel .ficrol-plus-brand { display:block; width:84px; height:84px; max-width:100%; object-fit:contain; margin:0 auto 6px; }
                #ficrol-footer-panel[hidden], #ficrol-footer-fallback[hidden] { display:none !important; }
                #ficrol-footer-panel .ficrol-plus-footer-links > .container { width:100%; max-width:none; margin:0; padding:0; }
                #ficrol-footer-panel .row.footer, #ficrol-footer-panel .mini-footer {
                    margin:0 !important; padding:8px !important; width:100%; max-width:none;
                    background:transparent !important; border:0 !important; box-shadow:none !important;
                    color:inherit; }
                #ficrol-footer-panel .copyrights { justify-content:center; }
                #ficrol-footer-panel .links { display:flex; flex-wrap:wrap; justify-content:center; gap:4px 10px;
                    list-style:none; padding:0; margin:8px 0 0; }
                #ficrol-footer-panel .links a { color:var(--ficrol-info-link, inherit); padding:0 !important; }
                #ficrol-footer-panel .ficrol-info-cache { padding:8px; }
                #ficrol-native-credit { margin:8px 0 0; font:inherit; }
                #ficrol-native-settings {
                    display:block; width:100%; min-height:44px; margin:8px 0 0; padding:8px 12px;
                    color:inherit; background:transparent; border:1px solid var(--ficrol-info-border,#8885);
                    border-radius:10px; font:inherit; cursor:pointer;
                }

 #ficrol-plus-settings fieldset { border:0; margin:0; padding:0; text-align:left; }
 #ficrol-plus-settings label { display:flex; align-items:center; gap:8px; padding:6px; cursor:pointer; }
 #ficrol-plus-settings input { flex:0 0 auto; }
 #ficrol-footer-panel:focus-visible { outline:2px solid currentColor; }
`;
