# Generic field integration

`composer.tsx` discovers text inputs, textareas and contenteditable fields by focus and then checks each action's eligibility. For the active chat composer, format and attachment buttons dock into the native emoji/send toolbar. Nickname fields use the contextual formatting launcher. Alt+Shift+F opens formatting only in those supported contexts; the same policy is checked before applying changes. Publication formatting is disabled, but recognised comment and publication composers retain their attachment action. Status publishers receive the attachment entry in their native tools list. Passwords, credential forms, sensitive input names, disabled and read-only fields and non-text input types remain excluded.

The formatter snapshots the source field and selection, preserves text outside the selection, respects native maxlength constraints and refuses to overwrite a draft that changed while the modal was open. A single-line input with no selection defaults to its whole value; other fields default to their caret/selection. The user can explicitly choose the whole field. Native input and change events are dispatched after modifying the draft; the runtime never submits a form or sends a message.

## Public API

`eligibleEditor` identifies supported editable fields; `FxpComposer` manages the contextual launcher and editor integration.
