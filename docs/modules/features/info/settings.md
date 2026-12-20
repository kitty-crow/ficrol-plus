# Settings renderer

renderSettings returns a DocumentFragment of native settings access or browser-specific auto-scroll and encryption-notice checkboxes. With a native action it triggers that action only on trusted clicks. Otherwise, checkbox changes merge the current platform preferences with the selected boolean and invoke the supplied change callback. Footer relocation is automatic in browsers rather than a separate checkbox. No React runtime mounts into the page.
