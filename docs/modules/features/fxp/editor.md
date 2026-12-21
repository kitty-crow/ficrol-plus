# Formatting editor

`editor.tsx` provides a single graphical modal for the active text field. The selected text is copied into an editable draft with a live escaped preview. A text selection within that draft determines where formatting is applied; with no selection the whole draft is formatted. The user can choose the whole original field, clear formatting, edit the raw markup, choose colour swatches or custom colours, text and background gradients, highlight, font, size and basic styles, and choose BB-style or safe HTML/XML syntax. The original field is only changed by Apply; Cancel discards the draft.

The dialog has internally scrollable content with persistent action buttons and collapsible advanced settings. The shared viewport and theme adapter keeps both dialogs responsive.

## Public API

`FormatEditor` owns the formatting dialog and its draft lifecycle.

The modal owns its own bounded draft history (`history.ts`), including draft text, selection and whole-field scope. Keyboard undo/redo is captured while the modal is active; the listener is removed on close. Native undo/redo input events are handled by the same history.

Name fields use FXN only, applying the selected styles to the whole name. Chat also supports FXN paired runs.
