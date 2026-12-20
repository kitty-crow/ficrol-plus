# Runtime installation

install(platform) starts the chat, information menu and login-field annotation, FXP rendering and attachment composer controls on the top-level FicRol document once its body exists. It subscribes to platform preference changes. On a non-persisted pagehide it releases observers, styles, controls and preference listeners. The entry points invoke install after the document is ready.
