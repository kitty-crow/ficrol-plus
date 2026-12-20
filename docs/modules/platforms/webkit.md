# Native adapter

webkitPlatform(version) supplies Platform with in-memory display preferences, updated through the native host's bridge. It exposes the existing window.ficrolChatScroll setters and the window.ficrolPlus.setPreferences partial update method. openNativeSettings posts the native open action, and ready requests authoritative chat preferences. Native settings are never saved in site storage.
