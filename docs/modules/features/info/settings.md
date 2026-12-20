# Settings renderer

renderSettings returns a DocumentFragment of native settings access or browser-specific display checkboxes. With a native action it triggers that action only on trusted clicks. Otherwise, checkbox changes merge the current platform preferences with the selected boolean and invoke the supplied change callback. No React runtime mounts into the page.
