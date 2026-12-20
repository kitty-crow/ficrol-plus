# Information menu

InfoMenu owns the static information panel, existing navigation placement, fallback button and preference controls. The constructor installs observers and controls. setPreferences synchronises displayed settings and schedules relocation changes, while dispose restores original footer nodes and removes event listeners. Browser footer relocation follows the viewport width, while the native adapter retains control through its preferences. The menu samples existing site colours and positions itself inside the visual viewport.
