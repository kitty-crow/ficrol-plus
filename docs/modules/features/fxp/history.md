# Formatting draft history

`DraftHistory` retains at most 100 previous draft snapshots. A snapshot includes text, selection offsets and whole-field scope. `capture` updates the current selection before an edit; `record` records content or scope changes and clears redo history after a divergent edit. `undo` and `redo` move snapshots between the stacks and return the restored state, or null when unavailable. A fresh history is created for each editor modal.

`DraftSnapshot` is the public snapshot type describing draft text, selection offsets and whole-field scope for history operations.
