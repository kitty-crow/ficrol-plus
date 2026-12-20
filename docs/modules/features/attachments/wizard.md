# Attachment wizard

`wizard.tsx` provides the visible public-image attachment flow, including a native same-origin album panel and a manual-link fallback. Public confirmation is required before handing a file to a native upload input. A new unique photo ID is resolved without session cookies before its reference is inserted. The wizard never sends the draft.
