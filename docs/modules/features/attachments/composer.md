# Generic field integration

`composer.tsx` discovers text and search inputs, textareas and contenteditable fields by focus rather than hard-coded composer selectors. A single small contextual launcher follows the field; Alt+Shift+F also opens the formatter. Passwords, credential forms, sensitive input names, disabled and read-only fields and non-text input types are excluded. Image attachment controls remain limited to recognised chat, comment and publication composers.

The formatter snapshots the source field and selection, preserves text outside the selection, respects native maxlength constraints and refuses to overwrite a draft that changed while the modal was open. A single-line input with no selection defaults to its whole value; other fields default to their caret/selection. The user can explicitly choose the whole field. Native input and change events are dispatched after modifying the draft; the runtime never submits a form or sends a message.

## Public API

`eligibleEditor` identifies supported editable fields; `FxpComposer` manages the contextual launcher and editor integration.
