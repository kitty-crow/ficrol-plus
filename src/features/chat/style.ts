export const CHAT_STYLE = `
            .ficrol-chat-panel { height:auto !important; min-height:0 !important; max-height:none !important; }
            .ficrol-chat-body { height:auto !important; min-height:0 !important; max-height:none !important;
                flex:0 0 auto !important; overflow:visible !important; }
            .ficrol-chat-history { box-sizing:border-box !important; height:var(--ficrol-history-height, 120px) !important;
                min-height:0 !important; max-height:none !important; overflow-y:auto !important;
                overscroll-behavior-y:contain; overflow-anchor:none; -webkit-overflow-scrolling:touch; }
            .ficrol-chat-collapsed > .chat-custom-title-bar,
            .ficrol-chat-collapsed > .ficrol-chat-back,
            .ficrol-chat-collapsed > .js_chat-privacy-banner,
            .ficrol-chat-no-notice > .js_chat-privacy-banner { display:none !important; }
            .ficrol-chat-expanded { display:grid !important; grid-template-columns:auto minmax(0,1fr);
                column-gap:8px; align-items:start; }
            .ficrol-chat-expanded > .js_chat-privacy-banner,
            .ficrol-chat-expanded > .panel-messages { grid-column:1 / -1; min-width:0; }
            .ficrol-chat-expanded > .ficrol-chat-back { grid-column:1; align-self:center;
                margin-bottom:12px !important; }
            .ficrol-chat-expanded > .chat-custom-title-bar { grid-column:2; min-width:0;
                align-self:center; margin-bottom:12px !important; }
            .ficrol-chat-expanded > .chat-custom-title-bar .js_conversation-title-view,
            .ficrol-chat-expanded > .chat-custom-title-bar .js_conversation-title-edit { min-width:0; }
            .ficrol-chat-details-toggle { margin-right:8px; padding:2px 7px !important;
                color:inherit; font-size:inherit; line-height:1.25; vertical-align:middle; }
            @media (min-width:768px) {
                .ficrol-chat-expanded > .chat-custom-title-bar { grid-column:1 / -1; }
            }
        `;
