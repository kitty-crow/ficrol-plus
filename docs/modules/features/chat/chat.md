# Chat history controller

Chat monitors the current conversation and tracks its message identities and layout. Its constructor installs the history stylesheet, conversation observers and listeners. setPreferences changes the automatic-scroll and notice policies; dispose removes the observers, styles and installed layout state. Chat relies on FicRol's message panel selectors, a ResizeObserver and the viewport dimensions.
